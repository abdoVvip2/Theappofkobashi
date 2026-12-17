/* contact.js — نافذة «تواصل مع المطور»: نسخ الرقم أو فتح واتساب مباشرة.
   الروابط في الصفحات تبقى روابط واتساب عادية، فإن تعطّل هذا الملف فُتح واتساب مباشرة. */
(function () {
  var NUM = "+213794718092";
  var WA = "https://wa.me/213794718092?text=" + encodeURIComponent("مرحبًا، أريد الحصول على كود اشتراك كناشي");
  var root = null, copyBtn = null, timer = null;

  function css() {
    if (document.getElementById("kcCss")) return;
    var s = document.createElement("style"); s.id = "kcCss";
    s.textContent =
      "#kcRoot{position:fixed;inset:0;z-index:99999;display:none;align-items:flex-end;justify-content:center;background:rgba(15,23,42,.55);font-family:inherit}" +
      "#kcRoot.on{display:flex}" +
      "#kcBox{width:100%;max-width:460px;background:#fff;color:#1e293b;border-radius:20px 20px 0 0;padding:20px 18px 22px;text-align:center;direction:rtl;box-shadow:0 -10px 40px rgba(0,0,0,.25);animation:kcUp .22s ease-out}" +
      "@keyframes kcUp{from{transform:translateY(40px);opacity:0}to{transform:none;opacity:1}}" +
      "#kcBox h3{margin:0 0 4px;font-size:1.15rem;color:#1e40af}" +
      "#kcBox p{margin:0 0 14px;color:#64748b;font-size:.9rem}" +
      "#kcNum{direction:ltr;unicode-bidi:plaintext;font-size:1.35rem;font-weight:800;letter-spacing:.5px;background:#f1f5f9;border-radius:12px;padding:12px;margin-bottom:14px;user-select:all;-webkit-user-select:all}" +
      "#kcBox a,#kcBox button{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;box-sizing:border-box;padding:14px;border:0;border-radius:12px;font:inherit;font-weight:800;font-size:1rem;cursor:pointer;text-decoration:none;margin-top:10px}" +
      "#kcOpen{background:#1f9d57;color:#fff}" +
      "#kcCopy{background:#eff6ff;color:#1e40af;border:1px solid #bfdbfe!important}" +
      "#kcCopy.done{background:#dcfce7;color:#166534;border-color:#86efac!important}" +
      "#kcClose{background:transparent;color:#64748b;font-weight:600!important}";
    document.head.appendChild(s);
  }
  function build() {
    if (root) return;
    css();
    root = document.createElement("div"); root.id = "kcRoot"; root.setAttribute("role", "dialog"); root.setAttribute("aria-modal", "true");
    root.innerHTML =
      '<div id="kcBox">' +
        '<h3>تواصل مع المطور</h3>' +
        '<p>اختر الطريقة المناسبة لك</p>' +
        '<div id="kcNum" data-noi18n>' + NUM + '</div>' +
        '<a id="kcOpen" href="' + WA + '" target="_blank" rel="noopener">فتح واتساب مباشرة</a>' +
        '<button type="button" id="kcCopy">نسخ الرقم</button>' +
        '<button type="button" id="kcClose">إغلاق</button>' +
      '</div>';
    document.body.appendChild(root);
    copyBtn = root.querySelector("#kcCopy");
    root.addEventListener("click", function (e) { if (e.target === root) hide(); });
    root.querySelector("#kcClose").onclick = hide;
    root.querySelector("#kcOpen").addEventListener("click", function () { setTimeout(hide, 300); });
    copyBtn.onclick = copy;
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") hide(); });
  }
  function done(ok) {
    copyBtn.textContent = ok ? "تم نسخ الرقم" : "انسخه يدويًا من الأعلى";
    copyBtn.classList.toggle("done", ok);
    clearTimeout(timer);
    timer = setTimeout(function () { copyBtn.textContent = "نسخ الرقم"; copyBtn.classList.remove("done"); }, 2200);
  }
  function legacyCopy() {
    try {
      var t = document.createElement("textarea"); t.value = NUM; t.setAttribute("readonly", "");
      t.style.cssText = "position:fixed;top:0;left:0;opacity:0";
      document.body.appendChild(t); t.select(); t.setSelectionRange(0, 99);
      var ok = document.execCommand("copy"); document.body.removeChild(t); return ok;
    } catch (e) { return false; }
  }
  function copy() {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(NUM).then(function () { done(true); }, function () { done(legacyCopy()); });
    } else done(legacyCopy());
  }
  function hide() { if (root) root.classList.remove("on"); }
  window.kContact = function (ev) {
    try { build(); root.classList.add("on"); if (ev && ev.preventDefault) ev.preventDefault(); return false; }
    catch (e) { return true; }     // عند أي عطل: يُترك الرابط يعمل كما هو
  };
})();
