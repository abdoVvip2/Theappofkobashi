/* lock.js — قفل التطبيق برقم سري (PIN). يُحمَّل من guard.js. أي خطأ هنا لا يمنع فتح الصفحة. */
(function () {
  var K = "kanashi_pin", LA = "kanashi_last_active";
  function hash53(str) {
    var h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for (var i = 0; i < str.length; i++) { var c = str.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
  }
  function load() { try { return JSON.parse(localStorage.getItem(K) || "null"); } catch (e) { return null; } }
  function save(o) { try { if (o) localStorage.setItem(K, JSON.stringify(o)); else localStorage.removeItem(K); return true; } catch (e) { return false; } }
  function hp(salt, pin) { return hash53(salt + "|" + pin + "|k"); }
  function fr() { try { return localStorage.getItem("kanashi_lang") === "fr"; } catch (e) { return false; } }
  var T = function (a, f) { return fr() ? f : a; };
  var locked = false, root = null;

  var API = {
    enabled: function () { var p = load(); return !!(p && p.h); },
    set: function (pin, mins) { if (!/^\d{4,6}$/.test(pin)) return false; var salt = Math.random().toString(36).slice(2, 10); return save({ salt: salt, h: hp(salt, pin), len: pin.length, mins: mins == null ? 5 : mins, fails: 0, until: 0 }); },
    check: function (pin) { var p = load(); return !!(p && hp(p.salt, pin) === p.h); },
    setMins: function (m) { var p = load(); if (p) { p.mins = m; save(p); } },
    off: function () { save(null); },
    lockNow: function () { try { localStorage.setItem(LA, "0"); } catch (e) {} show(); },
    touch: function () { if (!locked) try { localStorage.setItem(LA, String(Date.now())); } catch (e) {} },
    needed: function () { var p = load(); if (!p || !p.h) return false; var la = 0; try { la = Number(localStorage.getItem(LA) || 0); } catch (e) {} return !la || Date.now() - la > (p.mins || 0) * 60000; }
  };
  window.KLock = API;

  function css() {
    if (document.getElementById("klock-css")) return;
    var s = document.createElement("style"); s.id = "klock-css";
    s.textContent = "#klock{position:fixed;inset:0;z-index:2147483000;background:linear-gradient(160deg,#0b3b36,#0f766e 60%,#115e59);color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;font-family:'Tajawal','Cairo',system-ui,sans-serif;direction:rtl;padding:20px;user-select:none;-webkit-user-select:none}" +
      "#klock h2{margin:10px 0 4px;font-size:21px;font-weight:900}#klock p{margin:0 0 18px;opacity:.8;font-size:14px;min-height:20px;text-align:center}" +
      "#klock .lk-ic{width:64px;height:64px;border-radius:20px;background:rgba(255,255,255,.14);display:flex;align-items:center;justify-content:center;font-size:28px}" +
      "#klock .dots{display:flex;gap:14px;margin-bottom:22px;direction:ltr}#klock .dots i{width:15px;height:15px;border-radius:50%;border:2px solid rgba(255,255,255,.7);transition:.15s}#klock .dots i.on{background:#fff}" +
      "#klock .dots.err{animation:lks .35s}@keyframes lks{25%{transform:translateX(-9px)}75%{transform:translateX(9px)}}" +
      "#klock .pad{display:grid;grid-template-columns:repeat(3,74px);gap:14px;direction:ltr}#klock .pad button{height:74px;border-radius:50%;border:0;background:rgba(255,255,255,.13);color:#fff;font-size:27px;font-weight:700;font-family:inherit;cursor:pointer}" +
      "#klock .pad button:active{background:rgba(255,255,255,.32)}#klock .pad .ghost{background:none;font-size:20px}" +
      "#klock .fg{margin-top:20px;background:none;border:0;color:#fff;opacity:.85;text-decoration:underline;font-family:inherit;font-size:14px;cursor:pointer}" +
      "#klock .rec{display:none;margin-top:14px;width:min(300px,86vw)}#klock .rec input{width:100%;padding:12px;border-radius:12px;border:0;font-size:15px;text-align:center;direction:ltr;font-family:inherit;color:#111}" +
      "#klock .rec button{width:100%;margin-top:8px;padding:12px;border-radius:12px;border:0;background:#fff;color:#0f766e;font-weight:800;font-family:inherit;font-size:15px;cursor:pointer}" +
      "html[data-theme=dark] #klock{filter:invert(1) hue-rotate(180deg) }";
    (document.head || document.documentElement).appendChild(s);
  }
  function reveal() { try { document.documentElement.style.visibility = ""; } catch (e) {} }

  function show() {
    if (locked) return;
    var p = load(); if (!p || !p.h) { reveal(); return; }
    if (!document.body) { document.addEventListener("DOMContentLoaded", function () { show(); }); return; }
    locked = true; css();
    root = document.createElement("div"); root.id = "klock"; root.setAttribute("data-noi18n", "1");
    root.innerHTML = '<div class="lk-ic"><i class="fas fa-lock"></i></div><h2>' + T("التطبيق مقفل", "Application verrouillée") + '</h2><p id="lkMsg">' + T("أدخل الرقم السري", "Saisissez le code secret") + '</p><div class="dots" id="lkDots"></div><div class="pad" id="lkPad"></div>' +
      '<button class="fg" id="lkFg" type="button">' + T("نسيت الرقم السري؟", "Code oublié ?") + '</button><div class="rec" id="lkRec"><input id="lkCode" placeholder="' + T("اكتب كود الاشتراك", "Code d’abonnement") + '" autocomplete="off"><button id="lkGo" type="button">' + T("إلغاء القفل", "Déverrouiller") + '</button></div>';
    document.body.appendChild(root);
    var pin = "", len = p.len || 4, dots = root.querySelector("#lkDots"), msg = root.querySelector("#lkMsg"), pad = root.querySelector("#lkPad"), tm = null;
    function paint() { var h = ""; for (var i = 0; i < len; i++) h += "<i" + (i < pin.length ? ' class="on"' : "") + "></i>"; dots.innerHTML = h; }
    function wait() {
      var q = load(); if (!q) return false; var left = (q.until || 0) - Date.now();
      if (left > 0) { msg.textContent = T("محاولات كثيرة. انتظر ", "Trop d’essais. Attendez ") + Math.ceil(left / 1000) + T(" ثانية", " s"); clearTimeout(tm); tm = setTimeout(function () { if (!wait()) msg.textContent = T("أدخل الرقم السري", "Saisissez le code secret"); }, 500); return true; }
      return false;
    }
    function open() { locked = false; try { localStorage.setItem(LA, String(Date.now())); } catch (e) {} if (root && root.parentNode) root.parentNode.removeChild(root); root = null; reveal(); }
    function press(d) {
      if (wait()) return;
      if (pin.length >= len) return; pin += d; paint();
      if (pin.length === len) {
        var q = load();
        if (q && hp(q.salt, pin) === q.h) { q.fails = 0; q.until = 0; save(q); open(); return; }
        if (q) { q.fails = (q.fails || 0) + 1; if (q.fails >= 5) { q.fails = 0; q.until = Date.now() + 30000; } save(q); }
        dots.classList.add("err"); msg.textContent = T("الرقم غير صحيح", "Code incorrect"); try { navigator.vibrate && navigator.vibrate(120); } catch (e) {}
        setTimeout(function () { pin = ""; paint(); dots.classList.remove("err"); if (!wait()) msg.textContent = T("حاول مرة أخرى", "Réessayez"); }, 420);
      }
    }
    var keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "⌫"];
    pad.innerHTML = keys.map(function (k) { return k === "" ? "<span></span>" : '<button type="button" data-k="' + k + '"' + (k === "⌫" ? ' class="ghost"' : "") + ">" + k + "</button>"; }).join("");
    pad.onclick = function (e) { var b = e.target.closest("button"); if (!b) return; var k = b.dataset.k; if (k === "⌫") { pin = pin.slice(0, -1); paint(); } else press(k); };
    root.querySelector("#lkFg").onclick = function () { root.querySelector("#lkRec").style.display = "block"; this.style.display = "none"; };
    root.querySelector("#lkGo").onclick = async function () {
      var v = String(root.querySelector("#lkCode").value || "").trim().toUpperCase(), ok = false;
      try { var rec = await KLicense.get("license"); ok = !!(rec && rec.code && String(rec.code).trim().toUpperCase() === v && v); } catch (e) {}
      if (ok) { API.off(); open(); } else { msg.textContent = T("الكود غير مطابق لاشتراكك", "Code différent de votre abonnement"); }
    };
    paint(); wait(); reveal();
  }

  function track() {
    API.touch();
    setInterval(API.touch, 10000);
    document.addEventListener("visibilitychange", function () { if (document.hidden) API.touch(); else if (API.needed() && !locked) show(); });
    window.addEventListener("pagehide", API.touch);
  }
  try { if (API.needed()) show(); else reveal(); track(); } catch (e) { reveal(); }
})();
