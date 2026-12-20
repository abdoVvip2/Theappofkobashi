/* receipts.js — سجل الإيصالات + أدوات مشتركة (رقم واتساب جزائري، رسالة تذكير) */
(function () {
  const demo = () => { try { return localStorage.getItem("kanashi_demo") === "1"; } catch (e) { return false; } };
  const KEY = () => "kanashi_receipts" + (demo() ? "_demo" : "");
  const SEQ = () => "kanashi_receipt_seq" + (demo() ? "_demo" : "");
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY()) || "[]"); } catch (e) { return []; } };
  const write = l => { try { localStorage.setItem(KEY(), JSON.stringify(l.slice(-500))); } catch (e) {} };

  // رقم واتساب: 0555123456 → 213555123456
  function waNum(p) {
    let d = String(p || "").replace(/\D/g, "");
    if (d.startsWith("00")) d = d.slice(2);
    else if (d.startsWith("0")) d = "213" + d.slice(1);
    return d;
  }

  function add(r) {
    let n = 0; try { n = Number(localStorage.getItem(SEQ()) || 0) + 1; localStorage.setItem(SEQ(), String(n)); } catch (e) { n = Date.now() % 100000; }
    const rec = Object.assign({ no: n, ts: Date.now() }, r);
    const l = read(); l.push(rec); write(l);
    return rec;
  }
  const get = no => read().find(x => x.no === Number(no)) || null;
  const remove = no => { const l = read().filter(x => x.no !== Number(no)); write(l); return l.length; };

  function toast(rec) {
    const el = document.createElement("div");
    el.style.cssText = "position:fixed;bottom:18px;left:50%;transform:translateX(-50%);z-index:100001;background:#16a34a;color:#fff;padding:12px 18px;border-radius:14px;font:700 .9rem Cairo,Tajawal,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.3);direction:rtl;display:flex;gap:14px;align-items:center;max-width:92%";
    el.innerHTML = `<span>تم تسجيل دفعة ${rec.amount} دج</span><a href="receipt.html?no=${rec.no}" style="background:#fff;color:#166534;padding:7px 14px;border-radius:10px;text-decoration:none;font-weight:900">عرض الإيصال</a>`;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 9000);
  }

  /* ===== توثيق الإيصال برمز QR =====
     الحمولة: KANASHI:R:1:<الرقم>:<المبلغ>:<الوقت>:<توقيع>. التوقيع يُحسب بمفتاح سرّي مخزَّن على هذا الجهاز فقط،
     والتحقق يقارن ما في الرمز مع السجل المحفوظ هنا، فلا يمكن لأحد اختلاق إيصال صالح دون سجلّك. */
  const SK = "kanashi_rc_secret";
  function secret() {
    try {
      let s = localStorage.getItem(SK);
      if (!s) { const a = new Uint8Array(16); (window.crypto || window.msCrypto).getRandomValues(a); s = Array.from(a, b => b.toString(16).padStart(2, "0")).join(""); localStorage.setItem(SK, s); }
      return s;
    } catch (e) { return "kanashi"; }
  }
  function hash53(str) {
    let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for (let i = 0; i < str.length; i++) { const c = str.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return 4294967296 * (2097151 & h2) + (h1 >>> 0);
  }
  const sig = rec => hash53(secret() + "|" + rec.no + "|" + Number(rec.amount) + "|" + rec.ts + "|" + (rec.studentId || "") + "|" + (rec.kind || "")).toString(36).slice(-8);
  const payload = rec => "KANASHI:R:1:" + rec.no + ":" + Number(rec.amount) + ":" + Number(rec.ts).toString(36) + ":" + sig(rec);
  const isReceiptCode = raw => /^KANASHI:R:/.test(String(raw || "").trim());
  function verify(raw) {
    const m = String(raw || "").trim().match(/^KANASHI:R:1:(\d+):(\d+):([0-9a-z]+):([0-9a-z]+)$/);
    if (!m) return { state: "bad", why: "صيغة الرمز غير مطابقة لإيصالات كناشي." };
    const no = Number(m[1]), amount = Number(m[2]), ts = parseInt(m[3], 36), rec = get(no);
    if (!rec) return { state: "missing", no, amount, why: "لا يوجد إيصال بهذا الرقم في سجل هذا الجهاز." };
    if (Number(rec.amount) !== amount) return { state: "fake", rec, why: "المبلغ في الرمز (" + amount + " دج) يخالف المسجَّل (" + Number(rec.amount) + " دج)." };
    if (Number(rec.ts) !== ts) return { state: "fake", rec, why: "تاريخ الإصدار في الرمز يخالف المسجَّل." };
    if (sig(rec) !== m[4]) return { state: "fake", rec, why: "توقيع الرمز غير صحيح." };
    return { state: "ok", rec };
  }

  window.waNum = waNum;
  window.KReceipts = { list: read, add, get, remove, toast, payload, verify, isReceiptCode };
})();
