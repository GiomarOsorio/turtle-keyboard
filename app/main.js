// Ventana de Turtle Config. La interfaz y la conversación con el teclado están en src/.
const { app, BrowserWindow, Menu, session, shell } = require('electron');
const path = require('node:path');

const VID = 0xFEED, PID = 0x7654;
const propia = (origen) => String(origen || '').startsWith('file://');

if (!app.requestSingleInstanceLock()) app.quit();

let ventana = null;
function abrir() {
  ventana = new BrowserWindow({
    width: 1240, height: 820, minWidth: 980, minHeight: 660,
    title: 'Turtle Config', backgroundColor: '#cfd9d2', show: false,
    icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  ventana.once('ready-to-show', () => ventana.show());
  ventana.on('closed', () => { ventana = null; });
  // La app no navega a ningún otro lado ni abre ventanas.
  ventana.webContents.setWindowOpenHandler(({ url }) => { if (url.startsWith('https://')) shell.openExternal(url); return { action: 'deny' }; });
  ventana.webContents.on('will-navigate', (ev) => ev.preventDefault());
  ventana.loadFile(path.join(__dirname, 'src', 'index.html'), process.argv.includes('--demo') ? { hash: 'demo' } : {});
}

app.on('second-instance', () => { if (ventana) { if (ventana.isMinimized()) ventana.restore(); ventana.focus(); } });
app.whenReady().then(() => {
  // Solo se permite hablar por HID, y solo con el Turtle. Así no aparece ninguna ventana para elegirlo.
  const s = session.defaultSession;
  s.setPermissionCheckHandler((_w, permiso, origen, datos) => permiso === 'hid' && propia(datos.securityOrigin || origen));
  s.setPermissionRequestHandler((_w, _permiso, responder) => responder(false));
  s.setDevicePermissionHandler((d) => d.deviceType === 'hid' && propia(d.origin) && d.device.vendorId === VID && d.device.productId === PID);
  if (process.platform === 'darwin') Menu.setApplicationMenu(Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }, { role: 'windowMenu' }]));
  else Menu.setApplicationMenu(null);
  abrir();
  app.on('activate', () => { if (!ventana) abrir(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
