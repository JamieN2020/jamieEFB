// The optional desktop version: opens the same index.html in its own window.
// ChartFox tabs are <webview> elements, which are separate browser pages rather than frames.
const { app, BrowserWindow, Menu, session, shell } = require('electron');
const path = require('path');

const isWeb = (url) => /^https?:\/\//i.test(url);
const isSecure = (url) => /^https:\/\//i.test(url);

if (!app.requestSingleInstanceLock()) app.quit();
let win = null;
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });

app.whenReady().then(() => {
  if (process.platform !== 'darwin') Menu.setApplicationMenu(null); // frees Alt for the EFB's own shortcuts
  // ChartFox has no need for the camera, microphone, location and so on.
  session.fromPartition('persist:chartfox').setPermissionRequestHandler((_, what, done) => done(['fullscreen', 'clipboard-sanitized-write'].includes(what)));
  win = new BrowserWindow({
    width: 1280, height: 860, minWidth: 360, minHeight: 480, backgroundColor: '#202b35', title: 'JamieEFB',
    webPreferences: { webviewTag: true, contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  win.loadFile(path.join(__dirname, '..', 'index.html'));
  win.on('closed', () => { win = null; });
});
app.on('window-all-closed', () => app.quit());

app.on('web-contents-created', (_, contents) => {
  contents.on('will-attach-webview', (event, prefs, params) => {
    delete prefs.preload;
    Object.assign(prefs, { nodeIntegration: false, contextIsolation: true, sandbox: true, plugins: true }); // plugins: the PDF viewer
    if (!isSecure(params.src) || params.partition !== 'persist:chartfox') event.preventDefault();
  });
  if (contents.getType() === 'webview') {
    // Links that ask for a new window, such as chart PDFs, open in the same tab so Back returns to the list.
    contents.setWindowOpenHandler(({ url }) => { if (isSecure(url)) contents.loadURL(url).catch(() => {}); return { action: 'deny' }; });
    contents.on('will-navigate', (event) => { if (!isSecure(event.url)) event.preventDefault(); });
  } else {
    contents.setWindowOpenHandler(({ url }) => { if (isWeb(url)) shell.openExternal(url); return { action: 'deny' }; });
    contents.on('will-navigate', (event) => { if (!event.url.startsWith('file:')) event.preventDefault(); });
  }
});
