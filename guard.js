/* guard.js — يمنع فتح صفحات التطبيق الداخلية دون اشتراك أو تجربة سارية.
   يعمل دون إنترنت: يقرأ السجل المحفوظ في IndexedDB (license.js) ولا يتصل بالخادم.
   من لا اشتراك له يُحوَّل إلى index.html. وتُخفى الصفحة إلى أن يكتمل الفحص. */
(function () {
  try { if (localStorage.getItem("kanashi_demo") === "1") return; } catch (e) {}   // الوضع التجريبي (بياناته منفصلة)
  var de = document.documentElement, TOL = 10 * 60 * 1000, done = false;
  de.style.visibility = "hidden";
  function deny() { if (done) return; done = true; location.replace("index.html"); }
  function allow() { if (done) return; done = true; de.style.visibility = ""; }
  (async function () {
    try {
      var now = Date.now(), rec = (KLicense.peek ? KLicense.peek("license") : null) || await KLicense.get("license");   // المرآة أولًا: لا انتظار إن تعثّر IndexedDB
      if (rec) {
        var exp = KLicense.norm(rec.expiresAt);
        var back = rec.lastSeen && now < rec.lastSeen - TOL;          // الساعة رُجِّعت إلى الوراء
        if (exp > now && !back) {
          if (!rec.lastSeen || now - rec.lastSeen > 60000) { rec.lastSeen = Math.max(rec.lastSeen || 0, now); KLicense.set("license", rec).catch(function () {}); }
          return allow();
        }
        return deny();
      }
      var tr = (KLicense.peek ? KLicense.peek("trial") : null) || await KLicense.get("trial");
      if (tr && Number(tr.expiresAt) > now) return allow();
      deny();
    } catch (e) { deny(); }
  })();
  setTimeout(deny, 8000);                                              // شبكة أمان: لا تبقى الصفحة مخفية
})();
