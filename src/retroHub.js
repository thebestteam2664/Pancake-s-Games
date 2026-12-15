import { applyTabCloak } from './tabCloak.js';
import { initOverflowSliders, refreshOverflowSliders } from './overflowSliders.js';

applyTabCloak();

const EJS_DATA_BASE = 'https://z.gmsgroup.app/misc/emulator/emulatorjs/data/';

const GBA_GAMES = [
  {
    id: 'gba-pokemon-emerald',
    title: 'Pokemon Emerald',
    system: 'GBA',
    genre: 'RPG',
    url: 'https://z.gmsgroup.app/misc/emulator/pokemon/emerald/',
    thumbnail:
      'https://cdn.jsdelivr.net/gh/55gms/assets@e6dafba78d77deea9bf03d88e4d94efec394ef58/misc/emulator/pokemon/emerald/img.webp',
    romUrl:
      'https://cdn.jsdelivr.net/gh/55gms/assets@e6dafba78d77deea9bf03d88e4d94efec394ef58/misc/emulator/pokemon/emerald/pokemonemerald.gba',
    romFile: 'Pokemon_Emerald.gba',
    pack: 'core',
  },
  {
    id: 'gba-pokemon-firered',
    title: 'Pokemon Fire Red',
    system: 'GBA',
    genre: 'RPG',
    url: 'https://z.gmsgroup.app/misc/emulator/pokemon/red/',
    thumbnail:
      'https://cdn.jsdelivr.net/gh/55gms/assets@e6dafba78d77deea9bf03d88e4d94efec394ef58/misc/emulator/pokemon/red/pred.webp',
    romUrl:
      'https://cdn.jsdelivr.net/gh/55gms/assets@e6dafba78d77deea9bf03d88e4d94efec394ef58/misc/emulator/pokemon/red/pokemonred.gba',
    romFile: 'Pokemon_Fire_Red.gba',
    pack: 'core',
  },
  {
    id: 'gba-pokemon-ruby',
    title: 'Pokemon Ruby',
    system: 'GBA',
    genre: 'RPG',
    url: 'https://z.gmsgroup.app/misc/emulator/pokemon/ruby/',
    thumbnail:
      'https://cdn.jsdelivr.net/gh/55gms/assets@e6dafba78d77deea9bf03d88e4d94efec394ef58/misc/emulator/pokemon/ruby/pruby.webp',
    romUrl:
      'https://cdn.jsdelivr.net/gh/55gms/assets@e6dafba78d77deea9bf03d88e4d94efec394ef58/misc/emulator/pokemon/ruby/pokemonruby.gba',
    romFile: 'Pokemon_Ruby.gba',
    pack: 'core',
  },
  {
    id: 'gba-pokemon-sapphire',
    title: 'Pokemon Sapphire',
    system: 'GBA',
    genre: 'RPG',
    url: 'https://z.gmsgroup.app/misc/emulator/pokemon/sapphire/',
    thumbnail:
      'https://cdn.jsdelivr.net/gh/55gms/assets@e6dafba78d77deea9bf03d88e4d94efec394ef58/misc/emulator/pokemon/sapphire/psapphire.webp',
    romUrl:
      'https://cdn.jsdelivr.net/gh/55gms/assets@e6dafba78d77deea9bf03d88e4d94efec394ef58/misc/emulator/pokemon/sapphire/pokemonsapphire.gba',
    romFile: 'Pokemon_Sapphire.gba',
    pack: 'core',
  },
  {
    id: 'gba-pokemon-unbound',
    title: 'Pokemon Unbound',
    system: 'GBA',
    genre: 'ROM Hack',
    url: 'https://malick-dog.global.ssl.fastly.net/strongdog3/html/pokemon%20unbound/game/index.html',
    thumbnail: 'https://malick-dog.global.ssl.fastly.net/strongdog3/img/pokemon%20unbound.jpg',
    pack: 'core',
  },
  {
    id: 'gba-pokemon-flora-sky',
    title: 'Pokemon Flora Sky',
    system: 'GBA',
    genre: 'ROM Hack',
    url: 'https://z.gmsgroup.app/misc/emulator/pokemon/florasky',
    thumbnail:
      'https://cdn.jsdelivr.net/gh/55gms/assets@e6dafba78d77deea9bf03d88e4d94efec394ef58/misc/emulator/pokemon/florasky/florasky.webp',
    pack: 'core',
  },
  {
    id: 'gba-street-fighter-2',
    title: 'Super Street Fighter II Turbo',
    system: 'GBA',
    genre: 'Fighting',
    url: 'https://z.gmsgroup.app/misc/emulator/games/street/',
    thumbnail:
      'https://cdn.jsdelivr.net/gh/55gms/assets@e6dafba78d77deea9bf03d88e4d94efec394ef58/misc/emulator/games/street/sf2.webp',
    romUrl:
      'https://cdn.jsdelivr.net/gh/55gms/assets@e6dafba78d77deea9bf03d88e4d94efec394ef58/misc/emulator/games/street/super_street_fighter_2_turbo_revival.gba',
    romFile: 'Super_Street_Fighter_2_Turbo.gba',
    pack: 'core',
  },
  {
    id: 'gba-mortal-kombat',
    title: 'Mortal Kombat Advance',
    system: 'GBA',
    genre: 'Fighting',
    url: 'https://z.gmsgroup.app/misc/emulator/games/mortal/',
    thumbnail:
      'https://cdn.jsdelivr.net/gh/55gms/assets@e6dafba78d77deea9bf03d88e4d94efec394ef58/misc/emulator/games/mortal/mka.webp',
    romUrl:
      'https://cdn.jsdelivr.net/gh/55gms/assets@e6dafba78d77deea9bf03d88e4d94efec394ef58/misc/emulator/games/mortal/mortal_kombat.gba',
    romFile: 'Mortal_Kombat_Advance.gba',
    pack: 'core',
  },
  {
    id: 'gba-tetris-advance',
    title: 'Tetris Advance',
    system: 'GBA',
    genre: 'Puzzle',
    url: 'https://malick-dog.global.ssl.fastly.net/html/tetris%20advanced/game/index.html',
    thumbnail: 'https://z.gmsgroup.app/img/games/tetris.webp',
    pack: 'core',
  },
  {
    id: 'gba-street-fighter-3',
    title: 'Street Fighter Alpha 3',
    system: 'GBA',
    genre: 'Fighting',
    url: 'https://z.gmsgroup.app/misc/emulator/games/street/3/',
    thumbnail:
      'https://cdn.jsdelivr.net/gh/55gms/assets@e6dafba78d77deea9bf03d88e4d94efec394ef58/misc/emulator/games/street/3/sf3.webp',
    romUrl:
      'https://cdn.jsdelivr.net/gh/55gms/assets@e6dafba78d77deea9bf03d88e4d94efec394ef58/misc/emulator/games/street/3/super_street_fighter_3_alpha.gba',
    romFile: 'Street_Fighter_Alpha_3.gba',
    pack: 'fighters',
  },
  {
    id: 'gba-pokemon-chaos-black',
    title: 'Pokemon Chaos Black',
    system: 'GBA',
    genre: 'ROM Hack',
    url: 'https://z.gmsgroup.app/misc/emulator/pokemon/black/',
    thumbnail:
      'https://cdn.jsdelivr.net/gh/55gms/assets@e6dafba78d77deea9bf03d88e4d94efec394ef58/misc/emulator/pokemon/black/chaosblack.webp',
    romUrl:
      'https://cdn.jsdelivr.net/gh/55gms/assets@e6dafba78d77deea9bf03d88e4d94efec394ef58/misc/emulator/pokemon/black/gba.gba',
    romFile: 'Pokemon_Chaos_Black.gba',
    pack: 'hacks',
  },
  {
    id: 'gba-pokemon-ultra-violet',
    title: 'Pokemon Ultra Violet',
    system: 'GBA',
    genre: 'ROM Hack',
    url: 'https://z.gmsgroup.app/misc/emulator/pokemon/ultraviolent/',
    thumbnail:
      'https://cdn.jsdelivr.net/gh/55gms/assets@e6dafba78d77deea9bf03d88e4d94efec394ef58/misc/emulator/pokemon/ultraviolent/ultraviolent.webp',
    romUrl:
      'https://cdn.jsdelivr.net/gh/55gms/assets@e6dafba78d77deea9bf03d88e4d94efec394ef58/misc/emulator/pokemon/ultraviolent/gba.gba',
    romFile: 'Pokemon_Ultra_Violet.gba',
    pack: 'hacks',
  },
];

const EMULATOR_GAMES = [
  {
    id: 'emu-universal-loader',
    title: 'Universal ROM Loader (All Consoles)',
    system: 'Multi',
    genre: 'ROM Runner',
    url: 'https://z.gmsgroup.app/misc/emulator/emulatorjs/index.html',
    thumbnail:
      'https://cdn.jsdelivr.net/gh/55gms/assets@e6dafba78d77deea9bf03d88e4d94efec394ef58/misc/emulator/emulatorjs/logo.webp',
    pack: 'core',
  },
  {
    id: 'emu-sm64',
    title: 'Super Mario 64',
    system: 'N64',
    genre: '3D Platformer',
    url: 'https://z.gmsgroup.app/misc/sm64/',
    thumbnail:
      'https://cdn.jsdelivr.net/gh/55gms/assets@e6dafba78d77deea9bf03d88e4d94efec394ef58/misc/sm64/img.webp',
    pack: 'core',
  },
  {
    id: 'emu-smw',
    title: 'Super Mario World',
    system: 'SNES',
    genre: 'Platformer',
    url: 'https://malick-dog.global.ssl.fastly.net/strongdog3/html/super%20mario%20world/game/index.html',
    thumbnail: 'https://malick-dog.global.ssl.fastly.net/strongdog3/img/super%20mario%20world.jpg',
    pack: 'core',
  },
  {
    id: 'emu-smb',
    title: 'Super Mario Bros',
    system: 'NES',
    genre: 'Platformer',
    url: 'https://duckmath.app/db/html/super_mario_bros/index.html',
    thumbnail: 'https://cdn.jsdelivr.net/gh/mathlesson/mathlesson.github.io/super_mario_bros_old.webp',
    pack: 'core',
  },
  {
    id: 'emu-famidash',
    title: 'Famidash (NES)',
    system: 'NES',
    genre: 'Rhythm',
    url: 'https://db2.duckmath.org/2026/em/famidash/index.html',
    thumbnail: 'https://cdn.jsdelivr.net/gh/mathlesson/mathlesson.github.io/img3/famidash.webp',
    pack: 'core',
  },
  {
    id: 'emu-tomodachi',
    title: 'Tomodachi Collection',
    system: 'NDS',
    genre: 'Simulation',
    url: 'https://db2.duckmath.org/2026/em/tomodachi-collection/index.html',
    thumbnail:
      'https://cdn.jsdelivr.net/gh/mathlesson/mathlesson.github.io/img3/tomodachi-collection.webp',
    pack: 'core',
  },
  {
    id: 'emu-pokemon-crystal',
    title: 'Pokemon Crystal',
    system: 'GBC',
    genre: 'RPG',
    url: 'https://z.gmsgroup.app/misc/emulator/pokemon/crystal/',
    thumbnail:
      'https://cdn.jsdelivr.net/gh/55gms/assets@e6dafba78d77deea9bf03d88e4d94efec394ef58/misc/emulator/pokemon/crystal/crystal.webp',
    romUrl:
      'https://cdn.jsdelivr.net/gh/55gms/assets@e6dafba78d77deea9bf03d88e4d94efec394ef58/misc/emulator/pokemon/crystal/gbc.gbc',
    romFile: 'Pokemon_Crystal.gbc',
    pack: 'core',
  },
  {
    id: 'emu-pokemon-red',
    title: 'Pokemon Red',
    system: 'GB',
    genre: 'RPG',
    url: 'https://math-a2.b-cdn.net/2026/em/pokemon-red/index.html',
    thumbnail: 'https://cdn.jsdelivr.net/gh/mathlesson/mathlesson.github.io/img/pokemon-red.jpg',
    pack: 'core',
  },
  {
    id: 'emu-pokemon-emerald',
    title: 'Pokemon Emerald',
    system: 'GBA',
    genre: 'RPG',
    url: 'https://z.gmsgroup.app/misc/emulator/pokemon/emerald/',
    thumbnail:
      'https://cdn.jsdelivr.net/gh/55gms/assets@e6dafba78d77deea9bf03d88e4d94efec394ef58/misc/emulator/pokemon/emerald/img.webp',
    romUrl:
      'https://cdn.jsdelivr.net/gh/55gms/assets@e6dafba78d77deea9bf03d88e4d94efec394ef58/misc/emulator/pokemon/emerald/pokemonemerald.gba',
    romFile: 'Pokemon_Emerald.gba',
    pack: 'core',
  },
  {
    id: 'emu-flash-player',
    title: 'Flash (.swf) Player (Ruffle)',
    system: 'Flash',
    genre: 'SWF Runner',
    url: 'https://z.gmsgroup.app/misc/flash/index.html',
    thumbnail: 'https://z.gmsgroup.app/img/games/tetris.webp',
    pack: 'core',
  },
  {
    id: 'emu-street-fighter-2',
    title: 'Super Street Fighter II Turbo',
    system: 'GBA',
    genre: 'Fighting',
    url: 'https://z.gmsgroup.app/misc/emulator/games/street/',
    thumbnail:
      'https://cdn.jsdelivr.net/gh/55gms/assets@e6dafba78d77deea9bf03d88e4d94efec394ef58/misc/emulator/games/street/sf2.webp',
    romUrl:
      'https://cdn.jsdelivr.net/gh/55gms/assets@e6dafba78d77deea9bf03d88e4d94efec394ef58/misc/emulator/games/street/super_street_fighter_2_turbo_revival.gba',
    romFile: 'Super_Street_Fighter_2_Turbo.gba',
    pack: 'fighters',
  },
  {
    id: 'emu-mortal-kombat',
    title: 'Mortal Kombat Advance',
    system: 'GBA',
    genre: 'Fighting',
    url: 'https://z.gmsgroup.app/misc/emulator/games/mortal/',
    thumbnail:
      'https://cdn.jsdelivr.net/gh/55gms/assets@e6dafba78d77deea9bf03d88e4d94efec394ef58/misc/emulator/games/mortal/mka.webp',
    romUrl:
      'https://cdn.jsdelivr.net/gh/55gms/assets@e6dafba78d77deea9bf03d88e4d94efec394ef58/misc/emulator/games/mortal/mortal_kombat.gba',
    romFile: 'Mortal_Kombat_Advance.gba',
    pack: 'fighters',
  },
  {
    id: 'emu-pokemon-firered',
    title: 'Pokemon Fire Red',
    system: 'GBA',
    genre: 'RPG',
    url: 'https://z.gmsgroup.app/misc/emulator/pokemon/red/',
    thumbnail:
      'https://cdn.jsdelivr.net/gh/55gms/assets@e6dafba78d77deea9bf03d88e4d94efec394ef58/misc/emulator/pokemon/red/pred.webp',
    romUrl:
      'https://cdn.jsdelivr.net/gh/55gms/assets@e6dafba78d77deea9bf03d88e4d94efec394ef58/misc/emulator/pokemon/red/pokemonred.gba',
    romFile: 'Pokemon_Fire_Red.gba',
    pack: 'gba-classics',
  },
  {
    id: 'emu-pokemon-ruby',
    title: 'Pokemon Ruby',
    system: 'GBA',
    genre: 'RPG',
    url: 'https://z.gmsgroup.app/misc/emulator/pokemon/ruby/',
    thumbnail:
      'https://cdn.jsdelivr.net/gh/55gms/assets@e6dafba78d77deea9bf03d88e4d94efec394ef58/misc/emulator/pokemon/ruby/pruby.webp',
    romUrl:
      'https://cdn.jsdelivr.net/gh/55gms/assets@e6dafba78d77deea9bf03d88e4d94efec394ef58/misc/emulator/pokemon/ruby/pokemonruby.gba',
    romFile: 'Pokemon_Ruby.gba',
    pack: 'gba-classics',
  },
  {
    id: 'emu-pokemon-sapphire',
    title: 'Pokemon Sapphire',
    system: 'GBA',
    genre: 'RPG',
    url: 'https://z.gmsgroup.app/misc/emulator/pokemon/sapphire/',
    thumbnail:
      'https://cdn.jsdelivr.net/gh/55gms/assets@e6dafba78d77deea9bf03d88e4d94efec394ef58/misc/emulator/pokemon/sapphire/psapphire.webp',
    romUrl:
      'https://cdn.jsdelivr.net/gh/55gms/assets@e6dafba78d77deea9bf03d88e4d94efec394ef58/misc/emulator/pokemon/sapphire/pokemonsapphire.gba',
    romFile: 'Pokemon_Sapphire.gba',
    pack: 'gba-classics',
  },
];

const STANDALONE_EMULATORS = [
  {
    id: 'dl-emu-gba',
    name: 'GBA Emulator (mGBA)',
    core: 'gba',
    accept: '.gba,.zip,.7z',
    file: 'gba-emulator.html',
    summary: 'Standalone HTML launcher for .gba ROMs',
  },
  {
    id: 'dl-emu-snes',
    name: 'SNES Emulator (Snes9x)',
    core: 'snes',
    accept: '.sfc,.smc,.zip,.7z',
    file: 'snes-emulator.html',
    summary: 'Standalone HTML launcher for .sfc / .smc ROMs',
  },
  {
    id: 'dl-emu-nes',
    name: 'NES Emulator (FCEUmm)',
    core: 'nes',
    accept: '.nes,.fds,.zip,.7z',
    file: 'nes-emulator.html',
    summary: 'Standalone HTML launcher for .nes ROMs',
  },
  {
    id: 'dl-emu-n64',
    name: 'Nintendo 64 Emulator',
    core: 'n64',
    accept: '.n64,.z64,.v64,.zip,.7z',
    file: 'n64-emulator.html',
    summary: 'Standalone HTML launcher for .n64 / .z64 ROMs',
  },
  {
    id: 'dl-emu-nds',
    name: 'Nintendo DS (melonDS)',
    core: 'nds',
    accept: '.nds,.zip,.7z',
    file: 'nds-emulator.html',
    summary: 'Standalone HTML launcher for .nds ROMs',
  },
  {
    id: 'dl-emu-gb',
    name: 'Game Boy / Color (Gambatte)',
    core: 'gb',
    accept: '.gb,.gbc,.zip,.7z',
    file: 'gbc-emulator.html',
    summary: 'Standalone HTML launcher for .gb / .gbc ROMs',
  },
  {
    id: 'dl-emu-sega',
    name: 'Sega Genesis / Mega Drive',
    core: 'segaMD',
    accept: '.gen,.md,.bin,.smd,.zip,.7z',
    file: 'genesis-emulator.html',
    summary: 'Standalone HTML launcher for Sega Genesis ROMs',
  },
  {
    id: 'dl-emu-psx',
    name: 'PlayStation 1 (PCSX)',
    core: 'psx',
    accept: '.bin,.cue,.iso,.pbp,.chd',
    file: 'ps1-emulator.html',
    summary: 'Standalone HTML launcher for PS1 disc images',
  },
];

function buildStandaloneEmulatorHtml({ name, core, accept }) {
  const safeName = String(name || 'Retro Emulator').replace(/[<>&"]/g, '');
  const safeCore = String(core || 'gba').replace(/[^a-zA-Z0-9_-]/g, '');
  const safeAccept = String(accept || '.gba,.nes,.sfc,.smc,.n64,.z64,.gbc,.gb,.nds,.zip').replace(
    /[^a-zA-Z0-9.,_-]/g,
    '',
  );

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${safeName}</title>
<style>
  html, body { height: 100%; margin: 0; background: #020617; color: #f8fafc; font-family: system-ui, sans-serif; }
  .wrap { height: 100%; display: flex; align-items: center; justify-content: center; padding: 20px; box-sizing: border-box; }
  .drop { width: min(520px, 100%); border: 2px dashed #475569; border-radius: 16px; background: #0f172a; padding: 28px; text-align: center; }
  .drop h1 { margin: 0 0 8px; font-size: 20px; color: #fbbf24; }
  .drop p { margin: 0 0 18px; font-size: 13px; color: #94a3b8; }
  .btn { display: inline-block; padding: 10px 18px; border-radius: 10px; background: #fbbf24; color: #020617; font-weight: 700; cursor: pointer; border: 0; font-size: 14px; }
  #game { width: 100%; height: 100%; display: none; }
</style>
</head>
<body>
<div class="wrap" id="picker-wrap">
  <div class="drop" id="dropzone">
    <h1>${safeName}</h1>
    <p>Choose or drop a ROM file (${safeAccept}) to launch with EmulatorJS.</p>
    <label class="btn">
      Choose ROM File
      <input id="rom-input" type="file" accept="${safeAccept}" style="display:none" />
    </label>
  </div>
</div>
<div id="game"></div>
<script>
  const pathtodata = "${EJS_DATA_BASE}";
  const defaultCore = "${safeCore}";
  function bootRom(file) {
    if (!file) return;
    document.getElementById("picker-wrap").style.display = "none";
    const gameEl = document.getElementById("game");
    gameEl.style.display = "block";
    window.EJS_player = "#game";
    window.EJS_gameName = file.name.replace(/\\.[^.]+$/, "");
    window.EJS_biosUrl = "";
    window.EJS_gameUrl = URL.createObjectURL(file);
    window.EJS_core = defaultCore;
    window.EJS_pathtodata = pathtodata;
    window.EJS_startOnLoaded = true;
    const s = document.createElement("script");
    s.src = pathtodata + "loader.js";
    document.body.appendChild(s);
  }
  document.getElementById("rom-input").addEventListener("change", (e) => bootRom(e.target.files[0]));
  const dz = document.getElementById("dropzone");
  dz.addEventListener("dragover", (e) => { e.preventDefault(); });
  dz.addEventListener("drop", (e) => { e.preventDefault(); bootRom(e.dataTransfer.files[0]); });
</script>
</body>
</html>`;
}

function buildCustomRomSrcdoc({ fileUrl, gameName, core }) {
  const safeTitle = String(gameName || 'Custom ROM').replace(/[<>&"]/g, '');
  const safeCore = String(core || 'gba').replace(/[^a-zA-Z0-9_-]/g, '');
  const safeUrl = String(fileUrl || '').replace(/["<>]/g, '');

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${safeTitle}</title>
<style>
  html, body, #game { width: 100%; height: 100%; margin: 0; padding: 0; background: #020617; overflow: hidden; }
</style>
</head>
<body>
<div id="game"></div>
<script>
  window.EJS_player = "#game";
  window.EJS_gameName = ${JSON.stringify(safeTitle)};
  window.EJS_gameUrl = ${JSON.stringify(safeUrl)};
  window.EJS_core = ${JSON.stringify(safeCore)};
  window.EJS_pathtodata = "${EJS_DATA_BASE}";
  window.EJS_startOnLoaded = true;
</script>
<script src="${EJS_DATA_BASE}loader.js"></script>
</body>
</html>`;
}

function detectCoreFromFilename(filename, fallbackCore = 'gba') {
  const lower = String(filename || '').toLowerCase();
  if (lower.endsWith('.gba')) return 'gba';
  if (lower.endsWith('.gbc') || lower.endsWith('.gb')) return 'gb';
  if (lower.endsWith('.nes') || lower.endsWith('.fds')) return 'nes';
  if (lower.endsWith('.sfc') || lower.endsWith('.smc')) return 'snes';
  if (lower.endsWith('.n64') || lower.endsWith('.z64') || lower.endsWith('.v64')) return 'n64';
  if (lower.endsWith('.nds')) return 'nds';
  if (lower.endsWith('.gen') || lower.endsWith('.md') || lower.endsWith('.smd')) return 'segaMD';
  if (lower.endsWith('.bin') || lower.endsWith('.cue') || lower.endsWith('.iso') || lower.endsWith('.pbp')) {
    return 'psx';
  }
  return fallbackCore;
}

function triggerBlobDownload(filename, blobOrText, mimeType = 'application/octet-stream') {
  const blob =
    blobOrText instanceof Blob ? blobOrText : new Blob([blobOrText], { type: mimeType });
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objectUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
}

async function downloadRemoteFile(url, filename, btnEl) {
  if (!url) return;
  const originalText = btnEl ? btnEl.textContent : '';
  if (btnEl) {
    btnEl.disabled = true;
    btnEl.textContent = 'Downloading...';
  }
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const blob = await res.blob();
    triggerBlobDownload(filename, blob);
    if (btnEl) {
      btnEl.textContent = 'Downloaded!';
      setTimeout(() => {
        btnEl.disabled = false;
        btnEl.textContent = originalText;
      }, 1800);
    }
  } catch {
    const fallback = document.createElement('a');
    fallback.href = url;
    fallback.download = filename;
    fallback.target = '_blank';
    fallback.rel = 'noopener noreferrer';
    document.body.appendChild(fallback);
    fallback.click();
    fallback.remove();
    if (btnEl) {
      btnEl.disabled = false;
      btnEl.textContent = originalText;
    }
  }
}

export function initRetroHub({ mode }) {
  const isGba = mode === 'gba';
  const baseCatalog = isGba ? GBA_GAMES : EMULATOR_GAMES;
  const packsStorageKey = isGba ? 'pancakes_gba_packs_v1' : 'pancakes_emu_packs_v1';
  const favStorageKey = isGba ? 'pancakes_gba_favs_v1' : 'pancakes_emu_favs_v1';
  const recentStorageKey = isGba ? 'pancakes_gba_recent_v1' : 'pancakes_emu_recent_v1';
  const customStorageKey = isGba ? 'pancakes_gba_custom_v1' : 'pancakes_emu_custom_v1';

  const stageEl = document.getElementById('rh-stage');
  const frameEl = document.getElementById('rh-frame');
  const activeTitleEl = document.getElementById('rh-active-title');
  const activeBadgeEl = document.getElementById('rh-active-badge');
  const randomBtn = document.getElementById('rh-random-btn');
  const reloadBtn = document.getElementById('rh-reload-btn');
  const fullscreenBtn = document.getElementById('rh-fullscreen-btn');
  const favFilterBtn = document.getElementById('rh-fav-filter-btn');
  const recentBarEl = document.getElementById('rh-recent-bar');
  const recentListEl = document.getElementById('rh-recent-list');
  const gridEl = document.getElementById('rh-games-grid');
  const filterTabsEl = document.getElementById('rh-system-tabs');
  const searchEl = document.getElementById('rh-search-input');
  const romInputEl = document.getElementById('rh-rom-input');
  const romCoreEl = document.getElementById('rh-rom-core');
  const romStatusEl = document.getElementById('rh-rom-status');
  const customFormEl = document.getElementById('rh-custom-url-form');
  const customTitleEl = document.getElementById('rh-custom-title');
  const customSystemEl = document.getElementById('rh-custom-system');
  const customUrlEl = document.getElementById('rh-custom-url');
  const customMsgEl = document.getElementById('rh-custom-msg');
  const downloadRomsEl = document.getElementById('rh-download-roms');
  const downloadEmusEl = document.getElementById('rh-download-emus');
  const packsContainerEl = document.getElementById('rh-packs-list');

  let activeSystem = 'All';
  let showFavoritesOnly = false;
  let activeItem = baseCatalog[0];
  let activeCustomBlobUrl = '';
  let activeCustomMeta = null;

  let unlockedPacks = new Set(['core']);
  try {
    const saved = JSON.parse(localStorage.getItem(packsStorageKey) || '["core"]');
    if (Array.isArray(saved)) {
      saved.forEach((p) => unlockedPacks.add(p));
    }
  } catch {
    unlockedPacks = new Set(['core']);
  }

  let favoriteIds = new Set();
  try {
    const savedFavs = JSON.parse(localStorage.getItem(favStorageKey) || '[]');
    if (Array.isArray(savedFavs)) {
      favoriteIds = new Set(savedFavs.filter((id) => typeof id === 'string'));
    }
  } catch {
    favoriteIds = new Set();
  }

  let recentIds = [];
  try {
    const savedRecents = JSON.parse(localStorage.getItem(recentStorageKey) || '[]');
    if (Array.isArray(savedRecents)) {
      recentIds = savedRecents.filter((id) => typeof id === 'string').slice(0, 5);
    }
  } catch {
    recentIds = [];
  }

  let customGames = [];
  try {
    const savedCustom = JSON.parse(localStorage.getItem(customStorageKey) || '[]');
    if (Array.isArray(savedCustom)) {
      customGames = savedCustom.filter(
        (g) =>
          g &&
          typeof g.id === 'string' &&
          typeof g.title === 'string' &&
          typeof g.url === 'string' &&
          !/github\.io|github\.com|githubusercontent|gba\.cluster\.ws/i.test(g.url),
      );
    }
  } catch {
    customGames = [];
  }

  function getCatalog() {
    return [...customGames, ...baseCatalog];
  }

  function saveUnlockedPacks() {
    try {
      localStorage.setItem(packsStorageKey, JSON.stringify([...unlockedPacks]));
    } catch {
      // Ignore quota failures
    }
  }

  function saveFavorites() {
    try {
      localStorage.setItem(favStorageKey, JSON.stringify([...favoriteIds]));
    } catch {
      // Ignore quota failures
    }
  }

  function saveRecents() {
    try {
      localStorage.setItem(recentStorageKey, JSON.stringify(recentIds));
    } catch {
      // Ignore quota failures
    }
  }

  function saveCustomGames() {
    try {
      localStorage.setItem(customStorageKey, JSON.stringify(customGames));
    } catch {
      // Ignore quota failures
    }
  }

  function focusGameFrame() {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    if (!frameEl) return;
    try {
      frameEl.focus();
    } catch {
      // Ignore cross-origin focus restrictions
    }
  }

  function renderRecentBar() {
    if (!recentBarEl || !recentListEl) return;
    const allById = new Map(getCatalog().map((g) => [g.id, g]));
    const items = recentIds.map((id) => allById.get(id)).filter(Boolean);
    recentListEl.innerHTML = '';
    if (!items.length) {
      recentBarEl.hidden = true;
      return;
    }
    recentBarEl.hidden = false;
    items.forEach((item) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      const isActive = activeItem && activeItem.id === item.id;
      btn.className = `pb-chip-btn${isActive ? ' is-active' : ''}`;
      btn.textContent = item.title;
      btn.addEventListener('click', () => launchUrlItem(item, false));
      recentListEl.appendChild(btn);
    });
    refreshOverflowSliders();
  }

  function recordRecentItem(item) {
    if (!item || !item.id) return;
    recentIds = [item.id, ...recentIds.filter((id) => id !== item.id)].slice(0, 5);
    saveRecents();
    renderRecentBar();
  }

  function launchUrlItem(item, shouldScroll = false, trackRecent = true) {
    if (!item || !frameEl) return;
    if (activeCustomBlobUrl) {
      URL.revokeObjectURL(activeCustomBlobUrl);
      activeCustomBlobUrl = '';
      activeCustomMeta = null;
    }
    activeItem = item;
    frameEl.removeAttribute('srcdoc');
    frameEl.src = item.url;
    frameEl.title = item.title;
    if (activeTitleEl) activeTitleEl.textContent = item.title;
    if (activeBadgeEl) activeBadgeEl.textContent = item.system;
    if (trackRecent) {
      recordRecentItem(item);
    } else {
      renderRecentBar();
    }
    renderGrid();
    focusGameFrame();
    if (shouldScroll && stageEl) {
      stageEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function launchCustomRomFile(file) {
    if (!file || !frameEl) return;
    if (activeCustomBlobUrl) {
      URL.revokeObjectURL(activeCustomBlobUrl);
    }
    const chosenCore = romCoreEl ? romCoreEl.value : isGba ? 'gba' : 'auto';
    const resolvedCore =
      chosenCore === 'auto' ? detectCoreFromFilename(file.name, 'gba') : chosenCore;
    const gameName = file.name.replace(/\.[^.]+$/, '');
    activeCustomBlobUrl = URL.createObjectURL(file);
    activeCustomMeta = { fileUrl: activeCustomBlobUrl, gameName, core: resolvedCore };
    activeItem = null;

    frameEl.removeAttribute('src');
    frameEl.srcdoc = buildCustomRomSrcdoc(activeCustomMeta);
    frameEl.title = gameName;
    if (activeTitleEl) activeTitleEl.textContent = `${gameName} (Custom ROM)`;
    if (activeBadgeEl) activeBadgeEl.textContent = resolvedCore.toUpperCase();
    if (romStatusEl) {
      romStatusEl.textContent = `Loaded ${file.name} (${resolvedCore.toUpperCase()} core)`;
    }
    renderRecentBar();
    renderGrid();
    focusGameFrame();
    if (stageEl) {
      stageEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function getVisibleCatalog() {
    const query = (searchEl ? searchEl.value : '').trim().toLowerCase();
    const list = getCatalog().filter((item) => {
      if (item.pack && !unlockedPacks.has(item.pack)) return false;
      if (showFavoritesOnly && !favoriteIds.has(item.id)) return false;
      if (activeSystem !== 'All' && item.system !== activeSystem) return false;
      if (!query) return true;
      return `${item.title} ${item.system} ${item.genre}`.toLowerCase().includes(query);
    });
    return list.sort((a, b) => Number(favoriteIds.has(b.id)) - Number(favoriteIds.has(a.id)));
  }

  function renderGrid() {
    if (!gridEl) return;
    const list = getVisibleCatalog();
    gridEl.innerHTML = '';

    if (!list.length) {
      const empty = document.createElement('p');
      empty.className = 'rh-empty';
      empty.textContent = showFavoritesOnly
        ? 'No favorite retro games pinned yet. Click ★ on any game card to pin it here.'
        : 'No preloaded games match your search right now.';
      gridEl.appendChild(empty);
      return;
    }

    list.forEach((item) => {
      const wrap = document.createElement('div');
      wrap.className = 'rh-card-wrap';

      const card = document.createElement('button');
      card.type = 'button';
      const isActive = activeItem && activeItem.id === item.id;
      const isFav = favoriteIds.has(item.id);
      card.className = `rh-card${isActive ? ' is-active' : ''}`;
      card.innerHTML = `
        <div class="rh-card-thumb-wrap">
          <img src="${item.thumbnail}" alt="${item.title}" class="rh-card-thumb" loading="lazy" />
          <span class="rh-system-tag">${item.system}</span>
        </div>
        <div class="rh-card-body">
          <div class="rh-card-title">${item.title}</div>
          <div class="rh-card-meta">${item.genre} · ${isActive ? 'Playing' : 'Play Now'}</div>
        </div>
      `;
      const thumbImg = card.querySelector('.rh-card-thumb');
      if (thumbImg) {
        thumbImg.addEventListener('error', () => {
          thumbImg.src = './pwa-192x192.png';
        }, { once: true });
      }
      card.addEventListener('click', () => launchUrlItem(item, true));

      const favBtn = document.createElement('button');
      favBtn.type = 'button';
      favBtn.className = `rh-fav-btn${isFav ? ' is-fav' : ''}`;
      favBtn.title = isFav ? 'Remove from favorites' : 'Pin to favorites';
      favBtn.setAttribute('aria-pressed', isFav ? 'true' : 'false');
      favBtn.textContent = isFav ? '★' : '☆';
      favBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (favoriteIds.has(item.id)) {
          favoriteIds.delete(item.id);
        } else {
          favoriteIds.add(item.id);
        }
        saveFavorites();
        renderGrid();
      });

      wrap.appendChild(card);
      wrap.appendChild(favBtn);
      gridEl.appendChild(wrap);
    });
  }

  function renderDownloads() {
    if (downloadRomsEl) {
      const downloadableRoms = (isGba ? GBA_GAMES : [...EMULATOR_GAMES, ...GBA_GAMES]).filter(
        (item, idx, arr) =>
          item.romUrl &&
          item.romFile &&
          arr.findIndex((other) => other.romFile === item.romFile) === idx,
      );
      downloadRomsEl.innerHTML = '';
      downloadableRoms.forEach((item) => {
        const row = document.createElement('div');
        row.className = 'rh-dl-row';
        row.innerHTML = `
          <div class="rh-dl-info">
            <span class="rh-dl-name">${item.title}</span>
            <span class="rh-dl-sub">${item.system} ROM (${item.romFile})</span>
          </div>
        `;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pb-chip-btn rh-dl-btn';
        btn.textContent = 'Download ROM';
        btn.addEventListener('click', () => downloadRemoteFile(item.romUrl, item.romFile, btn));
        row.appendChild(btn);
        downloadRomsEl.appendChild(row);
      });
    }

    if (downloadEmusEl) {
      const emus = isGba
        ? STANDALONE_EMULATORS.filter((e) => e.core === 'gba' || e.core === 'gb')
        : STANDALONE_EMULATORS;
      downloadEmusEl.innerHTML = '';
      emus.forEach((emu) => {
        const row = document.createElement('div');
        row.className = 'rh-dl-row';
        row.innerHTML = `
          <div class="rh-dl-info">
            <span class="rh-dl-name">${emu.name}</span>
            <span class="rh-dl-sub">${emu.summary}</span>
          </div>
        `;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pb-chip-btn rh-dl-btn';
        btn.textContent = 'Download (.html)';
        btn.addEventListener('click', () => {
          const html = buildStandaloneEmulatorHtml(emu);
          triggerBlobDownload(emu.file, html, 'text/html;charset=utf-8');
          btn.textContent = 'Downloaded!';
          setTimeout(() => {
            btn.textContent = 'Download (.html)';
          }, 1600);
        });
        row.appendChild(btn);
        downloadEmusEl.appendChild(row);
      });
    }

    if (packsContainerEl) {
      const packs = isGba
        ? [
            {
              id: 'fighters',
              title: 'GBA Arcade & Fighting Pack',
              summary: 'Adds Street Fighter Alpha 3 to preloaded GBA games',
            },
            {
              id: 'hacks',
              title: 'GBA Pokemon ROM Hacks Pack',
              summary: 'Adds Pokemon Chaos Black & Ultra Violet to preloaded GBA games',
            },
          ]
        : [
            {
              id: 'fighters',
              title: 'GBA Fighting Classics Pack',
              summary: 'Adds Super Street Fighter II Turbo & Mortal Kombat Advance',
            },
            {
              id: 'gba-classics',
              title: 'GBA Hoenn & Kanto Pack',
              summary: 'Adds Pokemon Fire Red, Ruby & Sapphire to the preloaded grid',
            },
          ];

      packsContainerEl.innerHTML = '';
      packs.forEach((pack) => {
        const installed = unlockedPacks.has(pack.id);
        const row = document.createElement('div');
        row.className = 'rh-dl-row';
        row.innerHTML = `
          <div class="rh-dl-info">
            <span class="rh-dl-name">${pack.title}</span>
            <span class="rh-dl-sub">${pack.summary}</span>
          </div>
        `;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `pb-chip-btn ${installed ? 'is-installed' : 'rh-dl-btn'}`;
        btn.textContent = installed ? 'Added to Library' : '+ Add to Library';
        btn.disabled = installed;
        btn.addEventListener('click', () => {
          unlockedPacks.add(pack.id);
          saveUnlockedPacks();
          renderGrid();
          renderDownloads();
        });
        row.appendChild(btn);
        packsContainerEl.appendChild(row);
      });
    }
  }

  if (filterTabsEl) {
    filterTabsEl.querySelectorAll('.pb-mode-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeSystem = btn.dataset.system || 'All';
        filterTabsEl.querySelectorAll('.pb-mode-btn').forEach((b) => {
          const on = b === btn;
          b.classList.toggle('is-active', on);
          b.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        renderGrid();
      });
    });
  }

  if (favFilterBtn) {
    favFilterBtn.addEventListener('click', () => {
      showFavoritesOnly = !showFavoritesOnly;
      favFilterBtn.classList.toggle('is-active', showFavoritesOnly);
      favFilterBtn.setAttribute('aria-pressed', showFavoritesOnly ? 'true' : 'false');
      renderGrid();
    });
  }

  if (searchEl) {
    searchEl.addEventListener('input', renderGrid);
  }

  if (romInputEl) {
    romInputEl.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (file) launchCustomRomFile(file);
    });
  }

  if (customFormEl && customTitleEl && customUrlEl) {
    customFormEl.addEventListener('submit', (e) => {
      e.preventDefault();
      const title = customTitleEl.value.trim();
      const rawUrl = customUrlEl.value.trim();
      if (!title || !rawUrl) return;
      if (/github\.io|github\.com|githubusercontent|gba\.cluster\.ws/i.test(rawUrl)) {
        if (customMsgEl) customMsgEl.textContent = 'GitHub and gba.cluster.ws links are blocked here.';
        return;
      }
      let parsedUrl;
      try {
        parsedUrl = new URL(rawUrl);
        if (parsedUrl.protocol !== 'https:' && parsedUrl.protocol !== 'http:') {
          throw new Error('Invalid protocol');
        }
      } catch {
        if (customMsgEl) customMsgEl.textContent = 'Enter a valid http/https game URL.';
        return;
      }

      const sys = customSystemEl ? customSystemEl.value : isGba ? 'GBA' : 'Multi';
      const entry = {
        id: `custom-${Date.now()}`,
        title,
        system: sys,
        genre: 'Custom Link',
        url: parsedUrl.toString(),
        thumbnail: 'https://z.gmsgroup.app/img/games/tetris.webp',
        pack: 'core',
      };
      customGames.unshift(entry);
      saveCustomGames();
      customTitleEl.value = '';
      customUrlEl.value = '';
      if (customMsgEl) customMsgEl.textContent = `Added "${title}"!`;
      launchUrlItem(entry, true);
    });
  }

  if (randomBtn) {
    randomBtn.addEventListener('click', () => {
      randomBtn.blur();
      const unlocked = getCatalog().filter(
        (item) => (!item.pack || unlockedPacks.has(item.pack)) && (!activeItem || item.id !== activeItem.id),
      );
      if (!unlocked.length) return;
      const pick = unlocked[Math.floor(Math.random() * unlocked.length)];
      launchUrlItem(pick, false);
    });
  }

  if (frameEl) {
    frameEl.addEventListener('load', () => {
      focusGameFrame();
    });
  }

  if (reloadBtn && frameEl) {
    reloadBtn.addEventListener('click', () => {
      reloadBtn.blur();
      if (activeCustomMeta) {
        frameEl.srcdoc = '';
        requestAnimationFrame(() => {
          frameEl.srcdoc = buildCustomRomSrcdoc(activeCustomMeta);
          focusGameFrame();
        });
      } else if (activeItem) {
        const current = activeItem.url;
        frameEl.src = 'about:blank';
        requestAnimationFrame(() => {
          frameEl.src = current;
          focusGameFrame();
        });
      }
    });
  }

  if (fullscreenBtn && (frameEl || stageEl)) {
    fullscreenBtn.addEventListener('click', async () => {
      fullscreenBtn.blur();
      try {
        if (document.fullscreenElement || document.webkitFullscreenElement) {
          if (document.exitFullscreen) {
            await document.exitFullscreen();
          } else if (document.webkitExitFullscreen) {
            document.webkitExitFullscreen();
          }
          return;
        }
        const target = frameEl || stageEl;
        const req =
          target.requestFullscreen ||
          target.webkitRequestFullscreen ||
          target.mozRequestFullScreen ||
          target.msRequestFullscreen;
        if (typeof req === 'function') {
          await req.call(target);
        } else if (stageEl && stageEl.requestFullscreen) {
          await stageEl.requestFullscreen();
        }
        setTimeout(focusGameFrame, 60);
      } catch {
        // Ignore fullscreen rejections
      }
    });
    const onFsChange = () => {
      const isFs = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
      fullscreenBtn.textContent = isFs ? 'Exit Fullscreen' : 'Fullscreen';
      if (isFs) {
        setTimeout(focusGameFrame, 50);
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    document.addEventListener('webkitfullscreenchange', onFsChange);
  }

  initOverflowSliders();
  renderDownloads();
  launchUrlItem(baseCatalog[0], false, false);
  refreshOverflowSliders();
}

