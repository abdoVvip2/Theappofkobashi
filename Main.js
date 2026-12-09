// نافذة Electron لتشغيل كناشي كتطبيق سطح مكتب
// التشغيل: npm install ثم npm start
const { app, BrowserWindow } = require('electron');
const path = require('path');

function createWindow() {
  const win = new BrowserWindow({
    width: 1000,
    height: 800,
    title: 'كناشي',
    icon: path.join(__dirname, 'icon-512.png'),
    webPreferences: { contextIsolation: true }
  });
  win.setMenu(null);
  win.loadFile(path.join(__dirname, 'index.html'));
}

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
