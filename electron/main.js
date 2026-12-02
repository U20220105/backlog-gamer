import { app, BrowserWindow, dialog, ipcMain, net, protocol, session, shell } from "electron";
import { resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { getAction } from "./actions.js";
import { createSessionApi } from "./session-api.js";
import { apiOrigin, webOrigin } from "./origins.js";

const appPage = "backlog://app/index.html";
const cloudinary = "https://res.cloudinary.com";

protocol.registerSchemesAsPrivileged([{ scheme: "backlog", privileges: { standard: true, secure: true } }]);
let window;

function allowedExternal(url) {
  const target = new URL(url);
  return !target.username && !target.password && target.origin === cloudinary &&
    /^\/[\w-]+\/image\/upload\//.test(target.pathname);
}

function createWindow() {
  window = new BrowserWindow({
    width: 1200, height: 850, minWidth: 360, minHeight: 550, backgroundColor: "#111318",
    autoHideMenuBar: true,
    webPreferences: {
      preload: resolve(app.getAppPath(), "electron/preload.cjs"),
      contextIsolation: true, nodeIntegration: false, sandbox: true, webviewTag: false,
    },
  });
  const contents = window.webContents;
  contents.setWindowOpenHandler(({ url, disposition }) => {
    if (["foreground-tab", "background-tab"].includes(disposition) && allowedExternal(url)) {
      void shell.openExternal(url).catch(() => {});
    }
    return { action: "deny" };
  });
  contents.on("will-navigate", (event) => event.preventDefault());
  contents.on("will-redirect", (event) => event.preventDefault());
  contents.on("will-frame-navigate", (event) => event.preventDefault());
  window.on("closed", () => { window = undefined; });
  void window.loadURL(appPage);
}

app.whenReady().then(() => {
  if (/TU-(API|WEB)/.test(apiOrigin + webOrigin)) {
    dialog.showErrorBox("Falta configurar la aplicación",
      "Edita electron/origins.js con las direcciones de tu API y tu web en Render y vuelve a empaquetar.");
    app.quit();
    return;
  }
  const files = resolve(app.getAppPath(), "client/dist");
  protocol.handle("backlog", async (request) => {
    const url = new URL(request.url);
    const filename = resolve(files, `.${url.pathname}`);
    if (request.method !== "GET" || url.host !== "app" || !filename.startsWith(files + sep) ||
        (url.pathname !== "/index.html" && !/^\/assets\/[\w.-]+$/.test(url.pathname))) {
      return new Response(null, { status: 404 });
    }
    const response = await net.fetch(pathToFileURL(filename).href);
    const headers = new Headers(response.headers);
    headers.set("Content-Security-Policy", [
      "default-src 'none'", "script-src 'self'", "style-src 'self' 'unsafe-inline'",
      `img-src 'self' data: ${cloudinary}`, "font-src 'self'",
      "base-uri 'none'", "form-action 'none'", "object-src 'none'",
    ].join("; "));
    return new Response(response.body, { status: response.status, headers });
  });

  const renderer = session.defaultSession;
  renderer.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
  renderer.setPermissionCheckHandler(() => false);

  const transport = createSessionApi({
    cookies: session.fromPartition("persist:backlog-api").cookies, apiOrigin, webOrigin,
  });
  ipcMain.handle("backlog:request", (event, request) => {
    const frame = event.senderFrame;
    if (event.sender !== window?.webContents || !frame || frame.parent ||
        frame.url.split("#")[0] !== appPage) {
      throw new Error("Remitente de Backlog Gamer inválido.");
    }
    const action = getAction(request);
    if (!action) throw new Error("Acción de Backlog Gamer no permitida.");
    return transport(action);
  });
  createWindow();
  app.on("activate", () => { if (!window) createWindow(); });
});

app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
