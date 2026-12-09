/* pwa.js — تسجيل Service Worker + مؤشر الاتصال + زر تثبيت التطبيق */
(function () {
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }

  // مؤشر انقطاع/عودة الإنترنت
  let toast;
  function show(text, ok) {
    if (!toast) {
      toast = document.createElement('div');
      toast.style.cssText = 'position:fixed;bottom:18px;left:50%;transform:translateX(-50%);z-index:100000;padding:10px 18px;border-radius:12px;font:700 .85rem Cairo,Tajawal,sans-serif;color:#fff;box-shadow:0 8px 24px rgba(0,0,0,.2);transition:opacity .3s;direction:rtl;max-width:90%;text-align:center';
      document.body.appendChild(toast);
    }
    toast.textContent = text;
    toast.style.background = ok ? '#16a34a' : '#475569';
    toast.style.opacity = '1';
    clearTimeout(toast._t);
    toast._t = setTimeout(() => { toast.style.opacity = '0'; }, 3000);
  }
  window.addEventListener('offline', () => show('أنت تعمل الآن دون اتصال — بياناتك محفوظة على جهازك', false));
  window.addEventListener('online', () => show('عاد الاتصال بالإنترنت', true));

  // زر التثبيت
  let deferred = null;
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault(); deferred = e;
    document.dispatchEvent(new CustomEvent('kanashi-installable'));
  });
  window.addEventListener('appinstalled', () => { deferred = null; document.dispatchEvent(new CustomEvent('kanashi-installed')); });
  window.kanashiInstall = async function () {
    if (!deferred) return false;
    deferred.prompt();
    await deferred.userChoice.catch(() => {});
    deferred = null;
    return true;
  };
})();

/* ───────── وضع العرض التجريبي: قاعدة بيانات منفصلة ببيانات وهمية، وبياناتك الحقيقية لا تُمسّ ───────── */
(function () {
  const FLAG = "kanashi_demo", DEMO_DB = "kanashi_demo_db";
  const isDemo = () => { try { return localStorage.getItem(FLAG) === "1"; } catch (e) { return false; } };

  async function seed() {
    await new Promise(r => { const d = indexedDB.deleteDatabase(DEMO_DB); d.onsuccess = d.onerror = d.onblocked = () => r(); });
    const db = await new Promise((res, rej) => {
      const r = indexedDB.open(DEMO_DB, 2);
      r.onupgradeneeded = () => { for (const n of ["students", "groups", "expenses"]) if (!r.result.objectStoreNames.contains(n)) r.result.createObjectStore(n, { keyPath: "id" }); };
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    });
    const names = ["أحمد بن علي","سارة مرابط","يوسف حداد","ليلى قاسمي","إسلام بوعلام","مريم شريف","ياسين عمراني","نور الهدى بلقاسم","رفيق بن عيسى","آية زروقي","عبد الرحمن سعدي","هاجر منصوري","وليد بوقرة","إيمان لعرابي"];
    const groups = [
      { id: 1, name: "الأولى ثانوي — فوج أ", price: 2000, sessionsCount: 4, schedule: [{ day: "الأحد", time: "16:00", endTime: "17:30" }, { day: "الأربعاء", time: "16:00", endTime: "17:30" }] },
      { id: 2, name: "الثانية ثانوي — علوم", price: 2500, sessionsCount: 4, schedule: [{ day: "الاثنين", time: "15:00", endTime: "16:30" }] },
      { id: 3, name: "الثالثة ثانوي — بكالوريا", price: 3000, sessionsCount: 4, schedule: [{ day: "الخميس", time: "17:00", endTime: "19:00" }] }
    ];
    const now = Date.now(), DAY = 86400000;
    const dstr = k => { const d = new Date(now - k * DAY); return d.getDate() + "/" + (d.getMonth() + 1); };
    const students = names.map((name, i) => {
      const g = groups[i % 3], n = g.sessionsCount, price = g.price, kind = i % 5;
      // 0: انتهت الدورة نقدًا | 1: دين حصتان | 2: حصة أخيرة نقدًا | 3: دين 3 حصص | 4: بداية دورة نقدًا
      const filled = [4, 2, 3, 3, 1][kind], cash = [true, false, true, false, true][kind];
      const attendance = Array(n).fill(""), dates = Array(n).fill("");
      for (let k = 0; k < filled; k++) { attendance[k] = (!cash && i % 7 === 0 && k === 1) ? "absent" : "present"; dates[k] = dstr((filled - k) * 3); }
      const cycles = [];
      let paid = 0;
      if (i < 7) {
        cycles.push({ cycleNum: 1, maxSessions: n, paymentMode: "cash", groupPrice: price, paidAmount: price, debtAmount: 0,
          sessions: Array.from({ length: n }, (_, k) => ({ status: "present", date: dstr(40 - k * 3), pay: "cash" })), startDate: now - 45 * DAY, completedAt: now - 28 * DAY });
        paid += price;
      }
      if (cash) paid += price;
      const debt = cash ? 0 : Math.round(price / n) * filled;
      return { id: now - i * 1000 - 1, name, phone: "05" + (50 + (i % 4)) + String(100000 + i * 7919).slice(0, 6), group: g.name,
        paid, debt, paymentMode: cash ? "cash" : "debt", attendance, dates, cycles, history: [], cycleStartDate: now - 12 * DAY, registeredAt: now - 60 * DAY };
    });
    const tx = db.transaction(["students", "groups", "expenses"], "readwrite");
    groups.forEach(g => tx.objectStore("groups").put(g));
    students.forEach(s => tx.objectStore("students").put(s));
    tx.objectStore("expenses").put({ id: now - 1, name: "إيجار القاعة", amount: 12000 });
    tx.objectStore("expenses").put({ id: now - 2, name: "أوراق وطباعة", amount: 3500 });
    await new Promise((res, rej) => { tx.oncomplete = res; tx.onerror = () => rej(tx.error); });
    db.close();
  }

  window.KDemo = {
    isDemo,
    async enable() {
      if (!confirm("سيُفتح التطبيق ببيانات تجريبية وهمية في مساحة منفصلة، ولن تتأثر بياناتك الحقيقية. تريد المتابعة؟")) return;
      try { await seed(); localStorage.setItem(FLAG, "1"); location.href = "home.html"; }
      catch (e) { alert("تعذر تجهيز الوضع التجريبي."); }
    },
    async disable() {
      if (!confirm("الخروج من الوضع التجريبي وحذف بياناته الوهمية؟ بياناتك الحقيقية آمنة.")) return;
      try { localStorage.removeItem(FLAG); localStorage.removeItem("kanashi_receipts_demo"); localStorage.removeItem("kanashi_receipt_seq_demo"); } catch (e) {}
      await new Promise(r => { const d = indexedDB.deleteDatabase(DEMO_DB); d.onsuccess = d.onerror = d.onblocked = () => r(); });
      location.href = "home.html";
    }
  };

  if (isDemo()) {
    const add = () => {
      const b = document.createElement("div");
      b.style.cssText = "position:fixed;top:0;left:0;right:0;z-index:100002;background:#f59e0b;color:#3b2204;font:800 .82rem Cairo,Tajawal,sans-serif;padding:7px 12px;display:flex;justify-content:center;align-items:center;gap:12px;direction:rtl;box-shadow:0 2px 10px rgba(0,0,0,.2)";
      b.innerHTML = '<span>وضع العرض التجريبي — بيانات وهمية</span><button style="border:none;background:#3b2204;color:#fff;font:inherit;padding:4px 12px;border-radius:99px;cursor:pointer">خروج</button>';
      b.querySelector("button").onclick = () => KDemo.disable();
      document.body.appendChild(b);
      document.body.style.paddingTop = "calc(" + (getComputedStyle(document.body).paddingTop || "0px") + " + 34px)";
    };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", add); else add();
  }
})();
