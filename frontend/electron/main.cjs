const { app, BrowserWindow, protocol, net, session, shell } = require("electron");
const path = require("path");
const { pathToFileURL } = require("url");
const fs = require("fs");

const DIST_DIR = path.join(__dirname, "..", "dist");
const DEV_URL = process.env.VITE_DEV_SERVER_URL;

protocol.registerSchemesAsPrivileged([
  {
    scheme: "app",
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
      stream: true,
    },
  },
]);

function registerAppProtocol() {
  protocol.handle("app", (request) => {
    const url = new URL(request.url);
    let relPath = decodeURIComponent(url.pathname);
    if (relPath === "/" || relPath === "") {
      relPath = "/index.html";
    }
    const candidate = path.normalize(path.join(DIST_DIR, relPath));
    // Prevent path traversal outside dist/
    if (!candidate.startsWith(DIST_DIR)) {
      return new Response("Forbidden", { status: 403 });
    }
    const finalPath = fs.existsSync(candidate) && fs.statSync(candidate).isFile()
      ? candidate
      : path.join(DIST_DIR, "index.html");
    return net.fetch(pathToFileURL(finalPath).toString());
  });
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1360,
    height: 840,
    minWidth: 980,
    minHeight: 620,
    title: "Piko Space",
    backgroundColor: "#0F1021",
    icon: path.join(__dirname, "..", "dist", "piko", "Piko.png"),
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("https://") || url.startsWith("http://")) {
      shell.openExternal(url);
    }
    return { action: "deny" };
  });

  if (DEV_URL) {
    win.loadURL(DEV_URL);
  } else {
    win.loadURL("app://piko/index.html");
  }
}

app.whenReady().then(() => {
  registerAppProtocol();

  session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback) => {
    const allowed = new Set(["media", "mediaKeySystem", "display-capture", "clipboard-read", "notifications"]);
    callback(allowed.has(permission));
  });

  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
