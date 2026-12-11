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
    const S = (day, t, e) => ({ day, time: t, endTime: e });
    const groups = [
      { id: 1, name: "الأولى ثانوي — فوج أ", price: 2000, sessionsCount: 4, schedule: [S("الأحد", "16:00", "17:30"), S("الأربعاء", "16:00", "17:30")] },
      { id: 2, name: "الثانية ثانوي — علوم", price: 2500, sessionsCount: 4, schedule: [S("الاثنين", "15:00", "16:30"), S("الخميس", "15:00", "16:30")] },
      { id: 3, name: "الثالثة ثانوي — بكالوريا", price: 3000, sessionsCount: 4, schedule: [S("الخميس", "17:00", "19:00")] },
      { id: 4, name: "الرابعة متوسط — فوج ب", price: 1800, sessionsCount: 4, schedule: [S("الأحد", "17:00", "18:30")] },
      { id: 5, name: "اللغة الفرنسية — مستوى 2", price: 2200, sessionsCount: 4, schedule: [S("الثلاثاء", "16:00", "17:30"), S("السبت", "10:00", "11:30")] },
      { id: 6, name: "الفيزياء — بكالوريا", price: 2800, sessionsCount: 4, schedule: [S("الاثنين", "17:00", "18:30"), S("الأربعاء", "18:00", "19:30")] }
    ];
    const now = Date.now(), DAY = 86400000;
    const dstr = k => { const d = new Date(now - k * DAY); return d.getDate() + "/" + (d.getMonth() + 1); };
    const students = names.map((name, i) => {
      const g = groups[i % 6], n = g.sessionsCount, price = g.price, kind = i % 5;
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
    await seedCenter(groups, students);
  }

  async function seedCenter(groups, students) {
    await new Promise(r => { const d = indexedDB.deleteDatabase("kanashi_center_demo"); d.onsuccess = d.onerror = d.onblocked = () => r(); });
    const c = await new Promise((res, rej) => {
      const r = indexedDB.open("kanashi_center_demo", 1);
      r.onupgradeneeded = () => { for (const n of ["teachers", "rooms", "assign", "parents", "payouts"]) r.result.createObjectStore(n, { keyPath: n === "assign" ? "group" : "id" }); };
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    });
    const T = [
      { id: 11, name: "أ. ياسين مرابط", subject: "رياضيات", phone: "0550112233", payType: "percent", rate: 40 },
      { id: 12, name: "أ. سميرة بن عمر", subject: "فيزياء", phone: "0661223344", payType: "session", rate: 1200 },
      { id: 13, name: "أ. كمال حداد", subject: "علوم طبيعية", phone: "0770334455", payType: "monthly", rate: 12000 },
      { id: 14, name: "أ. نادية قاسمي", subject: "لغة فرنسية", phone: "0555445566", payType: "session", rate: 1000 }
    ];
    const R = [{ id: 21, name: "القاعة 1", capacity: 20 }, { id: 22, name: "القاعة 2", capacity: 12 }, { id: 23, name: "القاعة الكبرى", capacity: 30 }];
    const A = [
      { group: groups[0].name, teacherId: 11, roomId: 21 }, { group: groups[1].name, teacherId: 13, roomId: 22 },
      { group: groups[2].name, teacherId: 11, roomId: 23 }, { group: groups[3].name, teacherId: 14, roomId: 21 },
      { group: groups[4].name, teacherId: 14, roomId: 22 }, { group: groups[5].name, teacherId: 12, roomId: 23 }
    ];
    // تعارض مقصود للعرض: فوجا الأحد 16:00 و17:00 في القاعة 1 (الأول 16:00–17:30 والرابع 17:00–18:30)
    const P = [
      { id: 31, name: "السيد عبد الحميد بن علي", phone: "0550998877", studentIds: [students[0].id, students[6].id] },
      { id: 32, name: "السيدة فتيحة شريف", phone: "0661887766", studentIds: [students[5].id, students[11].id] },
      { id: 33, name: "السيد رشيد حداد", phone: "0770776655", studentIds: [students[2].id] }
    ];
    const now = new Date(), ym = now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0");
    const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1), pym = prev.getFullYear() + "-" + String(prev.getMonth() + 1).padStart(2, "0");
    const PY = [{ id: 41, teacherId: 13, month: ym, amount: 15000, note: "دفعة أولى", ts: Date.now() - 86400000 }, { id: 42, teacherId: 13, month: pym, amount: 30000, note: "", ts: Date.now() - 32 * 86400000 }, { id: 43, teacherId: 11, month: pym, amount: 22000, note: "", ts: Date.now() - 31 * 86400000 }];
    const tx = c.transaction(["teachers", "rooms", "assign", "parents", "payouts"], "readwrite");
    T.forEach(x => tx.objectStore("teachers").put(x)); R.forEach(x => tx.objectStore("rooms").put(x));
    A.forEach(x => tx.objectStore("assign").put(x)); P.forEach(x => tx.objectStore("parents").put(x)); PY.forEach(x => tx.objectStore("payouts").put(x));
    await new Promise((res, rej) => { tx.oncomplete = res; tx.onerror = () => rej(tx.error); });
    c.close();
    // إيصالات تجريبية: هذا الشهر والشهر السابق (لتعمل لوحة المدير والنسب)
    const rc = [], seq = 0; let n = 0;
    students.forEach((s, i) => { const g = groups.find(x => x.name === s.group); if (!g) return;
      rc.push({ no: ++n, ts: Date.now() - (i % 9) * 86400000, studentId: s.id, name: s.name, group: s.group, amount: s.paymentMode === "debt" ? Math.round(g.price / 2) : g.price, kind: "cycle", remainingDebt: 0 });
      if (i < 7) rc.push({ no: ++n, ts: Date.now() - (33 + i) * 86400000, studentId: s.id, name: s.name, group: s.group, amount: g.price, kind: "cycle", remainingDebt: 0 }); });
    try { localStorage.setItem("kanashi_receipts_demo", JSON.stringify(rc)); localStorage.setItem("kanashi_receipt_seq_demo", String(n)); } catch (e) {}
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
      await new Promise(r => { const d = indexedDB.deleteDatabase("kanashi_center_demo"); d.onsuccess = d.onerror = d.onblocked = () => r(); });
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
