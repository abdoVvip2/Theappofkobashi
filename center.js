/* center.js — أدوات مشتركة لنسخة المراكز والمدارس (قاعدة بيانات منفصلة kanashi_center، لا تمسّ بيانات التلاميذ) */
(function () {
  const demo = () => { try { return localStorage.getItem("kanashi_demo") === "1"; } catch (e) { return false; } };
  const MAIN = () => demo() ? "kanashi_demo_db" : "kanashi_db";
  const CDB = () => demo() ? "kanashi_center_demo" : "kanashi_center";
  const STORES = ["teachers", "rooms", "assign", "parents", "payouts"];
  const DAYS = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];

  let _c = null;
  function openC() {
    return new Promise((res, rej) => {
      const r = indexedDB.open(CDB(), 1);
      r.onupgradeneeded = () => { for (const s of STORES) if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s, { keyPath: s === "assign" ? "group" : "id" }); };
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    });
  }
  const db = async () => _c || (_c = await openC());
  async function all(s) { const d = await db(); return new Promise(res => { const q = d.transaction(s).objectStore(s).getAll(); q.onsuccess = () => res(q.result || []); q.onerror = () => res([]); }); }
  async function put(s, v) { const d = await db(); return new Promise((res, rej) => { const t = d.transaction(s, "readwrite"); t.objectStore(s).put(v); t.oncomplete = () => res(v); t.onerror = () => rej(t.error); }); }
  async function del(s, k) { const d = await db(); return new Promise(res => { const t = d.transaction(s, "readwrite"); t.objectStore(s).delete(k); t.oncomplete = () => res(true); t.onerror = () => res(false); }); }

  /* قراءة/كتابة قاعدة التلاميذ والأفواج (لا تُنشأ إن لم تكن موجودة) */
  function openMain() {
    return new Promise(res => {
      const r = indexedDB.open(MAIN());
      r.onupgradeneeded = () => { try { r.transaction.abort(); } catch (e) {} };
      r.onsuccess = () => res(r.result); r.onerror = () => res(null);
    });
  }
  async function mainAll(store) {
    const d = await openMain(); if (!d) return [];
    return new Promise(res => {
      try { if (!d.objectStoreNames.contains(store)) { d.close(); return res([]); }
        const q = d.transaction(store).objectStore(store).getAll(); q.onsuccess = () => { d.close(); res(q.result || []); }; q.onerror = () => { d.close(); res([]); };
      } catch (e) { res([]); }
    });
  }
  async function mainPut(store, v) {
    const d = await openMain(); if (!d) return false;
    return new Promise(res => { const t = d.transaction(store, "readwrite"); t.objectStore(store).put(v); t.oncomplete = () => { d.close(); res(true); }; t.onerror = () => { d.close(); res(false); }; });
  }

  /* حماية الصفحة: لا تُفتح إلا باشتراك المراكز (أو الوضع التجريبي) */
  async function guard() {
    const p = await KLicense.getPlan();
    if (p !== "center") { location.replace("home.html?locked=center"); return false; }
    return true;
  }

  /* ───── أدوات الوقت والجدول ───── */
  const toMin = t => { const m = /^(\d{1,2}):(\d{2})/.exec(t || ""); return m ? (+m[1]) * 60 + (+m[2]) : null; };
  const fmtMin = n => String(Math.floor(n / 60)).padStart(2, "0") + ":" + String(n % 60).padStart(2, "0");
  function slotsOf(g) {
    const sc = (g.schedule && g.schedule.length) ? g.schedule : [{ day: g.day, time: g.time, endTime: "" }];
    return sc.map(s => { const a = toMin(s.time); if (a === null || !s.day) return null; const e = toMin(s.endTime); return { day: s.day, start: a, end: e !== null && e > a ? e : a + 90, guessedEnd: !(e !== null && e > a) }; }).filter(Boolean);
  }
  /* تعارضات: نفس القاعة أو نفس المعلم في وقتين متداخلين */
  function conflicts(groups, assign) {
    const A = {}; assign.forEach(a => A[a.group] = a);
    const out = [];
    for (let i = 0; i < groups.length; i++) for (let j = i + 1; j < groups.length; j++) {
      const g1 = groups[i], g2 = groups[j], a1 = A[g1.name] || {}, a2 = A[g2.name] || {};
      for (const s1 of slotsOf(g1)) for (const s2 of slotsOf(g2)) {
        if (s1.day !== s2.day || !(s1.start < s2.end && s2.start < s1.end)) continue;
        const from = Math.max(s1.start, s2.start), to = Math.min(s1.end, s2.end);
        if (a1.roomId && a1.roomId === a2.roomId) out.push({ type: "room", id: a1.roomId, a: g1.name, b: g2.name, day: s1.day, from, to });
        if (a1.teacherId && a1.teacherId === a2.teacherId) out.push({ type: "teacher", id: a1.teacherId, a: g1.name, b: g2.name, day: s1.day, from, to });
      }
    }
    return out;
  }

  /* ───── الأشهر والمستحقات ───── */
  const ymNow = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0"); };
  const ymOfTs = ts => { const d = new Date(ts); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0"); };
  const prevYm = ym => { const [y, m] = ym.split("-").map(Number); const d = new Date(y, m - 2, 1); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0"); };
  const ymLabel = ym => { const [y, m] = ym.split("-").map(Number); return ["", "جانفي", "فيفري", "مارس", "أفريل", "ماي", "جوان", "جويلية", "أوت", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"][m] + " " + y; };

  /* عدد الحصص المنعقدة لفوج في شهر: تواريخ مميزة d/m مسجلة عند تلاميذه */
  function sessionsHeld(groupName, students, ym) {
    const month = Number(ym.split("-")[1]); const set = new Set();
    students.filter(s => s.group === groupName).forEach(s => (s.dates || []).forEach((d, i) => {
      if (!d || !(s.attendance || [])[i] || s.attendance[i] === "absent-free") return;
      const m = /^(\d{1,2})\/(\d{1,2})$/.exec(d); if (m && Number(m[2]) === month) set.add(d);
    }));
    return set.size;
  }
  function dues(t, ym, ctx) {
    const gs = ctx.assign.filter(a => a.teacherId === t.id).map(a => a.group);
    const rate = Number(t.rate) || 0; let base = 0, sessions = 0, income = 0;
    if (t.payType === "session") { gs.forEach(g => sessions += sessionsHeld(g, ctx.students, ym)); base = sessions * rate; }
    else if (t.payType === "percent") { income = ctx.receipts.filter(r => ymOfTs(r.ts) === ym && gs.includes(r.group)).reduce((x, r) => x + (Number(r.amount) || 0), 0); base = Math.round(income * rate / 100); }
    else base = rate;
    const paid = ctx.payouts.filter(p => p.teacherId === t.id && p.month === ym).reduce((x, p) => x + (Number(p.amount) || 0), 0);
    return { groups: gs, sessions, income, base, paid, left: base - paid };
  }

  const money = n => (Math.round(Number(n) || 0)).toLocaleString("en-US").replace(/,/g, "\u00a0");
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const csv = (name, rows) => {
    const cp = window.KProfile && KProfile.current;                    // اسم المدرسة أول سطر
    if (cp && cp.name) rows = [[cp.name]].concat(rows);
    const body = "﻿" + rows.map(r => r.map(c => '"' + String(c == null ? "" : c).replace(/"/g, '""') + '"').join(",")).join("\r\n");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([body], { type: "text/csv;charset=utf-8" })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  };
  function toast(msg) {
    const el = document.createElement("div"); el.className = "c-toast"; el.textContent = msg; document.body.appendChild(el); setTimeout(() => el.remove(), 2600);
  }
  const uid = () => Date.now() * 1000 + Math.floor(Math.random() * 1000);

  window.KCenter = { all, put, del, mainAll, mainPut, guard, DAYS, toMin, fmtMin, slotsOf, conflicts, ymNow, ymOfTs, prevYm, ymLabel, sessionsHeld, dues, money, esc, csv, toast, uid, demo };
})();
