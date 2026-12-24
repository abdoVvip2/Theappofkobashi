/* profile.js — هوية المركز أو المدرسة (الاسم والشعار) لنسخة المراكز.
   يُخزَّن في نفس إعدادات البطاقات (kanashi_card_cfg: school + logo) فتظهر تلقائيًا في البطاقات والإيصالات،
   وتستعمله الصفحات الأخرى (التقارير، الوثائق، الطباعة) عبر KProfile.load(). لا يمس أي بيانات أخرى. */
(function () {
  const KEY = "kanashi_card_cfg";
  const esc = v => String(v == null ? "" : v).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function raw() { try { const o = JSON.parse(localStorage.getItem(KEY) || "{}"); return o && typeof o === "object" ? o : {}; } catch (e) { return {}; } }
  function get() { const c = raw(); return { name: String(c.school || "").trim(), logo: String(c.logo || "") }; }
  function save(name, logo) {
    try { const c = raw(); c.school = String(name || "").trim(); c.logo = logo || ""; localStorage.setItem(KEY, JSON.stringify(c)); return true; }
    catch (e) { return false; }
  }
  async function isCenter() { try { return (await KLicense.getPlan()) === "center"; } catch (e) { return false; } }
  /* الهوية إن كانت النسخة نسخة مراكز وفيها اسم أو شعار، وإلا null */
  async function load() { if (!(await isCenter())) return null; const p = get(); return (p.name || p.logo) ? p : null; }

  /* ترويسة جاهزة داخل HTML (للتقارير التي تُصوَّر إلى PDF) */
  function headHtml(p) {
    if (!p || (!p.name && !p.logo)) return "";
    return '<div style="display:flex;align-items:center;gap:14px;margin-bottom:14px;direction:rtl;">' +
      (p.logo ? '<img src="' + esc(p.logo) + '" alt="" style="height:54px;max-width:120px;object-fit:contain;">' : "") +
      (p.name ? '<div style="font-size:20px;font-weight:900;color:#0f172a;">' + esc(p.name) + "</div>" : "") + "</div>";
  }

  /* ترويسة تظهر عند الطباعة فقط (للصفحات التي تستعمل window.print) */
  async function mountPrintHead() {
    try {
      const p = await load(); if (!p || document.getElementById("kpPrintHead")) return;
      const st = document.createElement("style");
      st.textContent = "#kpPrintHead{display:none}@media print{#kpPrintHead{display:flex!important;align-items:center;gap:12px;margin:0 0 12px;padding:0 0 8px;border-bottom:2px solid #2563eb;direction:rtl;color:#0f172a;font-family:'Cairo','Segoe UI',Tahoma,sans-serif}#kpPrintHead img{height:44px;max-width:110px;object-fit:contain}#kpPrintHead b{font-size:18pt;font-weight:900}}";
      document.head.appendChild(st);
      const d = document.createElement("div"); d.id = "kpPrintHead";
      d.innerHTML = (p.logo ? '<img src="' + esc(p.logo) + '" alt="">' : "") + (p.name ? "<b>" + esc(p.name) + "</b>" : "");
      document.body.insertBefore(d, document.body.firstChild);
    } catch (e) {}
  }

  /* تصغير الشعار إلى 320 بكسل كحد أقصى (PNG) */
  function pickLogo(file) {
    return new Promise(res => {
      if (!file) return res(null);
      const fr = new FileReader();
      fr.onerror = () => res(null);
      fr.onload = () => {
        const im = new Image();
        im.onerror = () => res(null);
        im.onload = () => {
          const k = Math.min(1, 320 / Math.max(im.width, im.height)), c = document.createElement("canvas");
          c.width = Math.max(1, Math.round(im.width * k)); c.height = Math.max(1, Math.round(im.height * k));
          c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
          try { res(c.toDataURL("image/png")); } catch (e) { res(null); }
        };
        im.src = fr.result;
      };
      fr.readAsDataURL(file);
    });
  }

  const api = { get, save, load, isCenter, pickLogo, headHtml, mountPrintHead, esc, current: null };
  window.KProfile = api;
  if (window.KLicense) load().then(p => { api.current = p; });
})();
