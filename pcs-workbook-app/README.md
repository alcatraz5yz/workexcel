# PCS Workbook (Electron)

Lokaler Electron-Client mit JSON-Dateien als Workbook-Speicher.

## Lokale Node Runtime (ohne globale Installation)
Dieses Projekt nutzt eine lokale Node.js Runtime in `.node/`.

```bash
export PATH="$PWD/.node/node-v20.15.1-darwin-arm64/bin:$PATH"
```

## Starten (Development)
```bash
npm install
npm run dev
```

## Windows Installer (NSIS, win-x64)
```bash
npm run dist:win
```

Hinweis: Zuverlaessig nur auf Windows oder in CI/VM mit Windows bauen.

## Workbook-Dateien
- Standard: `*.efs.json`
- Lockfile: `<datei>.lock`

Wenn ein Lockfile existiert, wird die Datei read-only geoeffnet.

## Auto-Open & Default-Speicher (ohne Dateidialog)
Beim Start wird die zuletzt verwendete Datei automatisch geladen.\nWenn keine existiert, wird eine Default-Datei unter dem Electron `userData`\nVerzeichnis angelegt: `pcs-workbook.efs.json`.\nAenderungen werden automatisch gespeichert, sobald eine Datei geoeffnet ist.
