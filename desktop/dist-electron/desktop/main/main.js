"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const electron_1 = require("electron");
const node_fs_1 = __importDefault(require("node:fs"));
const node_path_1 = __importDefault(require("node:path"));
const NativeHostClient_1 = require("./NativeHostClient");
let mainWindow = null;
const nativeClient = new NativeHostClient_1.NativeHostClient();
function createMainWindow() {
    mainWindow = new electron_1.BrowserWindow({
        width: 1440,
        height: 920,
        minWidth: 1120,
        minHeight: 720,
        title: 'C.A.S.E. — Classic Analog Studio Emulator (Desktop)',
        webPreferences: {
            preload: node_path_1.default.join(__dirname, '../preload/preload.js'),
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: false,
        },
    });
    nativeClient.onStatusChange((status) => {
        mainWindow?.webContents.send('case-native:status', status);
    });
    nativeClient.onDspOutbound((msg) => {
        mainWindow?.webContents.send('case-native:dsp-outbound', msg);
    });
    const devUrl = process.env.CASE_DESKTOP_DEV_URL;
    if (devUrl) {
        void mainWindow.loadURL(devUrl);
    }
    else {
        const htmlCandidates = [
            node_path_1.default.join(__dirname, '../../../web-dist/index.html'),
            node_path_1.default.join(__dirname, '../../../../web-dist/index.html'),
            node_path_1.default.join(__dirname, '../../../../dist/index.html'),
            node_path_1.default.join(__dirname, '../../../dist/index.html'),
        ];
        const targetHtml = htmlCandidates.find((p) => node_fs_1.default.existsSync(p)) ?? htmlCandidates[2];
        void mainWindow.loadFile(targetHtml);
    }
}
electron_1.app.whenReady().then(() => {
    // Automatically start the integrated native audio host alongside Desktop C.A.S.E.
    nativeClient.startHostProcess();
    electron_1.ipcMain.handle('case-native:enumerate', async (_ev, mode) => {
        return nativeClient.enumerateDevices(mode);
    });
    electron_1.ipcMain.handle('case-native:start', async (_ev, cfg) => {
        return nativeClient.configureAndStart(cfg);
    });
    electron_1.ipcMain.handle('case-native:stop', async () => {
        return nativeClient.stopStream();
    });
    electron_1.ipcMain.handle('case-native:recover', async () => {
        return nativeClient.recoverDevice();
    });
    electron_1.ipcMain.handle('case-native:loopback-probe', async (_ev, rawReq) => {
        return nativeClient.runNativeLoopbackProbe({
            ...rawReq,
            probeSignal: new Float32Array(rawReq.probeSignal),
        });
    });
    electron_1.ipcMain.on('case-native:dsp-inbound', (_ev, msg) => {
        nativeClient.sendDspMessage(msg);
    });
    createMainWindow();
});
electron_1.app.on('will-quit', () => {
    void nativeClient.shutdown();
});
electron_1.app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        electron_1.app.quit();
    }
});
