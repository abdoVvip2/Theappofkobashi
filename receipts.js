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

  window.waNum = waNum;
  window.KReceipts = { list: read, add, get, remove, toast };
})();
