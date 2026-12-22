/* pdfkit.js — أدوات مشتركة لبناء ملف PDF محليًا من صور JPEG (دون مكتبة أو خادم) وحفظه أو مشاركته */
(function () {
  function buildPdf(pages) {
    const enc = new TextEncoder(), chunks = [], offsets = [];
    let len = 0;
    const push = x => { const b = typeof x === "string" ? enc.encode(x) : x; chunks.push(b); len += b.length; };
    const W = 595.28, H = 841.89, n = pages.length;
    push("%PDF-1.4\n");
    offsets[1] = len; push("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");
    offsets[2] = len;
    push("2 0 obj\n<< /Type /Pages /Count " + n + " /Kids [" + pages.map((_, i) => (3 + i * 3) + " 0 R").join(" ") + "] >>\nendobj\n");
    pages.forEach((p, i) => {
      const pg = 3 + i * 3, ct = pg + 1, im = pg + 2;
      offsets[pg] = len;
      push(pg + " 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 " + W + " " + H + "] /Resources << /XObject << /Im0 " + im + " 0 R >> >> /Contents " + ct + " 0 R >>\nendobj\n");
      const content = "q " + W + " 0 0 " + H + " 0 0 cm /Im0 Do Q";
      offsets[ct] = len;
      push(ct + " 0 obj\n<< /Length " + content.length + " >>\nstream\n" + content + "\nendstream\nendobj\n");
      offsets[im] = len;
      push(im + " 0 obj\n<< /Type /XObject /Subtype /Image /Width " + p.w + " /Height " + p.h + " /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length " + p.data.length + " >>\nstream\n");
      push(p.data); push("\nendstream\nendobj\n");
    });
    const total = 2 + n * 3, xrefAt = len;
    let x = "xref\n0 " + (total + 1) + "\n0000000000 65535 f \n";
    for (let k = 1; k <= total; k++) x += String(offsets[k]).padStart(10, "0") + " 00000 n \n";
    push(x + "trailer\n<< /Size " + (total + 1) + " /Root 1 0 R >>\nstartxref\n" + xrefAt + "\n%%EOF");
    return new Blob(chunks, { type: "application/pdf" });
  }
  /* لوحة (canvas) بنسبة A4 → صفحة JPEG */
  function pageFromCanvas(pc) {
    const b64 = pc.toDataURL("image/jpeg", 0.92).split(",")[1];
    const bin = atob(b64), data = new Uint8Array(bin.length);
    for (let k = 0; k < bin.length; k++) data[k] = bin.charCodeAt(k);
    return { data, w: pc.width, h: pc.height };
  }
  /* لوحة طويلة → عدة صفحات A4 */
  function canvasToPages(canvas) {
    const pageH = Math.round(canvas.width * 841.89 / 595.28), out = [];
    for (let y = 0; y < canvas.height; y += pageH) {
      const pc = document.createElement("canvas");
      pc.width = canvas.width; pc.height = pageH;
      const ctx = pc.getContext("2d");
      ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, pc.width, pc.height);
      ctx.drawImage(canvas, 0, y, canvas.width, Math.min(pageH, canvas.height - y), 0, 0, canvas.width, Math.min(pageH, canvas.height - y));
      out.push(pageFromCanvas(pc));
    }
    return out;
  }
  function saveBlob(blob, name) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }
  /* مشاركة ملف إن دعمها المتصفح، وإلا تحميله. تُرجع "shared" أو "saved" أو "cancel" */
  async function shareOrSave(blob, name, title) {
    try {
      const f = new File([blob], name, { type: blob.type });
      if (navigator.canShare && navigator.canShare({ files: [f] })) {
        await navigator.share({ files: [f], title: title || name });
        return "shared";
      }
    } catch (e) { if (e && e.name === "AbortError") return "cancel"; }
    saveBlob(blob, name);
    return "saved";
  }
  function csvBlob(rows) {
    const q = v => '"' + String(v == null ? "" : v).replace(/"/g, '""') + '"';
    const c = window.KProfile && KProfile.current;                    // نسخة المراكز: اسم المدرسة أول سطر
    if (c && c.name) rows = [[c.name]].concat(rows);
    return new Blob(["\ufeff" + rows.map(r => r.map(q).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" });
  }
  window.KPdf = { buildPdf, pageFromCanvas, canvasToPages, saveBlob, shareOrSave, csvBlob };
})();
