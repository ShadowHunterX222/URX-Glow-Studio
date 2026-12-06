const { app, BrowserWindow, Menu, Tray, nativeImage, protocol, session, net } = require('electron');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const VID = 0x36B0;
const PIDS = new Set([0x3130, 0x3002]);
const SCHEME = 'urxstudio';
let windowRef = null;
let tray = null;
let quitting = false;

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
    const match = details.deviceList.find(device => device.vendorId === VID && PIDS.has(device.productId));
    callback(match?.deviceId);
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
  createTray();
  createWindow();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
  else showWindow();
});
