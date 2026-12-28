// Persistent client-side database (localStorage for structured data + IndexedDB for MP3 audio & logo media)
window.Store = (function () {
  const DB_KEY = 'jodhana_steno_db_v2';
  const SESSION_KEY = 'jodhana_steno_session_v1';
  const SESSION_META_KEY = 'jodhana_session_meta_v1';
  const IDB_NAME = 'jodhana_steno_media_v1';
  const IDB_STORE = 'files';

  // Simple deterministic hash fallback when crypto.subtle is unavailable (e.g., file:// in older contexts)
  function fallbackHash(str) {
    let h1 = 0xdeadbeef ^ str.length;
    let h2 = 0x41c6ce57 ^ str.length;
    for (let i = 0; i < str.length; i++) {
      const ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0');
  }

  async function hashPassword(plain) {
    const salted = `JSC::${plain}::steno`;
    try {
      if (window.crypto && window.crypto.subtle) {
        const enc = new TextEncoder().encode(salted);
        const buf = await window.crypto.subtle.digest('SHA-256', enc);
        return Array.from(new Uint8Array(buf))
          .map((b) => b.toString(16).padStart(2, '0'))
          .join('');
      }
    } catch (_) {
      // Fallback below
    }
    return `fb_${fallbackHash(salted)}`;
  }

  function nowTimestamp() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  }

  function todayISO() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  function addDaysISO(baseISO, days) {
    const d = baseISO && baseISO !== '0000-00-00' ? new Date(baseISO + 'T00:00:00') : new Date();
    if (isNaN(d.getTime())) {
      const n = new Date();
      n.setDate(n.getDate() + Number(days || 0));
      return n.toISOString().slice(0, 10);
    }
    d.setDate(d.getDate() + Number(days || 0));
    return d.toISOString().slice(0, 10);
  }

  function genId(prefix) {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  let db = null;

  async function buildSeedDB() {
    const users = [];
    for (const u of window.DefaultData.seedUsers) {
      const { plainInit, ...rest } = u;
      rest.passwordHash = await hashPassword(plainInit);
      users.push(rest);
    }
    // Recalculate seeded results against actual passage word counts
    const results = window.DefaultData.seedResults.map((r) => {
      const t = window.DefaultData.tests.find((x) => x.id === r.testId);
      if (t && window.StenoDiff) {
        const ev = window.StenoDiff.evaluate(t.passage, r.typedText, {
          strictPunctuation: window.DefaultData.settings.strictPunctuation !== false,
        });
        return {
          ...r,
          totalWords: ev.totalWords,
          totalTyped: ev.totalTyped,
          correct: ev.correct,
          wrong: ev.wrong,
          omitted: ev.omitted,
          extra: ev.extra,
          incorrect: ev.incorrect,
          marks: ev.marks,
        };
      }
      return r;
    });

    return {
      settings: JSON.parse(JSON.stringify(window.DefaultData.settings)),
      tests: JSON.parse(JSON.stringify(window.DefaultData.tests)),
      plans: JSON.parse(JSON.stringify(window.DefaultData.plans)),
      users,
      onlineTransactions: JSON.parse(JSON.stringify(window.DefaultData.seedOnlineTransactions)),
      offlineTransactions: JSON.parse(JSON.stringify(window.DefaultData.seedOfflineTransactions)),
      results,
      nextRollNum: 203,
    };
  }

  function save() {
    try {
      localStorage.setItem(DB_KEY, JSON.stringify(db));
    } catch (e) {
      console.error('Failed saving DB to localStorage:', e);
    }
  }

  async function init() {
    try {
      const raw = localStorage.getItem(DB_KEY);
      if (raw) {
        db = JSON.parse(raw);
        // Ensure any newly introduced settings keys exist
        db.settings = { ...window.DefaultData.settings, ...(db.settings || {}) };
        if (!Array.isArray(db.tests)) db.tests = [];
        if (!Array.isArray(db.plans)) db.plans = [];
        if (!Array.isArray(db.users)) db.users = [];
        if (!Array.isArray(db.onlineTransactions)) db.onlineTransactions = [];
        if (!Array.isArray(db.offlineTransactions)) db.offlineTransactions = [];
        if (!Array.isArray(db.results)) db.results = [];
        if (!db.nextRollNum) db.nextRollNum = 203;
      } else {
        db = await buildSeedDB();
        save();
      }
    } catch (e) {
      console.warn('Resetting corrupt DB:', e);
      db = await buildSeedDB();
      save();
    }
    return db;
  }

  async function resetAll() {
    db = await buildSeedDB();
    save();
    clearSession();
  }

  function getDB() {
    return db;
  }

  function getSettings() {
    return db.settings;
  }

  function updateSettings(patch) {
    db.settings = { ...db.settings, ...patch };
    save();
  }

  // Session management
  function getSessionMeta() {
    try {
      const raw = localStorage.getItem(SESSION_META_KEY) || sessionStorage.getItem(SESSION_META_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function startSessionMeta(remember = false) {
    const now = Date.now();
    const meta = JSON.stringify({ loginAt: now, lastActiveAt: now, remember: Boolean(remember) });
    localStorage.removeItem(SESSION_META_KEY);
    sessionStorage.removeItem(SESSION_META_KEY);
    if (remember) localStorage.setItem(SESSION_META_KEY, meta);
    else sessionStorage.setItem(SESSION_META_KEY, meta);
  }

  function touchSessionActivity() {
    const meta = getSessionMeta();
    if (!meta) return;
    meta.lastActiveAt = Date.now();
    const str = JSON.stringify(meta);
    if (localStorage.getItem(SESSION_META_KEY)) localStorage.setItem(SESSION_META_KEY, str);
    else sessionStorage.setItem(SESSION_META_KEY, str);
  }

  function isSessionExpired() {
    const meta = getSessionMeta();
    if (!meta) return false;
    const s = getSettings();
    const idleMins = Number(s.idleTimeoutMinutes ?? 30);
    const maxMins = Number(s.maxSessionMinutes ?? 120);
    const now = Date.now();
    if (idleMins > 0 && now - meta.lastActiveAt > idleMins * 60 * 1000) {
      return { expired: true, reason: `Inactive for ${idleMins} minutes — auto logged out for security.` };
    }
    if (maxMins > 0 && now - meta.loginAt > maxMins * 60 * 1000) {
      return { expired: true, reason: `Session reached max duration (${maxMins} min) — please login again.` };
    }
    return { expired: false };
  }

  function getSession() {
    const exp = isSessionExpired();
    if (exp && exp.expired) return null;
    if (window.Cloud && window.Cloud.isActive()) {
      return window.Cloud.getUser();
    }
    try {
      const raw = localStorage.getItem(SESSION_KEY) || sessionStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      const s = JSON.parse(raw);
      const user = db.users.find((u) => u.id === s.userId);
      return user || null;
    } catch (_) {
      return null;
    }
  }

  function setSession(userId, remember) {
    const payload = JSON.stringify({ userId, ts: Date.now() });
    localStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(SESSION_KEY);
    if (remember) localStorage.setItem(SESSION_KEY, payload);
    else sessionStorage.setItem(SESSION_KEY, payload);
    startSessionMeta(remember);
  }

  function clearSession() {
    localStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(SESSION_KEY);
    localStorage.removeItem(SESSION_META_KEY);
    sessionStorage.removeItem(SESSION_META_KEY);
  }

  async function login(mobile, password, remember) {
    const clean = (mobile || '').trim();
    const user = db.users.find(
      (u) => u.mobile === clean || (u.email && u.email.toLowerCase() === clean.toLowerCase())
    );
    if (!user) return { ok: false, message: 'यह मोबाइल नंबर / ईमेल रजिस्टर नहीं है।' };
    const hash = await hashPassword(password || '');
    if (user.passwordHash !== hash) {
      return { ok: false, message: 'गलत पासवर्ड! कृपया पुनः प्रयास करें।' };
    }
    setSession(user.id, remember);
    return { ok: true, user };
  }

  async function register({ name, email, mobile, password }) {
    const cleanMobile = (mobile || '').replace(/\D/g, '');
    if (!name || name.trim().length < 2) return { ok: false, message: 'कृपया अपना पूरा नाम लिखें।' };
    if (cleanMobile.length < 10) return { ok: false, message: 'कृपया 10 अंकों का सही मोबाइल नंबर लिखें।' };
    if (!email || !email.includes('@')) return { ok: false, message: 'कृपया सही Email ID दर्ज करें।' };
    if (!password || password.length < 4) return { ok: false, message: 'पासवर्ड कम से कम 4 अक्षरों का होना चाहिए।' };
    if (db.users.some((u) => u.mobile === cleanMobile)) {
      return { ok: false, message: 'यह मोबाइल नंबर पहले से रजिस्टर है। कृपया Login करें।' };
    }
    const prefix = db.settings.rollPrefix || 'JSC_';
    const rollNo = `${prefix}${db.nextRollNum++}`;
    const user = {
      id: genId('u'),
      rollNo,
      name: name.trim(),
      mobile: cleanMobile,
      email: email.trim(),
      passwordHash: await hashPassword(password),
      role: 'student',
      accountType: 'Demo',
      stenoExpiry: addDaysISO(todayISO(), 7),
      typeExpiry: '0000-00-00',
      createdAt: nowTimestamp(),
    };
    db.users.push(user);
    save();
    setSession(user.id, true);
    return { ok: true, user };
  }

  async function changePassword(userId, oldPwd, newPwd, skipOldCheck = false) {
    const user = db.users.find((u) => u.id === userId);
    if (!user) return { ok: false, message: 'User not found' };
    if (!skipOldCheck) {
      const oldHash = await hashPassword(oldPwd || '');
      if (user.passwordHash !== oldHash) {
        return { ok: false, message: 'पुराना पासवर्ड गलत है।' };
      }
    }
    if (!newPwd || newPwd.length < 4) {
      return { ok: false, message: 'नया पासवर्ड कम से कम 4 अक्षरों का होना चाहिए।' };
    }
    user.passwordHash = await hashPassword(newPwd);
    save();
    return { ok: true };
  }

  // Compute rank for a specific test across all attempts (best score per attempt sorted descending)
  function getRankForResult(resultId) {
    if (window.Cloud && window.Cloud.isActive() && Array.isArray(db.cloudLeaderboard)) {
      const row = db.cloudLeaderboard.find((x) => x.id === resultId);
      if (row && row.rank) return Number(row.rank);
    }
    const target = db.results.find((r) => r.id === resultId);
    if (!target) return 1;
    const sameTest = db.results
      .filter((r) => r.testId === target.testId)
      .sort((a, b) => {
        if (b.marks !== a.marks) return b.marks - a.marks;
        return a.incorrect - b.incorrect;
      });
    const idx = sameTest.findIndex((r) => r.id === resultId);
    return idx === -1 ? 1 : idx + 1;
  }

  function getTestLeaderboard(testId) {
    if (window.Cloud && window.Cloud.isActive() && Array.isArray(db.cloudLeaderboard)) {
      return db.cloudLeaderboard
        .filter((x) => x.test_id === testId)
        .sort((a, b) => Number(a.rank) - Number(b.rank))
        .map((x) => ({
          id: x.id,
          testId: x.test_id,
          userId: x.user_id,
          userName: x.user_name,
          rollNo: x.roll_no,
          totalWords: x.total_words,
          totalTyped: x.total_typed,
          incorrect: x.incorrect_words,
          marks: Number(x.marks),
          rank: Number(x.rank),
        }));
    }
    return db.results
      .filter((r) => r.testId === testId)
      .sort((a, b) => {
        if (b.marks !== a.marks) return b.marks - a.marks;
        return a.incorrect - b.incorrect;
      })
      .map((r, i) => {
        const u = db.users.find((x) => x.id === r.userId);
        return {
          ...r,
          rank: i + 1,
          userName: u ? u.name : 'Student',
          rollNo: u ? u.rollNo : '-',
        };
      });
  }

  // IndexedDB helpers for storing uploaded MP3/WAV audio & custom logo blobs
  function openIDB() {
    return new Promise((resolve, reject) => {
      if (!window.indexedDB) {
        reject(new Error('IndexedDB unavailable'));
        return;
      }
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const d = req.result;
        if (!d.objectStoreNames.contains(IDB_STORE)) {
          d.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function saveMedia(id, blobOrFile) {
    const d = await openIDB();
    return new Promise((resolve, reject) => {
      const tx = d.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(blobOrFile, id);
      tx.oncomplete = () => resolve(id);
      tx.onerror = () => reject(tx.error);
    });
  }

  async function getMediaUrl(id) {
    if (!id) return '';
    try {
      const d = await openIDB();
      const blob = await new Promise((resolve, reject) => {
        const tx = d.transaction(IDB_STORE, 'readonly');
        const req = tx.objectStore(IDB_STORE).get(id);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      });
      if (!blob) return '';
      return URL.createObjectURL(blob);
    } catch (_) {
      return '';
    }
  }

  async function deleteMedia(id) {
    if (!id) return;
    try {
      const d = await openIDB();
      await new Promise((resolve) => {
        const tx = d.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).delete(id);
        tx.oncomplete = resolve;
        tx.onerror = resolve;
      });
    } catch (_) {
      // Ignore
    }
  }

  function exportJSON() {
    return JSON.stringify(db, null, 2);
  }

  function importJSON(jsonText) {
    try {
      const parsed = JSON.parse(jsonText);
      if (!parsed || typeof parsed !== 'object' || !parsed.settings || !Array.isArray(parsed.tests)) {
        return { ok: false, message: 'Invalid backup file structure.' };
      }
      db = {
        ...parsed,
        settings: { ...window.DefaultData.settings, ...(parsed.settings || {}) },
        onlineTransactions: parsed.onlineTransactions || [],
        offlineTransactions: parsed.offlineTransactions || [],
        results: parsed.results || [],
        plans: parsed.plans || [],
        users: parsed.users || [],
        nextRollNum: parsed.nextRollNum || 203,
      };
      save();
      return { ok: true };
    } catch (e) {
      return { ok: false, message: 'JSON parse error: ' + e.message };
    }
  }

  return {
    init,
    save,
    resetAll,
    getDB,
    getSettings,
    updateSettings,
    getSession,
    setSession,
    clearSession,
    getSessionMeta,
    startSessionMeta,
    touchSessionActivity,
    isSessionExpired,
    login,
    register,
    changePassword,
    hashPassword,
    getRankForResult,
    getTestLeaderboard,
    saveMedia,
    getMediaUrl,
    deleteMedia,
    exportJSON,
    importJSON,
    nowTimestamp,
    todayISO,
    addDaysISO,
    genId,
  };
})();
