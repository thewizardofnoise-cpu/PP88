import { app, BrowserWindow, ipcMain } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import type {
  NativeAudioStartConfig,
  NativeBackendSelectionMode,
  NativeLoopbackProbeRequest,
} from '../../src/audio/NativeAudioBridgeContract';
import type { WorkletInboundMessage } from '../../src/engine/WorkletProcessorCore';
import { NativeHostClient } from './NativeHostClient';

let mainWindow: BrowserWindow | null = null;
const nativeClient = new NativeHostClient();

function createMainWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 1120,
    minHeight: 720,
    title: 'C.A.S.E. — Classic Analog Studio Emulator (Desktop)',
    webPreferences: {
      preload: path.join(__dirname, '../preload/preload.js'),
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
  } else {
    const htmlCandidates = [
      path.join(__dirname, '../../../web-dist/index.html'),
      path.join(__dirname, '../../../../web-dist/index.html'),
      path.join(__dirname, '../../../../dist/index.html'),
      path.join(__dirname, '../../../dist/index.html'),
    ];
    const targetHtml = htmlCandidates.find((p) => fs.existsSync(p)) ?? htmlCandidates[2];
    void mainWindow.loadFile(targetHtml);
  }
}

app.whenReady().then(() => {
  // Automatically start the integrated native audio host alongside Desktop C.A.S.E.
  nativeClient.startHostProcess();

  ipcMain.handle('case-native:enumerate', async (_ev, mode?: NativeBackendSelectionMode) => {
    return nativeClient.enumerateDevices(mode);
  });

  ipcMain.handle('case-native:start', async (_ev, cfg: NativeAudioStartConfig) => {
    return nativeClient.configureAndStart(cfg);
  });

  ipcMain.handle('case-native:stop', async () => {
    return nativeClient.stopStream();
  });

  ipcMain.handle('case-native:recover', async () => {
    return nativeClient.recoverDevice();
  });

  ipcMain.handle(
    'case-native:loopback-probe',
    async (_ev, rawReq: Omit<NativeLoopbackProbeRequest, 'probeSignal'> & { probeSignal: number[] }) => {
      return nativeClient.runNativeLoopbackProbe({
        ...rawReq,
        probeSignal: new Float32Array(rawReq.probeSignal),
      });
    }
  );

  ipcMain.on('case-native:dsp-inbound', (_ev, msg: WorkletInboundMessage) => {
    nativeClient.sendDspMessage(msg);
  });

  createMainWindow();
});

app.on('will-quit', () => {
  void nativeClient.shutdown();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
