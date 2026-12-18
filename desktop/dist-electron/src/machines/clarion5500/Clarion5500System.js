"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Clarion5500System = void 0;
exports.computeClarion5500MonitorDelayBreakdown = computeClarion5500MonitorDelayBreakdown;
const AudioStandard_1 = require("../../audio/AudioStandard");
const UniversalRoutingEngine_1 = require("../../routing/UniversalRoutingEngine");
const MachineSessionExtensions_1 = require("../../session/MachineSessionExtensions");
const ClarionXa5500MixerUnit_1 = require("./ClarionXa5500MixerUnit");
const ClarionXa5500StereoDeck_1 = require("./ClarionXa5500StereoDeck");
const ClarionXd5500RecorderUnit_1 = require("./ClarionXd5500RecorderUnit");
function computeClarion5500MonitorDelayBreakdown(params) {
    if (!params.xaPowerOn) {
        return {
            activeMonitorPlaybackDelaySamples: 0,
            activeMonitorInputChannelDelaySamples: 0,
        };
    }
    // En REMIX con PHONES del host en 0 (<= 0.005) y sin altavoces, Worklet/fallback entrega lineOut = masterOutL/R.
    const remixLineOutFallbackActive = !params.speakerMonitorEnabled &&
        params.monitoringMode === 'remix' &&
        params.hostPhonesLevel <= 0.005;
    const reachesXaPhonesOrSpeaker = params.speakerMonitorEnabled ||
        (params.hostPhonesLevel > 0.005 && params.xaPhonesLevel > 0.002);
    if (!reachesXaPhonesOrSpeaker && !remixLineOutFallbackActive) {
        return {
            activeMonitorPlaybackDelaySamples: 0,
            activeMonitorInputChannelDelaySamples: 0,
        };
    }
    let anySolo = false;
    for (let i = 0; i < 4; i++) {
        if (params.xaChannels[i]?.solo) {
            anySolo = true;
            break;
        }
    }
    let anyXdPlayActive = false;
    let anyXdRecActive = false;
    let anyXdSendActive = false;
    if (params.xdPowerOn) {
        for (let t = 0; t < 4; t++) {
            if ((params.xdIoLevels[t] ?? 0) <= 0.002)
                continue;
            const mode = params.xdChannelModes[t];
            if (mode === 'play') {
                anyXdPlayActive = true;
            }
            else if (mode === 'rec') {
                anyXdRecActive = true;
            }
            else if (mode === 'send') {
                anyXdSendActive = true;
            }
        }
    }
    let maxPlaybackDelay = 0;
    let maxInputDelay = 0;
    // lineOut (masterOutL/R) siempre viene de Master (ignora monitorFromStereoDeck y excluye monSendSum).
    const canHearMaster = remixLineOutFallbackActive || !params.monitorFromStereoDeck;
    for (let i = 0; i < 4; i++) {
        const ch = params.xaChannels[i];
        if (!ch || ch.mute || (anySolo && !ch.solo) || ch.inputSource === 'off')
            continue;
        let isTapePlayback = false;
        let isExternal = false;
        if (ch.inputSource === 'mic-line' || ch.inputSource === 'guitar-hi-z') {
            isExternal = true;
        }
        else if (ch.inputSource === 'aux') {
            if (params.xdMixOutToXaAux) {
                const mixOutOn = params.xdPowerOn && params.xdMixDownEnabled && params.xdOutputMasterLevel > 0.002;
                if (mixOutOn) {
                    isTapePlayback = anyXdPlayActive;
                    isExternal = anyXdRecActive;
                }
            }
            else {
                isExternal = true;
            }
        }
        else if (ch.inputSource === 'xd-tape') {
            if (params.xdPowerOn && params.xdTracksToXaChannels && (params.xdIoLevels[i] ?? 0) > 0.002) {
                const xdMode = params.xdChannelModes[i];
                if (xdMode === 'rec') {
                    isExternal = true;
                }
                else if (xdMode === 'play' || (xdMode === 'send' && params.xdMixDownEnabled)) {
                    isTapePlayback = true;
                }
            }
        }
        if (!isTapePlayback && !isExternal)
            continue;
        const faderOpen = ch.fader > 0.002;
        const viaDry = canHearMaster && faderOpen && params.xaMasterLevel > 0.002;
        const viaSend = canHearMaster &&
            (faderOpen
                ? Boolean(params.hasChSendToMaster[i])
                : Boolean(params.hasChPreFaderSendToMaster
                    ? params.hasChPreFaderSendToMaster[i]
                    : params.hasChSendToMaster[i]));
        const viaMon = !remixLineOutFallbackActive && ch.monitorLevel > 0.002;
        if (!viaDry && !viaSend && !viaMon)
            continue;
        const chFullDelay = params.chInsertUpToPostEq[i] ?? 0;
        const sendChDelay = faderOpen
            ? (params.chAllSendLatency?.[i] ?? chFullDelay)
            : (params.chPreFaderSendLatency?.[i] ?? chFullDelay);
        const totalDelay = Math.max(viaDry ? chFullDelay + params.masterOnlyDelaySamples : 0, viaSend ? sendChDelay + params.masterOnlyDelaySamples : 0, viaMon ? chFullDelay : 0);
        if (isTapePlayback && totalDelay > maxPlaybackDelay) {
            maxPlaybackDelay = totalDelay;
        }
        if (isExternal && totalDelay > maxInputDelay) {
            maxInputDelay = totalDelay;
        }
    }
    if (canHearMaster &&
        params.xaMasterLevel > 0.002 &&
        params.xdPowerOn &&
        params.xdSendLoopToXaEcho &&
        params.xaEchoActive &&
        anyXdSendActive &&
        params.masterOnlyDelaySamples > maxPlaybackDelay) {
        maxPlaybackDelay = params.masterOnlyDelaySamples;
    }
    return {
        activeMonitorPlaybackDelaySamples: maxPlaybackDelay,
        activeMonitorInputChannelDelaySamples: maxInputDelay,
    };
}
function isAudioBufferSilent(buf, count) {
    if (!buf || count <= 0)
        return true;
    const len = Math.min(count, buf.length);
    for (let i = 0; i < len; i++) {
        const v = buf[i];
        if (!(v <= 1e-12 && v >= -1e-12))
            return false;
    }
    return true;
}
/**
 * Conjunto completo **Clarion XD-5500 + XA-5500 (1983)**.
 *
 * Acopla muestra a muestra sin realimentación inestable:
 *   - `XD-5500` (*4-Channel Sound Create Machine*, 2 cabezales, 3¾ ips, ±10% pitch, Dolby B)
 *   - `XA-5500` (*Hybrid Multi Mixing Machine*, 4ch + Graphic EQ 7b + Echo + 8-preset Rhythm + 30W/XS-5500)
 *   - `XA-5500 Stereo Mastering Deck` (2º cassette independiente, 1⅞/3¾ ips, ±15% pitch, 4 formulaciones, MPX, Rec Mute, APC 12p)
 * con integración de los módulos creativos universales C.A.S.E. (inserts, FX A/B, PRE/EQ intercambiables, medidores).
 */
class Clarion5500System {
    sampleRate;
    xd5500;
    xa5500;
    stereoDeck;
    interconnect;
    monitorFromStereoDeck = false;
    stereoDeckRecordSource = 'mixer-stereo';
    speakerMonitorEnabled = false;
    xaPhonesLevel = 0.7;
    masterMeterMode = 'post';
    lastAppliedStereoDeckTransportSeq = -1;
    // Registros de realimentación de 1 muestra para lazos bidireccionales XD <-> XA <-> StereoDeck
    prevXdTrackOuts = [0, 0, 0, 0];
    prevXdSendBus = 0;
    prevXdMixOutL = 0;
    prevXdMixOutR = 0;
    prevDeckOutL = 0;
    prevDeckOutR = 0;
    xaInputScratch = {
        xdTrackOuts: [0, 0, 0, 0],
        extLineIn: [0, 0, 0, 0],
        xdSendBusIn: 0,
        xdMixOutL: 0,
        xdMixOutR: 0,
        xdMixOutConnected: false,
        stereoDeckPbL: 0,
        stereoDeckPbR: 0,
        monitorFromStereoDeck: false,
    };
    xdLedLevelsScratch = [0, 0, 0, 0];
    xdLedPeaksScratch = [0, 0, 0, 0];
    xaDeckMetersScratch = [0, 0];
    // Buffers preasignados por bloque para evitar 21 asignaciones por bloque en el hilo de audio
    blockCap = 2048;
    lastOutputFrameCount = -1;
    stereoOutLBacking = new Float32Array(2048);
    stereoOutRBacking = new Float32Array(2048);
    preMasterOutLBacking = new Float32Array(2048);
    preMasterOutRBacking = new Float32Array(2048);
    phonesOutLBacking = new Float32Array(2048);
    phonesOutRBacking = new Float32Array(2048);
    speakerOutLBacking = new Float32Array(2048);
    speakerOutRBacking = new Float32Array(2048);
    channelInputTapBacking = [
        new Float32Array(2048),
        new Float32Array(2048),
        new Float32Array(2048),
        new Float32Array(2048),
    ];
    channelInputOverloadBacking = [
        new Uint8Array(2048),
        new Uint8Array(2048),
        new Uint8Array(2048),
        new Uint8Array(2048),
    ];
    xdTrackOutBacking = [
        new Float32Array(2048),
        new Float32Array(2048),
        new Float32Array(2048),
        new Float32Array(2048),
    ];
    channelInputTapViews;
    channelInputOverloadViews;
    xdTrackOutViews;
    outputScratch;
    automationEvaluator = null;
    silentDecayFrames = 0;
    lastBlockIdleFastPath = false;
    // Scratch preasignado para cálculo de latencia activa sin asignaciones
    monXdModesScratch = ['play', 'play', 'play', 'play'];
    monXdIoScratch = new Float64Array(4);
    monXaChScratch = [
        { inputSource: 'xd-tape', fader: 0.75, monitorLevel: 0.7, mute: false, solo: false },
        { inputSource: 'xd-tape', fader: 0.75, monitorLevel: 0.7, mute: false, solo: false },
        { inputSource: 'xd-tape', fader: 0.75, monitorLevel: 0.7, mute: false, solo: false },
        { inputSource: 'xd-tape', fader: 0.75, monitorLevel: 0.7, mute: false, solo: false },
    ];
    monChEqLatScratch = [0, 0, 0, 0];
    monChPreFaderSendLatScratch = [0, 0, 0, 0];
    monChAllSendLatScratch = [0, 0, 0, 0];
    monHasSendScratch = [false, false, false, false];
    monHasPreFaderSendScratch = [false, false, false, false];
    monParamsScratch = {
        xdPowerOn: true,
        xaPowerOn: true,
        speakerMonitorEnabled: false,
        hostPhonesLevel: 0.7,
        xaPhonesLevel: 0.7,
        monitorFromStereoDeck: false,
        xaMasterLevel: 0.8,
        xdTracksToXaChannels: true,
        xdMixOutToXaAux: false,
        xdSendLoopToXaEcho: true,
        xdMixDownEnabled: false,
        xdOutputMasterLevel: 0.8,
        xaEchoActive: false,
        xdChannelModes: ['play', 'play', 'play', 'play'],
        xdIoLevels: [0.75, 0.75, 0.75, 0.75],
        xaChannels: [],
        chInsertUpToPostEq: [0, 0, 0, 0],
        hasChSendToMaster: [false, false, false, false],
        masterOnlyDelaySamples: 0,
    };
    constructor(options) {
        this.sampleRate = options?.sampleRate ?? AudioStandard_1.PROJECT_SAMPLE_RATE;
        this.xd5500 = new ClarionXd5500RecorderUnit_1.ClarionXd5500RecorderUnit({
            sampleRate: this.sampleRate,
            tape: options?.tapeMedium,
            transport: options?.transport,
        });
        this.xa5500 = new ClarionXa5500MixerUnit_1.ClarionXa5500MixerUnit(this.sampleRate);
        this.stereoDeck = new ClarionXa5500StereoDeck_1.ClarionXa5500StereoDeck({
            sampleRate: this.sampleRate,
            tape: options?.secondaryTapeMedium ?? undefined,
        });
        this.channelInputTapViews = [
            this.channelInputTapBacking[0],
            this.channelInputTapBacking[1],
            this.channelInputTapBacking[2],
            this.channelInputTapBacking[3],
        ];
        this.channelInputOverloadViews = [
            this.channelInputOverloadBacking[0],
            this.channelInputOverloadBacking[1],
            this.channelInputOverloadBacking[2],
            this.channelInputOverloadBacking[3],
        ];
        this.xdTrackOutViews = [
            this.xdTrackOutBacking[0],
            this.xdTrackOutBacking[1],
            this.xdTrackOutBacking[2],
            this.xdTrackOutBacking[3],
        ];
        this.outputScratch = {
            stereoOutL: this.stereoOutLBacking,
            stereoOutR: this.stereoOutRBacking,
            preMasterOutL: this.preMasterOutLBacking,
            preMasterOutR: this.preMasterOutRBacking,
            phonesOutL: this.phonesOutLBacking,
            phonesOutR: this.phonesOutRBacking,
            speakerOutL: this.speakerOutLBacking,
            speakerOutR: this.speakerOutRBacking,
            channelInputTap: this.channelInputTapViews,
            channelInputOverload: this.channelInputOverloadViews,
            xdTrackOut: this.xdTrackOutViews,
        };
        const def = (0, MachineSessionExtensions_1.createDefaultClarion5500SystemSessionExtension)();
        this.interconnect = { ...def.interconnect };
        this.applyLiveSessionExtension(def, true);
    }
    reset() {
        this.xd5500.reset();
        this.xa5500.reset();
        this.stereoDeck.reset();
        this.prevXdTrackOuts.fill(0);
        this.prevXdSendBus = 0;
        this.prevXdMixOutL = 0;
        this.prevXdMixOutR = 0;
        this.prevDeckOutL = 0;
        this.prevDeckOutR = 0;
        this.silentDecayFrames = 0;
        this.lastBlockIdleFastPath = false;
    }
    wasIdleFastPath() {
        return this.lastBlockIdleFastPath;
    }
    isSpeakerMonitorEnabled() {
        return this.speakerMonitorEnabled;
    }
    isMonitorFromStereoDeck() {
        return this.monitorFromStereoDeck;
    }
    isXaPhonesActive() {
        return this.xaPhonesLevel > 0.005;
    }
    getMasterMeterMode() {
        return this.masterMeterMode;
    }
    getInterconnectState() {
        return this.interconnect;
    }
    getActiveMonitorDelayBreakdown(routing, masterOnlyDelaySamples, hostPhonesLevel, monitoringMode = 'remix') {
        for (let i = 0; i < 4; i++) {
            this.monXdModesScratch[i] = this.xd5500.getChannelModeFast(i);
            this.monXdIoScratch[i] = this.xd5500.getChannelIoLevelFast(i);
            const xaCh = this.xa5500.getChannelStateFast(i);
            const dst = this.monXaChScratch[i];
            if (xaCh) {
                dst.inputSource = xaCh.inputSource;
                dst.fader = xaCh.fader;
                dst.monitorLevel = xaCh.monitorLevel;
                dst.mute = xaCh.mute;
                dst.solo = xaCh.solo;
            }
            else {
                dst.inputSource = 'off';
                dst.fader = 0;
                dst.monitorLevel = 0;
                dst.mute = true;
                dst.solo = false;
            }
            this.monChEqLatScratch[i] = routing.getChannelInsertLatencySamples(i + 1, 'post-eq');
            this.monChPreFaderSendLatScratch[i] = routing.getChannelSendToMasterLatencySamples(i + 1, false);
            this.monChAllSendLatScratch[i] = routing.getChannelSendToMasterLatencySamples(i + 1, true);
            this.monHasSendScratch[i] = routing.hasActiveSourceSendToMaster(UniversalRoutingEngine_1.SOURCE_IDX_CH_BASE + i, true);
            this.monHasPreFaderSendScratch[i] = routing.hasActiveSourceSendToMaster(UniversalRoutingEngine_1.SOURCE_IDX_CH_BASE + i, false);
        }
        const p = this.monParamsScratch;
        p.monitoringMode = monitoringMode;
        p.xdPowerOn = this.xd5500.isPowerOn();
        p.xaPowerOn = this.xa5500.isPowerOn();
        p.speakerMonitorEnabled = this.speakerMonitorEnabled;
        p.hostPhonesLevel = hostPhonesLevel;
        p.xaPhonesLevel = this.xa5500.getPhonesLevel();
        p.monitorFromStereoDeck = this.monitorFromStereoDeck;
        p.xaMasterLevel = this.xa5500.getMasterLevel();
        p.xdTracksToXaChannels = this.interconnect.xdTracksToXaChannels;
        p.xdMixOutToXaAux = this.interconnect.xdMixOutToXaAux;
        p.xdSendLoopToXaEcho = this.interconnect.xdSendLoopToXaEcho;
        p.xdMixDownEnabled = this.xd5500.isMixDownEnabled();
        p.xdOutputMasterLevel = this.xd5500.getOutputMasterLevel();
        p.xaEchoActive = this.xa5500.isEchoActive();
        p.xdChannelModes = this.monXdModesScratch;
        p.xdIoLevels = this.monXdIoScratch;
        p.xaChannels = this.monXaChScratch;
        p.chInsertUpToPostEq = this.monChEqLatScratch;
        p.chPreFaderSendLatency = this.monChPreFaderSendLatScratch;
        p.chAllSendLatency = this.monChAllSendLatScratch;
        p.hasChSendToMaster = this.monHasSendScratch;
        p.hasChPreFaderSendToMaster = this.monHasPreFaderSendScratch;
        p.masterOnlyDelaySamples = masterOnlyDelaySamples;
        return computeClarion5500MonitorDelayBreakdown(p);
    }
    getActivePlaybackMonitorDelaySamples(routing, masterOnlyDelaySamples, hostPhonesLevel, monitoringMode = 'remix') {
        return this.getActiveMonitorDelayBreakdown(routing, masterOnlyDelaySamples, hostPhonesLevel, monitoringMode).activeMonitorPlaybackDelaySamples;
    }
    setHeadCoupler(coupler) {
        this.xd5500.setHeadCoupler(coupler);
        this.silentDecayFrames = 0;
    }
    setPrimaryWriteProtected(protectedFlag) {
        this.xd5500.setPrimaryWriteProtected(protectedFlag);
        this.silentDecayFrames = 0;
    }
    setSecondaryWriteProtected(protectedFlag) {
        this.stereoDeck.setSecondaryWriteProtected(protectedFlag);
        this.silentDecayFrames = 0;
    }
    setAutomationEvaluator(evaluator) {
        this.automationEvaluator = evaluator;
        this.silentDecayFrames = 0;
    }
    setCassetteProfile(formulationId, biasOffset = 0.5, coercivityRetention = 1.0, defects = [], calibrationTrimDb = 0) {
        this.xd5500.setTapeProfile(formulationId, biasOffset, coercivityRetention, defects, calibrationTrimDb);
        this.silentDecayFrames = 0;
    }
    setSecondaryCassetteProfile(coercivityRetention = 1.0, defects = [], writeProtected, calibrationTrimDb = 0) {
        this.stereoDeck.setCassetteProfile(coercivityRetention, defects, writeProtected, calibrationTrimDb);
        this.silentDecayFrames = 0;
    }
    setRecordCompensationSamples(samples) {
        this.xd5500.setRecordCompensationSamples(samples);
        this.stereoDeck.setRecordCompensationSamples(samples);
    }
    setTapeAgingRetentionFactor(factor) {
        this.xd5500.setTapeAgingRetentionFactor(factor);
        this.stereoDeck.setTapeAgingRetentionFactor(factor);
        this.silentDecayFrames = 0;
    }
    dispatchStereoDeckCommand(command, value) {
        this.silentDecayFrames = 0;
        switch (command) {
            case 'play':
                this.stereoDeck.transport.pressPlay();
                break;
            case 'record':
                if (this.stereoDeck.isSecondaryWriteProtected()) {
                    break;
                }
                this.stereoDeck.transport.pressRecord();
                break;
            case 'stop':
                this.stereoDeck.transport.pressStop();
                break;
            case 'pause':
                this.stereoDeck.transport.pressPause();
                break;
            case 'rewind':
                this.stereoDeck.transport.pressRewind();
                break;
            case 'fastForward':
                this.stereoDeck.transport.pressFastForward();
                break;
            case 'zeroReturn':
                this.stereoDeck.transport.pressZeroReturn();
                break;
            case 'resetZeroCounter':
                this.stereoDeck.transport.resetZeroCounter();
                break;
            case 'seek':
                if (typeof value === 'number' && Number.isFinite(value)) {
                    this.stereoDeck.transport.seekToMeters(value);
                }
                break;
            case 'apc':
                if (typeof value === 'number' && Number.isFinite(value)) {
                    this.stereoDeck.triggerApcSearch(value);
                }
                break;
        }
    }
    applyLiveSessionExtension(ext, restoreDeckTransport = false) {
        this.xd5500.applySessionState(ext.xd5500);
        this.xa5500.applyState(ext.xa5500, restoreDeckTransport);
        this.stereoDeck.applyState(ext.xa5500.stereoDeck);
        if (restoreDeckTransport && ext.xa5500.stereoDeck.transportSnapshot) {
            this.stereoDeck.transport.restoreSnapshot(ext.xa5500.stereoDeck.transportSnapshot);
        }
        this.interconnect = { ...ext.interconnect };
        this.monitorFromStereoDeck = Boolean(ext.xa5500.stereoDeck.monitorFromDeck);
        this.stereoDeckRecordSource = ext.xa5500.stereoDeck.recordSource;
        this.speakerMonitorEnabled = Boolean(ext.xa5500.speakerMonitorEnabled);
        this.xaPhonesLevel =
            typeof ext.xa5500.phonesLevel === 'number' && Number.isFinite(ext.xa5500.phonesLevel)
                ? ext.xa5500.phonesLevel
                : 0.7;
        this.masterMeterMode = ext.xa5500.masterMeterMode === 'pre' ? 'pre' : 'post';
        if (this.lastAppliedStereoDeckTransportSeq < 0) {
            this.lastAppliedStereoDeckTransportSeq = 0;
        }
        this.silentDecayFrames = 0;
    }
    ensureBlockOutputViews(frameCount) {
        const safeCount = Math.max(0, frameCount);
        if (safeCount > this.blockCap) {
            this.blockCap = Math.max(safeCount, this.blockCap * 2);
            this.stereoOutLBacking = new Float32Array(this.blockCap);
            this.stereoOutRBacking = new Float32Array(this.blockCap);
            this.preMasterOutLBacking = new Float32Array(this.blockCap);
            this.preMasterOutRBacking = new Float32Array(this.blockCap);
            this.phonesOutLBacking = new Float32Array(this.blockCap);
            this.phonesOutRBacking = new Float32Array(this.blockCap);
            this.speakerOutLBacking = new Float32Array(this.blockCap);
            this.speakerOutRBacking = new Float32Array(this.blockCap);
            for (let i = 0; i < 4; i++) {
                this.channelInputTapBacking[i] = new Float32Array(this.blockCap);
                this.channelInputOverloadBacking[i] = new Uint8Array(this.blockCap);
                this.xdTrackOutBacking[i] = new Float32Array(this.blockCap);
            }
            this.lastOutputFrameCount = -1;
        }
        if (safeCount !== this.lastOutputFrameCount) {
            this.lastOutputFrameCount = safeCount;
            this.outputScratch.stereoOutL = this.stereoOutLBacking.subarray(0, safeCount);
            this.outputScratch.stereoOutR = this.stereoOutRBacking.subarray(0, safeCount);
            this.outputScratch.preMasterOutL = this.preMasterOutLBacking.subarray(0, safeCount);
            this.outputScratch.preMasterOutR = this.preMasterOutRBacking.subarray(0, safeCount);
            this.outputScratch.phonesOutL = this.phonesOutLBacking.subarray(0, safeCount);
            this.outputScratch.phonesOutR = this.phonesOutRBacking.subarray(0, safeCount);
            this.outputScratch.speakerOutL = this.speakerOutLBacking.subarray(0, safeCount);
            this.outputScratch.speakerOutR = this.speakerOutRBacking.subarray(0, safeCount);
            for (let i = 0; i < 4; i++) {
                this.channelInputTapViews[i] = this.channelInputTapBacking[i].subarray(0, safeCount);
                this.channelInputOverloadViews[i] = this.channelInputOverloadBacking[i].subarray(0, safeCount);
                this.xdTrackOutViews[i] = this.xdTrackOutBacking[i].subarray(0, safeCount);
            }
        }
        return this.outputScratch;
    }
    updateExternalSourceFlags(input, frameCount) {
        const hooks = input.creativeHooks;
        let anySolo = false;
        for (let c = 0; c < 4; c++) {
            if (this.xa5500.getChannelStateFast(c)?.solo) {
                anySolo = true;
                break;
            }
        }
        let xaExtChMask = 0;
        let xaMasterDirectExt = false;
        let ch0SrcExt = false;
        let ch1SrcExt = false;
        let ch2SrcExt = false;
        let ch3SrcExt = false;
        for (let c = 0; c < 4; c++) {
            const st = this.xa5500.getChannelStateFast(c);
            if (!st)
                continue;
            const srcIsExt = st.inputSource === 'mic-line' ||
                st.inputSource === 'guitar-hi-z' ||
                (st.inputSource === 'aux' && !this.interconnect.xdMixOutToXaAux);
            if (c === 0)
                ch0SrcExt = srcIsExt;
            else if (c === 1)
                ch1SrcExt = srcIsExt;
            else if (c === 2)
                ch2SrcExt = srcIsExt;
            else
                ch3SrcExt = srcIsExt;
            const chActive = !st.mute && (!anySolo || st.solo);
            if (chActive && srcIsExt) {
                xaExtChMask |= 1 << c;
                if (st.fader > 0.002 || (st.effectAssign && this.xa5500.isEchoActive())) {
                    xaMasterDirectExt = true;
                }
            }
        }
        const xaMasterHasExt = xaMasterDirectExt ||
            Boolean(hooks?.isMasterExtraFedByExternalSource?.(xaExtChMask, 0));
        const rcaBounceExt = this.xd5500.isLineModeEnabled() &&
            this.interconnect.xaMasterOutToXdRecord &&
            xaMasterHasExt;
        let xdExtMask = 0;
        for (let t = 0; t < 4; t++) {
            const chSrcExt = t === 0 ? ch0SrcExt : t === 1 ? ch1SrcExt : t === 2 ? ch2SrcExt : ch3SrcExt;
            const directSignal = !isAudioBufferSilent(input.extLineIn[t], frameCount);
            if (directSignal || chSrcExt || rcaBounceExt) {
                xdExtMask |= 1 << t;
            }
        }
        this.xd5500.setTrackExternalRecMask(xdExtMask);
        let anyActiveXdExtRec = false;
        for (let t = 0; t < 4; t++) {
            if (this.xd5500.isChannelRecArmed(t) &&
                (xdExtMask & (1 << t)) !== 0 &&
                this.xd5500.getChannelIoLevelFast(t) > 0.002) {
                anyActiveXdExtRec = true;
                break;
            }
        }
        let deckExternal = false;
        if (this.stereoDeckRecordSource === 'xd-mix-out') {
            deckExternal = this.xd5500.isMixDownEnabled() && anyActiveXdExtRec;
        }
        else {
            deckExternal = xaMasterHasExt;
            if (!deckExternal) {
                for (let c = 0; c < 4; c++) {
                    const st = this.xa5500.getChannelStateFast(c);
                    if (!st || st.mute || (anySolo && !st.solo) || st.fader <= 0.002)
                        continue;
                    if (st.inputSource === 'xd-tape' &&
                        this.interconnect.xdTracksToXaChannels &&
                        this.xd5500.isChannelRecArmed(c) &&
                        (xdExtMask & (1 << c)) !== 0) {
                        deckExternal = true;
                        break;
                    }
                    if (st.inputSource === 'aux' &&
                        this.interconnect.xdMixOutToXaAux &&
                        this.xd5500.isMixDownEnabled() &&
                        anyActiveXdExtRec) {
                        deckExternal = true;
                        break;
                    }
                }
            }
        }
        this.stereoDeck.setExternalRecordSource(deckExternal);
    }
    processBlock(input, frameCount) {
        const out = this.ensureBlockOutputViews(frameCount);
        const stereoOutL = out.stereoOutL;
        const stereoOutR = out.stereoOutR;
        const preMasterOutL = out.preMasterOutL;
        const preMasterOutR = out.preMasterOutR;
        const phonesOutL = out.phonesOutL;
        const phonesOutR = out.phonesOutR;
        const speakerOutL = out.speakerOutL;
        const speakerOutR = out.speakerOutR;
        const channelInputTap = this.channelInputTapViews;
        const channelInputOverload = this.channelInputOverloadViews;
        const xdTrackOut = this.xdTrackOutViews;
        const extScratch = this.xaInputScratch.extLineIn;
        const xdTracksScratch = this.xaInputScratch.xdTrackOuts;
        const hooks = input.creativeHooks;
        if (frameCount <= 0) {
            this.lastBlockIdleFastPath = false;
            return out;
        }
        this.updateExternalSourceFlags(input, frameCount);
        const hasExtSignal = !isAudioBufferSilent(input.extLineIn[0], frameCount) ||
            !isAudioBufferSilent(input.extLineIn[1], frameCount) ||
            !isAudioBufferSilent(input.extLineIn[2], frameCount) ||
            !isAudioBufferSilent(input.extLineIn[3], frameCount);
        const prevLoopSilent = Math.abs(this.prevXdTrackOuts[0]) <= 1e-12 &&
            Math.abs(this.prevXdTrackOuts[1]) <= 1e-12 &&
            Math.abs(this.prevXdTrackOuts[2]) <= 1e-12 &&
            Math.abs(this.prevXdTrackOuts[3]) <= 1e-12 &&
            Math.abs(this.prevXdSendBus) <= 1e-12 &&
            Math.abs(this.prevXdMixOutL) <= 1e-12 &&
            Math.abs(this.prevXdMixOutR) <= 1e-12 &&
            Math.abs(this.prevDeckOutL) <= 1e-12 &&
            Math.abs(this.prevDeckOutR) <= 1e-12;
        const idleEligible = !hasExtSignal &&
            prevLoopSilent &&
            !this.automationEvaluator?.hasActiveLanes() &&
            !(hooks?.hasPendingActivity?.()) &&
            this.xd5500.isSettled() &&
            this.xa5500.isSettled() &&
            this.stereoDeck.isSettled();
        if (idleEligible && this.silentDecayFrames >= 512) {
            stereoOutL.fill(0);
            stereoOutR.fill(0);
            preMasterOutL.fill(0);
            preMasterOutR.fill(0);
            phonesOutL.fill(0);
            phonesOutR.fill(0);
            speakerOutL.fill(0);
            speakerOutR.fill(0);
            for (let c = 0; c < 4; c++) {
                channelInputTap[c].fill(0);
                channelInputOverload[c].fill(0);
                xdTrackOut[c].fill(0);
            }
            this.prevXdTrackOuts.fill(0);
            this.prevXdSendBus = 0;
            this.prevXdMixOutL = 0;
            this.prevXdMixOutR = 0;
            this.prevDeckOutL = 0;
            this.prevDeckOutR = 0;
            this.xd5500.advanceIdleFlashPhase(frameCount);
            this.lastBlockIdleFastPath = true;
            return out;
        }
        let anyNonSilentOut = false;
        for (let n = 0; n < frameCount; n++) {
            for (let c = 0; c < 4; c++) {
                const buf = input.extLineIn[c];
                extScratch[c] = buf && n < buf.length ? buf[n] : 0;
                xdTracksScratch[c] = this.interconnect.xdTracksToXaChannels ? this.prevXdTrackOuts[c] : 0;
            }
            this.xaInputScratch.xdSendBusIn = this.interconnect.xdSendLoopToXaEcho
                ? this.prevXdSendBus
                : 0;
            this.xaInputScratch.xdMixOutConnected = this.interconnect.xdMixOutToXaAux;
            this.xaInputScratch.xdMixOutL = this.interconnect.xdMixOutToXaAux
                ? this.prevXdMixOutL
                : 0;
            this.xaInputScratch.xdMixOutR = this.interconnect.xdMixOutToXaAux
                ? this.prevXdMixOutR
                : 0;
            this.xaInputScratch.stereoDeckPbL = this.prevDeckOutL;
            this.xaInputScratch.stereoDeckPbR = this.prevDeckOutR;
            this.xaInputScratch.monitorFromStereoDeck = this.monitorFromStereoDeck;
            const evaluator = this.automationEvaluator;
            if (evaluator && (n & 15) === 0 && evaluator.hasActiveLanes()) {
                evaluator.evaluateAtPosition(this.xd5500.transport.getPositionMeters());
                const mask = evaluator.activeMask;
                const vals = evaluator.values;
                for (let c = 0; c < 4; c++) {
                    const base = c * 8;
                    if (mask[base] ||
                        mask[base + 1] ||
                        mask[base + 2] ||
                        mask[base + 3] ||
                        mask[base + 5] ||
                        mask[base + 6] ||
                        mask[base + 7]) {
                        this.xa5500.setAutomationScalars(c, mask[base] ? vals[base] : undefined, mask[base + 1] ? vals[base + 1] : undefined, mask[base + 2] ? vals[base + 2] >= 0.5 : undefined, mask[base + 3] ? vals[base + 3] : undefined, mask[base + 5] ? vals[base + 5] : undefined, mask[base + 6] ? vals[base + 6] : mask[base + 7] ? vals[base + 7] : undefined);
                    }
                }
                if (mask[96]) {
                    this.xa5500.setAutomationMasterLevel(vals[96]);
                }
                const dynCount = evaluator.dynamicLaneCount;
                if (dynCount > 0) {
                    const dKinds = evaluator.dynamicKinds;
                    const dActive = evaluator.dynamicActiveMask;
                    const dVals = evaluator.dynamicValues;
                    const dArg0 = evaluator.dynamicArg0;
                    const dArg1 = evaluator.dynamicArg1;
                    for (let d = 0; d < dynCount; d++) {
                        if (!dActive[d])
                            continue;
                        const kind = dKinds[d];
                        if (kind === 1) {
                            // DYN_KIND_CH_EXT
                            this.xa5500.setAutomationExtendedChannelScalar(dArg0[d], dArg1[d], dVals[d]);
                        }
                        else if (kind === 4) {
                            // DYN_KIND_MASTER_EXT
                            const code = dArg0[d];
                            const v = dVals[d];
                            if (code === 4) {
                                this.xa5500.setAutomationGraphicEq(v >= 0.5);
                            }
                            else if (code === 5) {
                                this.xa5500.setAutomationGraphicEq(undefined, dArg1[d], v);
                            }
                            else if (code === 7 || code === 9 || code === 10 || code === 11) {
                                this.xa5500.echoUnit.setAutomationScalar(code, v);
                            }
                            else if (code === 12) {
                                this.xa5500.setAutomationPhonesLevel(v);
                            }
                        }
                    }
                    hooks?.applyDynamicAutomation?.(evaluator);
                    this.updateExternalSourceFlags(input, frameCount);
                }
            }
            // 1. XA-5500 Mixer + 7-band Graphic EQ + Echo + Rhythm + C.A.S.E. Inserts/Master + XS-5500
            const xaOut = this.xa5500.processSample(this.xaInputScratch, hooks);
            for (let c = 0; c < 4; c++) {
                channelInputTap[c][n] = xaOut.channelInputTap[c];
                channelInputOverload[c][n] = xaOut.channelInputOverload[c] ? 1 : 0;
            }
            // 2. Ruta de bounce opcional: XA Master L/R -> XD-5500 RCA IN 1–4 (L->1/3, R->2/4)
            const rcaL = this.interconnect.xaMasterOutToXdRecord ? xaOut.masterOutL : 0;
            const rcaR = this.interconnect.xaMasterOutToXdRecord ? xaOut.masterOutR : 0;
            // 3. XD-5500 Grabador 4 pistas (3¾ ips, 2 cabezales, Dolby B)
            const xdOut = this.xd5500.processSample(extScratch[0], extScratch[1], extScratch[2], extScratch[3], rcaL, rcaR, rcaL, rcaR, true);
            for (let t = 0; t < 4; t++) {
                const s = xdOut.trackOuts[t];
                this.prevXdTrackOuts[t] = s;
                xdTrackOut[t][n] = s;
            }
            this.prevXdSendBus = xdOut.sendBusOut;
            this.prevXdMixOutL = xdOut.mixOutL;
            this.prevXdMixOutR = xdOut.mixOutR;
            // 4. Deck de cassette estéreo de masterización XA-5500
            const deckInL = this.stereoDeckRecordSource === 'xd-mix-out' ? xdOut.mixOutL : xaOut.masterOutL;
            const deckInR = this.stereoDeckRecordSource === 'xd-mix-out' ? xdOut.mixOutR : xaOut.masterOutR;
            const deckOut = this.stereoDeck.processSample(deckInL, deckInR, true);
            this.prevDeckOutL = deckOut.outL;
            this.prevDeckOutR = deckOut.outR;
            stereoOutL[n] = xaOut.masterOutL;
            stereoOutR[n] = xaOut.masterOutR;
            preMasterOutL[n] = xaOut.preMasterL;
            preMasterOutR[n] = xaOut.preMasterR;
            phonesOutL[n] = xaOut.phonesL + xdOut.phonesL;
            phonesOutR[n] = xaOut.phonesR + xdOut.phonesR;
            speakerOutL[n] = xaOut.speakerOutL;
            speakerOutR[n] = xaOut.speakerOutR;
            if (!anyNonSilentOut &&
                (Math.abs(xaOut.masterOutL) > 1e-12 ||
                    Math.abs(xaOut.masterOutR) > 1e-12 ||
                    Math.abs(phonesOutL[n]) > 1e-12 ||
                    Math.abs(phonesOutR[n]) > 1e-12 ||
                    Math.abs(xaOut.speakerOutL) > 1e-12 ||
                    Math.abs(xaOut.speakerOutR) > 1e-12 ||
                    Math.abs(this.prevXdTrackOuts[0]) > 1e-12 ||
                    Math.abs(this.prevXdTrackOuts[1]) > 1e-12 ||
                    Math.abs(this.prevXdTrackOuts[2]) > 1e-12 ||
                    Math.abs(this.prevXdTrackOuts[3]) > 1e-12)) {
                anyNonSilentOut = true;
            }
        }
        this.lastBlockIdleFastPath = false;
        if (idleEligible && !anyNonSilentOut) {
            this.silentDecayFrames += frameCount;
        }
        else {
            this.silentDecayFrames = 0;
        }
        return out;
    }
    fillTelemetryData(target) {
        this.xd5500.getLedLevels(this.xdLedLevelsScratch, this.xdLedPeaksScratch);
        this.stereoDeck.getDeckMeters(this.xaDeckMetersScratch);
        for (let i = 0; i < 4; i++) {
            target.xd12SegLevels[i] = this.xdLedLevelsScratch[i];
            target.xd12SegPeaks[i] = this.xdLedPeaksScratch[i];
        }
        target.xdRecordWaitingFlash = this.xd5500.isRecordWaitingFlashing();
        target.xaStereoDeckMeters[0] = this.xaDeckMetersScratch[0];
        target.xaStereoDeckMeters[1] = this.xaDeckMetersScratch[1];
        target.xaApcActive = this.stereoDeck.isApcSearching();
        target.xaApcDetectedGaps = this.stereoDeck.getDetectedProgramCount();
        target.rhythmDownbeatBarLed = this.xa5500.rhythmUnit.isDownbeatBarLedLit();
        target.rhythmCurrentStep = this.xa5500.rhythmUnit.getCurrentStep();
        if (!target.xaStereoDeckTransport) {
            target.xaStereoDeckTransport = this.stereoDeck.transport.getSnapshot();
        }
        else {
            this.stereoDeck.transport.fillSnapshot(target.xaStereoDeckTransport);
        }
        return target;
    }
    getStereoDeckTransportSnapshot(target) {
        if (target) {
            return this.stereoDeck.transport.fillSnapshot(target);
        }
        return this.stereoDeck.transport.getSnapshot();
    }
    getXd5500RecordHeadStage(trackIndex) {
        return this.xd5500.getRecordHeadStage(trackIndex);
    }
    getXd5500PlaybackHeadStage(trackIndex) {
        return this.xd5500.getPlaybackHeadStage(trackIndex);
    }
}
exports.Clarion5500System = Clarion5500System;
