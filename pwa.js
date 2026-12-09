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
