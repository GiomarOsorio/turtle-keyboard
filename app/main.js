// Turtle Config window. The interface and the keyboard protocol live in src/.
const { app, BrowserWindow, Menu, session, shell } = require('electron');
const path = require('node:path');

const VID = 0xFEED, PID = 0x7654;
// Raspberry Pi chips in loading mode: RP2040, and RP2350 only to say that it is not the right one.
const BOARDS = { vendor: 0x2E8A, products: [0x0003, 0x000F] };
const isOwn = (origin) => String(origin || '').startsWith('file://');

if (!app.requestSingleInstanceLock()) app.quit();

let win = null;
function open() {
  win = new BrowserWindow({
    width: 1240, height: 820, minWidth: 980, minHeight: 660,
    title: 'Turtle Config', backgroundColor: '#cfd9d2', show: false,
    icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  win.once('ready-to-show', () => win.show());
  win.on('closed', () => { win = null; });
  // The app never navigates away and never opens windows.
  win.webContents.setWindowOpenHandler(({ url }) => { if (url.startsWith('https://')) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (ev) => ev.preventDefault());
  win.loadFile(path.join(__dirname, 'src', 'index.html'), process.argv.includes('--demo') ? { hash: 'demo' } : {});
}

app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.whenReady().then(() => {
  // Only the Turtle over HID, and its boards in loading mode over USB. That way no device picker ever shows up.
  const s = session.defaultSession;
  s.setPermissionCheckHandler((_w, permission, origin, details) => ['hid', 'usb'].includes(permission) && isOwn(details.securityOrigin || origin));
  s.setPermissionRequestHandler((_w, _permission, respond) => respond(false));
  s.setDevicePermissionHandler(({ deviceType, origin, device }) => isOwn(origin) && (deviceType === 'hid' ? device.vendorId === VID && device.productId === PID
    : deviceType === 'usb' && device.vendorId === BOARDS.vendor && BOARDS.products.includes(device.productId)));
  if (process.platform === 'darwin') Menu.setApplicationMenu(Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }, { role: 'windowMenu' }]));
  else Menu.setApplicationMenu(null);
  open();
  app.on('activate', () => { if (!win) open(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
