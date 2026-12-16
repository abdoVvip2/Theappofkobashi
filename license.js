/* ============================================================
   license.js — تخزين حالة الاشتراك في IndexedDB (قاعدة منفصلة kanashi_license)
   حتى يعمل التطبيق دون إنترنت بعد التحقق الأول من الكود.
   ============================================================ */
/* درع localStorage: إن حجب المتصفح التخزين (تصفح خاص، متصفح مدمج، إعدادات صارمة) تعمل الصفحات بنسخة مؤقتة
   في الذاكرة بدل أن تنهار عند أول قراءة. يُحمَّل هذا الملف أولًا في كل الصفحات. */
(function () {
  try { localStorage.setItem("__t", "1"); localStorage.removeItem("__t"); return; } catch (e) {}
  try {
    var m = {};
    var fake = {
      getItem: function (k) { return Object.prototype.hasOwnProperty.call(m, k) ? m[k] : null; },
      setItem: function (k, v) { m[k] = String(v); },
      removeItem: function (k) { delete m[k]; },
      clear: function () { m = {}; },
      key: function (i) { return Object.keys(m)[i] || null; },
      get length() { return Object.keys(m).length; }
    };
    Object.defineProperty(window, "localStorage", { configurable: true, get: function () { return fake; } });
    window.__lsFake = true;                       // نسخة مؤقتة: لا تُحسب حفظًا دائمًا
  } catch (e) {}
})();

(function () {
  const DB_NAME = "kanashi_license", STORE = "kv";

  /* ───── تخزين متين: IndexedDB أولًا، ونسخة مرآة في localStorage، ثم الذاكرة ─────
     لا ترمي هذه الدوال خطأً ولا تتعلق أبدًا: إن تعطّل IndexedDB (ذاكرة ممتلئة، بيانات تالفة،
     تصفح خاص، قاعدة محجوبة بتبويب آخر) يستمر الاشتراك في العمل من النسخة المرآة. */
  const APP_VERSION = "2026.12.16";
  const MIRROR = "kanashi_lic_";
  const mem = {};                       // آخر قيمة في هذه الجلسة
  const state = { idb: "unknown", idbError: "", ls: "unknown" };
  const IDB_TIMEOUT = 3500;

  function open() {
    return new Promise((resolve, reject) => {
      let done = false;
      const fin = (fn, v) => { if (done) return; done = true; clearTimeout(t); fn(v); };
      const t = setTimeout(() => fin(reject, new Error("idb-timeout")), IDB_TIMEOUT);
      try {
        if (!window.indexedDB) return fin(reject, new Error("no-idb"));
        const req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = () => { try { if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE); } catch (e) {} };
        req.onsuccess = () => {
          const db = req.result;
          db.onversionchange = () => { try { db.close(); } catch (e) {} };   // لا نحجب تبويبًا آخر
          if (done) { try { db.close(); } catch (e) {} return; }
          if (!db.objectStoreNames.contains(STORE)) { try { db.close(); } catch (e) {} return fin(reject, new Error("no-store")); }
          fin(resolve, db);
        };
        req.onerror = () => fin(reject, req.error || new Error("idb-open-error"));
        req.onblocked = () => fin(reject, new Error("idb-blocked"));
      } catch (e) { fin(reject, e); }
    });
  }
  function lsGet(key) {
    if (window.__lsFake) { state.ls = "error"; return null; }
    try { const v = localStorage.getItem(MIRROR + key); state.ls = "ok"; return v ? JSON.parse(v) : null; }
    catch (e) { state.ls = "error"; return null; }
  }
  function lsSet(key, value) {
    if (window.__lsFake) { state.ls = "error"; return false; }
    try { localStorage.setItem(MIRROR + key, JSON.stringify(value)); state.ls = "ok"; return true; }
    catch (e) { state.ls = "error"; return false; }
  }
  function lsDel(key) { try { localStorage.removeItem(MIRROR + key); } catch (e) {} }

  async function idbGet(key) {
    const db = await open();
    try {
      return await new Promise((res, rej) => {
        const r = db.transaction(STORE).objectStore(STORE).get(key);
        r.onsuccess = () => res(r.result === undefined ? null : r.result);
        r.onerror = () => rej(r.error || new Error("idb-read-error"));
      });
    } finally { try { db.close(); } catch (e) {} }
  }
  async function idbSet(key, value) {
    const db = await open();
    try {
      return await new Promise((res, rej) => {
        const tx = db.transaction(STORE, "readwrite");
        tx.objectStore(STORE).put(value, key);
        tx.oncomplete = () => res(true);
        tx.onerror = () => rej(tx.error || new Error("idb-write-error"));
        tx.onabort = () => rej(tx.error || new Error("idb-write-abort"));
      });
    } finally { try { db.close(); } catch (e) {} }
  }
  async function idbDel(key) {
    const db = await open();
    try {
      return await new Promise((res, rej) => {
        const tx = db.transaction(STORE, "readwrite");
        tx.objectStore(STORE).delete(key);
        tx.oncomplete = () => res(true);
        tx.onerror = () => rej(tx.error || new Error("idb-delete-error"));
      });
    } finally { try { db.close(); } catch (e) {} }
  }
  const note = e => { state.idb = "error"; state.idbError = (e && (e.name || e.message)) || String(e); };

  // قراءة فورية من النسخة المرآة (للحارس): لا تنتظر IndexedDB
  function peek(key) { return lsGet(key) || mem[key] || null; }
  async function get(key) {
    let v = null;
    try { v = await idbGet(key); state.idb = "ok"; } catch (e) { note(e); }
    if (v == null) v = lsGet(key);                 // المرآة تنقذ الاشتراك إن غاب السجل أو تعطل IndexedDB
    if (v == null) v = mem[key] || null;
    if (v != null) mem[key] = v;
    return v;
  }
  async function set(key, value) {
    mem[key] = value;
    const l = lsSet(key, value);
    let ok = false;
    try { ok = await idbSet(key, value); state.idb = "ok"; } catch (e) { note(e); }
    return !!(ok || l);                            // true إن حُفظ في مكان دائم واحد على الأقل
  }
  async function del(key) {
    delete mem[key]; lsDel(key);
    try { await idbDel(key); } catch (e) { note(e); }
    return true;
  }
  // حالة التخزين للتشخيص
  async function diagnose() {
    const out = { online: navigator.onLine !== false, idbApi: !!window.indexedDB, idb: "؟", idbError: "", ls: "؟", quota: "؟", sw: "؟", persisted: "؟" };
    try { const db = await open(); db.close(); out.idb = "يعمل"; } catch (e) { out.idb = "معطّل"; out.idbError = (e && (e.name || e.message)) || String(e); }
    try { localStorage.setItem("kanashi_diag", "1"); localStorage.removeItem("kanashi_diag"); out.ls = "يعمل"; } catch (e) { out.ls = "معطّل"; }
    try { if (navigator.storage && navigator.storage.estimate) { const q = await navigator.storage.estimate(); out.quota = Math.round((q.usage || 0) / 1048576) + " MB من " + Math.round((q.quota || 0) / 1048576) + " MB"; } } catch (e) {}
    try { if (navigator.storage && navigator.storage.persisted) out.persisted = (await navigator.storage.persisted()) ? "نعم" : "لا"; } catch (e) {}
    try { out.sw = ("serviceWorker" in navigator) ? ((await navigator.serviceWorker.getRegistrations()).length ? "مفعّل" : "غير مسجّل") : "غير مدعوم"; } catch (e) {}
    return out;
  }
  // طلب تخزين دائم كي لا يمسح المتصفح بيانات التطبيق عند امتلاء الذاكرة
  function persist() { try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {} }

  /* ───── تطبيع تاريخ الانتهاء: يدعم الكودات العادية وكودات مدى الحياة بأي صيغة ─────
     الكود العادي: رقم (مللي ثانية، أو ثوانٍ، أو نص رقمي، أو تاريخ ISO).
     مدى الحياة: غياب الحقل أو null أو 0 أو سالب أو true أو كلمة مثل lifetime/unlimited/permanent/مدى الحياة. */
  const LIFETIME = 4102444800000;            // 1 يناير 2100
  const WORDS = /life|forever|never|unlimit|perman|infin|∞|مدى|دائم|مفتوح|بلا|غير\s*محدود/i;
  function normExpiry(v) {
    if (v === undefined || v === null || v === "" || v === true) return LIFETIME;
    if (v === Infinity) return LIFETIME;
    if (typeof v === "string") {
      const t = v.trim();
      if (WORDS.test(t)) return LIFETIME;
      if (/^-?\d+(\.\d+)?$/.test(t)) v = Number(t);
      else { const p = Date.parse(t); return isNaN(p) ? LIFETIME : p; }
    }
    if (typeof v !== "number" || !isFinite(v) || v <= 0) return LIFETIME;
    if (v < 1e11) v = v * 1000;              // طابع زمني بالثواني
    return v >= LIFETIME ? LIFETIME : v;
  }
  // يقرأ سجل الكود كاملًا (يلتقط أيضًا حقولًا مثل lifetime:true أو type:"lifetime")
  function recordExpiry(d) {
    if (!d || typeof d !== "object") return LIFETIME;
    if (d.lifetime === true || d.isLifetime === true || d.unlimited === true || d.permanent === true) return LIFETIME;
    for (const k of ["type", "plan", "duration", "period", "kind"]) if (typeof d[k] === "string" && WORDS.test(d[k])) return LIFETIME;
    return normExpiry(d.expiresAt !== undefined ? d.expiresAt : (d.expires !== undefined ? d.expires : d.expiry));
  }

  /* ───── نوع الاشتراك: "center" لكود المراكز والمدارس، وأي شيء آخر = أستاذ (السلوك العادي) ─────
     في Firebase: licenses/<الكود> = { expiresAt: ..., plan: "center" }  (الحقل plan اختياري) */
  const CENTER_RE = /center|centre|school|institut|academy|مركز|مدرسة|مؤسسة|معهد|أكاديمية/i;
  function recordPlan(d) {
    if (!d || typeof d !== "object") return "teacher";
    if (d.center === true || d.isCenter === true) return "center";
    for (const k of ["plan", "tier", "package", "edition", "kind", "type"]) if (typeof d[k] === "string" && CENTER_RE.test(d[k])) return "center";
    return "teacher";
  }
  async function getPlan() {
    try { if (localStorage.getItem("kanashi_demo") === "1") return "center"; } catch (e) {}
    const rec = await get("license");
    return rec && rec.plan === "center" ? "center" : "teacher";
  }


  /* ───── تحديث نوع الاشتراك من الخادم عند توفر الإنترنت (لا يحذف شيئًا أبدًا) ─────
     يُستعمل لمّا يغيّر المطور نوع الكود (أستاذ ← مركز) دون أن يعيد المستخدم إدخاله. */
  async function refreshPlan() {
    try {
      if (!navigator.onLine) return null;
      try { if (localStorage.getItem("kanashi_demo") === "1") return null; } catch (e) {}
      const rec = await get("license");
      if (!rec || !rec.code) return null;
      const FB_VER = "10.7.1";
      const cfg = { apiKey: "AIzaSyDGRXACLgFqr7iyyO_S_Ae-XBUWLUpx3Ek", authDomain: "tafasilo-af613.firebaseapp.com", projectId: "tafasilo-af613", databaseURL: "https://tafasilo-af613-default-rtdb.firebaseio.com", storageBucket: "tafasilo-af613.firebasestorage.app", messagingSenderId: "161686251966", appId: "1:161686251966:web:2ee3ccb3bc5163bbb171ef" };
      const work = (async () => {
        const [appM, dbM] = await Promise.all([import("https://www.gstatic.com/firebasejs/" + FB_VER + "/firebase-app.js"), import("https://www.gstatic.com/firebasejs/" + FB_VER + "/firebase-database.js")]);
        const app = appM.getApps && appM.getApps().length ? appM.getApp() : appM.initializeApp(cfg);
        const snap = await dbM.get(dbM.ref(dbM.getDatabase(app), "licenses/" + rec.code));
        return snap.exists() ? snap.val() : null;
      })();
      const d = await Promise.race([work, new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 8000))]);
      if (!d) return null;                      // الكود غير موجود أو محذوف: لا نغيّر شيئًا هنا
      const plan = recordPlan(d), exp = recordExpiry(d);
      const changed = rec.plan !== plan;
      if (changed || (exp > Date.now() && exp !== rec.expiresAt)) {
        rec.plan = plan;
        if (exp > Date.now()) rec.expiresAt = exp;
        await set("license", rec);
      }
      return { plan, changed, expiresAt: rec.expiresAt };
    } catch (e) { return null; }
  }

  // نص مقروء للمدة المتبقية
  function fmtRemaining(ms) {
    if (typeof ms !== "number" || isNaN(ms)) return "غير معروفة";
    if (ms > 20 * 365 * 86400000) return "مدى الحياة";
    if (ms <= 0) return "منتهٍ";
    if (ms >= 86400000) {
      const days = Math.ceil(ms / 86400000);
      if (days >= 11) return days + " يومًا";
      if (days >= 3) return days + " أيام";
      if (days === 2) return "يومان";
      return "يوم واحد";
    }
    const hrs = Math.floor(ms / 3600000);
    if (hrs >= 1) return hrs + " ساعة";
    return Math.max(1, Math.floor(ms / 60000)) + " دقيقة";
  }

  window.KLicense = { get, set, del, peek, diagnose, persist, state, version: APP_VERSION, fmtRemaining, recordPlan, getPlan, refreshPlan, norm: normExpiry, recordExpiry, LIFETIME, isLifetime: v => normExpiry(v) >= LIFETIME };
})();
