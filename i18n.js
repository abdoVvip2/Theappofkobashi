/* i18n.js — واجهة عربية / فرنسية. العربية هي الأصل، والفرنسية تُطبَّق بالقاموس i18n-fr.js */
(function () {
  var K = "kanashi_lang";
  function get() { try { return localStorage.getItem(K) === "fr" ? "fr" : "ar"; } catch (e) { return "ar"; } }
  var lang = get();
  var AR = /[؀-ۿ]/;

  window.KI18n = {
    get: get,
    set: function (l) { try { localStorage.setItem(K, l); } catch (e) {} location.reload(); },
    toggle: function () { this.set(get() === "fr" ? "ar" : "fr"); }
  };

  function label() {
    var b = document.getElementById("langBtn");
    if (b) b.textContent = lang === "fr" ? "ع" : "FR";
  }

  if (lang !== "fr") { document.addEventListener("DOMContentLoaded", label); return; }

  var D = window.KI18N_FR;
  if (!D) return;
  var de = document.documentElement;
  de.setAttribute("lang", "fr"); de.setAttribute("dir", "ltr");

  var POST = (D.post || []).map(function (p) { return [new RegExp(p[0], "g"), p[1]]; });
  var EX = D.ex, PAT = D.pat.map(function (p) { return [new RegExp(p[0]), p[1]]; });
  var keys = Object.keys(EX).filter(function (k) { return k.length >= 5; }).sort(function (a, b) { return b.length - a.length; });
  function esc(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }
  var BIG = keys.length ? new RegExp("(^|[^\\u0600-\\u06FF])(" + keys.map(esc).join("|") + ")(?![\\u0600-\\u06FF])", "g") : null;

  function tr(str) {
    if (!str || !AR.test(str)) return str;
    var m = str.match(/^(\s*)([\s\S]*?)(\s*)$/), lead = m[1], core = m[2].replace(/\s+/g, " "), tail = m[3];
    if (!core) return str;
    var out;
    if (EX.hasOwnProperty(core)) out = EX[core];
    else {
      for (var i = 0; i < PAT.length; i++) if (PAT[i][0].test(core)) { out = core.replace(PAT[i][0], PAT[i][1]); break; }
      if (out === undefined) {
        out = core;
        if (BIG) out = out.replace(BIG, function (_, p, k) { return p + EX[k]; });
        for (var j = 0; j < POST.length; j++) out = out.replace(POST[j][0], POST[j][1]);
        out = out.replace(/(\d)\s*دج/g, "$1 DA").replace(/دج/g, "DA").replace(/،/g, ",").replace(/؟/g, " ?");
      }
    }
    return lead + out + tail;
  }
  window.KI18n.tr = tr;

  var ATTRS = ["placeholder", "title", "aria-label", "alt", "value"];
  function node(n) {
    if (n.nodeType === 3) {
      var p = n.parentNode;
      if (p && (p.nodeName === "SCRIPT" || p.nodeName === "STYLE" || (p.closest && p.closest("[data-noi18n]")))) return;
      var v = n.nodeValue;
      if (AR.test(v)) { var t = tr(v); if (t !== v) n.nodeValue = t; }
    } else if (n.nodeType === 1) {
      if (n.nodeName === "SCRIPT" || n.nodeName === "STYLE" || n.hasAttribute("data-noi18n")) return;
      for (var i = 0; i < ATTRS.length; i++) {
        var a = ATTRS[i];
        if (a === "value" && !(n.nodeName === "INPUT" && /^(button|submit)$/.test(n.type))) continue;
        var av = n.getAttribute(a);
        if (av && AR.test(av)) { var tv = tr(av); if (tv !== av) n.setAttribute(a, tv); }
      }
      for (var c = n.firstChild; c; c = c.nextSibling) node(c);
    }
  }
  var busy = false;
  function run(root) { busy = true; try { node(root); } finally { busy = false; } }

  /* حوارات المتصفح */
  ["alert", "confirm", "prompt"].forEach(function (f) {
    var o = window[f];
    window[f] = function (m, d) { return o.call(window, tr(String(m)), d === undefined ? d : tr(String(d))); };
  });

  /* التواريخ والأرقام بالفرنسية */
  ["toLocaleDateString", "toLocaleString", "toLocaleTimeString"].forEach(function (f) {
    var o = Date.prototype[f];
    Date.prototype[f] = function (l, opt) { return o.call(this, (typeof l === "string" && /^ar/.test(l)) ? "fr-FR" : l, opt); };
  });
  var nf = Number.prototype.toLocaleString;
  Number.prototype.toLocaleString = function (l, opt) { return nf.call(this, (typeof l === "string" && /^ar/.test(l)) ? "fr-FR" : l, opt); };

  function start() {
    run(document.documentElement);
    if (document.title) document.title = tr(document.title);
    label();
    new MutationObserver(function (ms) {
      if (busy) return;
      busy = true;
      try {
        ms.forEach(function (m) {
          if (m.type === "childList") m.addedNodes.forEach(function (n) { node(n); });
          else if (m.type === "characterData") node(m.target);
        });
        if (document.title && AR.test(document.title)) document.title = tr(document.title);
      } finally { busy = false; }
    }).observe(document.documentElement, { childList: true, subtree: true, characterData: true });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
