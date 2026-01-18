const { app, BrowserWindow, dialog, ipcMain } = require("electron");
const path = require("path");
const fs = require("fs");
const os = require("os");
const { pathToFileURL } = require("url");

let mainWindow = null;
let currentFilePath = null;
let currentLockPath = null;
let lockHeld = false;
let currentReadOnly = false;

const isDev = !!process.env.VITE_DEV_SERVER_URL;

const getDefaultPath = () =>
  path.join(app.getPath("userData"), "pcs-workbook.efs.json");
const getSettingsPath = () =>
  path.join(app.getPath("userData"), "settings.json");

const loadSettings = () => {
  try {
    return JSON.parse(fs.readFileSync(getSettingsPath(), "utf8"));
  } catch (error) {
    return {};
  }
};

const saveSettings = (settings) => {
  try {
    fs.writeFileSync(getSettingsPath(), JSON.stringify(settings, null, 2), "utf8");
  } catch (error) {
    // ignore settings write errors
  }
};

const setLastFilePath = (filePath) => {
  const settings = loadSettings();
  settings.lastFilePath = filePath;
  saveSettings(settings);
};

const getLastFilePath = () => {
  const settings = loadSettings();
  return settings.lastFilePath;
};

const createWindow = () => {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    backgroundColor: "#f2efe9",
    fullscreen: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
    },
  });

  if (isDev) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
    mainWindow.webContents.openDevTools({ mode: "detach" });
  } else {
    const indexPath = path.join(__dirname, "..", "dist", "index.html");
    mainWindow.loadURL(pathToFileURL(indexPath).toString());
  }
};

const releaseLock = () => {
  if (lockHeld && currentLockPath) {
    try {
      fs.unlinkSync(currentLockPath);
    } catch (error) {
      // Ignore lock release errors on shutdown.
    }
  }
  lockHeld = false;
  currentLockPath = null;
};

const lockInfo = () =>
  JSON.stringify({
    pid: process.pid,
    openedAt: new Date().toISOString(),
    user: os.userInfo().username,
    host: os.hostname(),
  });

const readLockInfo = (lockPath) => {
  try {
    return JSON.parse(fs.readFileSync(lockPath, "utf8"));
  } catch (error) {
    return null;
  }
};

const normalizeFilePath = (filePath) => {
  if (!filePath) return filePath;
  if (filePath.endsWith(".efs.json")) return filePath;
  if (filePath.endsWith(".json")) return filePath;
  return `${filePath}.efs.json`;
};

ipcMain.handle("workbook:open", async () => {
  const { canceled, filePaths } = await dialog.showOpenDialog({
    title: "Workbook öffnen",
    properties: ["openFile"],
    filters: [{ name: "Workbook", extensions: ["json", "efs.json"] }],
  });
  if (canceled || filePaths.length === 0) {
    return { canceled: true };
  }

  const filePath = filePaths[0];
  releaseLock();

  let data;
  try {
    data = JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch (error) {
    dialog.showErrorBox("Fehler", "Datei konnte nicht gelesen werden.");
    return { canceled: true };
  }

  const lockPath = `${filePath}.lock`;
  let readOnly = false;
  let lockNow = false;

  let lockDetails = null;
  if (fs.existsSync(lockPath)) {
    readOnly = true;
    lockDetails = readLockInfo(lockPath);
  } else {
    try {
      fs.writeFileSync(lockPath, lockInfo(), "utf8");
      lockNow = true;
    } catch (error) {
      readOnly = true;
    }
  }

  currentFilePath = filePath;
  currentLockPath = lockPath;
  lockHeld = lockNow;
  currentReadOnly = readOnly;
  setLastFilePath(filePath);

  return { canceled: false, data, filePath, readOnly, lockInfo: lockDetails };
});

ipcMain.handle("workbook:init", async (_event, payload) => {
  releaseLock();
  const lastPath = getLastFilePath();
  const targetPath = lastPath && fs.existsSync(lastPath) ? lastPath : getDefaultPath();
  const lockPath = `${targetPath}.lock`;
  const exists = fs.existsSync(targetPath);
  let data = payload?.data;
  let readOnly = false;
  let lockNow = false;

  if (exists) {
    try {
      data = JSON.parse(fs.readFileSync(targetPath, "utf8"));
    } catch (error) {
      dialog.showErrorBox("Fehler", "Default-Datei konnte nicht gelesen werden.");
    }
  }

  let lockDetails = null;
  if (fs.existsSync(lockPath)) {
    readOnly = true;
    lockDetails = readLockInfo(lockPath);
  } else {
    try {
      fs.writeFileSync(lockPath, lockInfo(), "utf8");
      lockNow = true;
    } catch (error) {
      readOnly = true;
    }
  }

  if (!exists && !readOnly && data) {
    try {
      fs.writeFileSync(targetPath, JSON.stringify(data, null, 2), "utf8");
    } catch (error) {
      dialog.showErrorBox("Fehler", "Default-Datei konnte nicht gespeichert werden.");
    }
  }

  currentFilePath = targetPath;
  currentLockPath = lockPath;
  lockHeld = lockNow;
  currentReadOnly = readOnly;
  setLastFilePath(targetPath);

  return { canceled: false, data, filePath: targetPath, readOnly, lockInfo: lockDetails };
});

ipcMain.handle("workbook:save", async (_event, payload) => {
  if (currentReadOnly) return { error: "read-only" };
  if (!currentFilePath) return { error: "no-file" };
  try {
    fs.writeFileSync(
      currentFilePath,
      JSON.stringify(payload.data, null, 2),
      "utf8"
    );
    setLastFilePath(currentFilePath);
    return { ok: true };
  } catch (error) {
    dialog.showErrorBox("Fehler", "Datei konnte nicht gespeichert werden.");
    return { error: "no-file" };
  }
});

ipcMain.handle("workbook:saveAs", async (_event, payload) => {
  const { canceled, filePath } = await dialog.showSaveDialog({
    title: "Workbook speichern",
    defaultPath: "workbook.efs.json",
    filters: [{ name: "Workbook", extensions: ["json", "efs.json"] }],
  });
  if (canceled || !filePath) return { error: "canceled" };

  const normalized = normalizeFilePath(filePath);
  const lockPath = `${normalized}.lock`;

  if (fs.existsSync(lockPath)) {
    dialog.showErrorBox("Gesperrt", "Die Datei ist bereits geöffnet.");
    return { error: "locked" };
  }

  releaseLock();

  try {
    fs.writeFileSync(lockPath, lockInfo(), "utf8");
    fs.writeFileSync(
      normalized,
      JSON.stringify(payload.data, null, 2),
      "utf8"
    );
  } catch (error) {
    dialog.showErrorBox("Fehler", "Datei konnte nicht gespeichert werden.");
    return { error: "no-file" };
  }

  currentFilePath = normalized;
  currentLockPath = lockPath;
  lockHeld = true;
  currentReadOnly = false;
  setLastFilePath(normalized);

  return { ok: true, filePath: normalized };
});

ipcMain.handle("workbook:releaseLock", async () => {
  releaseLock();
  return { ok: true };
});

app.whenReady().then(createWindow);

app.on("before-quit", () => {
  releaseLock();
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});
