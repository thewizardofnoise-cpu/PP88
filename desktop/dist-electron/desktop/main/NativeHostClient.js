"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.NativeHostClient = exports.IPC_HEADER_BYTES = exports.IPC_FRAME_MAGIC = void 0;
exports.encodeIpcPacketInto = encodeIpcPacketInto;
exports.encodeIpcPacket = encodeIpcPacket;
exports.resolveBundledNativeHostExecutable = resolveBundledNativeHostExecutable;
exports.resolveCompiledDspWorkerPath = resolveCompiledDspWorkerPath;
const node_child_process_1 = require("node:child_process");
const node_fs_1 = __importDefault(require("node:fs"));
const node_path_1 = __importDefault(require("node:path"));
const node_worker_threads_1 = require("node:worker_threads");
const CaseNativeDspSession_1 = require("../dsp-host/CaseNativeDspSession");
const SharedAudioRingSab_1 = require("../dsp-host/SharedAudioRingSab");
// Binary wire header constants matching /desktop/native-host/include/ipc_protocol.hpp
exports.IPC_FRAME_MAGIC = 0x45534143; // 'CASE' little-endian
exports.IPC_HEADER_BYTES = 36;
const MAX_RX_RING_BYTES = 512 * 1024;
const MAX_TX_PACKET_BYTES = exports.IPC_HEADER_BYTES + 8192 * 2 * Float32Array.BYTES_PER_ELEMENT;
function encodeIpcPacketInto(dst, packetType, channels, frames, sampleRateHz, sequence, payloadBytesLen, timestampUs = 0n) {
    dst.writeUInt32LE(exports.IPC_FRAME_MAGIC, 0);
    dst.writeUInt16LE(packetType, 4);
    dst.writeUInt16LE(channels, 6);
    dst.writeUInt32LE(frames, 8);
    dst.writeUInt32LE(sampleRateHz, 12);
    dst.writeBigUInt64LE(sequence, 16);
    dst.writeUInt32LE(payloadBytesLen, 24);
    dst.writeBigUInt64LE(timestampUs, 28);
    return exports.IPC_HEADER_BYTES + payloadBytesLen;
}
function encodeIpcPacket(packetType, channels, frames, sampleRateHz, sequence, payload, timestampUs = 0n) {
    const buf = Buffer.allocUnsafe(exports.IPC_HEADER_BYTES + payload.byteLength);
    if (payload.byteLength > 0) {
        buf.set(payload, exports.IPC_HEADER_BYTES);
    }
    encodeIpcPacketInto(buf, packetType, channels, frames, sampleRateHz, sequence, payload.byteLength, timestampUs);
    return buf;
}
function nowMicros() {
    if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
        return performance.now() * 1000;
    }
    return Date.now() * 1000;
}
function resolveBundledNativeHostExecutable(baseDir) {
    const exeName = process.platform === 'win32' ? 'case_native_audio_host.exe' : 'case_native_audio_host';
    const resourcesPath = process.resourcesPath;
    const candidates = [
        process.env.CASE_NATIVE_HOST_PATH,
        resourcesPath ? node_path_1.default.join(resourcesPath, 'native-host', exeName) : null,
        baseDir ? node_path_1.default.join(baseDir, '..', 'native-host', 'build', 'Release', exeName) : null,
        baseDir ? node_path_1.default.join(baseDir, '..', 'native-host', 'build', exeName) : null,
        node_path_1.default.join(process.cwd(), 'desktop', 'native-host', 'build', 'Release', exeName),
        node_path_1.default.join(process.cwd(), 'desktop', 'native-host', 'build', exeName),
    ].filter((p) => Boolean(p));
    for (const p of candidates) {
        if (node_fs_1.default.existsSync(p))
            return p;
    }
    return null;
}
function resolveCompiledDspWorkerPath(baseDir) {
    const candidates = [
        baseDir ? node_path_1.default.resolve(baseDir, '..', 'dsp-host', 'CaseNativeDspWorker.js') : null,
        node_path_1.default.join(process.cwd(), 'desktop', 'dist-electron', 'desktop', 'dsp-host', 'CaseNativeDspWorker.js'),
    ].filter((p) => Boolean(p));
    for (const p of candidates) {
        if (node_fs_1.default.existsSync(p))
            return p;
    }
    return null;
}
class NativeHostClient {
    child = null;
    rxRingBuf = Buffer.allocUnsafe(MAX_RX_RING_BYTES);
    rxRingLen = 0;
    txAudioPool = Array.from({ length: 16 }, () => Buffer.allocUnsafe(MAX_TX_PACKET_BYTES));
    txAudioPoolIdx = 0;
    workerOutScratch = new Float32Array(8192 * 2);
    reqSeq = 0;
    captureSabSeq = 0;
    renderSeq = 0n;
    pendingBlockStartUs = new Map();
    ipcRoundtripRing = new Int32Array(SharedAudioRingSab_1.SAB_METRIC_WINDOW);
    ipcRoundtripWriteCount = 0;
    totalRoundtripUs = 0;
    maxRoundtripUs = 0;
    totalRoundtripBlocks = 0;
    pendingJsonRequests = new Map();
    pendingLoopbackProbe = null;
    dspWorker = null;
    workerReadyPromise = Promise.resolve();
    resolveWorkerReady = null;
    captureSabRing = null;
    renderSabRing = null;
    fallbackDspSession;
    dspLocation;
    statusListeners = new Set();
    dspOutboundListeners = new Set();
    latestInitState = null;
    latestChannelUpdates = new Map();
    latestScalarUpdates = new Map();
    recentDiscreteMessages = [];
    status;
    executablePath;
    constructor(options) {
        this.executablePath = options?.executablePath ?? resolveBundledNativeHostExecutable(__dirname);
        const plat = process.platform === 'win32'
            ? 'windows'
            : process.platform === 'darwin'
                ? 'macos'
                : 'linux';
        const canUseWorker = options?.useWorkerThread !== false;
        const workerPath = canUseWorker
            ? (options?.dspWorkerPath ?? resolveCompiledDspWorkerPath(__dirname))
            : null;
        if (workerPath && node_fs_1.default.existsSync(workerPath) && typeof SharedArrayBuffer !== 'undefined') {
            this.captureSabRing = (0, SharedAudioRingSab_1.createSabAudioRingBuffer)();
            this.renderSabRing = (0, SharedAudioRingSab_1.createSabAudioRingBuffer)();
            this.workerReadyPromise = new Promise((resolve) => {
                this.resolveWorkerReady = resolve;
            });
            this.dspWorker = new node_worker_threads_1.Worker(workerPath, {
                workerData: {
                    captureSab: this.captureSabRing.sab,
                    renderSab: this.renderSabRing.sab,
                    sampleRateHz: 48000,
                },
            });
            this.dspWorker.on('message', (ev) => {
                if (!ev || typeof ev !== 'object')
                    return;
                if (ev.kind === 'worker-ready') {
                    this.resolveWorkerReady?.();
                    this.resolveWorkerReady = null;
                }
                else if (ev.kind === 'render-ready') {
                    this.flushRenderSabToHost(typeof ev.seq === 'number' ? ev.seq : 0);
                }
                else if (ev.kind === 'dsp-outbound' && ev.msg) {
                    for (const cb of this.dspOutboundListeners) {
                        cb(ev.msg);
                    }
                }
            });
            this.dspWorker.on('error', (err) => {
                this.resolveWorkerReady?.();
                this.resolveWorkerReady = null;
                this.updateStatus({
                    lastError: `Error en hilo DSP dedicado: ${err.message}`,
                });
            });
            this.fallbackDspSession = null;
            this.dspLocation = 'dedicated-dsp-worker-thread';
        }
        else {
            this.fallbackDspSession = new CaseNativeDspSession_1.CaseNativeDspSession({
                sampleRateHz: 48000,
                projectSampleRateHz: 48000,
                onOutbound: (msg) => {
                    for (const cb of this.dspOutboundListeners) {
                        cb(msg);
                    }
                },
            });
            this.dspLocation = 'electron-main-fallback';
        }
        this.status = {
            connected: false,
            hostProcessRunning: false,
            platform: plat,
            buildPlatformSupported: process.platform === 'win32',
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
            dspExecutionLocation: this.dspLocation,
            dspAvgUs: 0,
            dspMaxUs: 0,
            ipcRoundtripAvgUs: 0,
            ipcRoundtripMaxUs: 0,
            pipelineRenderQueueFrames: 0,
            renderOverflowDrops: 0,
            duplexBlocksProcessed: 0,
            zeroAllocRtVerified: true,
        };
        if (options?.transportFactory) {
            this.attachTransport(options.transportFactory());
        }
    }
    startHostProcess(transportFactory) {
        if (this.child)
            return true;
        if (transportFactory) {
            this.attachTransport(transportFactory());
            return true;
        }
        if (!this.executablePath || !node_fs_1.default.existsSync(this.executablePath)) {
            this.updateStatus({
                connected: false,
                hostProcessRunning: false,
                state: 'error',
                lastError: process.platform === 'win32'
                    ? 'Binario nativo case_native_audio_host.exe no encontrado en la instalación Desktop.'
                    : `Motor nativo Windows (ASIO/WASAPI) requiere ejecutarse en Windows (plataforma actual: ${process.platform}).`,
            });
            return false;
        }
        const proc = (0, node_child_process_1.spawn)(this.executablePath, [], {
            stdio: ['pipe', 'pipe', 'pipe'],
            windowsHide: true,
        });
        if (!proc.stdin || !proc.stdout)
            return false;
        this.attachTransport({
            stdin: proc.stdin,
            stdout: proc.stdout,
            kill: () => {
                proc.kill();
            },
            onExit: (cb) => {
                proc.on('exit', cb);
            },
        });
        return true;
    }
    getStatus() {
        return { ...this.status };
    }
    getCapabilities() {
        if (!this.status.connected || this.status.activeBackend === 'web-audioworklet') {
            return null;
        }
        if (this.status.activeBackend === 'web-scriptprocessor-fallback') {
            return null;
        }
        return {
            backend: this.status.activeBackend,
            driverName: this.status.driverName ?? 'Windows Native Audio',
            deviceName: this.status.deviceName ?? 'Interfaz Windows',
            deviceId: this.status.deviceId ?? undefined,
            sampleRateHz: this.status.sampleRateHz,
            bufferFrames: this.status.bufferFrames,
            exclusiveMode: this.status.exclusiveMode,
            synchronizedAdcDacCallback: this.status.synchronizedAdcDacCallback,
            reportedInputLatencyMs: this.status.reportedInputLatencyMs,
            reportedOutputLatencyMs: this.status.reportedOutputLatencyMs,
        };
    }
    async enumerateDevices(preferredBackend) {
        if (!this.child)
            return [];
        const resp = await this.sendControlRequest({
            cmd: 'enumerate',
            backendPreference: preferredBackend ?? this.status.selectionMode,
        });
        return Array.isArray(resp.devices) ? resp.devices : [];
    }
    async configureAndStart(config) {
        if (!this.child) {
            return {
                ok: false,
                status: this.getStatus(),
                error: this.status.lastError ?? 'Host nativo no iniciado.',
            };
        }
        const selection = config.backendPreference ?? 'auto';
        if (selection === 'web-audioworklet') {
            await this.stopStream();
            this.updateStatus({
                selectionMode: 'web-audioworklet',
                activeBackend: 'web-audioworklet',
                state: 'stopped',
            });
            return { ok: true, status: this.getStatus() };
        }
        this.updateStatus({
            state: 'starting',
            selectionMode: selection,
        });
        await this.waitForDspWorkerReady();
        this.reconfigureDspRate(config.sampleRateHz, config.sampleRateHz);
        const resp = await this.sendControlRequest({
            cmd: 'start',
            deviceId: config.deviceId ?? 'default',
            backendPreference: selection === 'auto' ? 'native-asio-bridge' : selection,
            sampleRateHz: config.sampleRateHz,
            bufferFrames: config.preferredBufferFrames,
            channels: config.channelCount ?? 2,
        });
        if (Boolean(resp.ok)) {
            this.replayStateToDsp();
            this.updateStatus({ dspSynced: true });
        }
        const st = await this.sendControlRequest({ cmd: 'status' });
        this.applyRemoteStatusJson(st);
        return {
            ok: Boolean(resp.ok),
            status: this.getStatus(),
            error: typeof resp.error === 'string' && resp.error.length > 0 ? resp.error : undefined,
        };
    }
    async stopStream() {
        if (this.child) {
            const st = await this.sendControlRequest({ cmd: 'stop' });
            this.applyRemoteStatusJson(st);
        }
        else {
            this.updateStatus({ state: 'stopped' });
        }
        return this.getStatus();
    }
    async recoverDevice() {
        if (!this.child) {
            return { ok: false, status: this.getStatus(), error: 'Host nativo no iniciado.' };
        }
        this.updateStatus({ state: 'recovering' });
        const resp = await this.sendControlRequest({ cmd: 'recover' });
        if (Boolean(resp.ok)) {
            this.replayStateToDsp();
        }
        const st = await this.sendControlRequest({ cmd: 'status' });
        this.applyRemoteStatusJson(st);
        return {
            ok: Boolean(resp.ok),
            status: this.getStatus(),
            error: typeof resp.error === 'string' && resp.error.length > 0 ? resp.error : undefined,
        };
    }
    sendDspMessage(msg) {
        this.recordDspMessageForReplay(msg);
        this.dispatchInboundToDsp(msg);
        this.updateStatus({ dspSynced: true });
    }
    onDspOutbound(listener) {
        this.dspOutboundListeners.add(listener);
        return () => {
            this.dspOutboundListeners.delete(listener);
        };
    }
    onStatusChange(listener) {
        this.statusListeners.add(listener);
        return () => {
            this.statusListeners.delete(listener);
        };
    }
    async runNativeLoopbackProbe(params) {
        if (!this.child || this.status.state !== 'running') {
            return {
                ok: false,
                captured: new Float32Array(0),
                sampleRateHz: this.status.sampleRateHz,
                bufferFrames: this.status.bufferFrames,
                backend: this.status.activeBackend,
                driverName: this.status.driverName ?? '',
                deviceName: this.status.deviceName ?? '',
                emitStartSampleIndex: params.preSilenceSamples,
                underrunsDuringProbe: this.status.underruns,
                overrunsDuringProbe: this.status.overruns,
                error: 'El motor nativo no está en ejecución para emitir sonda loopback hardware.',
            };
        }
        const packedChannels = (params.inputChannelIndex & 0xff) | ((params.outputChannelIndex & 0xff) << 8);
        const payload = new Uint8Array(params.probeSignal.buffer, params.probeSignal.byteOffset, params.probeSignal.byteLength);
        const pkt = encodeIpcPacket(6 /* IpcPacketType.ArmLoopbackProbe */, packedChannels, params.preSilenceSamples, params.totalCaptureSamples, 0n, payload);
        const startUnderruns = this.status.underruns;
        const startOverruns = this.status.overruns;
        return await new Promise((resolve) => {
            const timer = setTimeout(() => {
                if (this.pendingLoopbackProbe) {
                    this.pendingLoopbackProbe = null;
                    resolve({
                        ok: false,
                        captured: new Float32Array(0),
                        sampleRateHz: this.status.sampleRateHz,
                        bufferFrames: this.status.bufferFrames,
                        backend: this.status.activeBackend,
                        driverName: this.status.driverName ?? '',
                        deviceName: this.status.deviceName ?? '',
                        emitStartSampleIndex: params.preSilenceSamples,
                        underrunsDuringProbe: this.status.underruns - startUnderruns,
                        overrunsDuringProbe: this.status.overruns - startOverruns,
                        error: 'Timeout esperando captura hardware loopback del host nativo.',
                    });
                }
            }, 6000);
            this.pendingLoopbackProbe = { resolve, timer };
            this.child.stdin.write(pkt);
        });
    }
    async shutdown() {
        if (this.child) {
            try {
                await this.sendControlRequest({ cmd: 'shutdown' }, 500);
            }
            catch {
                // fallback to kill
            }
            this.child.kill();
            this.child = null;
        }
        if (this.captureSabRing)
            (0, SharedAudioRingSab_1.markSabShutdown)(this.captureSabRing);
        if (this.renderSabRing)
            (0, SharedAudioRingSab_1.markSabShutdown)(this.renderSabRing);
        if (this.dspWorker) {
            this.dspWorker.postMessage({ kind: 'shutdown' });
            await this.dspWorker.terminate();
            this.dspWorker = null;
        }
        this.fallbackDspSession?.dispose();
    }
    async waitForDspWorkerReady(timeoutMs = 5000) {
        if (!this.dspWorker)
            return;
        await Promise.race([
            this.workerReadyPromise,
            new Promise((resolve) => setTimeout(resolve, timeoutMs)),
        ]);
    }
    reconfigureDspRate(sampleRateHz, projectSampleRateHz) {
        if (this.dspWorker) {
            this.dspWorker.postMessage({ kind: 'reconfigure', sampleRateHz, projectSampleRateHz });
        }
        else {
            this.fallbackDspSession?.reconfigureSampleRate(sampleRateHz, projectSampleRateHz);
        }
    }
    dispatchInboundToDsp(msg) {
        if (this.dspWorker) {
            this.dspWorker.postMessage({ kind: 'dsp-inbound', msg });
        }
        else {
            this.fallbackDspSession?.handleInboundMessage(msg);
        }
    }
    recordDspMessageForReplay(msg) {
        if (msg.type === 'initState') {
            this.latestInitState = msg;
            this.latestChannelUpdates.clear();
            this.latestScalarUpdates.clear();
            this.recentDiscreteMessages = [];
            return;
        }
        if (msg.type === 'channel') {
            this.latestChannelUpdates.set(msg.index, msg);
            return;
        }
        if (msg.type === 'masterFader' ||
            msg.type === 'dbx' ||
            msg.type === 'dbxSwitches' ||
            msg.type === 'dolbyCServiceBypass' ||
            msg.type === 'recordingMode' ||
            msg.type === 'monitoring' ||
            msg.type === 'universalRouting' ||
            msg.type === 'automationState' ||
            msg.type === 'latencyCompensation' ||
            msg.type === 'pitch' ||
            msg.type === 'pitchEnabled' ||
            msg.type === 'tapeSpeed' ||
            msg.type === 'loop' ||
            msg.type === 'auxReturn' ||
            msg.type === 'auxLoopback' ||
            msg.type === 'phonesLevel' ||
            msg.type === 'yamahaMt44Extension' ||
            msg.type === 'clarion5500Extension' ||
            msg.type === 'fostexX15Extension' ||
            msg.type === 'cutecMr402Extension') {
            this.latestScalarUpdates.set(msg.type, msg);
            return;
        }
        if (this.recentDiscreteMessages.length >= 128) {
            this.recentDiscreteMessages.shift();
        }
        this.recentDiscreteMessages.push(msg);
    }
    replayStateToDsp() {
        if (this.latestInitState) {
            this.dispatchInboundToDsp(this.latestInitState);
        }
        for (const msg of this.latestChannelUpdates.values()) {
            this.dispatchInboundToDsp(msg);
        }
        for (const msg of this.latestScalarUpdates.values()) {
            this.dispatchInboundToDsp(msg);
        }
        for (const msg of this.recentDiscreteMessages) {
            this.dispatchInboundToDsp(msg);
        }
    }
    recordIpcRoundtripUs(dtUs) {
        const clamped = Math.max(0, Math.min(1000000, Math.round(dtUs)));
        this.ipcRoundtripRing[this.ipcRoundtripWriteCount & (SharedAudioRingSab_1.SAB_METRIC_WINDOW - 1)] = clamped;
        this.ipcRoundtripWriteCount += 1;
        this.totalRoundtripUs += dtUs;
        this.totalRoundtripBlocks += 1;
        if (dtUs > this.maxRoundtripUs)
            this.maxRoundtripUs = dtUs;
    }
    flushRenderSabToHost(completedSeq) {
        if (!this.child || !this.renderSabRing)
            return;
        while (true) {
            const popped = (0, SharedAudioRingSab_1.popSabAudioBlockInto)(this.renderSabRing, this.workerOutScratch);
            if (!popped.ok)
                break;
            const nowUs = (0, SharedAudioRingSab_1.nowMonotonicUs)();
            if (popped.enqueueTsUs > 0 && nowUs >= popped.enqueueTsUs) {
                (0, SharedAudioRingSab_1.recordSabStageTiming)(this.renderSabRing, 'renderWait', nowUs - popped.enqueueTsUs);
            }
            const sampleCount = popped.frames * 2;
            const payloadBytes = sampleCount * Float32Array.BYTES_PER_ELEMENT;
            const txBuf = this.txAudioPool[this.txAudioPoolIdx];
            this.txAudioPoolIdx = (this.txAudioPoolIdx + 1) & 15;
            if (exports.IPC_HEADER_BYTES + payloadBytes <= txBuf.length) {
                const floatView = new Uint8Array(this.workerOutScratch.buffer, this.workerOutScratch.byteOffset, payloadBytes);
                txBuf.set(floatView, exports.IPC_HEADER_BYTES);
                this.renderSeq += 1n;
                const originBig = BigInt(Math.max(0, Math.round(popped.originTsUs)));
                const totalLen = encodeIpcPacketInto(txBuf, 3 /* IpcPacketType.RenderAudioBlock */, 2, popped.frames, popped.sampleRateHz, this.renderSeq, payloadBytes, originBig);
                this.child.stdin.write(txBuf.subarray(0, totalLen));
            }
            const startUs = this.pendingBlockStartUs.get(popped.seq || completedSeq);
            if (startUs !== undefined) {
                this.pendingBlockStartUs.delete(popped.seq || completedSeq);
                this.recordIpcRoundtripUs(Math.max(0, nowMicros() - startUs));
            }
        }
    }
    attachTransport(streams) {
        this.child = streams;
        this.rxRingLen = 0;
        this.updateStatus({ connected: true, hostProcessRunning: true, state: 'stopped' });
        streams.stdout.on('data', (chunk) => {
            this.handleStdoutChunk(chunk);
        });
        streams.onExit((code) => {
            this.child = null;
            this.updateStatus({
                connected: false,
                hostProcessRunning: false,
                state: 'disconnected',
                lastError: `Host nativo finalizó con código ${String(code)}.`,
            });
        });
    }
    handleStdoutChunk(chunk) {
        if (chunk.length === 0)
            return;
        // Grow pre-allocated ring only on rare >512 KB control bursts; steady-state audio blocks make 0 allocations.
        if (this.rxRingLen + chunk.length > this.rxRingBuf.length) {
            const nextSize = Math.max(this.rxRingBuf.length * 2, this.rxRingLen + chunk.length);
            const nextBuf = Buffer.allocUnsafe(nextSize);
            if (this.rxRingLen > 0) {
                this.rxRingBuf.copy(nextBuf, 0, 0, this.rxRingLen);
            }
            this.rxRingBuf = nextBuf;
        }
        chunk.copy(this.rxRingBuf, this.rxRingLen);
        this.rxRingLen += chunk.length;
        let offset = 0;
        while (this.rxRingLen - offset >= exports.IPC_HEADER_BYTES) {
            const magic = this.rxRingBuf.readUInt32LE(offset);
            if (magic !== exports.IPC_FRAME_MAGIC) {
                offset += 1;
                continue;
            }
            const packetType = this.rxRingBuf.readUInt16LE(offset + 4);
            const channels = this.rxRingBuf.readUInt16LE(offset + 6);
            const frames = this.rxRingBuf.readUInt32LE(offset + 8);
            const sampleRateHz = this.rxRingBuf.readUInt32LE(offset + 12);
            const payloadBytes = this.rxRingBuf.readUInt32LE(offset + 24);
            const originTimestampUs = Number(this.rxRingBuf.readBigUInt64LE(offset + 28));
            const totalBytes = exports.IPC_HEADER_BYTES + payloadBytes;
            if (this.rxRingLen - offset < totalBytes)
                break;
            const payload = this.rxRingBuf.subarray(offset + exports.IPC_HEADER_BYTES, offset + totalBytes);
            offset += totalBytes;
            this.dispatchPacket(packetType, channels, frames, sampleRateHz, payload, originTimestampUs);
        }
        const remaining = this.rxRingLen - offset;
        if (remaining > 0 && offset > 0) {
            this.rxRingBuf.copyWithin(0, offset, this.rxRingLen);
        }
        this.rxRingLen = remaining;
    }
    dispatchPacket(packetType, channels, frames, sampleRateHz, payload, originTimestampUs = 0) {
        if (packetType === 2 /* IpcPacketType.CaptureAudioBlock */) {
            if (!this.child || frames <= 0 || channels <= 0)
                return;
            const floatCount = Math.floor(payload.byteLength / 4);
            // Align copy if payload.byteOffset is not 4-byte aligned, or zero-copy Float32Array view when aligned
            let floatView;
            if ((payload.byteOffset & 3) === 0) {
                floatView = new Float32Array(payload.buffer, payload.byteOffset, floatCount);
            }
            else {
                floatView = this.workerOutScratch.subarray(0, floatCount);
                for (let i = 0; i < floatCount; i++) {
                    floatView[i] = payload.readFloatLE(i * 4);
                }
            }
            if (this.dspWorker && this.captureSabRing) {
                this.captureSabSeq = (this.captureSabSeq + 1) | 0;
                if (this.pendingBlockStartUs.size > 64) {
                    this.pendingBlockStartUs.clear();
                }
                this.pendingBlockStartUs.set(this.captureSabSeq, nowMicros());
                (0, SharedAudioRingSab_1.pushSabAudioBlock)(this.captureSabRing, floatView, frames, channels, sampleRateHz, this.captureSabSeq, originTimestampUs);
                return;
            }
            if (this.fallbackDspSession) {
                const t0 = nowMicros();
                const outInterleaved = this.fallbackDspSession.processInterleavedBlock(floatView, frames, channels);
                const payloadBytes = outInterleaved.byteLength;
                const txBuf = this.txAudioPool[this.txAudioPoolIdx];
                this.txAudioPoolIdx = (this.txAudioPoolIdx + 1) & 15;
                if (exports.IPC_HEADER_BYTES + payloadBytes <= txBuf.length) {
                    const outBytes = new Uint8Array(outInterleaved.buffer, outInterleaved.byteOffset, payloadBytes);
                    txBuf.set(outBytes, exports.IPC_HEADER_BYTES);
                    this.renderSeq += 1n;
                    const totalLen = encodeIpcPacketInto(txBuf, 3 /* IpcPacketType.RenderAudioBlock */, 2, frames, sampleRateHz, this.renderSeq, payloadBytes, BigInt(Math.max(0, Math.round(originTimestampUs))));
                    this.child.stdin.write(txBuf.subarray(0, totalLen));
                }
                this.recordIpcRoundtripUs(Math.max(0, nowMicros() - t0));
            }
            return;
        }
        if (packetType === 5 /* IpcPacketType.LoopbackProbeResult */) {
            if (!this.pendingLoopbackProbe)
                return;
            const { resolve, timer } = this.pendingLoopbackProbe;
            this.pendingLoopbackProbe = null;
            clearTimeout(timer);
            const capFloats = new Float32Array(Math.floor(payload.byteLength / 4));
            new Uint8Array(capFloats.buffer).set(payload.subarray(0, capFloats.byteLength));
            resolve({
                ok: capFloats.length > 0,
                captured: capFloats,
                sampleRateHz: sampleRateHz || this.status.sampleRateHz,
                bufferFrames: this.status.bufferFrames,
                backend: this.status.activeBackend,
                driverName: this.status.driverName ?? 'Native',
                deviceName: this.status.deviceName ?? 'Hardware',
                emitStartSampleIndex: 0,
                underrunsDuringProbe: this.status.underruns,
                overrunsDuringProbe: this.status.overruns,
            });
            return;
        }
        if (packetType === 1 /* IpcPacketType.ControlJson */ || packetType === 4 /* IpcPacketType.TelemetryJson */) {
            try {
                const parsed = JSON.parse(payload.toString('utf8'));
                const reqId = typeof parsed.reqId === 'string' ? parsed.reqId : null;
                if (reqId && this.pendingJsonRequests.has(reqId)) {
                    const entry = this.pendingJsonRequests.get(reqId);
                    this.pendingJsonRequests.delete(reqId);
                    clearTimeout(entry.timer);
                    entry.resolve(parsed);
                }
                if (parsed.type === 'status') {
                    this.applyRemoteStatusJson(parsed);
                }
            }
            catch {
                // Ignore malformed JSON control chunk
            }
        }
    }
    applyRemoteStatusJson(obj) {
        const activeRaw = typeof obj.activeBackend === 'string' ? obj.activeBackend : null;
        const validBackends = new Set([
            'native-asio-bridge',
            'native-wasapi-exclusive',
            'native-wasapi-shared',
            'native-coreaudio-hal',
            'native-jack-alsa',
            'web-audioworklet',
        ]);
        const bufRaw = typeof obj.bufferFrames === 'number' ? obj.bufferFrames : this.status.bufferFrames;
        const bufNorm = bufRaw <= 32 ? 32 : bufRaw <= 64 ? 64 : bufRaw <= 128 ? 128 : 256;
        const sabMetrics = this.renderSabRing || this.captureSabRing
            ? (0, SharedAudioRingSab_1.readSabDspMetrics)(this.captureSabRing, this.renderSabRing)
            : this.fallbackDspSession
                ? {
                    ...this.fallbackDspSession.getTimingStats(),
                    dspP95Us: 0,
                    dspP99Us: 0,
                    dspJitterUs: 0,
                    sabCaptureWaitAvgUs: 0,
                    sabCaptureWaitP99Us: 0,
                    sabCaptureWaitMaxUs: 0,
                    sabRenderWaitAvgUs: 0,
                    sabRenderWaitP99Us: 0,
                    sabRenderWaitMaxUs: 0,
                    sabDrops: 0,
                    captureSabStaleDrops: 0,
                    renderSabOverflowDrops: 0,
                    workerDeadlineMisses: 0,
                    workerSequenceGaps: 0,
                    workerRecoveredBlocks: 0,
                    sabCaptureDepthSlots: 0,
                    sabRenderDepthSlots: 0,
                }
                : {
                    dspAvgUs: 0,
                    dspP95Us: 0,
                    dspP99Us: 0,
                    dspMaxUs: 0,
                    dspJitterUs: 0,
                    sabCaptureWaitAvgUs: 0,
                    sabCaptureWaitP99Us: 0,
                    sabCaptureWaitMaxUs: 0,
                    sabRenderWaitAvgUs: 0,
                    sabRenderWaitP99Us: 0,
                    sabRenderWaitMaxUs: 0,
                    blocksProcessed: 0,
                    sabDrops: 0,
                    captureSabStaleDrops: 0,
                    renderSabOverflowDrops: 0,
                    workerDeadlineMisses: 0,
                    workerSequenceGaps: 0,
                    workerRecoveredBlocks: 0,
                    sabCaptureDepthSlots: 0,
                    sabRenderDepthSlots: 0,
                };
        const ipcRoundtripAvgUs = this.totalRoundtripBlocks > 0 ? this.totalRoundtripUs / this.totalRoundtripBlocks : 0;
        const ipcWin = (0, SharedAudioRingSab_1.summarizeSabTimingWindow)(this.ipcRoundtripRing, Math.min(this.ipcRoundtripWriteCount, SharedAudioRingSab_1.SAB_METRIC_WINDOW));
        this.updateStatus({
            connected: Boolean(obj.connected ?? this.status.connected),
            hostProcessRunning: Boolean(obj.hostProcessRunning ?? this.status.hostProcessRunning),
            buildPlatformSupported: Boolean(obj.buildPlatformSupported ?? this.status.buildPlatformSupported),
            asioSdkCompiled: Boolean(obj.asioSdkCompiled ?? this.status.asioSdkCompiled),
            state: obj.state === 'running'
                ? 'running'
                : obj.state === 'disconnected'
                    ? 'disconnected'
                    : obj.state === 'error'
                        ? 'error'
                        : 'stopped',
            activeBackend: activeRaw && validBackends.has(activeRaw)
                ? activeRaw
                : this.status.activeBackend,
            deviceId: typeof obj.deviceId === 'string' ? obj.deviceId : this.status.deviceId,
            deviceName: typeof obj.deviceName === 'string' ? obj.deviceName : this.status.deviceName,
            driverName: typeof obj.driverName === 'string' ? obj.driverName : this.status.driverName,
            sampleRateHz: typeof obj.sampleRateHz === 'number' ? obj.sampleRateHz : this.status.sampleRateHz,
            bufferFrames: bufNorm,
            exclusiveMode: Boolean(obj.exclusiveMode ?? this.status.exclusiveMode),
            synchronizedAdcDacCallback: Boolean(obj.synchronizedAdcDacCallback ?? this.status.synchronizedAdcDacCallback),
            reportedInputLatencyMs: typeof obj.reportedInputLatencyMs === 'number' && obj.reportedInputLatencyMs >= 0
                ? obj.reportedInputLatencyMs
                : null,
            reportedOutputLatencyMs: typeof obj.reportedOutputLatencyMs === 'number' && obj.reportedOutputLatencyMs >= 0
                ? obj.reportedOutputLatencyMs
                : null,
            callbackAvgUs: typeof obj.callbackAvgUs === 'number' ? obj.callbackAvgUs : 0,
            callbackP95Us: typeof obj.callbackP95Us === 'number' ? obj.callbackP95Us : 0,
            callbackP99Us: typeof obj.callbackP99Us === 'number' ? obj.callbackP99Us : 0,
            callbackMaxUs: typeof obj.callbackMaxUs === 'number' ? obj.callbackMaxUs : 0,
            callbackJitterUs: typeof obj.callbackJitterUs === 'number' ? obj.callbackJitterUs : 0,
            cpuLoadPercent: typeof obj.cpuLoadPercent === 'number' ? obj.cpuLoadPercent : 0,
            underruns: typeof obj.underruns === 'number' ? obj.underruns : 0,
            overruns: typeof obj.overruns === 'number' ? obj.overruns : 0,
            xrunRecoveryCount: typeof obj.xrunRecoveryCount === 'number' ? obj.xrunRecoveryCount : 0,
            deviceDisconnectCount: typeof obj.deviceDisconnectCount === 'number' ? obj.deviceDisconnectCount : 0,
            lastError: typeof obj.lastError === 'string' && obj.lastError.length > 0 ? obj.lastError : null,
            dspExecutionLocation: this.dspLocation,
            dspAvgUs: sabMetrics.dspAvgUs,
            dspP95Us: sabMetrics.dspP95Us,
            dspP99Us: sabMetrics.dspP99Us,
            dspMaxUs: sabMetrics.dspMaxUs,
            dspJitterUs: sabMetrics.dspJitterUs,
            ipcRoundtripAvgUs,
            ipcRoundtripP95Us: ipcWin.p95Us,
            ipcRoundtripP99Us: ipcWin.p99Us,
            ipcRoundtripMaxUs: this.maxRoundtripUs,
            ipcRoundtripJitterUs: ipcWin.jitterUs,
            cppCaptureQueueAvgUs: typeof obj.cppCaptureQueueAvgUs === 'number' ? obj.cppCaptureQueueAvgUs : 0,
            cppCaptureQueueMaxUs: typeof obj.cppCaptureQueueMaxUs === 'number' ? obj.cppCaptureQueueMaxUs : 0,
            sabCaptureWaitAvgUs: sabMetrics.sabCaptureWaitAvgUs,
            sabCaptureWaitP99Us: sabMetrics.sabCaptureWaitP99Us,
            sabCaptureWaitMaxUs: sabMetrics.sabCaptureWaitMaxUs,
            sabRenderWaitAvgUs: sabMetrics.sabRenderWaitAvgUs,
            sabRenderWaitP99Us: sabMetrics.sabRenderWaitP99Us,
            hostIpcRoundtripAvgUs: typeof obj.hostIpcRoundtripAvgUs === 'number' ? obj.hostIpcRoundtripAvgUs : 0,
            hostIpcRoundtripP99Us: typeof obj.hostIpcRoundtripP99Us === 'number' ? obj.hostIpcRoundtripP99Us : 0,
            hostIpcRoundtripMaxUs: typeof obj.hostIpcRoundtripMaxUs === 'number' ? obj.hostIpcRoundtripMaxUs : 0,
            dacDeliveryDwellAvgUs: typeof obj.dacDeliveryDwellAvgUs === 'number' ? obj.dacDeliveryDwellAvgUs : 0,
            dacDeliveryDwellMaxUs: typeof obj.dacDeliveryDwellMaxUs === 'number' ? obj.dacDeliveryDwellMaxUs : 0,
            pipelineCaptureQueueFrames: typeof obj.pipelineCaptureQueueFrames === 'number' ? obj.pipelineCaptureQueueFrames : 0,
            pipelineRenderQueueFrames: typeof obj.pipelineRenderQueueFrames === 'number' ? obj.pipelineRenderQueueFrames : 0,
            renderQueueCapFrames: typeof obj.renderQueueCapFrames === 'number' ? obj.renderQueueCapFrames : 128,
            startupPrimedFrames: typeof obj.startupPrimedFrames === 'number' ? obj.startupPrimedFrames : 0,
            sabCaptureDepthSlots: sabMetrics.sabCaptureDepthSlots,
            sabRenderDepthSlots: sabMetrics.sabRenderDepthSlots,
            renderOverflowDrops: typeof obj.renderOverflowDrops === 'number' ? obj.renderOverflowDrops : 0,
            staleBlockDrops: typeof obj.staleBlockDrops === 'number' ? obj.staleBlockDrops : 0,
            captureSabStaleDrops: sabMetrics.captureSabStaleDrops,
            renderSabOverflowDrops: sabMetrics.renderSabOverflowDrops,
            workerDeadlineMisses: sabMetrics.workerDeadlineMisses,
            workerSequenceGaps: sabMetrics.workerSequenceGaps,
            workerRecoveredBlocks: sabMetrics.workerRecoveredBlocks,
            duplexBlocksProcessed: sabMetrics.blocksProcessed,
            zeroAllocRtVerified: Boolean(obj.zeroAllocRtVerified ?? true),
        });
    }
    updateStatus(patch) {
        this.status = { ...this.status, ...patch };
        for (const cb of this.statusListeners) {
            cb(this.status);
        }
    }
    sendControlRequest(body, timeoutMs = 3000) {
        if (!this.child) {
            return Promise.resolve({ ok: false, error: 'Host nativo no conectado.' });
        }
        const reqId = `r-${++this.reqSeq}`;
        const payload = Buffer.from(JSON.stringify({ ...body, reqId }), 'utf8');
        const pkt = encodeIpcPacket(1 /* IpcPacketType.ControlJson */, 0, 0, 0, 0n, payload);
        return new Promise((resolve) => {
            const timer = setTimeout(() => {
                this.pendingJsonRequests.delete(reqId);
                resolve({ ok: false, error: `Timeout IPC en comando ${String(body.cmd)}.` });
            }, timeoutMs);
            this.pendingJsonRequests.set(reqId, { resolve, timer });
            this.child.stdin.write(pkt);
        });
    }
}
exports.NativeHostClient = NativeHostClient;
