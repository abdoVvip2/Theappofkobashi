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

  // نص مقروء للمدة المتبقية
  function fmtRemaining(ms) {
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

  window.KLicense = { get, set, del, fmtRemaining };
})();
