import dns from 'node:dns/promises';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { Request, Response } from 'express';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const MAX_REDIRECTS = 5;
const MAX_PROXY_BYTES = 15 * 1024 * 1024;
const FETCH_TIMEOUT_MS = 12000;

interface SearchResultItem {
  title: string;
  url: string;
  displayUrl: string;
  snippet: string;
}

interface InstantAnswerData {
  heading: string;
  text: string;
  sourceName: string;
  sourceUrl: string;
}

function isDisallowedIp(rawIp: string): boolean {
  let ip = rawIp.trim().toLowerCase();
  const zoneIdx = ip.indexOf('%');
  if (zoneIdx !== -1) ip = ip.slice(0, zoneIdx);

  if (ip.startsWith('::ffff:')) {
    ip = ip.slice('::ffff:'.length);
  }

  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
      return true;
    }
    const [a, b] = parts;
    if (a === 0) return true; // 0.0.0.0/8
    if (a === 10) return true; // 10.0.0.0/8
    if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
    if (a === 127) return true; // 127.0.0.0/8 loopback
    if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local / cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
    if (a === 192 && b === 0 && parts[2] === 0) return true; // 192.0.0.0/24
    if (a === 192 && b === 0 && parts[2] === 2) return true; // TEST-NET-1
    if (a === 192 && b === 168) return true; // 192.168.0.0/16
    if (a === 198 && (b === 18 || b === 19)) return true; // benchmark
    if (a >= 224) return true; // multicast & reserved
    return false;
  }

  if (net.isIPv6(ip)) {
    if (ip === '::' || ip === '::1') return true;
    if (ip.startsWith('fc') || ip.startsWith('fd')) return true; // ULA fc00::/7
    if (/^fe[89ab][0-9a-f]/i.test(ip)) return true; // link-local fe80::/10
    if (ip.startsWith('ff')) return true; // multicast
    return false;
  }

  return true;
}

function isDisallowedHostname(hostname: string): boolean {
  const host = hostname.trim().toLowerCase();
  if (!host) return true;
  if (
    host === 'localhost' ||
    host === 'localhost.localdomain' ||
    host === 'metadata.google.internal' ||
    host === 'metadata' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.localhost')
  ) {
    return true;
  }
  if (net.isIP(host)) {
    return isDisallowedIp(host);
  }
  return false;
}

async function validateAndResolveExternalUrl(rawUrl: string): Promise<URL | null> {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 4096) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return null;
  }
  if (parsed.username || parsed.password) {
    return null;
  }
  if (isDisallowedHostname(parsed.hostname)) {
    return null;
  }

  if (!net.isIP(parsed.hostname)) {
    try {
      const records = await dns.lookup(parsed.hostname, { all: true });
      if (!records || records.length === 0) return null;
      if (records.some((r) => isDisallowedIp(r.address))) {
        return null;
      }
    } catch {
      return null;
    }
  }

  return parsed;
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/gi, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_m, code) => {
      const n = Number(code);
      return Number.isFinite(n) && n > 0 && n < 0x10ffff ? String.fromCodePoint(n) : '';
    })
    .replace(/&#x([0-9a-f]+);/gi, (_m, hex) => {
      const n = parseInt(hex, 16);
      return Number.isFinite(n) && n > 0 && n < 0x10ffff ? String.fromCodePoint(n) : '';
    });
}

function stripTags(html: string): string {
  return decodeHtmlEntities(html.replace(/<[^>]*>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

function extractDdgRealUrl(rawHref: string): string | null {
  const decodedHref = decodeHtmlEntities(rawHref.trim());
  if (!decodedHref) return null;
  try {
    const abs = decodedHref.startsWith('//') ? `https:${decodedHref}` : decodedHref;
    const parsed = new URL(abs, 'https://duckduckgo.com');
    if (parsed.hostname.includes('duckduckgo.com')) {
      if (parsed.pathname.startsWith('/y.js')) {
        return null; // Skip sponsored ad tracking redirects
      }
      const uddg = parsed.searchParams.get('uddg');
      if (uddg) {
        return uddg;
      }
    }
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.href;
    }
    return null;
  } catch {
    return null;
  }
}

function parseDdgLiteHtml(html: string): SearchResultItem[] {
  const results: SearchResultItem[] = [];
  const seen = new Set<string>();

  const anchorRe =
    /<a\b([^>]*\bclass\s*=\s*(?:"[^"]*\bresult-link\b[^"]*"|'[^']*\bresult-link\b[^']*')[^>]*)>([\s\S]*?)<\/a>/gi;
  const matches: Array<{ index: number; attrs: string; titleHtml: string }> = [];
  let m: RegExpExecArray | null;
  while ((m = anchorRe.exec(html)) !== null) {
    matches.push({ index: m.index, attrs: m[1], titleHtml: m[2] });
  }

  for (let i = 0; i < matches.length; i += 1) {
    const curr = matches[i];
    const nextIdx = i + 1 < matches.length ? matches[i + 1].index : html.length;
    const slice = html.slice(curr.index, nextIdx);

    const hrefMatch = curr.attrs.match(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
    const rawHref = hrefMatch ? hrefMatch[1] || hrefMatch[2] || '' : '';
    const realUrl = extractDdgRealUrl(rawHref);
    if (!realUrl) continue;

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(realUrl);
      if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') continue;
      if (isDisallowedHostname(parsedUrl.hostname)) continue;
    } catch {
      continue;
    }

    if (seen.has(parsedUrl.href)) continue;
    seen.add(parsedUrl.href);

    const title = stripTags(curr.titleHtml);
    if (!title) continue;

    const snippetMatch = slice.match(/<td[^>]*class\s*=\s*(?:"[^"]*\bresult-snippet\b[^"]*"|'[^']*\bresult-snippet\b[^']*')[^>]*>([\s\S]*?)<\/td>/i);
    const snippet = snippetMatch ? stripTags(snippetMatch[1]) : '';

    const linkTextMatch = slice.match(/<span[^>]*class\s*=\s*(?:"[^"]*\blink-text\b[^"]*"|'[^']*\blink-text\b[^']*')[^>]*>([\s\S]*?)<\/span>/i);
    const displayUrl = linkTextMatch
      ? stripTags(linkTextMatch[1])
      : `${parsedUrl.hostname}${parsedUrl.pathname !== '/' ? parsedUrl.pathname : ''}`;

    results.push({
      title,
      url: parsedUrl.href,
      displayUrl,
      snippet,
    });

    if (results.length >= 20) break;
  }

  return results;
}

async function fetchDdgInstantAnswer(query: string): Promise<InstantAnswerData | null> {
  try {
    const res = await fetch(
      `https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_html=1&skip_disambig=1`,
      {
        headers: { 'User-Agent': BROWSER_UA },
        signal: AbortSignal.timeout(5000),
      }
    );
    if (!res.ok) return null;
    const json = (await res.json()) as Record<string, unknown>;
    const text = typeof json.AbstractText === 'string' ? json.AbstractText.trim() : '';
    if (!text) return null;
    return {
      heading: typeof json.Heading === 'string' && json.Heading.trim() ? json.Heading.trim() : query,
      text,
      sourceName: typeof json.AbstractSource === 'string' && json.AbstractSource.trim() ? json.AbstractSource.trim() : 'Source',
      sourceUrl: typeof json.AbstractURL === 'string' ? json.AbstractURL.trim() : '',
    };
  } catch {
    return null;
  }
}

async function fetchWikipediaFallback(query: string): Promise<SearchResultItem[]> {
  try {
    const res = await fetch(
      `https://en.wikipedia.org/w/api.php?action=query&list=search&srlimit=10&format=json&srsearch=${encodeURIComponent(
        query
      )}`,
      {
        headers: { 'User-Agent': BROWSER_UA },
        signal: AbortSignal.timeout(6000),
      }
    );
    if (!res.ok) return [];
    const json = (await res.json()) as {
      query?: { search?: Array<{ title?: string; snippet?: string }> };
    };
    const list = Array.isArray(json.query?.search) ? json.query.search : [];
    return list
      .filter((item) => typeof item.title === 'string' && item.title.trim())
      .map((item) => {
        const title = item.title!.trim();
        const url = `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, '_'))}`;
        return {
          title: `${title} - Wikipedia`,
          url,
          displayUrl: `en.wikipedia.org/wiki/${title.replace(/ /g, '_')}`,
          snippet: item.snippet ? stripTags(item.snippet) : '',
        };
      });
  } catch {
    return [];
  }
}

function makeProxyUrl(absUrl: string): string {
  return `/api/proxy?url=${encodeURIComponent(absUrl)}`;
}

function resolveForProxy(rawRef: string, baseUrl: string): string | null {
  const trimmed = decodeHtmlEntities(rawRef.trim());
  if (!trimmed) return null;
  if (trimmed.startsWith('/api/proxy?')) return null;

  const lower = trimmed.toLowerCase();
  if (
    trimmed.startsWith('#') ||
    lower.startsWith('javascript:') ||
    lower.startsWith('data:') ||
    lower.startsWith('blob:') ||
    lower.startsWith('mailto:') ||
    lower.startsWith('tel:') ||
    lower.startsWith('about:')
  ) {
    return null;
  }

  try {
    let resolved = new URL(trimmed, baseUrl);
    if (resolved.hostname.endsWith('duckduckgo.com') && resolved.pathname === '/l/') {
      const uddg = resolved.searchParams.get('uddg');
      if (uddg) {
        resolved = new URL(uddg);
      }
    }
    if (resolved.protocol !== 'http:' && resolved.protocol !== 'https:') return null;
    if (isDisallowedHostname(resolved.hostname)) return null;
    return makeProxyUrl(resolved.href);
  } catch {
    return null;
  }
}

function rewriteCssText(cssText: string, baseUrl: string): string {
  let out = cssText.replace(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^)"'\s]+))\s*\)/gi, (full, q1, q2, q3) => {
    const raw = q1 || q2 || q3 || '';
    const proxied = resolveForProxy(raw, baseUrl);
    return proxied ? `url("${proxied}")` : full;
  });

  out = out.replace(/@import\s+(?:"([^"]*)"|'([^']*)')/gi, (full, q1, q2) => {
    const raw = q1 || q2 || '';
    const proxied = resolveForProxy(raw, baseUrl);
    return proxied ? `@import "${proxied}"` : full;
  });

  return out;
}

function rewriteSrcset(srcset: string, baseUrl: string): string {
  return srcset
    .split(',')
    .map((part) => {
      const trimmed = part.trim();
      if (!trimmed) return trimmed;
      const spaceIdx = trimmed.search(/\s/);
      if (spaceIdx === -1) {
        return resolveForProxy(trimmed, baseUrl) || trimmed;
      }
      const urlPart = trimmed.slice(0, spaceIdx);
      const descPart = trimmed.slice(spaceIdx);
      const proxied = resolveForProxy(urlPart, baseUrl);
      return proxied ? `${proxied}${descPart}` : trimmed;
    })
    .join(', ');
}

function buildBridgeScript(finalUrl: string): string {
  const safeBase = JSON.stringify(finalUrl);
  return `<script data-pb-bridge="1">
(function(){
  var BASE_URL = ${safeBase};
  function toAbs(u) {
    try { return new URL(String(u), BASE_URL).href; } catch (e) { return null; }
  }
  function isSpecial(u) {
    var s = String(u || '').trim().toLowerCase();
    return !s || s.charAt(0) === '#' || s.indexOf('javascript:') === 0 || s.indexOf('data:') === 0 || s.indexOf('blob:') === 0 || s.indexOf('mailto:') === 0 || s.indexOf('tel:') === 0 || s.indexOf('about:') === 0;
  }
  function toProxy(u) {
    if (!u || isSpecial(u)) return u;
    var s = String(u).trim();
    if (s.indexOf('/api/proxy?') === 0) return s;
    try {
      var p = new URL(s, window.location.origin);
      if (p.origin === window.location.origin && p.pathname === '/api/proxy') return p.pathname + p.search;
    } catch (e) {}
    var abs = toAbs(s);
    if (!abs) return s;
    if (abs.indexOf('http://') !== 0 && abs.indexOf('https://') !== 0) return s;
    return '/api/proxy?url=' + encodeURIComponent(abs);
  }
  function unwrapProxy(u) {
    try {
      var p = new URL(String(u), window.location.origin);
      if (p.pathname === '/api/proxy' && p.searchParams.get('url')) {
        return p.searchParams.get('url');
      }
    } catch (e) {}
    return BASE_URL;
  }
  function notifyParent(urlOverride) {
    try {
      window.parent.postMessage({
        type: 'pb-proxy-state',
        url: urlOverride || BASE_URL,
        title: document.title || ''
      }, '*');
    } catch (e) {}
  }
  function createMemStorage() {
    var store = Object.create(null);
    return {
      getItem: function(k) { return Object.prototype.hasOwnProperty.call(store, String(k)) ? store[String(k)] : null; },
      setItem: function(k, v) { store[String(k)] = String(v); },
      removeItem: function(k) { delete store[String(k)]; },
      clear: function() { store = Object.create(null); },
      key: function(i) { var ks = Object.keys(store); return i >= 0 && i < ks.length ? ks[i] : null; },
      get length() { return Object.keys(store).length; }
    };
  }
  try {
    var testLs = window.localStorage;
    void testLs.length;
  } catch (e) {
    try {
      Object.defineProperty(window, 'localStorage', { value: createMemStorage(), configurable: true });
    } catch (e2) {}
  }
  try {
    var testSs = window.sessionStorage;
    void testSs.length;
  } catch (e) {
    try {
      Object.defineProperty(window, 'sessionStorage', { value: createMemStorage(), configurable: true });
    } catch (e2) {}
  }

  var origFetch = window.fetch;
  if (typeof origFetch === 'function') {
    window.fetch = function(input, init) {
      try {
        if (typeof input === 'string') {
          return origFetch.call(this, toProxy(input), init);
        }
        if (input && typeof input.url === 'string') {
          var nextUrl = toProxy(input.url);
          if (nextUrl !== input.url) {
            return origFetch.call(this, new Request(nextUrl, input), init);
          }
        }
      } catch (e) {}
      return origFetch.apply(this, arguments);
    };
  }

  if (window.XMLHttpRequest && window.XMLHttpRequest.prototype) {
    var origOpen = window.XMLHttpRequest.prototype.open;
    window.XMLHttpRequest.prototype.open = function(method, url) {
      var args = Array.prototype.slice.call(arguments);
      if (typeof url === 'string') {
        args[1] = toProxy(url);
      }
      return origOpen.apply(this, args);
    };
  }

  window.open = function(url) {
    if (url && !isSpecial(url)) {
      var abs = toAbs(url);
      if (abs) {
        try {
          window.parent.postMessage({ type: 'pb-proxy-open', url: abs }, '*');
        } catch (e) {}
      }
    }
    return null;
  };

  document.addEventListener('click', function(e) {
    var el = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (!el) return;
    var rawHref = el.getAttribute('href') || '';
    if (!rawHref || isSpecial(rawHref)) return;
    var realTarget = rawHref.indexOf('/api/proxy?') === 0 ? unwrapProxy(rawHref) : toAbs(rawHref);
    if (!realTarget) return;
    if (el.getAttribute('target') === '_blank') {
      e.preventDefault();
      try {
        window.parent.postMessage({ type: 'pb-proxy-open', url: realTarget }, '*');
      } catch (err) {}
      return;
    }
    var proxied = toProxy(realTarget);
    if (proxied && proxied !== rawHref) {
      el.setAttribute('href', proxied);
    }
    try {
      window.parent.postMessage({ type: 'pb-proxy-navigating', url: realTarget }, '*');
    } catch (err) {}
  }, true);

  document.addEventListener('submit', function(e) {
    var form = e.target;
    if (!form || form.tagName !== 'FORM') return;
    var method = (form.getAttribute('method') || 'GET').toUpperCase();
    var rawAction = form.getAttribute('action') || BASE_URL;
    var actionReal = rawAction.indexOf('/api/proxy?') === 0 ? unwrapProxy(rawAction) : toAbs(rawAction);
    if (!actionReal) return;
    if (method === 'GET') {
      e.preventDefault();
      try {
        var u = new URL(actionReal);
        var fd = new FormData(form);
        u.search = '';
        fd.forEach(function(val, key) {
          if (typeof val === 'string') u.searchParams.append(key, val);
        });
        window.parent.postMessage({ type: 'pb-proxy-navigating', url: u.href }, '*');
        window.location.href = '/api/proxy?url=' + encodeURIComponent(u.href);
      } catch (err) {}
    } else {
      form.setAttribute('action', '/api/proxy?url=' + encodeURIComponent(actionReal));
    }
  }, true);

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function() { notifyParent(); });
  } else {
    notifyParent();
  }
  window.addEventListener('load', function() { notifyParent(); });
  var titleEl = document.querySelector('title');
  if (titleEl && typeof MutationObserver === 'function') {
    new MutationObserver(function() { notifyParent(); }).observe(titleEl, { childList: true, subtree: true, characterData: true });
  }
})();
</script>`;
}

function rewriteHtmlDocument(html: string, finalUrl: string): string {
  let out = html;

  // Remove frame-blocking meta CSP / XFO and existing <base> tags so /api/proxy paths resolve cleanly
  out = out.replace(/<meta\b[^>]*http-equiv\s*=\s*(?:"(?:Content-Security-Policy|X-Frame-Options)"|'(?:Content-Security-Policy|X-Frame-Options)'|(?:Content-Security-Policy|X-Frame-Options))[^>]*>/gi, '');
  out = out.replace(/<base\b[^>]*>/gi, '');
  out = out.replace(/\sintegrity\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  out = out.replace(/\snonce\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');

  // Rewrite common URL attributes (skip data-pb-bridge or plain hash/special links)
  out = out.replace(
    /(\b(?:href|src|action|poster|formaction|data-src)\s*=\s*)(?:"([^"]*)"|'([^']*)')/gi,
    (full, prefix: string, dq: string | undefined, sq: string | undefined) => {
      const raw = dq !== undefined ? dq : sq ?? '';
      const proxied = resolveForProxy(raw, finalUrl);
      if (!proxied) return full;
      const quote = dq !== undefined ? '"' : "'";
      return `${prefix}${quote}${proxied}${quote}`;
    }
  );

  // Rewrite srcset
  out = out.replace(
    /(\bsrcset\s*=\s*)(?:"([^"]*)"|'([^']*)')/gi,
    (full, prefix: string, dq: string | undefined, sq: string | undefined) => {
      const raw = dq !== undefined ? dq : sq ?? '';
      const rewritten = rewriteSrcset(raw, finalUrl);
      const quote = dq !== undefined ? '"' : "'";
      return `${prefix}${quote}${rewritten}${quote}`;
    }
  );

  // Rewrite inline style="...url(...)..."
  out = out.replace(
    /(\bstyle\s*=\s*)(?:"([^"]*)"|'([^']*)')/gi,
    (_full, prefix: string, dq: string | undefined, sq: string | undefined) => {
      const raw = dq !== undefined ? dq : sq ?? '';
      const rewritten = rewriteCssText(raw, finalUrl);
      const quote = dq !== undefined ? '"' : "'";
      return `${prefix}${quote}${rewritten}${quote}`;
    }
  );

  // Rewrite <style>...</style> contents
  out = out.replace(/<style\b([^>]*)>([\s\S]*?)<\/style>/gi, (_full, attrs: string, css: string) => {
    return `<style${attrs}>${rewriteCssText(css, finalUrl)}</style>`;
  });

  const bridge = buildBridgeScript(finalUrl);
  if (/<head\b[^>]*>/i.test(out)) {
    out = out.replace(/<head\b([^>]*)>/i, `<head$1>${bridge}`);
  } else if (/<html\b[^>]*>/i.test(out)) {
    out = out.replace(/<html\b([^>]*)>/i, `<html$1><head>${bridge}</head>`);
  } else {
    out = `${bridge}${out}`;
  }

  return out;
}

function renderProxyErrorHtml(message: string, targetUrl: string): string {
  const esc = (s: string) =>
    s
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  const safeHref = /^https?:\/\//i.test(targetUrl) ? esc(targetUrl) : '#';
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Unable to load page</title>
<style>
  body { margin: 0; font-family: system-ui, -apple-system, sans-serif; background: #0a0a0a; color: #ededed; display: grid; place-items: center; min-height: 100vh; padding: 24px; }
  .card { max-width: 480px; width: 100%; background: #141414; border: 1px solid #262626; border-radius: 12px; padding: 24px; }
  h1 { margin: 0 0 8px; font-size: 18px; }
  p { margin: 0 0 16px; color: #a1a1a1; font-size: 13px; line-height: 1.5; word-break: break-word; }
  .actions { display: flex; gap: 10px; flex-wrap: wrap; }
  a, button { display: inline-flex; align-items: center; height: 34px; padding: 0 14px; border-radius: 8px; font-size: 13px; font-weight: 600; text-decoration: none; cursor: pointer; border: 1px solid #363636; background: #1f1f1f; color: #ededed; }
  a.primary { background: #3b82f6; border-color: #3b82f6; color: #fff; }
</style>
</head>
<body>
  <div class="card">
    <h1>Page could not be loaded here</h1>
    <p>${esc(message)}</p>
    <div class="actions">
      <a class="primary" href="${safeHref}" target="_blank" rel="noopener noreferrer">Open in External Tab</a>
      <button type="button" onclick="location.reload()">Try Again</button>
    </div>
  </div>
</body>
</html>`;
}

async function readResponseWithLimit(res: globalThis.Response, maxBytes: number): Promise<Buffer> {
  if (!res.body) return Buffer.alloc(0);
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        throw new Error('Response exceeded maximum allowed size.');
      }
      chunks.push(value);
    }
  }
  return Buffer.concat(chunks);
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.urlencoded({ extended: false, limit: '256kb' }));
  app.use(express.json({ limit: '256kb' }));

  // DuckDuckGo live autocomplete suggestions
  app.get('/api/suggest', async (req: Request, res: Response) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (!q || q.length > 200) {
      res.json({ suggestions: [] });
      return;
    }
    try {
      const upstream = await fetch(
        `https://duckduckgo.com/ac/?q=${encodeURIComponent(q)}&type=list`,
        {
          headers: { 'User-Agent': BROWSER_UA },
          signal: AbortSignal.timeout(3500),
        }
      );
      if (!upstream.ok) {
        res.json({ suggestions: [] });
        return;
      }
      const data = (await upstream.json()) as unknown;
      const list = Array.isArray(data) && Array.isArray(data[1]) ? data[1] : [];
      const suggestions = list.filter((s): s is string => typeof s === 'string').slice(0, 6);
      res.json({ suggestions });
    } catch {
      res.json({ suggestions: [] });
    }
  });

  // Real DuckDuckGo Web Search endpoint
  app.get('/api/search', async (req: Request, res: Response) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (!q) {
      res.status(400).json({ error: 'Missing query parameter.' });
      return;
    }
    if (q.length > 300) {
      res.status(400).json({ error: 'Query is too long.' });
      return;
    }

    const [ddgRes, instantAnswer] = await Promise.all([
      fetch(`https://lite.duckduckgo.com/lite/?q=${encodeURIComponent(q)}`, {
        headers: {
          'User-Agent': BROWSER_UA,
          'Accept-Language': 'en-US,en;q=0.9',
          Accept: 'text/html,application/xhtml+xml',
        },
        signal: AbortSignal.timeout(8000),
      })
        .then(async (r) => {
          if (!r.ok) return { ok: false as const, results: [] as SearchResultItem[] };
          const html = await r.text();
          return { ok: true as const, results: parseDdgLiteHtml(html) };
        })
        .catch(() => ({ ok: false as const, results: [] as SearchResultItem[] })),
      fetchDdgInstantAnswer(q),
    ]);

    if (ddgRes.ok && ddgRes.results.length > 0) {
      res.json({
        engine: 'DuckDuckGo',
        query: q,
        instantAnswer,
        results: ddgRes.results,
      });
      return;
    }

    // Fallback to Wikipedia search if DDG Lite returned empty/throttled
    const wikiResults = await fetchWikipediaFallback(q);
    res.json({
      engine: ddgRes.ok ? 'DuckDuckGo' : 'DuckDuckGo + Wikipedia',
      query: q,
      instantAnswer,
      results: wikiResults,
    });
  });

  // SSRF-hardened web proxy so websites load and work inside browser tabs
  app.all('/api/proxy', async (req: Request, res: Response) => {
    let rawUrl = typeof req.query.url === 'string' ? req.query.url : '';
    try {
      const maybeDdg = new URL(rawUrl);
      if (maybeDdg.hostname.endsWith('duckduckgo.com') && maybeDdg.pathname === '/l/') {
        const uddg = maybeDdg.searchParams.get('uddg');
        if (uddg) rawUrl = uddg;
      }
    } catch {
      // Ignore parse errors; validator below handles invalid URLs
    }
    const initialParsed = await validateAndResolveExternalUrl(rawUrl);
    if (!initialParsed) {
      res.status(400).type('html').send(renderProxyErrorHtml('The requested web address is invalid or restricted.', rawUrl));
      return;
    }

    let currentUrl = initialParsed;
    let method = req.method.toUpperCase() === 'POST' ? 'POST' : 'GET';
    let bodyPayload: string | undefined;

    if (method === 'POST' && req.body && typeof req.body === 'object') {
      const params = new URLSearchParams();
      for (const [k, v] of Object.entries(req.body as Record<string, unknown>)) {
        if (typeof v === 'string') params.append(k, v);
      }
      bodyPayload = params.toString();
    }

    try {
      let upstreamRes: globalThis.Response | null = null;

      for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
        const headers: Record<string, string> = {
          'User-Agent': BROWSER_UA,
          'Accept-Language': 'en-US,en;q=0.9',
          Accept:
            typeof req.headers.accept === 'string' && req.headers.accept
              ? req.headers.accept
              : 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        };
        if (method === 'POST' && bodyPayload !== undefined) {
          headers['Content-Type'] = 'application/x-www-form-urlencoded';
        }

        const attempt = await fetch(currentUrl.href, {
          method,
          headers,
          body: method === 'POST' ? bodyPayload : undefined,
          redirect: 'manual',
          signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
        });

        if (attempt.status >= 300 && attempt.status < 400) {
          const location = attempt.headers.get('location');
          if (!location) {
            upstreamRes = attempt;
            break;
          }
          const nextResolved = new URL(location, currentUrl.href).href;
          const validatedNext = await validateAndResolveExternalUrl(nextResolved);
          if (!validatedNext) {
            res
              .status(403)
              .type('html')
              .send(renderProxyErrorHtml('Redirect target is blocked for safety.', currentUrl.href));
            return;
          }
          currentUrl = validatedNext;
          if (attempt.status === 301 || attempt.status === 302 || attempt.status === 303) {
            method = 'GET';
            bodyPayload = undefined;
          }
          continue;
        }

        upstreamRes = attempt;
        break;
      }

      if (!upstreamRes) {
        res.status(502).type('html').send(renderProxyErrorHtml('Too many redirects.', initialParsed.href));
        return;
      }

      const contentType = (upstreamRes.headers.get('content-type') || 'application/octet-stream').toLowerCase();
      const buffer = await readResponseWithLimit(upstreamRes, MAX_PROXY_BYTES);

      // Strip framing restrictions; allow CORS for opaque-origin iframe subresources on this unauthenticated proxy
      res.status(upstreamRes.status);
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('X-Robots-Tag', 'noindex');
      res.setHeader('Referrer-Policy', 'no-referrer');

      if (contentType.includes('text/html') || contentType.includes('application/xhtml+xml')) {
        const html = buffer.toString('utf8');
        const rewritten = rewriteHtmlDocument(html, currentUrl.href);
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.send(rewritten);
        return;
      }

      if (contentType.includes('text/css')) {
        const css = buffer.toString('utf8');
        const rewrittenCss = rewriteCssText(css, currentUrl.href);
        res.setHeader('Content-Type', 'text/css; charset=utf-8');
        res.send(rewrittenCss);
        return;
      }

      res.setHeader('Content-Type', upstreamRes.headers.get('content-type') || 'application/octet-stream');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'public, max-age=300');
      res.send(buffer);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to fetch target website.';
      res.status(502).type('html').send(renderProxyErrorHtml(msg, currentUrl.href));
    }
  });

  if (!IS_PRODUCTION) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'mpa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir, { extensions: ['html'] }));
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
