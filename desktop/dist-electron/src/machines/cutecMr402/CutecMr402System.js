"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CutecMr402System = exports.CUTEC_MR402_COUNTER_UNITS_PER_METER = exports.CUTEC_MR402_BOUNCE_HF_COMPENSATION = void 0;
exports.recordFaderToGain = recordFaderToGain;
exports.outputKnobToGain = outputKnobToGain;
exports.masterFaderToGain = masterFaderToGain;
exports.formatCutecMechanicalCounter = formatCutecMechanicalCounter;
exports.createIdleCutecMr402Telemetry = createIdleCutecMr402Telemetry;
exports.createDefaultCutecMr402ExtensionState = createDefaultCutecMr402ExtensionState;
const AudioStandard_1 = require("../../audio/AudioStandard");
const BaxandallEq144_1 = require("../../dsp/equalizers/BaxandallEq144");
const EqClarion5500_1 = require("../../dsp/equalizers/EqClarion5500");
const EqFostex250_1 = require("../../dsp/equalizers/EqFostex250");
const EqFostexX15_1 = require("../../dsp/equalizers/EqFostexX15");
const EqNoneBypass_1 = require("../../dsp/equalizers/EqNoneBypass");
const EqYamahaMm30_1 = require("../../dsp/equalizers/EqYamahaMm30");
const ParametricEq244_1 = require("../../dsp/equalizers/ParametricEq244");
const ParametricEq246_1 = require("../../dsp/equalizers/ParametricEq246");
const CutecMr402HeadStage_1 = require("../../dsp/heads/CutecMr402HeadStage");
const HeadStage_1 = require("../../dsp/heads/HeadStage");
const ChannelMeter_1 = require("../../dsp/metering/ChannelMeter");
const TapeDefectProcessor_1 = require("../../dsp/noise/TapeDefectProcessor");
const BiquadFilter_1 = require("../../dsp/filters/BiquadFilter");
const PreampCutecMr402_1 = require("../../dsp/preamps/PreampCutecMr402");
const TascamPreamp_1 = require("../../dsp/preamps/TascamPreamp");
const MagneticTapeStage_1 = require("../../dsp/tape/MagneticTapeStage");
const HardwareModuleCatalog_1 = require("../HardwareModuleCatalog");
const UniversalRoutingEngine_1 = require("../../routing/UniversalRoutingEngine");
const CutecMr402Config_1 = require("./CutecMr402Config");
const MAX_MR402_BLOCK = 2048;
/**
 * Parámetros configurables de la compensación automática de agudos durante bounce
 * en el CUTEC MR402 (documentada en Ian Gilby, E&MM junio de 1983, p. 75–76).
 *
 * Nivel de certeza:
 *  - Existencia del filtro de compensación HF automático en ruta bounce SEND->RECORD: VERIFIED.
 *  - Curva exacta (frecuencia de corte, ganancia +3 dB y pendiente): APPROXIMATION
 *    (sin esquema eléctrico ni medición de fábrica publicada).
 */
exports.CUTEC_MR402_BOUNCE_HF_COMPENSATION = {
    centerFreqHz: 5200,
    gainDb: 3.0,
    slopeQ: 0.68,
    certainty: 'APPROXIMATION',
};
/**
 * Constantes de conversión de contador mecánico de 3 dígitos (000..999).
 * Factor aproximado para recorrer gran parte de 000–999 en C-90 a 3¾ ips (APPROXIMATION).
 */
exports.CUTEC_MR402_COUNTER_UNITS_PER_METER = 7.5;
function cubicHermiteRead(medium, trackIndex, samplePos) {
    const i1 = Math.floor(samplePos);
    const t = samplePos - i1;
    const y0 = medium.readSample(trackIndex, i1 - 1);
    const y1 = medium.readSample(trackIndex, i1);
    const y2 = medium.readSample(trackIndex, i1 + 1);
    const y3 = medium.readSample(trackIndex, i1 + 2);
    const c0 = y1;
    const c1 = 0.5 * (y2 - y0);
    const c2 = y0 - 2.5 * y1 + 2.0 * y2 - 0.5 * y3;
    const c3 = 0.5 * (y3 - y0) + 1.5 * (y1 - y2);
    return ((c3 * t + c2) * t + c1) * t + c0;
}
/**
 * Curva de fader vertical RECORD LEVEL de 45 mm (escala visual 0–10 -> 0..1).
 * Unidad ~0 dB alrededor de 0.70 (marca 7/10), máximo +5.1 dB en 1.0 (APPROXIMATION).
 */
function recordFaderToGain(level01) {
    const c = Math.max(0, Math.min(1, Number.isFinite(level01) ? level01 : 0));
    if (c <= 0.002)
        return 0;
    return Math.pow(c / 0.7, 1.65);
}
/**
 * Curva rotativa OUTPUT LEVEL (controla off-tape playback y bus SEND) (APPROXIMATION).
 * Unidad ~0 dB en 0.75, máximo +4.1 dB en 1.0.
 */
function outputKnobToGain(level01) {
    const c = Math.max(0, Math.min(1, Number.isFinite(level01) ? level01 : 0));
    if (c <= 0.002)
        return 0;
    return Math.pow(c / 0.75, 1.6);
}
/**
 * Curva de fader estéreo ganged MASTER (MIXDOWN OUT −20 dBV) (APPROXIMATION).
 */
function masterFaderToGain(level01) {
    const c = Math.max(0, Math.min(1, Number.isFinite(level01) ? level01 : 0));
    if (c <= 0.002)
        return 0;
    return Math.pow(c / 0.75, 1.65);
}
function formatCutecMechanicalCounter(positionMeters, zeroReferenceMeters) {
    const deltaMeters = positionMeters - zeroReferenceMeters;
    const rawSteps = Math.round(deltaMeters * exports.CUTEC_MR402_COUNTER_UNITS_PER_METER);
    const wrapped = ((rawSteps % 1000) + 1000) % 1000;
    return String(wrapped).padStart(3, '0');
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
function createIdleCutecMr402Telemetry() {
    return {
        vuLevels: [0, 0, 0, 0],
        vuModes: ['play', 'play', 'play', 'play'],
        recordLedActive: false,
        playLedActive: false,
        pauseLedActive: false,
        recordInterlockFlash: false,
        memoryStopTriggered: false,
        bounceHfCompensationActive: false,
        mechanicalCounterDigits: '000',
        pitchFraction: 0,
        lineOutLevels: [0, 0, 0, 0],
        mixdownOutLevels: [0, 0],
        phonesOutLevels: [0, 0],
    };
}
function createDefaultCutecMr402ExtensionState() {
    const makeCh = (num) => ({
        channelNumber: num,
        inputSource: 'line',
        status: 'play',
        recordLevel: 0.7,
        outputLevel: 0.75,
        pan: num === 1 ? -0.35 : num === 2 ? 0.35 : num === 3 ? -0.15 : 0.15,
        audioInputDeviceId: 'default',
        audioInputChannel: num,
        preampModelId: 'cutec-mr402',
        eqModelId: 'cutec-mr402',
        eqLowMidFreqHz: 250,
        eqLowMidGainDb: 0,
        eqMidHighFreqHz: 3000,
        eqMidHighGainDb: 0,
    });
    return {
        schemaVersion: 1,
        powerOn: true,
        channels: [makeCh(1), makeCh(2), makeCh(3), makeCh(4)],
        masterFader: 0.75,
        monitorMode: 'mixdown',
        monitorTracks: [true, true, true, true],
        phonesLevel: 0.7,
        pitchFraction: 0,
        memoryStopEnabled: false,
        cassetteInserted: true,
        remotePunchActive: false,
    };
}
/**
 * Motor DSP dedicado del **CUTEC MR402 (1983)**.
 *
 * Fidelidad arquitectónica al equipo original:
 *  - 4 canales independientes (MIC frontal −60 dBV / LINE posterior −20 dBV) -> 4 pistas unidireccionales a 3¾ ips ±10%.
 *  - 2 cabezales (Borrado ferrita + R/P Permalloy combinado): sin cabezal repro separado.
 *  - Sin Dolby B/C, sin dbx, sin EQ por canal, sin compresor ni FX internos.
 *  - Fader RECORD LEVEL (45 mm, 0–10) controla únicamente señal MIC/LINE hacia grabación/bounce vivo.
 *  - Control OUTPUT LEVEL rotativo controla reproducción off-tape y nivel enviado al bus SEND.
 *  - Control PAN rotativo con centro definido posiciona estéreo únicamente en Mixdown / Monitor Mixdown.
 *  - Bounce mediante estado SEND -> RECORD con compensación automática de agudos activa solo en la ruta
 *    off-tape de SEND hacia RECORD (nunca en Mixdown ni en entradas MIC/LINE directas).
 *  - Sección violeta: MASTER estéreo (MIXDOWN OUT −20 dBV), MIXDOWN estéreo vs MONITOR mono (combinación TRACK 1–4).
 *  - Memory Stop sobre contador mecánico de 3 dígitos y pedal remoto Punch-In/Out durante PLAY.
 *
 * Cero asignaciones de memoria en `processBlock()`.
 */
class CutecMr402System {
    sampleRate;
    tape;
    transport;
    powerOn = true;
    cassetteInserted = true;
    memoryStopEnabled = false;
    remotePunchActive = false;
    monitorMode = 'mixdown';
    monitorTracks = [true, true, true, true];
    inputSources = ['line', 'line', 'line', 'line'];
    channelStatuses = ['play', 'play', 'play', 'play'];
    preampModelIds = [
        'cutec-mr402',
        'cutec-mr402',
        'cutec-mr402',
        'cutec-mr402',
    ];
    eqModelIds = [
        'cutec-mr402',
        'cutec-mr402',
        'cutec-mr402',
        'cutec-mr402',
    ];
    // Controles suavizados (sin clics ni saltos)
    smoothCoeff;
    recLevelTargets = [0.7, 0.7, 0.7, 0.7];
    recLevelSmoothed = [0.7, 0.7, 0.7, 0.7];
    recGainCached = [1, 1, 1, 1];
    outLevelTargets = [0.75, 0.75, 0.75, 0.75];
    outLevelSmoothed = [0.75, 0.75, 0.75, 0.75];
    outGainCached = [1, 1, 1, 1];
    panTargets = [-0.35, 0.35, -0.15, 0.15];
    panSmoothed = [-0.35, 0.35, -0.15, 0.15];
    panLCached = [0.7071, 0.7071, 0.7071, 0.7071];
    panRCached = [0.7071, 0.7071, 0.7071, 0.7071];
    masterFaderTarget = 0.75;
    masterFaderSmoothed = 0.75;
    masterGainCached = 1.0;
    phonesLevelTarget = 0.7;
    phonesLevelSmoothed = 0.7;
    phonesGainCached = 1.0;
    // Etapas analógicas por canal/pista
    preamps;
    preampCache = [new Map(), new Map(), new Map(), new Map()];
    eqs;
    eqCache = [new Map(), new Map(), new Map(), new Map()];
    extraEqScratch = {
        highShelfGainDb: 0,
        highShelfFreqHz: 10000,
    };
    tapeStages;
    recordHeadStages;
    playbackHeadStages;
    // Filtro de compensación automática de agudos en la ruta de bounce SEND -> RECORD
    bounceHfCompFilter;
    // 4 VU meters iluminados independientes
    channelVuAccumulators;
    // Estado de cinta y transporte
    formulationId = 'tdk-sa';
    machineBias = 0.5;
    coercivityRetention = 1.0;
    defects = [];
    headCoupler = null;
    primaryWriteProtected = false;
    automationEvaluator = null;
    silentDecayFrames = 0;
    lastBlockIdleFastPath = false;
    crosstalkLin;
    eraseResidualLinear;
    eraseToRecGapMeters;
    // Memoria de posiciones y estado cero-asignaciones
    prevPositionMeters = 0;
    memoryStopTriggered = false;
    recordInterlockFlashSamples = 0;
    lastSpeedRatio = -1;
    bounceHfCompActiveLastBlock = false;
    lastHeadEng = [-1, -1, -1, -1];
    lastHeadVel = [-1, -1, -1, -1];
    lastHeadSpace = [-1, -1, -1, -1];
    lastHeadAzimuth = [-1, -1, -1, -1];
    lastRecHeadEng = [-1, -1, -1, -1];
    lastRecHeadVel = [-1, -1, -1, -1];
    lastRecHeadSpace = [-1, -1, -1, -1];
    lastWrittenIdx = [-1, -1, -1, -1];
    lastErasedIdx = [-1, -1, -1, -1];
    lastWrittenFlux = [0, 0, 0, 0];
    lastBaseFlux = [0, 0, 0, 0];
    recordCompensationSamples = 0;
    recordMinWriteSampleIdx = [-1, -1, -1, -1];
    rawReadBuf = [0, 0, 0, 0];
    crosstalkBuf = [0, 0, 0, 0];
    chPreOnlyScratch = [0, 0, 0, 0];
    chPreFeedScratch = [0, 0, 0, 0];
    chRecFeedScratch = [0, 0, 0, 0];
    chRawTapeScratch = [0, 0, 0, 0];
    chTapeOutScratch = [0, 0, 0, 0];
    chPreInsertScratch = [0, 0, 0, 0];
    chPostFx1Scratch = [0, 0, 0, 0];
    chPostEqScratch = [0, 0, 0, 0];
    defectScratch = {
        amplitudeGain: 1,
        spacingLossSeverity: 0,
        azimuthLossDb: 0,
        transientThump: 0,
    };
    trSnapScratch = {
        state: 'STOP',
        positionMeters: 0,
        linearVelocityMetersPerSec: 0,
        headEngagement: 0,
        pitchFraction: 0,
        zeroReferenceMeters: 0,
    };
    lastLineOutRms = [0, 0, 0, 0];
    lastMixdownOutRms = [0, 0];
    lastPhonesOutRms = [0, 0];
    mainPdcScratch = { left: 0, right: 0 };
    masterInsertScratch = { left: 0, right: 0 };
    // Buffers preasignados por bloque
    outMixL = new Float32Array(MAX_MR402_BLOCK);
    outMixR = new Float32Array(MAX_MR402_BLOCK);
    outPreMasterL = new Float32Array(MAX_MR402_BLOCK);
    outPreMasterR = new Float32Array(MAX_MR402_BLOCK);
    outPhonesL = new Float32Array(MAX_MR402_BLOCK);
    outPhonesR = new Float32Array(MAX_MR402_BLOCK);
    outLine = [
        new Float32Array(MAX_MR402_BLOCK),
        new Float32Array(MAX_MR402_BLOCK),
        new Float32Array(MAX_MR402_BLOCK),
        new Float32Array(MAX_MR402_BLOCK),
    ];
    outInputMeters = [
        new Float32Array(MAX_MR402_BLOCK),
        new Float32Array(MAX_MR402_BLOCK),
        new Float32Array(MAX_MR402_BLOCK),
        new Float32Array(MAX_MR402_BLOCK),
    ];
    outChannelVuFeed = [
        new Float32Array(MAX_MR402_BLOCK),
        new Float32Array(MAX_MR402_BLOCK),
        new Float32Array(MAX_MR402_BLOCK),
        new Float32Array(MAX_MR402_BLOCK),
    ];
    outRecordMeters = [
        new Float32Array(MAX_MR402_BLOCK),
        new Float32Array(MAX_MR402_BLOCK),
        new Float32Array(MAX_MR402_BLOCK),
        new Float32Array(MAX_MR402_BLOCK),
    ];
    outTapePlaybackMeters = [
        new Float32Array(MAX_MR402_BLOCK),
        new Float32Array(MAX_MR402_BLOCK),
        new Float32Array(MAX_MR402_BLOCK),
        new Float32Array(MAX_MR402_BLOCK),
    ];
    activeRecTracksScratch = [
        false,
        false,
        false,
        false,
    ];
    blockOutputScratch = {
        mixdownOutL: this.outMixL,
        mixdownOutR: this.outMixR,
        preMasterOutL: this.outPreMasterL,
        preMasterOutR: this.outPreMasterR,
        phonesOutL: this.outPhonesL,
        phonesOutR: this.outPhonesR,
        lineOut: this.outLine,
        inputMeters: this.outInputMeters,
        channelVuFeed: this.outChannelVuFeed,
        recordMeters: this.outRecordMeters,
        tapePlaybackMeters: this.outTapePlaybackMeters,
        activeRecTracks: this.activeRecTracksScratch,
    };
    constructor(options) {
        this.sampleRate = options.sampleRate ?? AudioStandard_1.PROJECT_SAMPLE_RATE;
        this.smoothCoeff = (0, AudioStandard_1.scaleExpAlphaFrom48k)(0.015, this.sampleRate);
        this.tape = options.tapeMedium;
        this.transport = options.transport;
        const p0 = new PreampCutecMr402_1.PreampCutecMr402(this.sampleRate, CutecMr402Config_1.CUTEC_MR402_HARDWARE_CONFIG.preamp);
        const p1 = new PreampCutecMr402_1.PreampCutecMr402(this.sampleRate, CutecMr402Config_1.CUTEC_MR402_HARDWARE_CONFIG.preamp);
        const p2 = new PreampCutecMr402_1.PreampCutecMr402(this.sampleRate, CutecMr402Config_1.CUTEC_MR402_HARDWARE_CONFIG.preamp);
        const p3 = new PreampCutecMr402_1.PreampCutecMr402(this.sampleRate, CutecMr402Config_1.CUTEC_MR402_HARDWARE_CONFIG.preamp);
        this.preamps = [p0, p1, p2, p3];
        this.preampCache[0].set('cutec-mr402', p0);
        this.preampCache[1].set('cutec-mr402', p1);
        this.preampCache[2].set('cutec-mr402', p2);
        this.preampCache[3].set('cutec-mr402', p3);
        const e0 = new EqNoneBypass_1.EqNoneBypass();
        const e1 = new EqNoneBypass_1.EqNoneBypass();
        const e2 = new EqNoneBypass_1.EqNoneBypass();
        const e3 = new EqNoneBypass_1.EqNoneBypass();
        this.eqs = [e0, e1, e2, e3];
        this.eqCache[0].set('cutec-mr402', e0);
        this.eqCache[1].set('cutec-mr402', e1);
        this.eqCache[2].set('cutec-mr402', e2);
        this.eqCache[3].set('cutec-mr402', e3);
        const ts = CutecMr402Config_1.CUTEC_MR402_HARDWARE_CONFIG.tapeStage;
        this.tapeStages = [
            new MagneticTapeStage_1.MagneticTapeStage(this.sampleRate, ts, 0),
            new MagneticTapeStage_1.MagneticTapeStage(this.sampleRate, ts, 1),
            new MagneticTapeStage_1.MagneticTapeStage(this.sampleRate, ts, 2),
            new MagneticTapeStage_1.MagneticTapeStage(this.sampleRate, ts, 3),
        ];
        const headParams = {
            nominalSpeedMetersPerSec: CutecMr402HeadStage_1.CUTEC_MR402_HEAD_PROFILE.nominalSpeedMetersPerSec.value,
            prototypeGapMeters: CutecMr402Config_1.CUTEC_MR402_HARDWARE_CONFIG.heads.prototypeGapMeters?.value ??
                CutecMr402HeadStage_1.CUTEC_MR402_HEAD_PROFILE.prototypeEffectiveGapMeters.value,
            headBumpFreqHz: CutecMr402Config_1.CUTEC_MR402_HARDWARE_CONFIG.heads.headBumpFreqHz?.value,
            headBumpGainDb: CutecMr402Config_1.CUTEC_MR402_HARDWARE_CONFIG.heads.headBumpGainDb?.value,
            headBumpQ: CutecMr402Config_1.CUTEC_MR402_HARDWARE_CONFIG.heads.headBumpQ?.value,
            nominalAzimuthLossDb: CutecMr402Config_1.CUTEC_MR402_HARDWARE_CONFIG.heads.nominalAzimuthLossDb?.value,
            azimuthSensitivityScale: CutecMr402Config_1.CUTEC_MR402_HARDWARE_CONFIG.heads.azimuthSensitivityScale?.value,
            recordCoreLossCornerHz: CutecMr402Config_1.CUTEC_MR402_HARDWARE_CONFIG.heads.recordCoreLossCornerHz?.value,
            playbackCoreLossCornerHz: CutecMr402Config_1.CUTEC_MR402_HARDWARE_CONFIG.heads.playbackCoreLossCornerHz?.value,
        };
        this.recordHeadStages = [
            new CutecMr402HeadStage_1.CutecMr402RecordHeadStage(this.sampleRate, headParams),
            new CutecMr402HeadStage_1.CutecMr402RecordHeadStage(this.sampleRate, headParams),
            new CutecMr402HeadStage_1.CutecMr402RecordHeadStage(this.sampleRate, headParams),
            new CutecMr402HeadStage_1.CutecMr402RecordHeadStage(this.sampleRate, headParams),
        ];
        this.playbackHeadStages = [
            new CutecMr402HeadStage_1.CutecMr402PlaybackHeadStage(this.sampleRate, headParams),
            new CutecMr402HeadStage_1.CutecMr402PlaybackHeadStage(this.sampleRate, headParams),
            new CutecMr402HeadStage_1.CutecMr402PlaybackHeadStage(this.sampleRate, headParams),
            new CutecMr402HeadStage_1.CutecMr402PlaybackHeadStage(this.sampleRate, headParams),
        ];
        this.bounceHfCompFilter = new BiquadFilter_1.BiquadFilter(this.sampleRate);
        this.bounceHfCompFilter.setParameters('highshelf', exports.CUTEC_MR402_BOUNCE_HF_COMPENSATION.centerFreqHz, exports.CUTEC_MR402_BOUNCE_HF_COMPENSATION.slopeQ, exports.CUTEC_MR402_BOUNCE_HF_COMPENSATION.gainDb, true);
        this.channelVuAccumulators = [
            new ChannelMeter_1.ChannelMeterAccumulator(this.sampleRate),
            new ChannelMeter_1.ChannelMeterAccumulator(this.sampleRate),
            new ChannelMeter_1.ChannelMeterAccumulator(this.sampleRate),
            new ChannelMeter_1.ChannelMeterAccumulator(this.sampleRate),
        ];
        this.crosstalkLin = Math.pow(10, -Math.abs(CutecMr402Config_1.CUTEC_MR402_HARDWARE_CONFIG.heads.crosstalkFloorDb.value) / 20);
        // Atenuación residual típica de cabezal de borrado de ferrita (~ -60 dB, APPROXIMATION)
        this.eraseResidualLinear = Math.pow(10, -60 / 20);
        this.eraseToRecGapMeters = CutecMr402Config_1.CUTEC_MR402_HARDWARE_CONFIG.heads.eraseToRecGapMeters.value;
        const def = createDefaultCutecMr402ExtensionState();
        this.applySessionExtension(def, true);
        this.setCassetteProfile('tdk-sa', 0.5, 1.0, []);
    }
    setHeadCoupler(coupler) {
        this.headCoupler = coupler;
        this.silentDecayFrames = 0;
    }
    wasIdleFastPath() {
        return this.lastBlockIdleFastPath;
    }
    getRecordHeadStage(trackIndex) {
        return this.recordHeadStages[trackIndex] ?? null;
    }
    getPlaybackHeadStage(trackIndex) {
        return this.playbackHeadStages[trackIndex] ?? null;
    }
    setPrimaryWriteProtected(protectedFlag) {
        this.primaryWriteProtected = Boolean(protectedFlag);
        this.silentDecayFrames = 0;
    }
    setAutomationEvaluator(evaluator) {
        this.automationEvaluator = evaluator;
        this.silentDecayFrames = 0;
    }
    isRemotePunchActive() {
        return this.remotePunchActive;
    }
    triggerRecordInterlockFlash() {
        this.recordInterlockFlashSamples = Math.round(this.sampleRate * 0.85);
        this.silentDecayFrames = 0;
    }
    setPhonesLevel(level01, immediate = false) {
        const clamped = typeof level01 === 'number' && Number.isFinite(level01)
            ? Math.max(0, Math.min(1, level01))
            : 0.7;
        this.phonesLevelTarget = clamped;
        if (immediate) {
            this.phonesLevelSmoothed = clamped;
            this.phonesGainCached = clamped <= 0.005 ? 0 : Math.pow(clamped / 0.7, 1.5);
        }
        this.silentDecayFrames = 0;
    }
    setCassetteProfile(formulationId, biasOffset = 0.5, coercivityRetention = 1.0, defects = []) {
        this.formulationId = formulationId;
        this.machineBias = biasOffset;
        this.coercivityRetention = coercivityRetention;
        this.defects = defects;
        for (let t = 0; t < 4; t++) {
            this.tapeStages[t].configure(formulationId, biasOffset, coercivityRetention, 70);
        }
        this.silentDecayFrames = 0;
    }
    reset() {
        for (let i = 0; i < 4; i++) {
            this.preamps[i].reset();
            this.eqs[i].reset();
            this.tapeStages[i].reset();
            this.recordHeadStages[i].reset();
            this.playbackHeadStages[i].reset();
            this.channelVuAccumulators[i].reset();
            this.lastWrittenIdx[i] = -1;
            this.lastErasedIdx[i] = -1;
            this.recordMinWriteSampleIdx[i] = -1;
            this.lastWrittenFlux[i] = 0;
            this.lastBaseFlux[i] = 0;
            this.lastHeadEng[i] = -1;
            this.lastHeadVel[i] = -1;
            this.lastHeadSpace[i] = -1;
            this.lastHeadAzimuth[i] = -1;
            this.lastRecHeadEng[i] = -1;
            this.lastRecHeadVel[i] = -1;
            this.lastRecHeadSpace[i] = -1;
        }
        this.bounceHfCompFilter.resetState();
        this.lastSpeedRatio = -1;
        this.prevPositionMeters = this.transport.getPositionMeters();
        this.memoryStopTriggered = false;
        this.recordInterlockFlashSamples = 0;
        this.bounceHfCompActiveLastBlock = false;
        this.lastLineOutRms.fill(0);
        this.lastMixdownOutRms.fill(0);
        this.lastPhonesOutRms.fill(0);
        this.silentDecayFrames = 0;
        this.lastBlockIdleFastPath = false;
    }
    createEqualizerInstance(eqConfig) {
        if (!eqConfig || eqConfig.topology === 'none') {
            return new EqNoneBypass_1.EqNoneBypass();
        }
        if (eqConfig.topology === 'two-band-shelving') {
            return new BaxandallEq144_1.BaxandallEq144(this.sampleRate, eqConfig);
        }
        if (eqConfig.topology === 'two-band-shelf-peak') {
            return new EqFostex250_1.EqFostex250(this.sampleRate, eqConfig);
        }
        if (eqConfig.topology === 'single-band-high-shelf') {
            return new EqYamahaMm30_1.EqYamahaMm30(this.sampleRate, eqConfig);
        }
        if (eqConfig.topology === 'two-band-bass-treble') {
            if (eqConfig.circuitModel === 'fostex-x15') {
                return new EqFostexX15_1.EqFostexX15(this.sampleRate, eqConfig);
            }
            return new EqClarion5500_1.EqClarion5500(this.sampleRate, eqConfig);
        }
        if (eqConfig.circuitModel === 'tascam-246') {
            return new ParametricEq246_1.ParametricEq246(this.sampleRate, eqConfig);
        }
        return new ParametricEq244_1.ParametricEq244(this.sampleRate, eqConfig);
    }
    resolvePreampForChannel(idx, modelId) {
        const cleanId = modelId && modelId.trim() ? modelId.trim() : 'cutec-mr402';
        if (this.preampModelIds[idx] === cleanId)
            return;
        let instance = this.preampCache[idx].get(cleanId);
        if (!instance) {
            if (cleanId === 'cutec-mr402') {
                instance = new PreampCutecMr402_1.PreampCutecMr402(this.sampleRate, CutecMr402Config_1.CUTEC_MR402_HARDWARE_CONFIG.preamp);
            }
            else {
                const resolved = (0, HardwareModuleCatalog_1.resolvePreampModuleConfig)(cleanId, CutecMr402Config_1.CUTEC_MR402_HARDWARE_CONFIG.preamp);
                instance = (0, TascamPreamp_1.createChannelPreamp)(this.sampleRate, resolved.config);
            }
            this.preampCache[idx].set(cleanId, instance);
        }
        instance.reset();
        this.preamps[idx] = instance;
        this.preampModelIds[idx] = cleanId;
    }
    resolveEqForChannel(idx, modelId) {
        const cleanId = modelId && modelId.trim() ? modelId.trim() : 'cutec-mr402';
        if (this.eqModelIds[idx] === cleanId)
            return;
        let instance = this.eqCache[idx].get(cleanId);
        if (!instance) {
            if (cleanId === 'cutec-mr402') {
                instance = new EqNoneBypass_1.EqNoneBypass();
            }
            else {
                const resolved = (0, HardwareModuleCatalog_1.resolveEqualizerModuleConfig)(cleanId, CutecMr402Config_1.CUTEC_MR402_HARDWARE_CONFIG.equalizer);
                instance = this.createEqualizerInstance(resolved.config);
            }
            this.eqCache[idx].set(cleanId, instance);
        }
        instance.reset();
        this.eqs[idx] = instance;
        this.eqModelIds[idx] = cleanId;
    }
    updatePanCache(idx, panValue) {
        const p = Math.max(-1, Math.min(1, panValue));
        const theta = ((p + 1) * Math.PI) * 0.25;
        this.panLCached[idx] = Math.cos(theta);
        this.panRCached[idx] = Math.sin(theta);
    }
    getMonitorMode() {
        return this.monitorMode;
    }
    getChannelStatus(trackIndex) {
        return this.channelStatuses[trackIndex] ?? 'play';
    }
    isMonitorTrackEnabled(trackIndex) {
        return Boolean(this.monitorTracks[trackIndex]);
    }
    getActivePlaybackMonitorDelaySamples(routing, mainBusAndMasterDelaySamples) {
        let anyMonitoredRecTrack = false;
        for (let t = 0; t < 4; t++) {
            if (this.channelStatuses[t] === 'record' && this.monitorTracks[t]) {
                anyMonitoredRecTrack = true;
                break;
            }
        }
        let maxPlayDelay = 0;
        for (let t = 0; t < 4; t++) {
            const status = this.channelStatuses[t];
            const tapePbLat = routing.getTapePlaybackInsertLatencySamples(t + 1);
            const postEqLat = routing.getPointLatencySamples(`ch-${t + 1}:post-eq`);
            const pbDelay = tapePbLat + postEqLat;
            if (this.monitorMode === 'mixdown') {
                if (status === 'play' && pbDelay > maxPlayDelay) {
                    maxPlayDelay = pbDelay;
                }
            }
            else {
                if ((status === 'play' && this.monitorTracks[t]) ||
                    (status === 'send' && (this.monitorTracks[t] || anyMonitoredRecTrack))) {
                    if (pbDelay > maxPlayDelay) {
                        maxPlayDelay = pbDelay;
                    }
                }
            }
        }
        return this.monitorMode === 'mixdown'
            ? mainBusAndMasterDelaySamples + maxPlayDelay
            : maxPlayDelay;
    }
    applySessionExtension(ext, immediate = false) {
        this.powerOn = ext.powerOn !== false;
        this.cassetteInserted = ext.cassetteInserted !== false;
        this.memoryStopEnabled = Boolean(ext.memoryStopEnabled);
        const prevRemotePunch = this.remotePunchActive;
        this.remotePunchActive = Boolean(ext.remotePunchActive);
        if (prevRemotePunch && !this.remotePunchActive && this.transport.getState() !== 'RECORD') {
            for (let t = 0; t < 4; t++) {
                this.lastWrittenIdx[t] = -1;
                this.lastErasedIdx[t] = -1;
                this.recordMinWriteSampleIdx[t] = -1;
            }
        }
        this.monitorMode = ext.monitorMode === 'monitor' ? 'monitor' : 'mixdown';
        for (let t = 0; t < 4; t++) {
            this.monitorTracks[t] = Boolean(ext.monitorTracks?.[t]);
        }
        const clamp01 = (v, fb) => typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : fb;
        this.masterFaderTarget = clamp01(ext.masterFader, 0.75);
        this.phonesLevelTarget = clamp01(ext.phonesLevel, 0.7);
        if (immediate) {
            this.masterFaderSmoothed = this.masterFaderTarget;
            this.masterGainCached = masterFaderToGain(this.masterFaderSmoothed);
            this.phonesLevelSmoothed = this.phonesLevelTarget;
            this.phonesGainCached =
                this.phonesLevelSmoothed <= 0.005 ? 0 : Math.pow(this.phonesLevelSmoothed / 0.7, 1.5);
        }
        for (let i = 0; i < 4; i++) {
            const ch = ext.channels[i];
            if (!ch)
                continue;
            this.resolvePreampForChannel(i, ch.preampModelId);
            this.resolveEqForChannel(i, ch.eqModelId);
            const eqCfg = (0, HardwareModuleCatalog_1.resolveEqualizerModuleConfig)(ch.eqModelId ?? 'cutec-mr402', CutecMr402Config_1.CUTEC_MR402_HARDWARE_CONFIG.equalizer).config;
            const maxDb = eqCfg.gainRangeDb.value;
            const clampDb = (v) => typeof v === 'number' && Number.isFinite(v) ? Math.max(-maxDb, Math.min(maxDb, v)) : 0;
            const clampHz = (v, minHz, maxHz, fb) => typeof v === 'number' && Number.isFinite(v) ? Math.max(minHz, Math.min(maxHz, v)) : fb;
            const lowHz = eqCfg.lowMidMinHz.value > 0
                ? clampHz(ch.eqLowMidFreqHz, eqCfg.lowMidMinHz.value, eqCfg.lowMidMaxHz.value, eqCfg.lowShelfCornerHz?.value ?? 250)
                : ch.eqLowMidFreqHz ?? 100;
            const midHighHz = eqCfg.midHighMinHz.value > 0
                ? clampHz(ch.eqMidHighFreqHz, eqCfg.midHighMinHz.value, eqCfg.midHighMaxHz.value, eqCfg.highShelfCornerHz?.value ?? 3000)
                : ch.eqMidHighFreqHz ?? 10000;
            const lowDb = clampDb(ch.eqLowMidGainDb);
            const midHighDb = clampDb(ch.eqMidHighGainDb);
            if (typeof ch.eqHighGainDb === 'number' && Number.isFinite(ch.eqHighGainDb)) {
                this.extraEqScratch.highShelfGainDb = Math.max(-15, Math.min(15, ch.eqHighGainDb));
                this.extraEqScratch.highShelfFreqHz = ch.eqHighFreqHz ?? 10000;
            }
            else {
                this.extraEqScratch.highShelfGainDb = 0;
                this.extraEqScratch.highShelfFreqHz = 10000;
            }
            this.eqs[i].update(lowHz, lowDb, midHighHz, midHighDb, immediate, this.extraEqScratch);
            const src = ch.inputSource === 'mic' ? 'mic' : 'line';
            this.inputSources[i] = src;
            const prevStatus = this.channelStatuses[i];
            const nextStatus = ch.status === 'record' || ch.status === 'send' ? ch.status : 'play';
            this.channelStatuses[i] = nextStatus;
            if (prevStatus === 'record' && nextStatus !== 'record') {
                this.lastWrittenIdx[i] = -1;
                this.lastErasedIdx[i] = -1;
                this.recordMinWriteSampleIdx[i] = -1;
            }
            const pre = this.preamps[i];
            if (pre instanceof PreampCutecMr402_1.PreampCutecMr402) {
                pre.setInputMode(src, immediate);
            }
            else {
                pre.setTrimDb(src === 'mic' ? 40 : 0, immediate);
            }
            this.recLevelTargets[i] = clamp01(ch.recordLevel, 0.7);
            this.outLevelTargets[i] = clamp01(ch.outputLevel, 0.75);
            this.panTargets[i] =
                typeof ch.pan === 'number' && Number.isFinite(ch.pan)
                    ? Math.max(-1, Math.min(1, ch.pan))
                    : 0;
            if (immediate) {
                this.recLevelSmoothed[i] = this.recLevelTargets[i];
                this.recGainCached[i] = recordFaderToGain(this.recLevelSmoothed[i]);
                this.outLevelSmoothed[i] = this.outLevelTargets[i];
                this.outGainCached[i] = outputKnobToGain(this.outLevelSmoothed[i]);
                this.panSmoothed[i] = this.panTargets[i];
                this.updatePanCache(i, this.panSmoothed[i]);
            }
        }
        this.silentDecayFrames = 0;
    }
    isChannelRecordStatus(trackIdx) {
        if (trackIdx < 0 || trackIdx >= 4)
            return false;
        return this.channelStatuses[trackIdx] === 'record';
    }
    setAutomationControl(channelIdx, paramKey, value) {
        if (!Number.isFinite(value))
            return;
        if (paramKey === 'master') {
            this.masterFaderTarget = Math.max(0, Math.min(1, value));
            return;
        }
        if (paramKey === 'phones') {
            this.phonesLevelTarget = Math.max(0, Math.min(1, value));
            return;
        }
        if (channelIdx < 0 || channelIdx >= 4)
            return;
        if (paramKey === 'fader') {
            this.recLevelTargets[channelIdx] = Math.max(0, Math.min(1, value));
        }
        else if (paramKey === 'tapeCueGain') {
            this.outLevelTargets[channelIdx] = Math.max(0, Math.min(1, value));
        }
        else if (paramKey === 'pan') {
            this.panTargets[channelIdx] = Math.max(-1, Math.min(1, value));
        }
    }
    setRecordCompensationSamples(samples) {
        const clean = typeof samples === 'number' && Number.isFinite(samples) && samples > 0
            ? Math.round(samples)
            : 0;
        if (clean !== this.recordCompensationSamples) {
            for (let t = 0; t < 4; t++) {
                if (this.lastWrittenIdx[t] >= 0) {
                    const nextMinGuard = this.lastWrittenIdx[t] + 1;
                    if (this.recordMinWriteSampleIdx[t] < nextMinGuard) {
                        this.recordMinWriteSampleIdx[t] = nextMinGuard;
                    }
                }
            }
        }
        this.recordCompensationSamples = clean;
    }
    processBlock(input, blockSize) {
        const count = Math.max(0, Math.min(MAX_MR402_BLOCK, blockSize));
        if (count === 0) {
            return this.blockOutputScratch;
        }
        if (this.recordInterlockFlashSamples > 0) {
            this.recordInterlockFlashSamples = Math.max(0, this.recordInterlockFlashSamples - count);
        }
        if (!this.powerOn) {
            if (this.transport.getState() !== 'STOP') {
                this.transport.pressStop();
            }
            this.outMixL.fill(0, 0, count);
            this.outMixR.fill(0, 0, count);
            this.outPreMasterL.fill(0, 0, count);
            this.outPreMasterR.fill(0, 0, count);
            this.outPhonesL.fill(0, 0, count);
            this.outPhonesR.fill(0, 0, count);
            for (let t = 0; t < 4; t++) {
                this.outLine[t].fill(0, 0, count);
                this.outInputMeters[t].fill(0, 0, count);
                this.outChannelVuFeed[t].fill(0, 0, count);
                this.outRecordMeters[t].fill(0, 0, count);
                this.outTapePlaybackMeters[t].fill(0, 0, count);
                this.activeRecTracksScratch[t] = false;
                this.lastWrittenIdx[t] = -1;
                this.lastErasedIdx[t] = -1;
                this.recordMinWriteSampleIdx[t] = -1;
                this.channelVuAccumulators[t].processSample(0, false);
                this.lastLineOutRms[t] = 0;
            }
            this.bounceHfCompActiveLastBlock = false;
            this.lastMixdownOutRms[0] = 0;
            this.lastMixdownOutRms[1] = 0;
            this.lastPhonesOutRms[0] = 0;
            this.lastPhonesOutRms[1] = 0;
            this.lastBlockIdleFastPath =
                this.channelVuAccumulators[0].isSettled() &&
                    this.channelVuAccumulators[1].isSettled() &&
                    this.channelVuAccumulators[2].isSettled() &&
                    this.channelVuAccumulators[3].isSettled();
            return this.blockOutputScratch;
        }
        const dtPerSample = 1 / this.sampleRate;
        const nominalSpeed = CutecMr402Config_1.CUTEC_MR402_HARDWARE_CONFIG.tapeSpeed.nominalSpeedMetersPerSec;
        const samplesPerMeter = this.sampleRate / nominalSpeed;
        const coupler = this.headCoupler;
        const useCoupler = Boolean(coupler && coupler.isActive());
        const effectiveReadSpeed = useCoupler
            ? Math.max(1e-4, coupler.getEffectiveReadSpeedMps())
            : nominalSpeed;
        const readSamplesPerMeter = this.sampleRate / effectiveReadSpeed;
        const writePermitted = !this.primaryWriteProtected && (!coupler || coupler.isCompatibleOrLabEnabled());
        let anySendTrack = false;
        let anyRecordTrack = false;
        for (let t = 0; t < 4; t++) {
            if (this.channelStatuses[t] === 'send')
                anySendTrack = true;
            if (this.channelStatuses[t] === 'record')
                anyRecordTrack = true;
        }
        const bounceFlowPossible = anySendTrack && anyRecordTrack;
        let bounceActiveInBlock = false;
        const in0 = input.extInputs[0];
        const in1 = input.extInputs[1];
        const in2 = input.extInputs[2];
        const in3 = input.extInputs[3];
        const nonSilentExt0 = !isAudioBufferSilent(in0, count);
        const nonSilentExt1 = !isAudioBufferSilent(in1, count);
        const nonSilentExt2 = !isAudioBufferSilent(in2, count);
        const nonSilentExt3 = !isAudioBufferSilent(in3, count);
        const routing = input.routingEngine;
        const evaluator = this.automationEvaluator;
        const hasAutoLanes = Boolean(evaluator && evaluator.hasActiveLanes());
        this.transport.fillSnapshot(this.trSnapScratch);
        let smoothAndMetersSettled = this.masterFaderSmoothed === this.masterFaderTarget &&
            this.phonesLevelSmoothed === this.phonesLevelTarget;
        if (smoothAndMetersSettled) {
            for (let t = 0; t < 4; t++) {
                if (this.recLevelSmoothed[t] !== this.recLevelTargets[t] ||
                    this.outLevelSmoothed[t] !== this.outLevelTargets[t] ||
                    this.panSmoothed[t] !== this.panTargets[t] ||
                    this.preamps[t].isOverloadLedLit() ||
                    !this.channelVuAccumulators[t].isSettled()) {
                    smoothAndMetersSettled = false;
                    break;
                }
            }
        }
        const idleEligible = this.trSnapScratch.state === 'STOP' &&
            this.trSnapScratch.headEngagement <= 1e-4 &&
            Math.abs(this.trSnapScratch.linearVelocityMetersPerSec) <= 1e-7 &&
            isAudioBufferSilent(in0, count) &&
            isAudioBufferSilent(in1, count) &&
            isAudioBufferSilent(in2, count) &&
            isAudioBufferSilent(in3, count) &&
            !hasAutoLanes &&
            !routing?.hasPendingActivity() &&
            smoothAndMetersSettled;
        if (idleEligible && this.silentDecayFrames >= 512) {
            this.outMixL.fill(0, 0, count);
            this.outMixR.fill(0, 0, count);
            this.outPreMasterL.fill(0, 0, count);
            this.outPreMasterR.fill(0, 0, count);
            this.outPhonesL.fill(0, 0, count);
            this.outPhonesR.fill(0, 0, count);
            for (let t = 0; t < 4; t++) {
                this.outLine[t].fill(0, 0, count);
                this.outInputMeters[t].fill(0, 0, count);
                this.outChannelVuFeed[t].fill(0, 0, count);
                this.outRecordMeters[t].fill(0, 0, count);
                this.outTapePlaybackMeters[t].fill(0, 0, count);
                this.activeRecTracksScratch[t] = false;
                this.lastWrittenIdx[t] = -1;
                this.lastErasedIdx[t] = -1;
                this.recordMinWriteSampleIdx[t] = -1;
                this.lastLineOutRms[t] = 0;
            }
            this.bounceHfCompActiveLastBlock = false;
            this.lastMixdownOutRms[0] = 0;
            this.lastMixdownOutRms[1] = 0;
            this.lastPhonesOutRms[0] = 0;
            this.lastPhonesOutRms[1] = 0;
            this.lastBlockIdleFastPath = true;
            return this.blockOutputScratch;
        }
        let mixSqL = 0;
        let mixSqR = 0;
        let phSqL = 0;
        let phSqR = 0;
        let l0Sq = 0;
        let l1Sq = 0;
        let l2Sq = 0;
        let l3Sq = 0;
        for (let i = 0; i < count; i++) {
            routing?.beginSampleFrame();
            this.transport.stepMotionSample(dtPerSample, this.trSnapScratch);
            let tState = this.trSnapScratch.state;
            let posMeters = this.trSnapScratch.positionMeters;
            const zeroRef = this.trSnapScratch.zeroReferenceMeters;
            // Si hubo un salto manual de posición (seek/restoreTransport), sincronizar prevPositionMeters antes de evaluar cruces
            if (Math.abs(posMeters - this.prevPositionMeters) > 0.05) {
                this.prevPositionMeters = posMeters;
            }
            // Memory Stop: detiene REW (hacia atrás) / FF (hacia adelante) al cruzar la posición 000 del contador mecánico
            if (this.memoryStopEnabled && (tState === 'REWIND' || tState === 'FAST_FORWARD')) {
                const crossedBackward = tState === 'REWIND' && this.prevPositionMeters > zeroRef && posMeters <= zeroRef;
                const crossedForward = tState === 'FAST_FORWARD' && this.prevPositionMeters < zeroRef && posMeters >= zeroRef;
                if (crossedBackward || crossedForward) {
                    this.transport.pressStop();
                    this.transport.fillSnapshot(this.trSnapScratch);
                    tState = this.trSnapScratch.state;
                    posMeters = this.trSnapScratch.positionMeters;
                    this.memoryStopTriggered = true;
                }
            }
            else if (tState === 'PLAY' || tState === 'RECORD') {
                this.memoryStopTriggered = false;
            }
            this.prevPositionMeters = posMeters;
            // Evaluación de automatización C.A.S.E.
            if (hasAutoLanes && evaluator) {
                evaluator.evaluateAtPosition(posMeters);
                const mask = evaluator.activeMask;
                const vals = evaluator.values;
                for (let ch = 0; ch < 4; ch++) {
                    const base = ch * 8;
                    if (mask[base]) {
                        this.recLevelTargets[ch] = Math.max(0, Math.min(1, vals[base]));
                    }
                    if (mask[base + 1]) {
                        this.panTargets[ch] = Math.max(-1, Math.min(1, vals[base + 1]));
                    }
                }
                if (mask[96]) {
                    this.masterFaderTarget = Math.max(0, Math.min(1, vals[96]));
                }
                const dynCount = evaluator.dynamicLaneCount;
                if (dynCount > 0) {
                    const dKinds = evaluator.dynamicKinds;
                    const dActive = evaluator.dynamicActiveMask;
                    const dVals = evaluator.dynamicValues;
                    const dArg0 = evaluator.dynamicArg0;
                    const dArg1 = evaluator.dynamicArg1;
                    const dStr0 = evaluator.dynamicStr0;
                    const dStr1 = evaluator.dynamicStr1;
                    for (let d = 0; d < dynCount; d++) {
                        if (!dActive[d])
                            continue;
                        const kind = dKinds[d];
                        const v = dVals[d];
                        if (kind === 1) {
                            const ch = dArg0[d];
                            const code = dArg1[d];
                            if (code === 11 && ch >= 0 && ch < 4) {
                                this.outLevelTargets[ch] = Math.max(0, Math.min(1, v));
                            }
                            else if ((code === 23 || code === 24) && routing) {
                                routing.applyAutomatedChannelFxSend(ch + 1, code === 23 ? 1 : 2, v);
                            }
                        }
                        else if (kind === 3 && routing && dStr0[d]) {
                            routing.applyAutomatedReturnScalar(dStr0[d], dArg0[d], v);
                        }
                        else if (kind === 4) {
                            const code = dArg0[d];
                            if (code === 12) {
                                this.phonesLevelTarget = Math.max(0, Math.min(1, v));
                            }
                            else if (code === 13 && routing) {
                                routing.applyAutomatedMasterInsertChainBypass(v >= 0.5);
                            }
                            else if (code === 14 && routing && dStr0[d]) {
                                routing.applyAutomatedReturnScalar(dStr0[d], 4, v);
                            }
                        }
                        else if (kind === 5 && routing && dStr0[d]) {
                            routing.applyAutomatedBusScalar(dStr0[d], dArg0[d], v);
                        }
                        else if (kind === 6 && routing && dStr0[d]) {
                            routing.applyAutomatedSlotBypass(dStr0[d], v >= 0.5);
                        }
                        else if (kind === 7 && routing && dStr0[d] && dStr1[d]) {
                            routing.applyAutomatedSlotParam(dStr0[d], dStr1[d], v);
                        }
                    }
                }
            }
            const absVel = Math.abs(this.trSnapScratch.linearVelocityMetersPerSec);
            const tapeWriteSamplePos = posMeters * samplesPerMeter;
            const tapeReadSamplePos = posMeters * readSamplesPerMeter;
            const headEngagement = this.trSnapScratch.headEngagement;
            const headEngaged = this.cassetteInserted && headEngagement >= 0.85;
            const isPlaying = this.cassetteInserted &&
                (tState === 'PLAY' ||
                    tState === 'STARTING' ||
                    tState === 'SETTLING' ||
                    tState === 'DECELERATING' ||
                    tState === 'BRAKING') &&
                headEngagement > 0.05;
            const isRecording = this.cassetteInserted &&
                (tState === 'RECORD' || (tState === 'PLAY' && this.remotePunchActive)) &&
                headEngaged;
            const isShuttle = tState === 'FAST_FORWARD' || tState === 'REWIND';
            const speedRatio = (isPlaying || isRecording) && nominalSpeed > 0
                ? Math.max(0.5, Math.min(1.5, absVel / nominalSpeed))
                : 1.0;
            const speedChanged = speedRatio !== this.lastSpeedRatio;
            if (speedChanged) {
                this.lastSpeedRatio = speedRatio;
            }
            for (let t = 0; t < 4; t++) {
                this.activeRecTracksScratch[t] = isRecording && this.channelStatuses[t] === 'record';
            }
            // Suavizado de controles
            if (this.masterFaderSmoothed !== this.masterFaderTarget) {
                const diff = this.masterFaderTarget - this.masterFaderSmoothed;
                this.masterFaderSmoothed =
                    Math.abs(diff) < 1e-6
                        ? this.masterFaderTarget
                        : this.masterFaderSmoothed + diff * this.smoothCoeff;
                this.masterGainCached = masterFaderToGain(this.masterFaderSmoothed);
            }
            if (this.phonesLevelSmoothed !== this.phonesLevelTarget) {
                const diff = this.phonesLevelTarget - this.phonesLevelSmoothed;
                this.phonesLevelSmoothed =
                    Math.abs(diff) < 1e-6
                        ? this.phonesLevelTarget
                        : this.phonesLevelSmoothed + diff * this.smoothCoeff;
                this.phonesGainCached =
                    this.phonesLevelSmoothed <= 0.005 ? 0 : Math.pow(this.phonesLevelSmoothed / 0.7, 1.5);
            }
            for (let ch = 0; ch < 4; ch++) {
                if (this.recLevelSmoothed[ch] !== this.recLevelTargets[ch]) {
                    const diff = this.recLevelTargets[ch] - this.recLevelSmoothed[ch];
                    this.recLevelSmoothed[ch] =
                        Math.abs(diff) < 1e-6
                            ? this.recLevelTargets[ch]
                            : this.recLevelSmoothed[ch] + diff * this.smoothCoeff;
                    this.recGainCached[ch] = recordFaderToGain(this.recLevelSmoothed[ch]);
                }
                if (this.outLevelSmoothed[ch] !== this.outLevelTargets[ch]) {
                    const diff = this.outLevelTargets[ch] - this.outLevelSmoothed[ch];
                    this.outLevelSmoothed[ch] =
                        Math.abs(diff) < 1e-6
                            ? this.outLevelTargets[ch]
                            : this.outLevelSmoothed[ch] + diff * this.smoothCoeff;
                    this.outGainCached[ch] = outputKnobToGain(this.outLevelSmoothed[ch]);
                }
                if (this.panSmoothed[ch] !== this.panTargets[ch]) {
                    const diff = this.panTargets[ch] - this.panSmoothed[ch];
                    this.panSmoothed[ch] =
                        Math.abs(diff) < 1e-6
                            ? this.panTargets[ch]
                            : this.panSmoothed[ch] + diff * this.smoothCoeff;
                    this.updatePanCache(ch, this.panSmoothed[ch]);
                }
                // 1) Entrada física MIC (-60 dBV) o LINE (-20 dBV) -> PreampCutecMr402 -> Fader RECORD LEVEL
                const rawExt = ch === 0
                    ? in0 && i < in0.length
                        ? in0[i]
                        : 0
                    : ch === 1
                        ? in1 && i < in1.length
                            ? in1[i]
                            : 0
                        : ch === 2
                            ? in2 && i < in2.length
                                ? in2[i]
                                : 0
                            : in3 && i < in3.length
                                ? in3[i]
                                : 0;
                const preOnly = this.preamps[ch].processSample(rawExt, true);
                let postAccess = preOnly;
                if (routing) {
                    postAccess = routing.processMonoInsertionPoint(`ch-${ch + 1}:post-preamp`, preOnly);
                }
                this.chPreOnlyScratch[ch] = preOnly;
                this.chPreFeedScratch[ch] = postAccess;
                if (this.channelStatuses[ch] === 'record') {
                    const eqOut = this.eqs[ch].processSample(postAccess);
                    const postEq = routing ? routing.processChannelPostEq(ch, eqOut) : eqOut;
                    const postFx1 = routing ? routing.getChannelPostFx1Tap(ch) : eqOut;
                    this.chPreInsertScratch[ch] = postAccess;
                    this.chPostFx1Scratch[ch] = postFx1;
                    this.chPostEqScratch[ch] = postEq;
                    this.chRecFeedScratch[ch] = postEq * this.recGainCached[ch];
                }
                else {
                    this.chRecFeedScratch[ch] = postAccess * this.recGainCached[ch];
                }
            }
            // 2) Lectura de cabezal R/P Permalloy para pistas que NO están grabando ni borrando (2 cabezales)
            for (let t = 0; t < 4; t++) {
                const recBlockingPlayback = this.channelStatuses[t] === 'record' &&
                    (isRecording || tState === 'RECORD_READY');
                if ((isPlaying || isRecording) && !recBlockingPlayback) {
                    this.rawReadBuf[t] = useCoupler
                        ? coupler.readCoupledTrackSample(this.tape, t, posMeters, true)
                        : cubicHermiteRead(this.tape, t, tapeReadSamplePos);
                }
                else {
                    this.rawReadBuf[t] = 0;
                }
            }
            if (isPlaying || isRecording) {
                (0, HeadStage_1.applyTrackCrosstalk)(this.rawReadBuf[0], this.rawReadBuf[1], this.rawReadBuf[2], this.rawReadBuf[3], this.crosstalkBuf, this.crosstalkLin);
            }
            // 3) Procesar reproducción off-tape por pista (Type II 70 µs) + EQ intercambiable + Insert Post-EQ 1/2
            let sendTapeSum = 0;
            let sendLiveSum = 0;
            for (let t = 0; t < 4; t++) {
                if (speedChanged) {
                    this.tapeStages[t].setTapeSpeedRatio(speedRatio);
                }
                const status = this.channelStatuses[t];
                const recBlocking = status === 'record' && (isRecording || tState === 'RECORD_READY');
                if ((isPlaying || isRecording) && !recBlocking) {
                    const hEng = Math.max(0.15, headEngagement);
                    const hVel = Math.max(nominalSpeed * 0.5, absVel);
                    let spacingLoss = Math.max(isShuttle ? 0.45 : 0, useCoupler ? coupler.getSpacingLossSeverity(t) : 0);
                    let azimuthLossDb = useCoupler ? coupler.getAzimuthLossDb(t) : 0;
                    let fluxSample = this.crosstalkBuf[t];
                    if (this.defects.length > 0) {
                        const defEval = (0, TapeDefectProcessor_1.evaluateTapeDefectsAtPosition)(this.defects, posMeters, (t + 1), this.defectScratch);
                        fluxSample = fluxSample * defEval.amplitudeGain + defEval.transientThump;
                        spacingLoss = Math.max(spacingLoss, defEval.spacingLossSeverity);
                        azimuthLossDb += defEval.azimuthLossDb;
                    }
                    if (this.lastHeadEng[t] !== hEng ||
                        this.lastHeadVel[t] !== hVel ||
                        this.lastHeadSpace[t] !== spacingLoss ||
                        this.lastHeadAzimuth[t] !== azimuthLossDb) {
                        this.lastHeadEng[t] = hEng;
                        this.lastHeadVel[t] = hVel;
                        this.lastHeadSpace[t] = spacingLoss;
                        this.lastHeadAzimuth[t] = azimuthLossDb;
                        this.playbackHeadStages[t].updateDynamicHeadGeometry(hEng, hVel, spacingLoss, false, azimuthLossDb);
                    }
                    const headPlayed = this.playbackHeadStages[t].processPlaybackSample(fluxSample);
                    const tapePlayed = this.tapeStages[t].processPlaybackSample(headPlayed, absVel > 0.0005);
                    const postTapeInsert = routing
                        ? routing.processTapePlaybackInsert(t, tapePlayed)
                        : tapePlayed;
                    this.chRawTapeScratch[t] = postTapeInsert;
                    if (status !== 'record') {
                        const eqOut = this.eqs[t].processSample(postTapeInsert);
                        const postEq = routing ? routing.processChannelPostEq(t, eqOut) : eqOut;
                        const postFx1 = routing ? routing.getChannelPostFx1Tap(t) : eqOut;
                        this.chPreInsertScratch[t] = postTapeInsert;
                        this.chPostFx1Scratch[t] = postFx1;
                        this.chPostEqScratch[t] = postEq;
                        this.chTapeOutScratch[t] = postEq * this.outGainCached[t];
                    }
                    else {
                        this.chTapeOutScratch[t] = postTapeInsert * this.outGainCached[t];
                    }
                    if (routing) {
                        routing.emitIndexedSourceSignal(UniversalRoutingEngine_1.SOURCE_IDX_TAPE_BASE + t, postTapeInsert, postTapeInsert, 'mono');
                    }
                }
                else {
                    this.chRawTapeScratch[t] = 0;
                    this.chTapeOutScratch[t] = 0;
                    if (status !== 'record') {
                        this.chPreInsertScratch[t] = 0;
                        this.chPostFx1Scratch[t] = 0;
                        this.chPostEqScratch[t] = 0;
                    }
                }
                if (status === 'send') {
                    sendTapeSum += this.chTapeOutScratch[t];
                    // Gilby E&MM junio 1983 p. 75: en bounce, entradas vivas en canales SEND ajustadas con RECORD LEVEL
                    // se combinan con las pistas pregrabadas hacia la pista en RECORD ("hasta 6 grupos de señales").
                    sendLiveSum += this.chRecFeedScratch[t];
                }
            }
            // 4) Compensación automática de agudos EXCLUSIVAMENTE sobre audio off-tape en ruta bounce SEND -> RECORD
            let bounceBusSample = 0;
            if (bounceFlowPossible) {
                const compensatedSendTape = this.bounceHfCompFilter.processSample(sendTapeSum);
                bounceBusSample = compensatedSendTape + sendLiveSum;
                if (Math.abs(sendTapeSum) > 1e-7 && isRecording) {
                    bounceActiveInBlock = true;
                }
            }
            // 5) Escritura física en pista(s) RECORD, generación de Mixdown, Monitor, Line Out y VU
            let mixL = 0;
            let mixR = 0;
            let monitorMonoSum = 0;
            for (let t = 0; t < 4; t++) {
                const status = this.channelStatuses[t];
                let channelBusOut = 0;
                let vuFeed = 0;
                if (status === 'record') {
                    // Alimentación destinada a cinta: entrada MIC/LINE del canal + mezcla bounce SEND (si hay)
                    const totalRecordDrive = this.chRecFeedScratch[t] + (anySendTrack ? bounceBusSample : 0);
                    if (isRecording && writePermitted) {
                        const hEng = Math.max(0.15, headEngagement);
                        const hVel = Math.max(nominalSpeed * 0.5, absVel);
                        const recSpacingLoss = useCoupler ? coupler.getSpacingLossSeverity(t) : 0;
                        if (this.lastRecHeadEng[t] !== hEng ||
                            this.lastRecHeadVel[t] !== hVel ||
                            this.lastRecHeadSpace[t] !== recSpacingLoss) {
                            this.lastRecHeadEng[t] = hEng;
                            this.lastRecHeadVel[t] = hVel;
                            this.lastRecHeadSpace[t] = recSpacingLoss;
                            this.recordHeadStages[t].updateDynamicHeadGeometry(hEng, hVel, recSpacingLoss, false);
                        }
                        // Cabezal de borrado ferrita adelantado físicamente
                        let trackIsExternal = !anySendTrack;
                        if (!trackIsExternal) {
                            const recLive = this.recLevelTargets[t] > 0.002 &&
                                (t === 0
                                    ? nonSilentExt0
                                    : t === 1
                                        ? nonSilentExt1
                                        : t === 2
                                            ? nonSilentExt2
                                            : nonSilentExt3);
                            if (recLive) {
                                trackIsExternal = true;
                            }
                            else {
                                for (let s = 0; s < 4; s++) {
                                    if (this.channelStatuses[s] === 'send' &&
                                        this.recLevelTargets[s] > 0.002 &&
                                        (s === 0
                                            ? nonSilentExt0
                                            : s === 1
                                                ? nonSilentExt1
                                                : s === 2
                                                    ? nonSilentExt2
                                                    : nonSilentExt3)) {
                                        trackIsExternal = true;
                                        break;
                                    }
                                }
                            }
                        }
                        const compSamples = trackIsExternal ? this.recordCompensationSamples : 0;
                        const rawWriteIdx = Math.floor(tapeWriteSamplePos);
                        if (this.recordMinWriteSampleIdx[t] < 0) {
                            this.recordMinWriteSampleIdx[t] = Math.max(0, rawWriteIdx);
                        }
                        const minGuardIdx = this.recordMinWriteSampleIdx[t];
                        const totalSamples = this.tape.totalSamplesPerTrack;
                        const eraseTargetIdx = Math.floor((posMeters + this.eraseToRecGapMeters) * samplesPerMeter) - compSamples;
                        if (eraseTargetIdx >= minGuardIdx) {
                            const prevErasedIdx = this.lastErasedIdx[t];
                            if (prevErasedIdx < 0) {
                                if (eraseTargetIdx < totalSamples) {
                                    this.tape.eraseRange(t, eraseTargetIdx, eraseTargetIdx + 1, this.eraseResidualLinear);
                                }
                            }
                            else if (eraseTargetIdx > prevErasedIdx) {
                                const startErase = Math.max(minGuardIdx, prevErasedIdx + 1);
                                const endErase = eraseTargetIdx + 1;
                                if (eraseTargetIdx - prevErasedIdx <= 16) {
                                    this.tape.eraseRange(t, startErase, endErase, this.eraseResidualLinear);
                                }
                                else if (eraseTargetIdx < totalSamples) {
                                    this.tape.eraseRange(t, eraseTargetIdx, eraseTargetIdx + 1, this.eraseResidualLinear);
                                }
                            }
                            this.lastErasedIdx[t] = eraseTargetIdx;
                        }
                        const tapeMagnetized = this.tapeStages[t].processRecordSample(totalRecordDrive);
                        const fluxWritten = this.recordHeadStages[t].processRecordSample(tapeMagnetized);
                        const writeIdx = rawWriteIdx - compSamples;
                        if (writeIdx >= minGuardIdx && writeIdx < totalSamples) {
                            const prevIdx = this.lastWrittenIdx[t];
                            if (prevIdx >= 0 && writeIdx > prevIdx && writeIdx - prevIdx <= 16) {
                                const gap = writeIdx - prevIdx;
                                if (gap === 1) {
                                    this.tape.writeSample(t, writeIdx, fluxWritten);
                                }
                                else {
                                    const prevF = this.lastWrittenFlux[t];
                                    for (let k = 1; k <= gap; k++) {
                                        const idxK = prevIdx + k;
                                        if (idxK >= minGuardIdx && idxK < totalSamples) {
                                            this.tape.writeSample(t, idxK, prevF + ((fluxWritten - prevF) * k) / gap);
                                        }
                                    }
                                }
                            }
                            else {
                                this.tape.writeSample(t, writeIdx, fluxWritten);
                            }
                            this.lastWrittenIdx[t] = writeIdx;
                            this.lastWrittenFlux[t] = fluxWritten;
                            this.lastBaseFlux[t] = fluxWritten;
                        }
                        else {
                            this.lastWrittenIdx[t] = -1;
                            this.lastWrittenFlux[t] = fluxWritten;
                        }
                    }
                    else {
                        this.lastWrittenIdx[t] = -1;
                        this.lastErasedIdx[t] = -1;
                        this.recordMinWriteSampleIdx[t] = -1;
                    }
                    channelBusOut = totalRecordDrive;
                    vuFeed = totalRecordDrive;
                    this.outRecordMeters[t][i] = totalRecordDrive;
                    this.outTapePlaybackMeters[t][i] = 0;
                }
                else if (status === 'send') {
                    this.lastWrittenIdx[t] = -1;
                    this.lastErasedIdx[t] = -1;
                    this.recordMinWriteSampleIdx[t] = -1;
                    channelBusOut = this.chTapeOutScratch[t];
                    // VU muestra el envío SEND (off-tape * OUTPUT LEVEL + señal viva en bounce)
                    vuFeed = this.chTapeOutScratch[t] + this.chRecFeedScratch[t];
                    this.outRecordMeters[t][i] = this.chRecFeedScratch[t];
                    this.outTapePlaybackMeters[t][i] = this.chTapeOutScratch[t];
                }
                else {
                    // status === 'play'
                    this.lastWrittenIdx[t] = -1;
                    this.lastErasedIdx[t] = -1;
                    this.recordMinWriteSampleIdx[t] = -1;
                    channelBusOut = this.chTapeOutScratch[t];
                    vuFeed = channelBusOut;
                    mixL += channelBusOut * this.panLCached[t];
                    mixR += channelBusOut * this.panRCached[t];
                    this.outRecordMeters[t][i] = 0;
                    this.outTapePlaybackMeters[t][i] = channelBusOut;
                }
                // Envíos universales FX A / FX B por canal con tomas PRE FX / POST FX1 / POST FX2
                if (routing) {
                    const chGain = status === 'record' ? this.recGainCached[t] : this.outGainCached[t];
                    const preInsertPre = this.chPreInsertScratch[t];
                    const postFx1Pre = this.chPostFx1Scratch[t];
                    const postEqPre = this.chPostEqScratch[t];
                    routing.emitIndexedSourceSignal(UniversalRoutingEngine_1.SOURCE_IDX_CH_BASE + t, postEqPre * chGain, postEqPre * chGain, 'mono', postEqPre, preInsertPre, preInsertPre * chGain, postFx1Pre, postFx1Pre * chGain);
                }
                // LINE OUT individual (-20 dBV) por canal
                this.outLine[t][i] = channelBusOut;
                if (t === 0)
                    l0Sq += channelBusOut * channelBusOut;
                else if (t === 1)
                    l1Sq += channelBusOut * channelBusOut;
                else if (t === 2)
                    l2Sq += channelBusOut * channelBusOut;
                else
                    l3Sq += channelBusOut * channelBusOut;
                // Suma MONO para el bus MONITOR (combinación libre de botones TRACK 1–4)
                if (this.monitorTracks[t]) {
                    monitorMonoSum += channelBusOut;
                }
                // Medidor LED pre-fader de entrada/reproducción del canal y medidor VU individual
                this.outInputMeters[t][i] =
                    status === 'record'
                        ? this.chPreOnlyScratch[t]
                        : status === 'send'
                            ? this.chPreOnlyScratch[t] + this.chRawTapeScratch[t]
                            : this.chRawTapeScratch[t];
                this.outChannelVuFeed[t][i] = vuFeed;
                this.channelVuAccumulators[t].processSample(vuFeed, Math.abs(vuFeed) >= ChannelMeter_1.METER_CALIBRATION.digital0DbfsInternal);
            }
            // 6) Retornos FX A/B, Sección MASTER (inserts estéreo M1/M2) y MIXDOWN OUT (−20 dBV)
            let preMasterL = mixL;
            let preMasterR = mixR;
            if (routing) {
                const univBusOut = routing.processUniversalBusesAndReturnsSample();
                routing.compensateMainBusPair(mixL, mixR, this.mainPdcScratch);
                const printReturns = routing.shouldPrintReturnsToMixdown();
                preMasterL =
                    this.mainPdcScratch.left +
                        univBusOut.subgroupMasterL +
                        (printReturns ? univBusOut.auxReturnL : 0);
                preMasterR =
                    this.mainPdcScratch.right +
                        univBusOut.subgroupMasterR +
                        (printReturns ? univBusOut.auxReturnR : 0);
            }
            this.outPreMasterL[i] = preMasterL;
            this.outPreMasterR[i] = preMasterR;
            let masterL = preMasterL * this.masterGainCached;
            let masterR = preMasterR * this.masterGainCached;
            if (routing) {
                routing.processMasterChainSample(masterL, masterR, this.masterInsertScratch);
                masterL = this.masterInsertScratch.left;
                masterR = this.masterInsertScratch.right;
            }
            this.outMixL[i] = masterL;
            this.outMixR[i] = masterR;
            mixSqL += masterL * masterL;
            mixSqR += masterR * masterR;
            // 7) Sección de auriculares: MONITOR (pistas 1–4 en MONO) vs MIXDOWN (estéreo)
            const phonesRawL = this.monitorMode === 'monitor' ? monitorMonoSum : masterL;
            const phonesRawR = this.monitorMode === 'monitor' ? monitorMonoSum : masterR;
            const phL = phonesRawL * this.phonesGainCached;
            const phR = phonesRawR * this.phonesGainCached;
            this.outPhonesL[i] = phL;
            this.outPhonesR[i] = phR;
            phSqL += phL * phL;
            phSqR += phR * phR;
        }
        this.bounceHfCompActiveLastBlock = bounceActiveInBlock;
        const invN = 1 / Math.max(1, count);
        const inv0Vu = 1 / TascamPreamp_1.NOMINAL_0VU_INTERNAL;
        this.lastLineOutRms[0] = Math.sqrt(l0Sq * invN) * inv0Vu;
        this.lastLineOutRms[1] = Math.sqrt(l1Sq * invN) * inv0Vu;
        this.lastLineOutRms[2] = Math.sqrt(l2Sq * invN) * inv0Vu;
        this.lastLineOutRms[3] = Math.sqrt(l3Sq * invN) * inv0Vu;
        this.lastMixdownOutRms[0] = Math.sqrt(mixSqL * invN) * inv0Vu;
        this.lastMixdownOutRms[1] = Math.sqrt(mixSqR * invN) * inv0Vu;
        this.lastPhonesOutRms[0] = Math.sqrt(phSqL * invN) * inv0Vu;
        this.lastPhonesOutRms[1] = Math.sqrt(phSqR * invN) * inv0Vu;
        this.lastBlockIdleFastPath = false;
        if (idleEligible &&
            mixSqL === 0 &&
            mixSqR === 0 &&
            phSqL === 0 &&
            phSqR === 0 &&
            l0Sq === 0 &&
            l1Sq === 0 &&
            l2Sq === 0 &&
            l3Sq === 0) {
            this.silentDecayFrames += count;
        }
        else {
            this.silentDecayFrames = 0;
        }
        return this.blockOutputScratch;
    }
    getChannelVuLevel(channelIndex) {
        if (channelIndex < 0 || channelIndex >= 4)
            return 0;
        return this.channelVuAccumulators[channelIndex].getVuLevel();
    }
    isRecordInterlockFlashActive() {
        return this.powerOn && this.recordInterlockFlashSamples > 0;
    }
    fillTelemetryData(target) {
        this.transport.fillSnapshot(this.trSnapScratch);
        const tState = this.trSnapScratch.state;
        const powered = this.powerOn;
        for (let i = 0; i < 4; i++) {
            target.vuLevels[i] = powered ? this.channelVuAccumulators[i].getVuLevel() : 0;
            target.vuModes[i] = this.channelStatuses[i];
            target.lineOutLevels[i] = powered ? this.lastLineOutRms[i] : 0;
        }
        const recActive = powered &&
            (tState === 'RECORD' ||
                tState === 'RECORD_READY' ||
                tState === 'RECORD_PAUSE' ||
                (tState === 'PLAY' && this.remotePunchActive));
        const playActive = powered && (tState === 'PLAY' || tState === 'RECORD' || tState === 'STARTING' || tState === 'SETTLING');
        const pauseActive = powered && (tState === 'PAUSE' || tState === 'RECORD_PAUSE');
        target.recordLedActive = recActive;
        target.playLedActive = playActive;
        target.pauseLedActive = pauseActive;
        target.recordInterlockFlash = powered && this.recordInterlockFlashSamples > 0;
        target.memoryStopTriggered = powered && this.memoryStopTriggered;
        target.bounceHfCompensationActive = powered && this.bounceHfCompActiveLastBlock;
        target.mechanicalCounterDigits = formatCutecMechanicalCounter(this.trSnapScratch.positionMeters, this.trSnapScratch.zeroReferenceMeters);
        target.pitchFraction = this.trSnapScratch.pitchFraction;
        target.mixdownOutLevels[0] = powered ? this.lastMixdownOutRms[0] : 0;
        target.mixdownOutLevels[1] = powered ? this.lastMixdownOutRms[1] : 0;
        target.phonesOutLevels[0] = powered ? this.lastPhonesOutRms[0] : 0;
        target.phonesOutLevels[1] = powered ? this.lastPhonesOutRms[1] : 0;
        return target;
    }
}
exports.CutecMr402System = CutecMr402System;
