const { app, BrowserWindow, Menu, Tray, nativeImage, protocol, session, net, desktopCapturer, ipcMain } = require('electron');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const VID = 0x36B0;
const PIDS = new Set([0x3130, 0x3002]);
const SCHEME = 'urxstudio';
let windowRef = null;
let tray = null;
let quitting = false;
let selectedCaptureSourceId = null;

protocol.registerSchemesAsPrivileged([{
  scheme: SCHEME,
  privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, allowServiceWorkers: true }
}]);

function installHidPermissions() {
  const ses = session.defaultSession;
  ses.setPermissionCheckHandler((_webContents, permission, origin, details) => {
    if (origin !== `${SCHEME}://app`) return false;
    if (permission === 'hid') return true;
    if (permission === 'media' && details?.mediaType === 'audio') return true;
    return false;
  });
  ses.setPermissionRequestHandler((_webContents, permission, callback, details) => {
    const allowed = permission === 'hid' || (permission === 'media' && details?.mediaTypes?.includes('audio'));
    callback(Boolean(allowed));
  });
  ses.setDevicePermissionHandler(({ device }) => device?.vendorId === VID && PIDS.has(device?.productId));
  ses.on('select-hid-device', (event, details, callback) => {
    event.preventDefault();
    // The Core75 receiver exposes multiple HID interfaces. Match the VIA raw
    // HID collection, rather than the first keyboard/input interface sharing
    // the same VID/PID.
    const hasViaCollection = collections => (collections || []).some(collection =>
      (collection.usagePage === 0xFF60 && collection.usage === 0x61)
      || hasViaCollection(collection.children)
    );
    const match = details.deviceList.find(device =>
      device.vendorId === VID
      && PIDS.has(device.productId)
      && hasViaCollection(device.collections)
    ) || details.deviceList.find(device =>
      device.vendorId === VID && PIDS.has(device.productId)
    );
    // requestDevice already filters by the renderer's FF60 usagePage request.
    // Fall back to that filtered candidate if this Electron build omits its
    // collection metadata from select-hid-device.
    callback(match?.deviceId || '');
  });
}

function installScreenCapture() {
  const ses = session.defaultSession;
  ipcMain.handle('urx:list-screen-sources', async event => {
    if (event.sender !== windowRef?.webContents) throw new Error('Screen source access is limited to URX Glow Studio.');
    const sources = await desktopCapturer.getSources({ types: ['screen', 'window'], fetchWindowIcons: false });
    return sources.map(source => ({ id: source.id, name: source.name }));
  });
  ipcMain.handle('urx:select-screen-source', async (event, sourceId) => {
    if (event.sender !== windowRef?.webContents) throw new Error('Screen source access is limited to URX Glow Studio.');
    const sources = await desktopCapturer.getSources({ types: ['screen', 'window'], fetchWindowIcons: false });
    const source = sources.find(item => item.id === sourceId);
    if (!source) throw new Error('That display is no longer available. Refresh the source list.');
    selectedCaptureSourceId = source.id;
    return true;
  });
  ses.setDisplayMediaRequestHandler(async (_request, callback) => {
    try {
      const sources = await desktopCapturer.getSources({ types: ['screen', 'window'], fetchWindowIcons: false });
      const selected = sources.find(source => source.id === selectedCaptureSourceId)
        || sources.find(source => source.id.startsWith('screen:'))
        || sources[0];
      callback(selected ? { video: selected } : {});
    } catch {
      callback({});
    }
  });
}

function makeTrayIcon() {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#181a1e"/><path d="M15 48V16h9v24h16V16h9v32H15Z" fill="#d8a795"/><circle cx="51" cy="49" r="5" fill="#8fc6b0"/></svg>';
  return nativeImage.createFromDataURL(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`);
}

function showWindow() {
  if (!windowRef) return;
  windowRef.show();
  windowRef.focus();
}

function createTray() {
  tray = new Tray(makeTrayIcon());
  tray.setToolTip('URX Glow Studio — lighting stays active in the background');
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Open URX Glow Studio', click: showWindow },
    { type: 'separator' },
    { label: 'Quit and stop lighting', click: () => { quitting = true; app.quit(); } }
  ]));
  tray.on('click', showWindow);
}

function createWindow() {
  windowRef = new BrowserWindow({
    width: 1420,
    height: 960,
    minWidth: 960,
    minHeight: 680,
    show: false,
    backgroundColor: '#101113',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false
    }
  });
  windowRef.loadURL(`${SCHEME}://app/index.html`);
  windowRef.once('ready-to-show', () => windowRef?.show());
  windowRef.on('close', event => {
    if (quitting) return;
    event.preventDefault();
    windowRef.hide();
  });
  windowRef.on('closed', () => { windowRef = null; });
}

app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');
app.on('before-quit', () => { quitting = true; });
app.whenReady().then(async () => {
  await protocol.handle(SCHEME, request => {
    const pathname = decodeURIComponent(new URL(request.url).pathname).replace(/^[/\\]+/, '');
    const target = path.resolve(__dirname, pathname || 'index.html');
    const root = path.resolve(__dirname) + path.sep;
    if (target !== path.resolve(__dirname, 'index.html') && !target.startsWith(root)) return new Response('Forbidden', { status: 403 });
    return net.fetch(pathToFileURL(target).href);
  });
  installHidPermissions();
  installScreenCapture();
  createTray();
  createWindow();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
  else showWindow();
});
