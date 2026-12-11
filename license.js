/* ============================================================
   license.js — تخزين حالة الاشتراك في IndexedDB (قاعدة منفصلة kanashi_license)
   حتى يعمل التطبيق دون إنترنت بعد التحقق الأول من الكود.
   ============================================================ */
(function () {
  const DB_NAME = "kanashi_license", STORE = "kv";

  function open() {
    return new Promise((resolve, reject) => {
      if (!window.indexedDB) return reject(new Error("no-idb"));
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  async function get(key) {
    try {
      const db = await open();
      return await new Promise(res => {
        const r = db.transaction(STORE).objectStore(STORE).get(key);
        r.onsuccess = () => res(r.result || null);
        r.onerror = () => res(null);
      });
    } catch (e) { return null; }
  }
  async function set(key, value) {
    try {
      const db = await open();
      return await new Promise(res => {
        const tx = db.transaction(STORE, "readwrite");
        tx.objectStore(STORE).put(value, key);
        tx.oncomplete = () => res(true);
        tx.onerror = () => res(false);
      });
    } catch (e) { return false; }
  }
  async function del(key) {
    try {
      const db = await open();
      return await new Promise(res => {
        const tx = db.transaction(STORE, "readwrite");
        tx.objectStore(STORE).delete(key);
        tx.oncomplete = () => res(true);
        tx.onerror = () => res(false);
      });
    } catch (e) { return false; }
  }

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

  window.KLicense = { get, set, del, fmtRemaining, recordPlan, getPlan, norm: normExpiry, recordExpiry, LIFETIME, isLifetime: v => normExpiry(v) >= LIFETIME };
})();
