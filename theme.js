/* theme.js — الوضع الليلي لكل صفحات كناشي (يُحفظ في localStorage ويُطبَّق قبل رسم الصفحة) */
(function () {
  var K = "kanashi_theme";
  function get() { try { return localStorage.getItem(K) === "dark" ? "dark" : "light"; } catch (e) { return "light"; } }
  var css = [
    'html[data-theme="dark"]{filter:invert(.93) hue-rotate(180deg);background:#fff;color-scheme:dark}',
    /* الصور والرسوم والبطاقات تُعاد إلى ألوانها الأصلية حتى لا تنقلب */
    'html[data-theme="dark"] img,html[data-theme="dark"] video,html[data-theme="dark"] canvas,html[data-theme="dark"] picture,html[data-theme="dark"] .keep-colors,html[data-theme="dark"] .id-card,html[data-theme="dark"] .rc-paper,html[data-theme="dark"] .hero-card{filter:invert(1) hue-rotate(180deg)}',
    'html[data-theme="dark"] .hero-card *{filter:none}',
    '@media print{html[data-theme="dark"]{filter:none!important;background:#fff!important}html[data-theme="dark"] img,html[data-theme="dark"] canvas,html[data-theme="dark"] .id-card,html[data-theme="dark"] .rc-paper,html[data-theme="dark"] .hero-card{filter:none!important}}'
  ].join("\n");
  var st = document.createElement("style"); st.id = "kanashi-theme-css"; st.textContent = css;
  (document.head || document.documentElement).appendChild(st);

  function apply(t) {
    document.documentElement.setAttribute("data-theme", t);
    var m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute("content", t === "dark" ? "#0b1020" : "#2563eb");
    document.querySelectorAll("[data-theme-icon]").forEach(function (i) { i.className = t === "dark" ? "fas fa-sun" : "fas fa-moon"; });
  }
  window.KTheme = {
    get: get,
    set: function (t) { try { localStorage.setItem(K, t); } catch (e) {} apply(t); },
    toggle: function () { this.set(get() === "dark" ? "light" : "dark"); }
  };
  apply(get());
  document.addEventListener("DOMContentLoaded", function () { apply(get()); });
})();
