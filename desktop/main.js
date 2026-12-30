// The optional desktop version: opens the same index.html in its own window.
// ChartFox and Navigraph are <webview> elements, which are separate browser pages rather than frames.
const { app, BrowserWindow, Menu, ipcMain, session, shell } = require('electron');
const fs = require('fs/promises');
const path = require('path');

const isWeb = (url) => /^https?:\/\//i.test(url);
const isSecure = (url) => /^https:\/\//i.test(url);

if (!app.requestSingleInstanceLock()) app.quit();
let win = null;
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });

// The documents folder sits beside index.html. Only PDFs directly inside it can be read.
const DOCS = path.join(__dirname, '..', 'documents');
const listDocs = async () => (await fs.readdir(DOCS, { withFileTypes: true })).filter((f) => f.isFile() && /\.pdf$/i.test(f.name)).map((f) => f.name);
const handle = (name, fn) => ipcMain.handle(name, (event, arg) => {
  if (!win || event.senderFrame !== win.webContents.mainFrame) throw new Error('not allowed');
  return fn(arg);
});
handle('documents:list', async () => { await fs.mkdir(DOCS, { recursive: true }); return listDocs(); });
handle('documents:read', async (name) => {
  if (!(await listDocs()).includes(name)) throw new Error('no such document');
  return new Uint8Array(await fs.readFile(path.join(DOCS, name)));
});
handle('documents:open', () => shell.openPath(DOCS));

// Each site has its own storage on disk. Sites often mark login cookies "until the browser closes",
// which would log you out every time you quit, so those are given a year. Logging out on the site
// still removes them, and the site can still end the login itself.
const SITES = ['persist:chartfox', 'persist:navigraph'];
const ONE_USE = /^(SignInMessage|OpenIdConnect\.nonce)/; // made for each login attempt; keeping them would only pile up
async function keepLogins(s) {
  const expirationDate = Date.now() / 1000 + 365 * 86400;
  await Promise.all((await s.cookies.get({ session: true })).filter((c) => !ONE_USE.test(c.name)).map((c) => s.cookies.set({
    url: `http${c.secure ? 's' : ''}://${c.domain.replace(/^\./, '')}${c.path}`, ...(c.hostOnly ? {} : { domain: c.domain }),
    name: c.name, value: c.value, path: c.path, secure: c.secure, httpOnly: c.httpOnly, sameSite: c.sameSite, expirationDate,
  }).catch(() => {})));
  s.flushStorageData();
  await s.cookies.flushStore();
}

app.whenReady().then(() => {
  if (process.platform !== 'darwin') Menu.setApplicationMenu(null); // frees Alt for the EFB's own shortcuts
  for (const s of SITES.map((p) => session.fromPartition(p))) {
    // These sites have no need for the camera, microphone, location and so on.
    s.setPermissionRequestHandler((_, what, done) => done(['fullscreen', 'clipboard-sanitized-write'].includes(what)));
    let timer;
    s.cookies.on('changed', (_, cookie, why, removed) => { if (!removed && cookie.session) { clearTimeout(timer); timer = setTimeout(() => keepLogins(s), 1000); } });
  }
  win = new BrowserWindow({
    width: 1280, height: 860, minWidth: 360, minHeight: 480, backgroundColor: '#202b35', title: 'JamieEFB',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), webviewTag: true, contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  win.loadFile(path.join(__dirname, '..', 'index.html'));
  // Finish saving logins before the window goes, but never hold it open for long.
  win.on('close', (event) => {
    event.preventDefault();
    const w = win;
    Promise.race([Promise.all(SITES.map((p) => keepLogins(session.fromPartition(p)))), new Promise((ok) => setTimeout(ok, 2000))]).finally(() => { if (w && !w.isDestroyed()) w.destroy(); });
  });
  win.on('closed', () => { win = null; });
});
app.on('window-all-closed', () => app.quit());

app.on('web-contents-created', (_, contents) => {
  contents.on('will-attach-webview', (event, prefs, params) => {
    delete prefs.preload;
    Object.assign(prefs, { nodeIntegration: false, contextIsolation: true, sandbox: true, plugins: true }); // plugins: the PDF viewer
    if (!isSecure(params.src) || !SITES.includes(params.partition)) event.preventDefault();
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
