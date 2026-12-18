"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const electron_1 = require("electron");
let latestStatus = null;
const dspListeners = new Set();
const statusListeners = new Set();
electron_1.ipcRenderer.on('case-native:status', (_ev, status) => {
    latestStatus = status;
    for (const cb of statusListeners)
        cb(status);
});
electron_1.ipcRenderer.on('case-native:dsp-outbound', (_ev, msg) => {
    for (const cb of dspListeners)
        cb(msg);
});
const bridgeApi = {
    isConnected: () => Boolean(latestStatus?.connected),
    getCapabilities: () => {
        if (!latestStatus || !latestStatus.connected || latestStatus.activeBackend === 'web-audioworklet') {
            return null;
        }
        if (latestStatus.activeBackend === 'web-scriptprocessor-fallback') {
            return null;
        }
        return {
            backend: latestStatus.activeBackend,
            driverName: latestStatus.driverName ?? 'Windows Native Audio',
            deviceName: latestStatus.deviceName ?? 'Interfaz de Audio',
            deviceId: latestStatus.deviceId ?? undefined,
            sampleRateHz: latestStatus.sampleRateHz,
            bufferFrames: latestStatus.bufferFrames,
            exclusiveMode: latestStatus.exclusiveMode,
            synchronizedAdcDacCallback: latestStatus.synchronizedAdcDacCallback,
            reportedInputLatencyMs: latestStatus.reportedInputLatencyMs,
            reportedOutputLatencyMs: latestStatus.reportedOutputLatencyMs,
        };
    },
    getStatus: () => latestStatus ?? {
        connected: false,
        hostProcessRunning: false,
        platform: 'windows',
        buildPlatformSupported: true,
        asioSdkCompiled: false,
        state: 'uninitialized',
        selectionMode: 'auto',
        activeBackend: 'web-audioworklet',
        deviceId: null,
        deviceName: null,
        driverName: null,
        sampleRateHz: 48000,
        bufferFrames: 64,
        exclusiveMode: false,
        synchronizedAdcDacCallback: false,
        reportedInputLatencyMs: null,
        reportedOutputLatencyMs: null,
        callbackAvgUs: 0,
        callbackMaxUs: 0,
        cpuLoadPercent: 0,
        underruns: 0,
        overruns: 0,
        xrunRecoveryCount: 0,
        deviceDisconnectCount: 0,
        dspSynced: false,
        lastError: null,
        dspExecutionLocation: 'dedicated-dsp-worker-thread',
        dspAvgUs: 0,
        dspMaxUs: 0,
        ipcRoundtripAvgUs: 0,
        ipcRoundtripMaxUs: 0,
        pipelineRenderQueueFrames: 0,
        renderOverflowDrops: 0,
        duplexBlocksProcessed: 0,
        zeroAllocRtVerified: true,
    },
    enumerateDevices: (preferredBackend) => electron_1.ipcRenderer.invoke('case-native:enumerate', preferredBackend),
    configureAndStart: (params) => electron_1.ipcRenderer.invoke('case-native:start', params),
    stopStream: () => electron_1.ipcRenderer.invoke('case-native:stop'),
    recoverDevice: () => electron_1.ipcRenderer.invoke('case-native:recover'),
    sendDspMessage: (msg) => {
        electron_1.ipcRenderer.send('case-native:dsp-inbound', msg);
    },
    onDspOutbound: (listener) => {
        dspListeners.add(listener);
        return () => {
            dspListeners.delete(listener);
        };
    },
    onStatusChange: (listener) => {
        statusListeners.add(listener);
        return () => {
            statusListeners.delete(listener);
        };
    },
    runNativeLoopbackProbe: (params) => electron_1.ipcRenderer.invoke('case-native:loopback-probe', {
        ...params,
        probeSignal: Array.from(params.probeSignal),
    }),
};
electron_1.contextBridge.exposeInMainWorld('__CASE_NATIVE_AUDIO_BRIDGE__', bridgeApi);
