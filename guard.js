/* guard.js — يمنع فتح صفحات التطبيق الداخلية دون اشتراك أو تجربة سارية.
   يعمل دون إنترنت: يقرأ السجل المحفوظ في IndexedDB (license.js) ولا يتصل بالخادم.
   من لا اشتراك له يُحوَّل إلى index.html. وتُخفى الصفحة إلى أن يكتمل الفحص. */
(function () {
  try { if (localStorage.getItem("kanashi_demo") === "1") return; } catch (e) {}   // الوضع التجريبي (بياناته منفصلة)
  var de = document.documentElement, TOL = 10 * 60 * 1000, done = false;
  de.style.visibility = "hidden";
  function deny() { if (done) return; done = true; location.replace("index.html"); }
  function allow() {
    if (done) return; done = true;
    var need = false;                                            // قفل الرقم السري: إن كان مفعّلًا نبقي الصفحة مخفية إلى أن يظهر القفل
    try { var p = JSON.parse(localStorage.getItem("kanashi_pin") || "null"), la = Number(localStorage.getItem("kanashi_last_active") || 0); need = !!(p && p.h) && (!la || Date.now() - la > (p.mins || 0) * 60000); } catch (e) {}
    var rv = function () { de.style.visibility = ""; };
    try {
      var s = document.createElement("script"); s.src = "lock.js"; s.async = true;
      if (need) { s.onerror = rv; setTimeout(rv, 2500); } else rv();   // إن تعذّر lock.js تُفتح الصفحة ولا يُحبَس المستخدم
      (document.head || de).appendChild(s);
    } catch (e) { rv(); }
  }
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
