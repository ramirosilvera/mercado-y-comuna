// Ventana de escritorio. El juego va adentro: no abre conexiones de red.
const { app, BrowserWindow, Menu, ipcMain, session } = require('electron');
const { writeFileSync } = require('node:fs');
const path = require('node:path');

// --prueba=archivo.png [--vista=observar]: abre, saca una captura y se cierra. Lo usa la compilación automática.
const arg = (n) => process.argv.find((a) => a.startsWith(`--${n}=`))?.split('=').slice(1).join('=');
const prueba = arg('prueba'), vista = (arg('vista') ?? '').replace(/[^a-z]/g, '');
// La carpeta de datos conserva el nombre anterior del juego, para no perder partidas ni opciones.
app.setPath('userData', path.join(app.getPath('appData'), 'Mercado y Comuna'));
if (!prueba && !app.requestSingleInstanceLock()) app.quit();
if (prueba) app.setPath('userData', path.join(app.getPath('temp'), `myc-prueba-${process.pid}`));

// Nada de red: ni diccionarios ni componentes del navegador. Y si no hay placa de video, dibuja con el procesador.
for (const [k, v] of [['host-rules', 'MAP * ~NOTFOUND'], ['disable-component-update'], ['disable-background-networking'], ['enable-unsafe-swiftshader'], ['ignore-gpu-blocklist']]) app.commandLine.appendSwitch(k, v);

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  session.defaultSession.setSpellCheckerEnabled(false);
  session.defaultSession.webRequest.onBeforeRequest((d, seguir) => seguir({ cancel: !/^(file|data|blob|devtools):/.test(d.url) }));
  session.defaultSession.setPermissionRequestHandler((_w, permiso, dar) => dar(permiso === 'screen-wake-lock' || permiso === 'fullscreen'));
  const v = new BrowserWindow({
    width: 1280, height: 760, minWidth: 900, minHeight: 540, backgroundColor: '#14100a', title: 'Age of Ideas: Lucha de clases', show: false,
    icon: path.join(__dirname, 'www', 'icono-512.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false },
  });
  v.once('ready-to-show', () => { if (!prueba) v.maximize(); v.show(); });
  v.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  v.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('file:')) e.preventDefault(); });
  ipcMain.on('salir', () => app.quit());
  ipcMain.on('pantalla', () => v.setFullScreen(!v.isFullScreen()));
  app.on('second-instance', () => { if (v.isMinimized()) v.restore(); v.focus(); });
  v.loadFile(path.join(__dirname, 'www', 'index.html'), vista ? { hash: vista } : undefined);
  if (!prueba) return;
  const errores = [];
  v.webContents.on('console-message', (e) => { if (e.level === 'error') errores.push(e.message); console.log(e.level, e.message); });
  setTimeout(async () => {
    writeFileSync(prueba, (await v.webContents.capturePage()).toPNG());
    const anda = await v.webContents.executeJavaScript('!!(window.juego && juego.partida && juego.state.tick > 0)');
    console.log(anda ? 'La partida corre' : 'FALLA: el juego no arrancó', errores.join('\n'));
    app.exit(anda && !errores.length ? 0 : 1);
  }, 25000);
});
app.on('window-all-closed', () => app.quit());
