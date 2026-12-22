/* profile.js — هوية المركز أو المدرسة (الاسم والشعار) لنسخة المراكز.
   يُخزَّن في نفس إعدادات البطاقات (kanashi_card_cfg: school + logo) فتظهر تلقائيًا في البطاقات والإيصالات،
   وتستعمله الصفحات الأخرى (التقارير، الوثائق، الطباعة) عبر KProfile.load(). لا يمس أي بيانات أخرى. */
(function () {
  const KEY = "kanashi_card_cfg", SKIP = "kanashi_profile_skip";
  const esc = v => String(v == null ? "" : v).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const demo = () => { try { return localStorage.getItem("kanashi_demo") === "1"; } catch (e) { return false; } };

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

  /* نافذة الاسم والشعار. opts: {ask:true} عند الطلب لأول مرة (يظهر زر «لاحقًا»)، onSave: دالة بعد الحفظ */
  function edit(opts) {
    opts = opts || {};
    if (document.getElementById("kpModal")) return;
    const cur = get(); let logo = cur.logo;
    const m = document.createElement("div"); m.id = "kpModal";
    m.style.cssText = "position:fixed;inset:0;z-index:99999;background:rgba(15,23,42,.62);display:flex;align-items:center;justify-content:center;padding:16px;direction:rtl;font-family:'Cairo','Segoe UI',Tahoma,sans-serif;";
    m.innerHTML =
      '<div style="background:#fff;border-radius:22px;width:100%;max-width:380px;padding:22px 18px;box-shadow:0 20px 50px rgba(0,0,0,.3);max-height:92vh;overflow:auto;">' +
      '<div style="text-align:center;font-weight:900;font-size:1.15rem;color:#0f172a;margin-bottom:4px;">هوية المركز أو المدرسة</div>' +
      '<div style="text-align:center;color:#64748b;font-size:.82rem;font-weight:600;line-height:1.7;margin-bottom:14px;">يظهر الاسم والشعار على البطاقات والإيصالات والتقارير وكل الوثائق.</div>' +
      '<label style="display:block;font-weight:800;font-size:.85rem;color:#475569;margin-bottom:6px;">اسم المدرسة أو المركز</label>' +
      '<input id="kpName" type="text" maxlength="40" placeholder="مثال: مركز النجاح للدعم" style="width:100%;box-sizing:border-box;padding:13px 14px;border:2px solid #e2e8f0;border-radius:14px;font:inherit;font-weight:700;font-size:1rem;margin-bottom:12px;">' +
      '<label style="display:block;font-weight:800;font-size:.85rem;color:#475569;margin-bottom:6px;">الشعار (اختياري)</label>' +
      '<div style="display:flex;align-items:center;gap:10px;margin-bottom:16px;">' +
      '<div id="kpPrev" style="width:64px;height:64px;border-radius:14px;border:2px dashed #cbd5e1;background:#f8fafc;display:flex;align-items:center;justify-content:center;overflow:hidden;flex-shrink:0;color:#94a3b8;font-size:.7rem;font-weight:700;text-align:center;">بلا شعار</div>' +
      '<label style="flex:1;margin:0;text-align:center;background:#eff6ff;color:#2563eb;border-radius:12px;padding:12px;cursor:pointer;font-weight:800;">اختيار صورة<input id="kpFile" type="file" accept="image/*" style="display:none"></label>' +
      '<button id="kpDel" type="button" style="border:none;background:#fee2e2;color:#b91c1c;border-radius:12px;padding:12px 14px;font:inherit;font-weight:800;cursor:pointer;">حذف</button></div>' +
      '<button id="kpSave" type="button" style="width:100%;border:none;border-radius:14px;padding:14px;background:#2563eb;color:#fff;font:inherit;font-weight:900;font-size:1rem;cursor:pointer;margin-bottom:8px;">حفظ</button>' +
      '<button id="kpLater" type="button" style="width:100%;border:none;border-radius:14px;padding:12px;background:#e2e8f0;color:#0f172a;font:inherit;font-weight:800;cursor:pointer;">' + (opts.ask ? "لاحقًا" : "إلغاء") + "</button></div>";
    document.body.appendChild(m);
    const $ = id => m.querySelector("#" + id);
    const paint = () => { $("kpPrev").innerHTML = logo ? '<img src="' + esc(logo) + '" alt="" style="width:100%;height:100%;object-fit:contain;">' : "بلا شعار"; $("kpDel").style.display = logo ? "" : "none"; };
    $("kpName").value = cur.name; paint();
    $("kpFile").onchange = async e => { const d = await pickLogo(e.target.files && e.target.files[0]); if (d) { logo = d; paint(); } else alert("تعذّر قراءة الصورة."); e.target.value = ""; };
    $("kpDel").onclick = () => { logo = ""; paint(); };
    const close = () => m.remove();
    $("kpLater").onclick = () => { if (opts.ask) { try { localStorage.setItem(SKIP, "1"); } catch (e) {} } close(); };
    $("kpSave").onclick = () => {
      const name = $("kpName").value.trim();
      if (!name) { alert("اكتب اسم المدرسة أو المركز."); $("kpName").focus(); return; }
      if (!save(name, logo)) { alert("تعذّر الحفظ: الصورة كبيرة والذاكرة ممتلئة. جرّب شعارًا أصغر."); return; }
      try { localStorage.removeItem(SKIP); } catch (e) {}
      close(); if (typeof opts.onSave === "function") opts.onSave(get());
    };
  }

  /* يطلب الاسم والشعار مرة واحدة في نسخة المراكز إن لم يُدخلا ولم يتجاوزهما المستخدم */
  async function askOnce(onSave) {
    try {
      if (demo() || !(await isCenter())) return;
      if (get().name || localStorage.getItem(SKIP) === "1") return;
      edit({ ask: true, onSave });
    } catch (e) {}
  }

  const api = { get, save, load, isCenter, edit, askOnce, headHtml, mountPrintHead, esc, current: null };
  window.KProfile = api;
  if (window.KLicense) load().then(p => { api.current = p; });
})();
