import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  onAuthStateChanged,
} from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  query,
  where,
  limit,
  onSnapshot,
  writeBatch,
  serverTimestamp,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const FIRESTORE_DATABASE_ID =
  firebaseConfig.firestoreDatabaseId || 'ai-studio-pancakessgames-855ed1a0-ed3c-474e-a0bc-b9047ba8e394';

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
let dbInstance;
try {
  dbInstance = initializeFirestore(
    app,
    {
      experimentalForceLongPolling: true,
      ignoreUndefinedProperties: true,
    },
    FIRESTORE_DATABASE_ID
  );
} catch {
  dbInstance = getFirestore(app, FIRESTORE_DATABASE_ID);
}
export const db = dbInstance;
export const auth = getAuth(app);

const INTERNAL_EMAIL_DOMAIN = 'users.pancakes-games.app';
export const OWNER_USERNAME_LOWER = 'thegghampter';
export const ADMIN_MATTHEW_USERNAME_LOWER = 'matthew';

// Validation constants synchronized verbatim with firebase-blueprint.json & firestore.rules
export const USERNAME_REGEX = /^[a-zA-Z0-9_.-]+$/;
export const ID_REGEX = /^[a-zA-Z0-9_-]+$/;
export const PIN_REGEX = /^\d{4,8}$/;
export const MIN_USERNAME_LEN = 3;
export const MAX_USERNAME_LEN = 24;
export const MIN_FIRST_NAME_LEN = 2;
export const MAX_FIRST_NAME_LEN = 24;
export const MAX_PHOTO_DATA_URL_LEN = 200000;
export const MAX_SPOTLIGHTS = 20;
export const MIN_PASSWORD_LEN = 6;
export const MAX_PASSWORD_LEN = 128;
export const MAX_FAVORITES = 1000;
export const MAX_NOTE_LEN = 2000;
export const MAX_STORAGE_KEY_LEN = 256;
export const MAX_STORAGE_VAL_LEN = 100000;
export const MIN_SUGGESTION_TITLE_LEN = 2;
export const MAX_SUGGESTION_TITLE_LEN = 100;
export const MAX_SUGGESTION_URL_LEN = 300;
export const MAX_SUGGESTION_NOTES_LEN = 500;
export const MAX_DELETION_REASON_LEN = 500;
export const MAX_MODERATION_REASON_LEN = 300;
export const MAX_ANNOUNCEMENT_TITLE_LEN = 100;
export const MAX_ANNOUNCEMENT_MSG_LEN = 300;
export const MAX_FEATURED_TAGLINE_LEN = 80;
export const MAX_MAINTENANCE_MSG_LEN = 300;
export const MAX_DISABLED_GAMES = 200;
export const MAX_STAFF_REPLY_LEN = 300;
export const MAX_LOG_DETAILS_LEN = 300;
export const MAX_STAFF_MSG_LEN = 500;

export const OperationType = Object.freeze({
  CREATE: 'create',
  UPDATE: 'update',
  DELETE: 'delete',
  LIST: 'list',
  GET: 'get',
  WRITE: 'write',
});

export function handleFirestoreError(error, operationType, path) {
  const user = auth.currentUser;
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: user ? user.uid : null,
      email: user ? user.email : null,
      emailVerified: user ? user.emailVerified : null,
      isAnonymous: user ? user.isAnonymous : null,
      tenantId: user ? user.tenantId : null,
      providerInfo:
        user && Array.isArray(user.providerData)
          ? user.providerData.map((provider) => ({
              providerId: provider.providerId || null,
              email: provider.email || null,
            }))
          : [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return;
  }
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
if (typeof window !== 'undefined') {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    window.addEventListener(
      'online',
      () => {
        testConnection();
      },
      { once: true }
    );
  } else {
    testConnection();
  }
}

const FIRST_NAME_CHARS_REGEX = /^[\p{L}]+(?:[ '-][\p{L}]+)*$/u;
const PHOTO_DATA_URL_REGEX = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const BLOCKED_FAKE_NAMES = new Set([
  'test',
  'testing',
  'fake',
  'fakename',
  'name',
  'firstname',
  'yourname',
  'none',
  'null',
  'nan',
  'na',
  'unknown',
  'anon',
  'anonymous',
  'user',
  'username',
  'player',
  'guest',
  'admin',
  'owner',
  'staff',
  'mod',
  'moderator',
  'bot',
  'nobody',
  'someone',
  'noone',
  'idk',
  'idfk',
  'gibberish',
  'example',
  'sample',
  'demo',
  'spam',
  'temp',
  'default',
  'haha',
  'hahaha',
  'lol',
  'lmao',
  'lmfao',
  'bruh',
]);
const KEYBOARD_MASH_SEQS = [
  'qwerty',
  'qwertz',
  'azerty',
  'asdf',
  'zxcv',
  'hjkl',
  'uiop',
  'mnbv',
  'poiu',
  'lkj',
  'sdfg',
  'dfgh',
  'fghj',
  'xcvb',
  'bnm',
  'qaz',
  'wsx',
  'edc',
  'rfv',
  'tgb',
  'yhn',
  'ujm',
];

function formatFirstNameCase(cleaned) {
  if (cleaned === cleaned.toLowerCase() || cleaned === cleaned.toUpperCase()) {
    return cleaned.replace(/(^|[ '-])([\p{L}])/gu, (_m, sep, ch) => `${sep}${ch.toUpperCase()}`);
  }
  return cleaned;
}

export function validateFirstName(rawName) {
  const collapsed =
    typeof rawName === 'string' ? rawName.trim().replace(/\s+/g, ' ') : '';

  if (collapsed.length < MIN_FIRST_NAME_LEN || collapsed.length > MAX_FIRST_NAME_LEN) {
    return {
      ok: false,
      firstName: collapsed,
      error: `Please enter your real first name (${MIN_FIRST_NAME_LEN}–${MAX_FIRST_NAME_LEN} letters).`,
    };
  }

  if (!FIRST_NAME_CHARS_REGEX.test(collapsed)) {
    return {
      ok: false,
      firstName: collapsed,
      error: 'Please enter a real first name using letters only (no numbers or symbols).',
    };
  }

  const asciiLower = collapsed
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  const words = asciiLower.split(/[\s'-]+/).filter(Boolean);
  if (words.length === 0 || words[0].length < 2) {
    return {
      ok: false,
      firstName: collapsed,
      error: 'Please enter your full first name, not just a single letter.',
    };
  }

  const lettersOnly = asciiLower.replace(/[^a-z]/g, '');
  if (lettersOnly.length > 0) {
    if (/(.)\1{2,}/.test(lettersOnly)) {
      return {
        ok: false,
        firstName: collapsed,
        error: 'That does not look like a real first name. Please enter your actual first name.',
      };
    }

    if (!/[aeiouy]/.test(lettersOnly) || (lettersOnly.length >= 4 && !/[aeiou]/.test(lettersOnly))) {
      return {
        ok: false,
        firstName: collapsed,
        error: 'That does not look like a real first name. Please enter your actual first name.',
      };
    }

    if (/[bcdfghjklmnpqrstvwxz]{5,}/.test(lettersOnly)) {
      return {
        ok: false,
        firstName: collapsed,
        error: 'That does not look like a real first name. Please enter your actual first name.',
      };
    }

    if (lettersOnly.length >= 5 && new Set(lettersOnly).size <= 2) {
      return {
        ok: false,
        firstName: collapsed,
        error: 'That does not look like a real first name. Please enter your actual first name.',
      };
    }

    if (
      /^(.{1,3})\1{2,}$/.test(lettersOnly) ||
      (lettersOnly.length >= 6 && /^(.{2,3})\1+$/.test(lettersOnly))
    ) {
      return {
        ok: false,
        firstName: collapsed,
        error: 'That does not look like a real first name. Please enter your actual first name.',
      };
    }

    if (
      BLOCKED_FAKE_NAMES.has(lettersOnly) ||
      words.some((w) => BLOCKED_FAKE_NAMES.has(w)) ||
      KEYBOARD_MASH_SEQS.some((seq) => lettersOnly.includes(seq))
    ) {
      return {
        ok: false,
        firstName: collapsed,
        error: 'Please enter your real first name — placeholder or random names are not allowed.',
      };
    }
  }

  return { ok: true, firstName: formatFirstNameCase(collapsed), error: null };
}

export function validateUsername(rawUsername) {
  const username = typeof rawUsername === 'string' ? rawUsername.trim() : '';
  if (username.length < MIN_USERNAME_LEN || username.length > MAX_USERNAME_LEN) {
    return {
      ok: false,
      username,
      error: `Username must be between ${MIN_USERNAME_LEN} and ${MAX_USERNAME_LEN} characters.`,
    };
  }
  if (!USERNAME_REGEX.test(username)) {
    return {
      ok: false,
      username,
      error: 'Username can only use letters, numbers, underscores (_), hyphens (-), and periods (.).',
    };
  }
  return { ok: true, username, usernameLower: username.toLowerCase(), error: null };
}

export function validatePassword(rawPassword) {
  const password = typeof rawPassword === 'string' ? rawPassword : '';
  if (password.length < MIN_PASSWORD_LEN) {
    return {
      ok: false,
      password,
      error: `Password must be at least ${MIN_PASSWORD_LEN} characters long.`,
    };
  }
  if (password.length > MAX_PASSWORD_LEN) {
    return {
      ok: false,
      password,
      error: `Password must be ${MAX_PASSWORD_LEN} characters or fewer.`,
    };
  }
  return { ok: true, password, error: null };
}

function usernameToInternalEmail(usernameLower) {
  let hex = '';
  for (let i = 0; i < usernameLower.length; i += 1) {
    hex += usernameLower.charCodeAt(i).toString(16).padStart(2, '0');
  }
  return `u_${hex}@${INTERNAL_EMAIL_DOMAIN}`;
}

export function getDisplayUsername(user, profile = null) {
  if (profile && typeof profile.username === 'string' && profile.username.trim()) {
    return profile.username.trim();
  }
  if (user && typeof user.displayName === 'string' && user.displayName.trim()) {
    return user.displayName.trim();
  }
  if (user && typeof user.email === 'string' && user.email.includes('@')) {
    const localPart = user.email.split('@')[0];
    if (localPart.startsWith('u_')) {
      const hex = localPart.slice(2);
      if (/^[0-9a-f]+$/.test(hex) && hex.length % 2 === 0) {
        let decoded = '';
        for (let i = 0; i < hex.length; i += 2) {
          decoded += String.fromCharCode(parseInt(hex.slice(i, i + 2), 16));
        }
        if (decoded) return decoded;
      }
    }
    return localPart;
  }
  return 'Player';
}

export function mapAuthErrorMessage(error) {
  const code = error && typeof error === 'object' && 'code' in error ? String(error.code) : '';
  switch (code) {
    case 'auth/email-already-in-use':
      return 'That username is already taken. Try signing in or pick a different username.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect username or password.';
    case 'auth/weak-password':
      return `Password must be at least ${MIN_PASSWORD_LEN} characters long.`;
    case 'auth/invalid-email':
      return 'Please enter a valid username (letters, numbers, _, -, .).';
    case 'auth/too-many-requests':
      return 'Too many login attempts. Please wait a moment and try again.';
    case 'auth/operation-not-allowed':
      return 'Username accounts are not enabled yet in Firebase Console. Enable Email/Password under Authentication -> Sign-in method.';
    case 'auth/network-request-failed':
      return 'Network error while connecting to your account. Please try again.';
    default:
      return error instanceof Error && error.message
        ? error.message
        : 'Unable to complete account request right now.';
  }
}

function sanitizeFavorites(favorites) {
  const list = Array.isArray(favorites) ? favorites : [...(favorites || [])];
  const clean = [];
  const seen = new Set();
  for (const item of list) {
    if (typeof item === 'string' && ID_REGEX.test(item) && item.length <= 128 && !seen.has(item)) {
      seen.add(item);
      clean.push(item);
      if (clean.length >= MAX_FAVORITES) break;
    }
  }
  return clean;
}

function sanitizeSaveRecord(uid, gameId, saveInfo) {
  if (!ID_REGEX.test(gameId) || gameId.length > 128) return null;
  const rawSavedAt = Number(saveInfo && saveInfo.savedAt);
  const savedAt = Number.isFinite(rawSavedAt)
    ? Math.max(0, Math.min(9999999999999, Math.floor(rawSavedAt)))
    : Date.now();
  const rawSeconds = Number(saveInfo && saveInfo.playSeconds);
  const playSeconds = Number.isFinite(rawSeconds)
    ? Math.max(0, Math.min(100000000, Math.floor(rawSeconds)))
    : 0;
  const note =
    saveInfo && typeof saveInfo.note === 'string' ? saveInfo.note.slice(0, MAX_NOTE_LEN) : '';
  return {
    ownerId: uid,
    gameId,
    savedAt,
    playSeconds,
    note,
    updatedAt: serverTimestamp(),
  };
}

function hashStorageKeyToId(gameId, storageKey) {
  let h1 = 2166136261;
  let h2 = 33554467;
  for (let i = 0; i < storageKey.length; i += 1) {
    const code = storageKey.charCodeAt(i);
    h1 ^= code;
    h1 = Math.imul(h1, 16777619);
    h2 ^= code;
    h2 = Math.imul(h2, 2654435761);
  }
  const hex = `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
  const prefix = gameId.slice(0, 64);
  return `${prefix}__${hex}`;
}

function sanitizeStorageEntries(uid, entries) {
  const clean = [];
  for (const entry of entries || []) {
    if (!entry || typeof entry.gameId !== 'string' || !ID_REGEX.test(entry.gameId) || entry.gameId.length > 128) {
      continue;
    }
    if (typeof entry.storageKey !== 'string' || !entry.storageKey || entry.storageKey.length > MAX_STORAGE_KEY_LEN) {
      continue;
    }
    const storageValue =
      typeof entry.storageValue === 'string'
        ? entry.storageValue.slice(0, MAX_STORAGE_VAL_LEN)
        : String(entry.storageValue || '').slice(0, MAX_STORAGE_VAL_LEN);
    const entryId = hashStorageKeyToId(entry.gameId, entry.storageKey);
    if (!ID_REGEX.test(entryId) || entryId.length > 128) continue;
    clean.push({
      entryId,
      data: {
        ownerId: uid,
        gameId: entry.gameId,
        storageKey: entry.storageKey,
        storageValue,
        updatedAt: serverTimestamp(),
      },
    });
  }
  return clean;
}

async function commitBatchedWrites(ops) {
  const CHUNK_SIZE = 400;
  for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
    const slice = ops.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(db);
    slice.forEach((op) => {
      if (op.type === 'set') {
        batch.set(op.ref, op.data);
      } else if (op.type === 'delete') {
        batch.delete(op.ref);
      }
    });
    const path = slice[0] ? slice[0].path : 'users';
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }
}

export function isOwnerAccount(profile, user) {
  if (user && user.email === 'thebestteam2664@gmail.com' && user.emailVerified === true) {
    return true;
  }
  const uname =
    profile && typeof profile.usernameLower === 'string'
      ? profile.usernameLower
      : getDisplayUsername(user, profile).toLowerCase();
  return uname === OWNER_USERNAME_LOWER;
}

export function isStaffAdminAccount(profile, user) {
  if (isOwnerAccount(profile, user)) return false;
  const uname =
    profile && typeof profile.usernameLower === 'string'
      ? profile.usernameLower
      : getDisplayUsername(user, profile).toLowerCase();
  return uname === ADMIN_MATTHEW_USERNAME_LOWER;
}

export function hasPanelAccessAccount(profile, user) {
  return isOwnerAccount(profile, user) || isStaffAdminAccount(profile, user);
}

export function getAccountRole(profile, user) {
  if (isOwnerAccount(profile, user)) return 'owner';
  if (isStaffAdminAccount(profile, user)) return 'admin';
  return 'player';
}

async function assertAccountNotDeleted(uid) {
  const deletedPath = `deletedAccounts/${uid}`;
  let deletedSnap;
  try {
    deletedSnap = await getDoc(doc(db, 'deletedAccounts', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, deletedPath);
  }
  if (deletedSnap && deletedSnap.exists()) {
    try {
      await signOut(auth);
    } catch {
      // Ignore signOut cleanup error
    }
    throw new Error('This account was deleted by the site owner.');
  }
}

async function assertAccountNotSuspended(uid) {
  const modPath = `moderatedUsers/${uid}`;
  let modSnap;
  try {
    modSnap = await getDoc(doc(db, 'moderatedUsers', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, modPath);
  }
  if (modSnap && modSnap.exists()) {
    const data = modSnap.data();
    if (data && data.action === 'suspended') {
      try {
        await signOut(auth);
      } catch {
        // Ignore signOut cleanup error
      }
      const reason = typeof data.reason === 'string' && data.reason.trim() ? data.reason.trim() : '';
      throw new Error(
        reason
          ? `This account is currently suspended: ${reason}`
          : 'This account has been suspended by site staff.'
      );
    }
  }
}

export async function ensureOwnerLock(user, profile = null) {
  if (!user || !isOwnerAccount(profile, user)) return false;
  if (user.email === 'thebestteam2664@gmail.com' && user.emailVerified === true) {
    return true;
  }
  const ownerPath = 'config/owner';
  const ownerRef = doc(db, 'config', 'owner');
  try {
    const snap = await getDoc(ownerRef);
    if (snap && snap.exists()) {
      const data = snap.data();
      return Boolean(data && data.ownerUid === user.uid);
    }
  } catch {
    // Document does not exist yet or not yet claimed by this user; attempt create below
  }

  try {
    await setDoc(ownerRef, {
      ownerUid: user.uid,
      ownerUsername: OWNER_USERNAME_LOWER,
      createdAt: serverTimestamp(),
    });
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, ownerPath);
    return false;
  }
}

export async function ensureAdminLock(user, profile = null) {
  if (!user || !isStaffAdminAccount(profile, user)) return false;
  const adminPath = 'config/admin_matthew';
  const adminRef = doc(db, 'config', 'admin_matthew');
  try {
    const snap = await getDoc(adminRef);
    if (snap && snap.exists()) {
      const data = snap.data();
      return Boolean(data && data.adminUid === user.uid);
    }
  } catch {
    // Document does not exist yet; attempt create below
  }

  try {
    await setDoc(adminRef, {
      adminUid: user.uid,
      adminUsername: ADMIN_MATTHEW_USERNAME_LOWER,
      role: 'admin',
      createdAt: serverTimestamp(),
    });
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, adminPath);
    return false;
  }
}

export async function ensureStaffLock(user, profile = null) {
  if (!user) return false;
  if (isOwnerAccount(profile, user)) {
    return ensureOwnerLock(user, profile);
  }
  if (isStaffAdminAccount(profile, user)) {
    return ensureAdminLock(user, profile);
  }
  return false;
}

export async function ensureUserProfile(user, fallbackUsername = null) {
  await assertAccountNotDeleted(user.uid);
  await assertAccountNotSuspended(user.uid);

  const profilePath = `users/${user.uid}`;
  const profileRef = doc(db, 'users', user.uid);
  let snap;
  try {
    snap = await getDoc(profileRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, profilePath);
  }

  if (snap && snap.exists()) {
    const existingProfile = snap.data();
    await ensureStaffLock(user, existingProfile);
    return existingProfile;
  }

  const candidate = getDisplayUsername(user, fallbackUsername ? { username: fallbackUsername } : null);
  const check = validateUsername(candidate);
  const safeUsername = check.ok ? check.username : `player_${user.uid.slice(0, 8)}`;
  const profileData = {
    uid: user.uid,
    username: safeUsername,
    usernameLower: safeUsername.toLowerCase(),
    favorites: [],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(profileRef, profileData);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, profilePath);
  }

  const createdProfile = {
    uid: user.uid,
    username: safeUsername,
    usernameLower: safeUsername.toLowerCase(),
    favorites: [],
  };

  await ensureStaffLock(user, createdProfile);

  return createdProfile;
}

export async function loadUserAccountData(uid) {
  const profilePath = `users/${uid}`;
  const savesPath = `users/${uid}/gameSaves`;
  const storagePath = `users/${uid}/gameStorage`;

  let profileSnap;
  try {
    profileSnap = await getDoc(doc(db, 'users', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, profilePath);
  }

  const profile = profileSnap && profileSnap.exists() ? profileSnap.data() : null;

  let savesSnap;
  try {
    const savesQuery = query(collection(db, 'users', uid, 'gameSaves'), where('ownerId', '==', uid));
    savesSnap = await getDocs(savesQuery);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, savesPath);
  }

  const saves = {};
  if (savesSnap) {
    savesSnap.forEach((docSnap) => {
      const data = docSnap.data();
      if (data && typeof data.gameId === 'string') {
        saves[data.gameId] = {
          savedAt: Number(data.savedAt) || Date.now(),
          playSeconds: Number(data.playSeconds) || 0,
          note: typeof data.note === 'string' ? data.note : '',
        };
      }
    });
  }

  let storageSnap;
  try {
    const storageQuery = query(collection(db, 'users', uid, 'gameStorage'), where('ownerId', '==', uid));
    storageSnap = await getDocs(storageQuery);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, storagePath);
  }

  const storageEntries = [];
  if (storageSnap) {
    storageSnap.forEach((docSnap) => {
      const data = docSnap.data();
      if (data && typeof data.storageKey === 'string' && typeof data.storageValue === 'string') {
        storageEntries.push({
          gameId: data.gameId,
          storageKey: data.storageKey,
          storageValue: data.storageValue,
        });
      }
    });
  }

  let moderation = null;
  try {
    const modSnap = await getDoc(doc(db, 'moderatedUsers', uid));
    if (modSnap && modSnap.exists()) {
      const mData = modSnap.data();
      if (mData && typeof mData.action === 'string') {
        moderation = {
          action: mData.action,
          reason: typeof mData.reason === 'string' ? mData.reason : '',
          updatedByUsername: typeof mData.updatedByUsername === 'string' ? mData.updatedByUsername : 'Staff',
        };
      }
    }
  } catch {
    // Non-critical warning check
  }

  return {
    profile,
    favorites: profile && Array.isArray(profile.favorites) ? profile.favorites : [],
    saves,
    storageEntries,
    moderation,
  };
}

export async function signUpWithUsername(rawUsername, rawPassword, initialData = {}) {
  const fnCheck = validateFirstName(initialData.firstName);
  if (!fnCheck.ok) {
    throw new Error(fnCheck.error);
  }
  const uCheck = validateUsername(rawUsername);
  if (!uCheck.ok) {
    throw new Error(uCheck.error);
  }
  const pCheck = validatePassword(rawPassword);
  if (!pCheck.ok) {
    throw new Error(pCheck.error);
  }

  const internalEmail = usernameToInternalEmail(uCheck.usernameLower);
  const credential = await createUserWithEmailAndPassword(auth, internalEmail, pCheck.password);
  const user = credential.user;

  try {
    await updateProfile(user, { displayName: uCheck.username });
  } catch {
    // Profile doc stores username authoritatively even if Auth displayName update fails
  }

  await assertAccountNotDeleted(user.uid);

  const cleanFavorites = sanitizeFavorites(initialData.favorites);
  const profilePath = `users/${user.uid}`;
  const profileRef = doc(db, 'users', user.uid);

  try {
    await setDoc(profileRef, {
      uid: user.uid,
      username: uCheck.username,
      usernameLower: uCheck.usernameLower,
      firstName: fnCheck.firstName,
      photoDataUrl: '',
      favorites: cleanFavorites,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, profilePath);
  }

  const createdProfile = {
    uid: user.uid,
    username: uCheck.username,
    usernameLower: uCheck.usernameLower,
    firstName: fnCheck.firstName,
    photoDataUrl: '',
    favorites: cleanFavorites,
  };

  await ensureStaffLock(user, createdProfile);

  // Upload guest saves and scoped localStorage entries now that parent /users/{uid} exists
  const ops = [];
  const savesObj = initialData.saves && typeof initialData.saves === 'object' ? initialData.saves : {};
  Object.entries(savesObj).forEach(([gameId, saveInfo]) => {
    const payload = sanitizeSaveRecord(user.uid, gameId, saveInfo);
    if (payload) {
      ops.push({
        type: 'set',
        ref: doc(db, 'users', user.uid, 'gameSaves', gameId),
        data: payload,
        path: `users/${user.uid}/gameSaves/${gameId}`,
      });
    }
  });

  const cleanStorage = sanitizeStorageEntries(user.uid, initialData.storageEntries);
  cleanStorage.forEach(({ entryId, data }) => {
    ops.push({
      type: 'set',
      ref: doc(db, 'users', user.uid, 'gameStorage', entryId),
      data,
      path: `users/${user.uid}/gameStorage/${entryId}`,
    });
  });

  if (ops.length > 0) {
    await commitBatchedWrites(ops);
  }

  return {
    user,
    profile: createdProfile,
  };
}

export async function signInWithUsername(rawUsername, rawPassword) {
  const uCheck = validateUsername(rawUsername);
  if (!uCheck.ok) {
    throw new Error(uCheck.error);
  }
  const pCheck = validatePassword(rawPassword);
  if (!pCheck.ok) {
    throw new Error(pCheck.error);
  }

  const internalEmail = usernameToInternalEmail(uCheck.usernameLower);
  const credential = await signInWithEmailAndPassword(auth, internalEmail, pCheck.password);
  const user = credential.user;

  await ensureUserProfile(user, uCheck.username);
  const accountData = await loadUserAccountData(user.uid);
  return { user, ...accountData };
}

export async function signOutAccount() {
  await signOut(auth);
}

export async function syncFavoritesToCloud(uid, favorites) {
  if (!uid) return;
  const path = `users/${uid}`;
  const cleanFavorites = sanitizeFavorites(favorites);
  try {
    await updateDoc(doc(db, 'users', uid), {
      favorites: cleanFavorites,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateUserFirstName(uid, rawFirstName) {
  const currentUser = auth.currentUser;
  if (!currentUser || !uid || currentUser.uid !== uid) {
    throw new Error('Please sign in to update your first name.');
  }
  const fnCheck = validateFirstName(rawFirstName);
  if (!fnCheck.ok) {
    throw new Error(fnCheck.error);
  }
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      firstName: fnCheck.firstName,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
  return fnCheck.firstName;
}

export async function updateUserProfilePhoto(uid, rawDataUrl) {
  const currentUser = auth.currentUser;
  if (!currentUser || !uid || currentUser.uid !== uid) {
    throw new Error('Please sign in to update your profile picture.');
  }
  const cleanUrl = typeof rawDataUrl === 'string' ? rawDataUrl.trim() : '';
  if (cleanUrl !== '') {
    if (cleanUrl.length > MAX_PHOTO_DATA_URL_LEN || !PHOTO_DATA_URL_REGEX.test(cleanUrl)) {
      throw new Error('Profile photo must be a PNG, JPEG, or WebP image.');
    }
  }
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      photoDataUrl: cleanUrl,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
  return cleanUrl;
}

export async function syncSingleGameToCloud(uid, gameId, saveInfo, storageEntries = []) {
  if (!uid || !gameId) return;
  const ops = [];
  const savePayload = sanitizeSaveRecord(uid, gameId, saveInfo);
  if (savePayload) {
    ops.push({
      type: 'set',
      ref: doc(db, 'users', uid, 'gameSaves', gameId),
      data: savePayload,
      path: `users/${uid}/gameSaves/${gameId}`,
    });
  }

  const cleanStorage = sanitizeStorageEntries(uid, storageEntries);
  cleanStorage.forEach(({ entryId, data }) => {
    ops.push({
      type: 'set',
      ref: doc(db, 'users', uid, 'gameStorage', entryId),
      data,
      path: `users/${uid}/gameStorage/${entryId}`,
    });
  });

  if (ops.length > 0) {
    await commitBatchedWrites(ops);
  }
}

export async function deleteRemoteSingleGameSave(uid, gameId) {
  if (!uid || !gameId || !ID_REGEX.test(gameId)) return;

  const savePath = `users/${uid}/gameSaves/${gameId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'gameSaves', gameId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, savePath);
  }

  const storagePath = `users/${uid}/gameStorage`;
  let storageSnap;
  try {
    const q = query(collection(db, 'users', uid, 'gameStorage'), where('ownerId', '==', uid));
    storageSnap = await getDocs(q);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, storagePath);
  }

  const ops = [];
  if (storageSnap) {
    storageSnap.forEach((docSnap) => {
      const data = docSnap.data();
      if (data && data.gameId === gameId) {
        ops.push({
          type: 'delete',
          ref: docSnap.ref,
          path: `${storagePath}/${docSnap.id}`,
        });
      }
    });
  }

  if (ops.length > 0) {
    await commitBatchedWrites(ops);
  }
}

export async function deleteAllRemoteSaves(uid) {
  if (!uid) return;
  const savesPath = `users/${uid}/gameSaves`;
  const storagePath = `users/${uid}/gameStorage`;

  let savesSnap;
  try {
    savesSnap = await getDocs(query(collection(db, 'users', uid, 'gameSaves'), where('ownerId', '==', uid)));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, savesPath);
  }

  let storageSnap;
  try {
    storageSnap = await getDocs(
      query(collection(db, 'users', uid, 'gameStorage'), where('ownerId', '==', uid))
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, storagePath);
  }

  const ops = [];
  if (savesSnap) {
    savesSnap.forEach((docSnap) => {
      ops.push({ type: 'delete', ref: docSnap.ref, path: `${savesPath}/${docSnap.id}` });
    });
  }
  if (storageSnap) {
    storageSnap.forEach((docSnap) => {
      ops.push({ type: 'delete', ref: docSnap.ref, path: `${storagePath}/${docSnap.id}` });
    });
  }

  if (ops.length > 0) {
    await commitBatchedWrites(ops);
  }
}

export async function adminFetchAllAccounts() {
  const usersPath = 'users';
  let snap;
  try {
    snap = await getDocs(query(collection(db, usersPath), limit(250)));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, usersPath);
  }

  const accounts = [];
  if (snap) {
    snap.forEach((docSnap) => {
      const data = docSnap.data();
      if (!data || typeof data.uid !== 'string') return;
      const usernameLower = typeof data.usernameLower === 'string' ? data.usernameLower : '';
      const isOwner = usernameLower === OWNER_USERNAME_LOWER;
      const isAdmin = !isOwner && usernameLower === ADMIN_MATTHEW_USERNAME_LOWER;
      accounts.push({
        uid: data.uid,
        username: typeof data.username === 'string' ? data.username : data.uid,
        usernameLower,
        firstName: typeof data.firstName === 'string' ? data.firstName : '',
        photoDataUrl:
          typeof data.photoDataUrl === 'string' && PHOTO_DATA_URL_REGEX.test(data.photoDataUrl)
            ? data.photoDataUrl
            : '',
        favorites: Array.isArray(data.favorites) ? data.favorites : [],
        createdAtMs:
          data.createdAt && typeof data.createdAt.toMillis === 'function' ? data.createdAt.toMillis() : 0,
        updatedAtMs:
          data.updatedAt && typeof data.updatedAt.toMillis === 'function' ? data.updatedAt.toMillis() : 0,
        isOwner,
        isAdmin,
        role: isOwner ? 'owner' : isAdmin ? 'admin' : 'player',
      });
    });
  }

  accounts.sort((a, b) => {
    if (a.isOwner !== b.isOwner) return a.isOwner ? -1 : 1;
    if (a.isAdmin !== b.isAdmin) return a.isAdmin ? -1 : 1;
    return (b.createdAtMs || 0) - (a.createdAtMs || 0);
  });

  return accounts;
}

export async function adminInspectUserAccount(targetUid) {
  if (!targetUid || !ID_REGEX.test(targetUid)) {
    throw new Error('Invalid account ID.');
  }

  const savesPath = `users/${targetUid}/gameSaves`;
  const storagePath = `users/${targetUid}/gameStorage`;

  let savesSnap;
  try {
    savesSnap = await getDocs(collection(db, 'users', targetUid, 'gameSaves'));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, savesPath);
  }

  const saves = [];
  if (savesSnap) {
    savesSnap.forEach((docSnap) => {
      const data = docSnap.data();
      if (data && typeof data.gameId === 'string') {
        saves.push({
          gameId: data.gameId,
          savedAt: Number(data.savedAt) || 0,
          playSeconds: Number(data.playSeconds) || 0,
          note: typeof data.note === 'string' ? data.note : '',
        });
      }
    });
  }
  saves.sort((a, b) => b.savedAt - a.savedAt);

  let storageSnap;
  try {
    storageSnap = await getDocs(collection(db, 'users', targetUid, 'gameStorage'));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, storagePath);
  }

  const storageEntries = [];
  if (storageSnap) {
    storageSnap.forEach((docSnap) => {
      const data = docSnap.data();
      if (data && typeof data.storageKey === 'string') {
        storageEntries.push({
          gameId: data.gameId || '',
          storageKey: data.storageKey,
          storageValue: typeof data.storageValue === 'string' ? data.storageValue : '',
        });
      }
    });
  }

  return { saves, storageEntries };
}

export async function adminDeleteUserAccount(targetUid, targetUsername = 'Player') {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('You must be signed in as TheGGhampter.');
  }
  if (!targetUid || !ID_REGEX.test(targetUid)) {
    throw new Error('Invalid account ID.');
  }
  if (targetUid === currentUser.uid) {
    throw new Error('You cannot delete the owner account.');
  }

  const savesPath = `users/${targetUid}/gameSaves`;
  const storagePath = `users/${targetUid}/gameStorage`;

  let savesSnap;
  try {
    savesSnap = await getDocs(collection(db, 'users', targetUid, 'gameSaves'));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, savesPath);
  }

  let storageSnap;
  try {
    storageSnap = await getDocs(collection(db, 'users', targetUid, 'gameStorage'));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, storagePath);
  }

  const subOps = [];
  if (savesSnap) {
    savesSnap.forEach((docSnap) => {
      subOps.push({ type: 'delete', ref: docSnap.ref, path: `${savesPath}/${docSnap.id}` });
    });
  }
  if (storageSnap) {
    storageSnap.forEach((docSnap) => {
      subOps.push({ type: 'delete', ref: docSnap.ref, path: `${storagePath}/${docSnap.id}` });
    });
  }

  if (subOps.length > 0) {
    await commitBatchedWrites(subOps);
  }

  const safeName =
    typeof targetUsername === 'string' && targetUsername.trim()
      ? targetUsername.trim().slice(0, MAX_USERNAME_LEN)
      : 'Player';

  const finalBatch = writeBatch(db);
  finalBatch.set(doc(db, 'deletedAccounts', targetUid), {
    uid: targetUid,
    username: safeName,
    deletedBy: currentUser.uid,
    deletedAt: serverTimestamp(),
  });
  finalBatch.delete(doc(db, 'users', targetUid));

  try {
    await finalBatch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${targetUid}`);
  }
}

export function validateSuggestionInput({ suggestionType = 'game', title, siteUrl = '', notes = '' }) {
  const cleanType =
    suggestionType === 'bug' ? 'bug' : suggestionType === 'feature' ? 'feature' : 'game';
  const cleanTitle = typeof title === 'string' ? title.trim() : '';
  if (cleanTitle.length < MIN_SUGGESTION_TITLE_LEN || cleanTitle.length > MAX_SUGGESTION_TITLE_LEN) {
    let errorMsg = `Please enter a game or site name (${MIN_SUGGESTION_TITLE_LEN}–${MAX_SUGGESTION_TITLE_LEN} characters).`;
    if (cleanType === 'feature') {
      errorMsg = `Please enter a feature name (${MIN_SUGGESTION_TITLE_LEN}–${MAX_SUGGESTION_TITLE_LEN} characters).`;
    } else if (cleanType === 'bug') {
      errorMsg = `Please enter a bug summary (${MIN_SUGGESTION_TITLE_LEN}–${MAX_SUGGESTION_TITLE_LEN} characters).`;
    }
    return {
      ok: false,
      error: errorMsg,
    };
  }

  let cleanUrl = cleanType === 'game' && typeof siteUrl === 'string' ? siteUrl.trim() : '';
  if (cleanUrl) {
    if (!cleanUrl.includes('://') && !cleanUrl.includes(':') && /^[a-z0-9.-]+\.[a-z]{2,}/i.test(cleanUrl)) {
      cleanUrl = `https://${cleanUrl}`;
    }
    if (cleanUrl.length > MAX_SUGGESTION_URL_LEN) {
      return {
        ok: false,
        error: `Website link must be ${MAX_SUGGESTION_URL_LEN} characters or fewer.`,
      };
    }
    try {
      const parsed = new URL(cleanUrl);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        return {
          ok: false,
          error: 'Website link must start with https:// or http://.',
        };
      }
      cleanUrl = parsed.href.slice(0, MAX_SUGGESTION_URL_LEN);
    } catch {
      return {
        ok: false,
        error: 'Please enter a valid link (for example https://example.com) or leave it blank.',
      };
    }
  }

  const cleanNotes = typeof notes === 'string' ? notes.trim().slice(0, MAX_SUGGESTION_NOTES_LEN) : '';

  return {
    ok: true,
    suggestionType: cleanType,
    title: cleanTitle,
    siteUrl: cleanUrl,
    notes: cleanNotes,
    error: null,
  };
}

export async function submitGameSuggestion(
  { suggestionType = 'game', title, siteUrl = '', notes = '' },
  currentUsername = ''
) {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Please sign in or create an account to submit a suggestion or bug report.');
  }

  const check = validateSuggestionInput({ suggestionType, title, siteUrl, notes });
  if (!check.ok) {
    throw new Error(check.error);
  }

  const rand = Math.random().toString(36).slice(2, 10);
  const suggestionId = `sug_${Date.now().toString(36)}_${rand}`;
  const path = `gameSuggestions/${suggestionId}`;

  const submittedByUid = currentUser.uid;
  const candidate = currentUsername || getDisplayUsername(currentUser);
  const unameCheck = validateUsername(candidate);
  const submittedByUsername = unameCheck.ok
    ? unameCheck.username
    : `player_${currentUser.uid.slice(0, 8)}`;

  try {
    await setDoc(doc(db, 'gameSuggestions', suggestionId), {
      suggestionId,
      suggestionType: check.suggestionType,
      title: check.title,
      siteUrl: check.siteUrl,
      notes: check.notes,
      submittedByUid,
      submittedByUsername,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  return { suggestionId, suggestionType: check.suggestionType, title: check.title };
}

export async function ownerWipeUserSaves(targetUid) {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('You must be signed in as the site owner.');
  }
  if (!targetUid || !ID_REGEX.test(targetUid)) {
    throw new Error('Invalid account ID.');
  }

  const savesPath = `users/${targetUid}/gameSaves`;
  const storagePath = `users/${targetUid}/gameStorage`;

  let savesSnap;
  try {
    savesSnap = await getDocs(collection(db, 'users', targetUid, 'gameSaves'));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, savesPath);
  }

  let storageSnap;
  try {
    storageSnap = await getDocs(collection(db, 'users', targetUid, 'gameStorage'));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, storagePath);
  }

  const ops = [];
  if (savesSnap) {
    savesSnap.forEach((docSnap) => {
      ops.push({ type: 'delete', ref: docSnap.ref, path: `${savesPath}/${docSnap.id}` });
    });
  }
  if (storageSnap) {
    storageSnap.forEach((docSnap) => {
      ops.push({ type: 'delete', ref: docSnap.ref, path: `${storagePath}/${docSnap.id}` });
    });
  }

  if (ops.length > 0) {
    await commitBatchedWrites(ops);
  }
  return ops.length;
}

export async function ownerDeleteSingleGameSave(targetUid, gameId) {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('You must be signed in as the site owner.');
  }
  if (!targetUid || !ID_REGEX.test(targetUid)) {
    throw new Error('Invalid account ID.');
  }
  if (!gameId || !ID_REGEX.test(gameId)) {
    throw new Error('Invalid game ID.');
  }

  const savePath = `users/${targetUid}/gameSaves/${gameId}`;
  try {
    await deleteDoc(doc(db, 'users', targetUid, 'gameSaves', gameId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, savePath);
  }

  const storagePath = `users/${targetUid}/gameStorage`;
  let storageSnap;
  try {
    storageSnap = await getDocs(collection(db, 'users', targetUid, 'gameStorage'));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, storagePath);
  }

  const ops = [];
  if (storageSnap) {
    storageSnap.forEach((docSnap) => {
      const data = docSnap.data();
      if (data && data.gameId === gameId) {
        ops.push({ type: 'delete', ref: docSnap.ref, path: `${storagePath}/${docSnap.id}` });
      }
    });
  }
  if (ops.length > 0) {
    await commitBatchedWrites(ops);
  }
  return ops.length + 1;
}

export async function adminFetchGameSuggestions() {
  const path = 'gameSuggestions';
  let snap;
  try {
    snap = await getDocs(query(collection(db, path), limit(250)));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }

  const suggestions = [];
  if (snap) {
    snap.forEach((docSnap) => {
      const data = docSnap.data();
      if (!data || typeof data.title !== 'string') return;
      const suggestionType =
        data.suggestionType === 'bug'
          ? 'bug'
          : data.suggestionType === 'feature'
            ? 'feature'
            : 'game';
      const status =
        data.status === 'planned' || data.status === 'fixed' ? data.status : 'open';
      suggestions.push({
        suggestionId: typeof data.suggestionId === 'string' ? data.suggestionId : docSnap.id,
        suggestionType,
        title: data.title,
        siteUrl: typeof data.siteUrl === 'string' ? data.siteUrl : '',
        notes: typeof data.notes === 'string' ? data.notes : '',
        submittedByUid: typeof data.submittedByUid === 'string' ? data.submittedByUid : 'guest',
        submittedByUsername:
          typeof data.submittedByUsername === 'string' ? data.submittedByUsername : 'Guest',
        status,
        staffReply: typeof data.staffReply === 'string' ? data.staffReply : '',
        handledByUsername:
          typeof data.handledByUsername === 'string' ? data.handledByUsername : '',
        createdAtMs:
          data.createdAt && typeof data.createdAt.toMillis === 'function' ? data.createdAt.toMillis() : 0,
      });
    });
  }

  suggestions.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
  return suggestions;
}

export async function updateSuggestionStatus(
  suggestionId,
  nextStatus,
  actorUsername = 'Staff',
  staffReply = undefined
) {
  if (!suggestionId || !ID_REGEX.test(suggestionId)) {
    throw new Error('Invalid suggestion ID.');
  }
  const cleanStatus =
    nextStatus === 'planned' ? 'planned' : nextStatus === 'fixed' ? 'fixed' : 'open';
  const cleanActor =
    typeof actorUsername === 'string' && actorUsername.trim()
      ? actorUsername.trim().slice(0, MAX_USERNAME_LEN)
      : 'Staff';
  const path = `gameSuggestions/${suggestionId}`;
  const payload = {
    status: cleanStatus,
    handledByUsername: cleanActor,
    updatedAt: serverTimestamp(),
  };
  if (typeof staffReply === 'string') {
    payload.staffReply = staffReply.trim().slice(0, MAX_STAFF_REPLY_LEN);
  }
  try {
    await updateDoc(doc(db, 'gameSuggestions', suggestionId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminDeleteGameSuggestion(suggestionId) {
  if (!suggestionId || !ID_REGEX.test(suggestionId)) {
    throw new Error('Invalid suggestion ID.');
  }
  const path = `gameSuggestions/${suggestionId}`;
  try {
    await deleteDoc(doc(db, 'gameSuggestions', suggestionId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ==========================================
// Per-Panel Access PIN Helpers (PBKDF2-SHA256)
// ==========================================

export function validatePinFormat(rawPin) {
  const pin = typeof rawPin === 'string' ? rawPin.trim() : '';
  if (!PIN_REGEX.test(pin)) {
    return {
      ok: false,
      pin,
      error: 'PIN must be 4 to 8 numbers (digits 0–9 only).',
    };
  }
  return { ok: true, pin, error: null };
}

function bytesToHex(bytes) {
  let hex = '';
  for (let i = 0; i < bytes.length; i += 1) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}

function hexToBytes(hex) {
  const len = hex.length / 2;
  const out = new Uint8Array(len);
  for (let i = 0; i < len; i += 1) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function generateSaltHex(byteCount = 16) {
  const bytes = new Uint8Array(byteCount);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < byteCount; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return bytesToHex(bytes);
}

async function derivePinHashHex(pin, saltHex) {
  if (typeof crypto === 'undefined' || !crypto.subtle) {
    throw new Error('Secure browser cryptography is required to verify or set a PIN.');
  }
  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(pin),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );
  const derivedBits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: hexToBytes(saltHex),
      iterations: 100000,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  return bytesToHex(new Uint8Array(derivedBits));
}

function constantTimeHexEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function fetchPanelPinState(uid) {
  if (!uid || !ID_REGEX.test(uid)) {
    return { hasPin: false, role: null, updatedAtMs: 0 };
  }
  const path = `panelPins/${uid}`;
  let snap;
  try {
    snap = await getDoc(doc(db, 'panelPins', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
  if (!snap || !snap.exists()) {
    return { hasPin: false, role: null, updatedAtMs: 0 };
  }
  const data = snap.data();
  return {
    hasPin: Boolean(data && typeof data.pinHash === 'string' && typeof data.salt === 'string'),
    role: data && typeof data.role === 'string' ? data.role : null,
    updatedAtMs:
      data && data.updatedAt && typeof data.updatedAt.toMillis === 'function'
        ? data.updatedAt.toMillis()
        : 0,
  };
}

export async function verifyPanelPin(uid, rawPin) {
  if (!uid || !ID_REGEX.test(uid)) return false;
  const check = validatePinFormat(rawPin);
  if (!check.ok) return false;

  const path = `panelPins/${uid}`;
  let snap;
  try {
    snap = await getDoc(doc(db, 'panelPins', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
  if (!snap || !snap.exists()) return false;
  const data = snap.data();
  if (!data || typeof data.salt !== 'string' || typeof data.pinHash !== 'string') {
    return false;
  }
  const computed = await derivePinHashHex(check.pin, data.salt);
  return constantTimeHexEqual(computed, data.pinHash);
}

export async function setPanelPin(uid, role, rawPin) {
  const currentUser = auth.currentUser;
  if (!currentUser || currentUser.uid !== uid) {
    throw new Error('You must be signed in to update your panel PIN.');
  }
  const cleanRole = role === 'owner' ? 'owner' : 'admin';
  const check = validatePinFormat(rawPin);
  if (!check.ok) {
    throw new Error(check.error);
  }

  await ensureStaffLock(currentUser, {
    usernameLower: cleanRole === 'owner' ? OWNER_USERNAME_LOWER : ADMIN_MATTHEW_USERNAME_LOWER,
  });

  const salt = generateSaltHex(16);
  const pinHash = await derivePinHashHex(check.pin, salt);
  const path = `panelPins/${uid}`;
  try {
    await setDoc(doc(db, 'panelPins', uid), {
      uid,
      role: cleanRole,
      salt,
      pinHash,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removePanelPin(uid) {
  if (!uid || !ID_REGEX.test(uid)) {
    throw new Error('Invalid account ID.');
  }
  const path = `panelPins/${uid}`;
  try {
    await deleteDoc(doc(db, 'panelPins', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchAdminMatthewPinStatus() {
  const lockPath = 'config/admin_matthew';
  let lockSnap;
  try {
    lockSnap = await getDoc(doc(db, 'config', 'admin_matthew'));
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, lockPath);
  }
  if (!lockSnap || !lockSnap.exists()) {
    return { adminClaimed: false, adminUid: null, hasPin: false, updatedAtMs: 0 };
  }
  const lockData = lockSnap.data();
  const adminUid = lockData && typeof lockData.adminUid === 'string' ? lockData.adminUid : null;
  if (!adminUid) {
    return { adminClaimed: false, adminUid: null, hasPin: false, updatedAtMs: 0 };
  }
  const pinState = await fetchPanelPinState(adminUid);
  return {
    adminClaimed: true,
    adminUid,
    hasPin: pinState.hasPin,
    updatedAtMs: pinState.updatedAtMs,
  };
}

// ==========================================
// Account Deletion Requests (Admin -> Owner)
// ==========================================

export async function submitDeletionRequest(
  { targetUid, targetUsername, reason },
  requesterUsername = 'matthew'
) {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Please sign in to submit an account deletion request.');
  }
  if (!targetUid || !ID_REGEX.test(targetUid)) {
    throw new Error('Invalid target account ID.');
  }
  const cleanTargetName =
    typeof targetUsername === 'string' && targetUsername.trim()
      ? targetUsername.trim().slice(0, MAX_USERNAME_LEN)
      : 'Player';
  if (cleanTargetName.toLowerCase() === OWNER_USERNAME_LOWER) {
    throw new Error('Cannot request deletion of the owner account.');
  }
  const cleanReason = typeof reason === 'string' ? reason.trim().slice(0, MAX_DELETION_REASON_LEN) : '';
  if (cleanReason.length < 3) {
    throw new Error('Please provide a brief reason (at least 3 characters).');
  }

  const cleanRequester =
    typeof requesterUsername === 'string' && requesterUsername.trim()
      ? requesterUsername.trim().slice(0, MAX_USERNAME_LEN)
      : getDisplayUsername(currentUser);

  const rand = Math.random().toString(36).slice(2, 10);
  const requestId = `del_${Date.now().toString(36)}_${rand}`;
  const path = `deletionRequests/${requestId}`;

  try {
    await setDoc(doc(db, 'deletionRequests', requestId), {
      requestId,
      targetUid,
      targetUsername: cleanTargetName,
      reason: cleanReason,
      status: 'pending',
      requestedByUid: currentUser.uid,
      requestedByUsername: cleanRequester,
      reviewedByUid: '',
      reviewNote: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  return requestId;
}

export async function fetchDeletionRequests() {
  const path = 'deletionRequests';
  let snap;
  try {
    snap = await getDocs(query(collection(db, path), limit(200)));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }

  const requests = [];
  if (snap) {
    snap.forEach((docSnap) => {
      const data = docSnap.data();
      if (!data || typeof data.targetUid !== 'string') return;
      const status =
        data.status === 'approved' || data.status === 'rejected' ? data.status : 'pending';
      requests.push({
        requestId: typeof data.requestId === 'string' ? data.requestId : docSnap.id,
        targetUid: data.targetUid,
        targetUsername: typeof data.targetUsername === 'string' ? data.targetUsername : data.targetUid,
        reason: typeof data.reason === 'string' ? data.reason : '',
        status,
        requestedByUid: typeof data.requestedByUid === 'string' ? data.requestedByUid : '',
        requestedByUsername:
          typeof data.requestedByUsername === 'string' ? data.requestedByUsername : 'Admin',
        reviewedByUid: typeof data.reviewedByUid === 'string' ? data.reviewedByUid : '',
        reviewNote: typeof data.reviewNote === 'string' ? data.reviewNote : '',
        createdAtMs:
          data.createdAt && typeof data.createdAt.toMillis === 'function' ? data.createdAt.toMillis() : 0,
        updatedAtMs:
          data.updatedAt && typeof data.updatedAt.toMillis === 'function' ? data.updatedAt.toMillis() : 0,
      });
    });
  }

  requests.sort((a, b) => {
    if (a.status === 'pending' && b.status !== 'pending') return -1;
    if (a.status !== 'pending' && b.status === 'pending') return 1;
    return (b.createdAtMs || 0) - (a.createdAtMs || 0);
  });

  return requests;
}

export async function resolveDeletionRequest({
  requestId,
  decision,
  targetUid,
  targetUsername,
  reviewNote = '',
}) {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('You must be signed in as the site owner.');
  }
  if (!requestId || !ID_REGEX.test(requestId)) {
    throw new Error('Invalid request ID.');
  }
  const cleanDecision = decision === 'approved' ? 'approved' : 'rejected';
  const cleanNote = typeof reviewNote === 'string' ? reviewNote.trim().slice(0, 300) : '';

  if (cleanDecision === 'approved') {
    await adminDeleteUserAccount(targetUid, targetUsername);
  }

  const path = `deletionRequests/${requestId}`;
  try {
    await updateDoc(doc(db, 'deletionRequests', requestId), {
      status: cleanDecision,
      reviewedByUid: currentUser.uid,
      reviewNote: cleanNote,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function withdrawDeletionRequest(requestId) {
  if (!requestId || !ID_REGEX.test(requestId)) {
    throw new Error('Invalid request ID.');
  }
  const path = `deletionRequests/${requestId}`;
  try {
    await deleteDoc(doc(db, 'deletionRequests', requestId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function clearResolvedDeletionRequests(requestIds = []) {
  const cleanIds = (Array.isArray(requestIds) ? requestIds : []).filter(
    (id) => typeof id === 'string' && ID_REGEX.test(id)
  );
  if (cleanIds.length === 0) return 0;
  const ops = cleanIds.map((requestId) => ({
    type: 'delete',
    ref: doc(db, 'deletionRequests', requestId),
    path: `deletionRequests/${requestId}`,
  }));
  await commitBatchedWrites(ops);
  return ops.length;
}

// ==========================================
// Moderation & Deleted Accounts History
// ==========================================

export async function fetchModeratedUsers() {
  const path = 'moderatedUsers';
  let snap;
  try {
    snap = await getDocs(query(collection(db, path), limit(250)));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }

  const map = new Map();
  if (snap) {
    snap.forEach((docSnap) => {
      const data = docSnap.data();
      if (!data || typeof data.uid !== 'string') return;
      map.set(data.uid, {
        uid: data.uid,
        username: typeof data.username === 'string' ? data.username : data.uid,
        action: data.action === 'suspended' ? 'suspended' : 'warned',
        reason: typeof data.reason === 'string' ? data.reason : '',
        updatedByUid: typeof data.updatedByUid === 'string' ? data.updatedByUid : '',
        updatedByUsername:
          typeof data.updatedByUsername === 'string' ? data.updatedByUsername : 'Staff',
        updatedAtMs:
          data.updatedAt && typeof data.updatedAt.toMillis === 'function' ? data.updatedAt.toMillis() : 0,
      });
    });
  }
  return map;
}

export async function moderateUserAccount(
  { targetUid, targetUsername, action, reason },
  actorUsername = 'Staff'
) {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Please sign in first.');
  }
  if (!targetUid || !ID_REGEX.test(targetUid)) {
    throw new Error('Invalid target account ID.');
  }
  const cleanAction = action === 'suspended' ? 'suspended' : 'warned';
  const cleanReason =
    typeof reason === 'string' ? reason.trim().slice(0, MAX_MODERATION_REASON_LEN) : '';
  if (!cleanReason) {
    throw new Error('Please enter a reason for this moderation action.');
  }
  const cleanTargetName =
    typeof targetUsername === 'string' && targetUsername.trim()
      ? targetUsername.trim().slice(0, MAX_USERNAME_LEN)
      : 'Player';
  const cleanActor =
    typeof actorUsername === 'string' && actorUsername.trim()
      ? actorUsername.trim().slice(0, MAX_USERNAME_LEN)
      : getDisplayUsername(currentUser);

  const path = `moderatedUsers/${targetUid}`;
  try {
    await setDoc(doc(db, 'moderatedUsers', targetUid), {
      uid: targetUid,
      username: cleanTargetName,
      action: cleanAction,
      reason: cleanReason,
      updatedByUid: currentUser.uid,
      updatedByUsername: cleanActor,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function clearUserModeration(targetUid) {
  if (!targetUid || !ID_REGEX.test(targetUid)) {
    throw new Error('Invalid account ID.');
  }
  const path = `moderatedUsers/${targetUid}`;
  try {
    await deleteDoc(doc(db, 'moderatedUsers', targetUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchDeletedAccountsHistory() {
  const path = 'deletedAccounts';
  let snap;
  try {
    snap = await getDocs(query(collection(db, path), limit(200)));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
  const list = [];
  if (snap) {
    snap.forEach((docSnap) => {
      const data = docSnap.data();
      if (!data || typeof data.uid !== 'string') return;
      list.push({
        uid: data.uid,
        username: typeof data.username === 'string' ? data.username : data.uid,
        deletedBy: typeof data.deletedBy === 'string' ? data.deletedBy : '',
        deletedAtMs:
          data.deletedAt && typeof data.deletedAt.toMillis === 'function' ? data.deletedAt.toMillis() : 0,
      });
    });
  }
  list.sort((a, b) => (b.deletedAtMs || 0) - (a.deletedAtMs || 0));
  return list;
}

// ==========================================
// Site-Wide Announcement Banner
// ==========================================

function normalizeAnnouncementTone(rawTone) {
  if (rawTone === 'announcement' || rawTone === 'emerald' || rawTone === 'red') {
    return rawTone;
  }
  return 'amber';
}

function parseSiteAnnouncementSnap(snap) {
  if (!snap || !snap.exists()) return null;
  const data = snap.data();
  return {
    enabled: Boolean(data && data.enabled),
    title: data && typeof data.title === 'string' ? data.title : '',
    message: data && typeof data.message === 'string' ? data.message : '',
    tone: normalizeAnnouncementTone(data && data.tone),
    updatedByUsername:
      data && typeof data.updatedByUsername === 'string' ? data.updatedByUsername : 'Owner',
    updatedAtMs:
      data && data.updatedAt && typeof data.updatedAt.toMillis === 'function'
        ? data.updatedAt.toMillis()
        : 0,
  };
}

export async function fetchSiteAnnouncement() {
  try {
    const snap = await getDoc(doc(db, 'siteConfig', 'announcement'));
    return parseSiteAnnouncementSnap(snap);
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('offline') || msg.includes('not-found')) {
      return null;
    }
    console.warn('Site announcement check skipped:', msg);
    return null;
  }
}

export function subscribeToSiteAnnouncement(callback) {
  const docRef = doc(db, 'siteConfig', 'announcement');
  return onSnapshot(
    docRef,
    (snap) => {
      callback(parseSiteAnnouncementSnap(snap), {
        hasPendingWrites: Boolean(snap && snap.metadata && snap.metadata.hasPendingWrites),
      });
    },
    (error) => {
      console.warn(
        'Live announcement listener skipped:',
        error instanceof Error ? error.message : String(error)
      );
    }
  );
}

export async function saveSiteAnnouncement(
  { enabled, title = '', message = '', tone = 'announcement' },
  actorUsername = 'Owner'
) {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Please sign in as Owner or Admin to publish announcements.');
  }
  await ensureStaffLock(currentUser, {
    usernameLower: isOwnerAccount(null, currentUser)
      ? OWNER_USERNAME_LOWER
      : ADMIN_MATTHEW_USERNAME_LOWER,
  });

  const cleanEnabled = Boolean(enabled);
  const cleanTitle = typeof title === 'string' ? title.trim().slice(0, MAX_ANNOUNCEMENT_TITLE_LEN) : '';
  const cleanMsg = typeof message === 'string' ? message.trim().slice(0, MAX_ANNOUNCEMENT_MSG_LEN) : '';
  if (cleanEnabled && !cleanTitle && !cleanMsg) {
    throw new Error('Enter a headline or message before publishing the announcement.');
  }
  const cleanTone = normalizeAnnouncementTone(tone);
  const cleanActor =
    typeof actorUsername === 'string' && actorUsername.trim()
      ? actorUsername.trim().slice(0, MAX_USERNAME_LEN)
      : 'Owner';

  const path = 'siteConfig/announcement';
  try {
    await setDoc(doc(db, 'siteConfig', 'announcement'), {
      configId: 'announcement',
      enabled: cleanEnabled,
      title: cleanTitle,
      message: cleanMsg,
      tone: cleanTone,
      updatedByUsername: cleanActor,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ==========================================
// Site Controls (Featured Game, Maintenance, Disabled Games)
// ==========================================

function normalizeDisabledGameIds(list) {
  const clean = [];
  const seen = new Set();
  for (const item of Array.isArray(list) ? list : []) {
    if (typeof item === 'string' && ID_REGEX.test(item) && item.length <= 128 && !seen.has(item)) {
      seen.add(item);
      clean.push(item);
      if (clean.length >= MAX_DISABLED_GAMES) break;
    }
  }
  return clean;
}

function normalizeSpotlightsList(list, legacyFeaturedId = '', legacyTagline = '') {
  const clean = [];
  const seenIds = new Set();
  if (Array.isArray(list)) {
    for (let i = 0; i < list.length; i += 1) {
      const item = list[i];
      if (!item || typeof item !== 'object') continue;
      const gameId =
        typeof item.gameId === 'string' && ID_REGEX.test(item.gameId.trim())
          ? item.gameId.trim().slice(0, 128)
          : '';
      if (!gameId) continue;
      const rawId =
        typeof item.id === 'string' && ID_REGEX.test(item.id.trim())
          ? item.id.trim().slice(0, 128)
          : `sp_${i + 1}_${gameId.slice(0, 24)}`;
      if (seenIds.has(rawId)) continue;
      seenIds.add(rawId);
      const tagline =
        typeof item.tagline === 'string'
          ? item.tagline.trim().slice(0, MAX_FEATURED_TAGLINE_LEN)
          : '';
      const rawExp = Number(item.expiresAtMs);
      const expiresAtMs =
        Number.isFinite(rawExp) && rawExp > 0 ? Math.min(9999999999999, Math.floor(rawExp)) : 0;
      clean.push({ id: rawId, gameId, tagline, expiresAtMs });
      if (clean.length >= MAX_SPOTLIGHTS) break;
    }
    return clean;
  }

  const cleanLegacyId =
    typeof legacyFeaturedId === 'string' && ID_REGEX.test(legacyFeaturedId.trim())
      ? legacyFeaturedId.trim().slice(0, 128)
      : '';
  if (cleanLegacyId) {
    clean.push({
      id: 'legacy_1',
      gameId: cleanLegacyId,
      tagline:
        typeof legacyTagline === 'string'
          ? legacyTagline.trim().slice(0, MAX_FEATURED_TAGLINE_LEN)
          : '',
      expiresAtMs: 0,
    });
  }
  return clean;
}

export async function fetchSiteSettings() {
  try {
    const snap = await getDoc(doc(db, 'siteConfig', 'settings'));
    if (!snap || !snap.exists()) {
      return {
        featuredGameId: '',
        featuredTagline: '',
        spotlights: [],
        disabledGameIds: [],
        maintenanceMode: false,
        maintenanceMessage: '',
        updatedByUsername: '',
        updatedAtMs: 0,
      };
    }
    const data = snap.data() || {};
    const legacyId =
      typeof data.featuredGameId === 'string' && ID_REGEX.test(data.featuredGameId)
        ? data.featuredGameId
        : '';
    const legacyTagline = typeof data.featuredTagline === 'string' ? data.featuredTagline : '';
    const spotlights = normalizeSpotlightsList(data.spotlights, legacyId, legacyTagline);
    return {
      featuredGameId: spotlights[0] ? spotlights[0].gameId : '',
      featuredTagline: spotlights[0] ? spotlights[0].tagline : '',
      spotlights,
      disabledGameIds: normalizeDisabledGameIds(data.disabledGameIds),
      maintenanceMode: Boolean(data.maintenanceMode),
      maintenanceMessage: typeof data.maintenanceMessage === 'string' ? data.maintenanceMessage : '',
      updatedByUsername: typeof data.updatedByUsername === 'string' ? data.updatedByUsername : 'Staff',
      updatedAtMs:
        data.updatedAt && typeof data.updatedAt.toMillis === 'function' ? data.updatedAt.toMillis() : 0,
    };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('offline') || msg.includes('not-found')) {
      return {
        featuredGameId: '',
        featuredTagline: '',
        spotlights: [],
        disabledGameIds: [],
        maintenanceMode: false,
        maintenanceMessage: '',
        updatedByUsername: '',
        updatedAtMs: 0,
      };
    }
    console.warn('Site settings check skipped:', msg);
    return {
      featuredGameId: '',
      featuredTagline: '',
      spotlights: [],
      disabledGameIds: [],
      maintenanceMode: false,
      maintenanceMessage: '',
      updatedByUsername: '',
      updatedAtMs: 0,
    };
  }
}

export async function saveSiteSettings(
  {
    featuredGameId = '',
    featuredTagline = '',
    spotlights = undefined,
    disabledGameIds = [],
    maintenanceMode = false,
    maintenanceMessage = '',
  },
  actorUsername = 'Staff'
) {
  const cleanSpotlights = normalizeSpotlightsList(
    spotlights,
    featuredGameId,
    featuredTagline
  );
  const firstActive = cleanSpotlights[0] || null;
  const cleanFeaturedId = firstActive ? firstActive.gameId : '';
  const cleanTagline = firstActive ? firstActive.tagline : '';
  const cleanDisabled = normalizeDisabledGameIds(disabledGameIds);
  const cleanMaintenance = Boolean(maintenanceMode);
  const cleanMaintMsg =
    typeof maintenanceMessage === 'string'
      ? maintenanceMessage.trim().slice(0, MAX_MAINTENANCE_MSG_LEN)
      : '';
  const cleanActor =
    typeof actorUsername === 'string' && actorUsername.trim()
      ? actorUsername.trim().slice(0, MAX_USERNAME_LEN)
      : 'Staff';

  const path = 'siteConfig/settings';
  try {
    await setDoc(doc(db, 'siteConfig', 'settings'), {
      configId: 'settings',
      featuredGameId: cleanFeaturedId,
      featuredTagline: cleanTagline,
      spotlights: cleanSpotlights,
      disabledGameIds: cleanDisabled,
      maintenanceMode: cleanMaintenance,
      maintenanceMessage: cleanMaintMsg,
      updatedByUsername: cleanActor,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ==========================================
// Staff Activity Audit Log
// ==========================================

export async function logStaffAction({
  action,
  target = '',
  details = '',
  actorUsername = 'Staff',
  actorRole = 'admin',
}) {
  const currentUser = auth.currentUser;
  if (!currentUser) return null;

  const cleanAction =
    typeof action === 'string' && action.trim().length >= 2
      ? action.trim().slice(0, 48)
      : 'staff_action';
  const cleanTarget = typeof target === 'string' ? target.trim().slice(0, 128) : '';
  const cleanDetails = typeof details === 'string' ? details.trim().slice(0, MAX_LOG_DETAILS_LEN) : '';
  const cleanActor =
    typeof actorUsername === 'string' && actorUsername.trim()
      ? actorUsername.trim().slice(0, MAX_USERNAME_LEN)
      : getDisplayUsername(currentUser);
  const cleanRole = actorRole === 'owner' ? 'owner' : 'admin';

  const rand = Math.random().toString(36).slice(2, 10);
  const logId = `log_${Date.now().toString(36)}_${rand}`;
  const path = `staffLogs/${logId}`;

  try {
    await setDoc(doc(db, 'staffLogs', logId), {
      logId,
      action: cleanAction,
      target: cleanTarget,
      details: cleanDetails,
      actorUid: currentUser.uid,
      actorUsername: cleanActor,
      actorRole: cleanRole,
      createdAt: serverTimestamp(),
    });
    return logId;
  } catch (err) {
    console.warn('Staff audit log skipped:', err instanceof Error ? err.message : String(err));
    return null;
  }
}

export async function fetchStaffLogs() {
  const path = 'staffLogs';
  let snap;
  try {
    snap = await getDocs(query(collection(db, path), limit(100)));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
  const list = [];
  if (snap) {
    snap.forEach((docSnap) => {
      const data = docSnap.data();
      if (!data || typeof data.action !== 'string') return;
      list.push({
        logId: typeof data.logId === 'string' ? data.logId : docSnap.id,
        action: data.action,
        target: typeof data.target === 'string' ? data.target : '',
        details: typeof data.details === 'string' ? data.details : '',
        actorUid: typeof data.actorUid === 'string' ? data.actorUid : '',
        actorUsername: typeof data.actorUsername === 'string' ? data.actorUsername : 'Staff',
        actorRole: data.actorRole === 'owner' ? 'owner' : 'admin',
        createdAtMs:
          data.createdAt && typeof data.createdAt.toMillis === 'function' ? data.createdAt.toMillis() : 0,
      });
    });
  }
  list.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
  return list;
}

export async function clearStaffLogs(logIds = []) {
  const cleanIds = (Array.isArray(logIds) ? logIds : []).filter(
    (id) => typeof id === 'string' && ID_REGEX.test(id)
  );
  if (cleanIds.length === 0) return 0;
  const ops = cleanIds.map((logId) => ({
    type: 'delete',
    ref: doc(db, 'staffLogs', logId),
    path: `staffLogs/${logId}`,
  }));
  await commitBatchedWrites(ops);
  return ops.length;
}

// ==========================================
// Owner <-> Admin Direct Chat & Live Notifications
// ==========================================

function parseStaffMessageSnap(snap) {
  const list = [];
  if (snap) {
    snap.forEach((docSnap) => {
      const data = docSnap.data();
      if (!data || typeof data.body !== 'string') return;
      list.push({
        messageId: typeof data.messageId === 'string' ? data.messageId : docSnap.id,
        body: data.body,
        senderUid: typeof data.senderUid === 'string' ? data.senderUid : '',
        senderUsername: typeof data.senderUsername === 'string' ? data.senderUsername : 'Staff',
        senderRole: data.senderRole === 'owner' ? 'owner' : 'admin',
        createdAtMs:
          data.createdAt && typeof data.createdAt.toMillis === 'function' ? data.createdAt.toMillis() : 0,
      });
    });
  }
  list.sort((a, b) => (a.createdAtMs || 0) - (b.createdAtMs || 0));
  return list;
}

export async function fetchStaffMessages() {
  const path = 'staffMessages';
  let snap;
  try {
    snap = await getDocs(query(collection(db, path), limit(100)));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
  return parseStaffMessageSnap(snap);
}

export async function sendStaffMessage({ body, senderUsername = 'Staff', senderRole = 'admin' }) {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Please sign in to send staff messages.');
  }
  const cleanBody = typeof body === 'string' ? body.trim().slice(0, MAX_STAFF_MSG_LEN) : '';
  if (!cleanBody) {
    throw new Error('Please enter a message before sending.');
  }
  const verifiedRole = isOwnerAccount(null, currentUser)
    ? 'owner'
    : senderRole === 'owner'
      ? 'owner'
      : 'admin';
  const cleanSender =
    typeof senderUsername === 'string' && senderUsername.trim()
      ? senderUsername.trim().slice(0, MAX_USERNAME_LEN)
      : getDisplayUsername(currentUser);

  await ensureStaffLock(currentUser, {
    usernameLower: verifiedRole === 'owner' ? OWNER_USERNAME_LOWER : ADMIN_MATTHEW_USERNAME_LOWER,
  });

  const rand = Math.random().toString(36).slice(2, 10);
  const messageId = `msg_${Date.now().toString(36)}_${rand}`;
  const path = `staffMessages/${messageId}`;
  try {
    await setDoc(doc(db, 'staffMessages', messageId), {
      messageId,
      body: cleanBody,
      senderUid: currentUser.uid,
      senderUsername: cleanSender,
      senderRole: verifiedRole,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
  return messageId;
}

export async function deleteStaffMessage(messageId) {
  if (!messageId || !ID_REGEX.test(messageId)) {
    throw new Error('Invalid message ID.');
  }
  const path = `staffMessages/${messageId}`;
  try {
    await deleteDoc(doc(db, 'staffMessages', messageId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function clearAllStaffMessages(messageIds = []) {
  const cleanIds = (Array.isArray(messageIds) ? messageIds : []).filter(
    (id) => typeof id === 'string' && ID_REGEX.test(id)
  );
  if (cleanIds.length === 0) return 0;
  const ops = cleanIds.map((messageId) => ({
    type: 'delete',
    ref: doc(db, 'staffMessages', messageId),
    path: `staffMessages/${messageId}`,
  }));
  await commitBatchedWrites(ops);
  return ops.length;
}

export function subscribeToStaffRealtimeFeed({
  onMessages,
  onSuggestions,
  onRequests,
  onLogs,
}) {
  const unsubs = [];

  if (typeof onMessages === 'function') {
    unsubs.push(
      onSnapshot(
        query(collection(db, 'staffMessages'), limit(100)),
        (snap) => onMessages(parseStaffMessageSnap(snap)),
        (err) =>
          console.warn(
            'Staff messages listener paused:',
            err instanceof Error ? err.message : String(err)
          )
      )
    );
  }

  if (typeof onSuggestions === 'function') {
    unsubs.push(
      onSnapshot(
        query(collection(db, 'gameSuggestions'), limit(250)),
        (snap) => {
          const suggestions = [];
          snap.forEach((docSnap) => {
            const data = docSnap.data();
            if (!data || typeof data.title !== 'string') return;
            const suggestionType =
              data.suggestionType === 'bug'
                ? 'bug'
                : data.suggestionType === 'feature'
                  ? 'feature'
                  : 'game';
            const status =
              data.status === 'planned' || data.status === 'fixed' ? data.status : 'open';
            suggestions.push({
              suggestionId: typeof data.suggestionId === 'string' ? data.suggestionId : docSnap.id,
              suggestionType,
              title: data.title,
              siteUrl: typeof data.siteUrl === 'string' ? data.siteUrl : '',
              notes: typeof data.notes === 'string' ? data.notes : '',
              submittedByUid: typeof data.submittedByUid === 'string' ? data.submittedByUid : 'guest',
              submittedByUsername:
                typeof data.submittedByUsername === 'string' ? data.submittedByUsername : 'Guest',
              status,
              staffReply: typeof data.staffReply === 'string' ? data.staffReply : '',
              handledByUsername:
                typeof data.handledByUsername === 'string' ? data.handledByUsername : '',
              createdAtMs:
                data.createdAt && typeof data.createdAt.toMillis === 'function'
                  ? data.createdAt.toMillis()
                  : 0,
            });
          });
          suggestions.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
          onSuggestions(suggestions);
        },
        (err) =>
          console.warn(
            'Staff suggestions listener paused:',
            err instanceof Error ? err.message : String(err)
          )
      )
    );
  }

  if (typeof onRequests === 'function') {
    unsubs.push(
      onSnapshot(
        query(collection(db, 'deletionRequests'), limit(200)),
        (snap) => {
          const requests = [];
          snap.forEach((docSnap) => {
            const data = docSnap.data();
            if (!data || typeof data.targetUid !== 'string') return;
            const status =
              data.status === 'approved' || data.status === 'rejected' ? data.status : 'pending';
            requests.push({
              requestId: typeof data.requestId === 'string' ? data.requestId : docSnap.id,
              targetUid: data.targetUid,
              targetUsername:
                typeof data.targetUsername === 'string' ? data.targetUsername : data.targetUid,
              reason: typeof data.reason === 'string' ? data.reason : '',
              status,
              requestedByUid: typeof data.requestedByUid === 'string' ? data.requestedByUid : '',
              requestedByUsername:
                typeof data.requestedByUsername === 'string' ? data.requestedByUsername : 'Admin',
              reviewedByUid: typeof data.reviewedByUid === 'string' ? data.reviewedByUid : '',
              reviewNote: typeof data.reviewNote === 'string' ? data.reviewNote : '',
              createdAtMs:
                data.createdAt && typeof data.createdAt.toMillis === 'function'
                  ? data.createdAt.toMillis()
                  : 0,
              updatedAtMs:
                data.updatedAt && typeof data.updatedAt.toMillis === 'function'
                  ? data.updatedAt.toMillis()
                  : 0,
            });
          });
          requests.sort((a, b) => {
            if (a.status === 'pending' && b.status !== 'pending') return -1;
            if (a.status !== 'pending' && b.status === 'pending') return 1;
            return (b.createdAtMs || 0) - (a.createdAtMs || 0);
          });
          onRequests(requests);
        },
        (err) =>
          console.warn(
            'Staff requests listener paused:',
            err instanceof Error ? err.message : String(err)
          )
      )
    );
  }

  if (typeof onLogs === 'function') {
    unsubs.push(
      onSnapshot(
        query(collection(db, 'staffLogs'), limit(100)),
        (snap) => {
          const list = [];
          snap.forEach((docSnap) => {
            const data = docSnap.data();
            if (!data || typeof data.action !== 'string') return;
            list.push({
              logId: typeof data.logId === 'string' ? data.logId : docSnap.id,
              action: data.action,
              target: typeof data.target === 'string' ? data.target : '',
              details: typeof data.details === 'string' ? data.details : '',
              actorUid: typeof data.actorUid === 'string' ? data.actorUid : '',
              actorUsername: typeof data.actorUsername === 'string' ? data.actorUsername : 'Staff',
              actorRole: data.actorRole === 'owner' ? 'owner' : 'admin',
              createdAtMs:
                data.createdAt && typeof data.createdAt.toMillis === 'function'
                  ? data.createdAt.toMillis()
                  : 0,
            });
          });
          list.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
          onLogs(list);
        },
        (err) =>
          console.warn(
            'Staff logs listener paused:',
            err instanceof Error ? err.message : String(err)
          )
      )
    );
  }

  return () => {
    unsubs.forEach((fn) => {
      try {
        fn();
      } catch {
        // Ignore cleanup errors
      }
    });
  };
}

export function subscribeToAuthState(callback) {
  return onAuthStateChanged(auth, callback);
}
