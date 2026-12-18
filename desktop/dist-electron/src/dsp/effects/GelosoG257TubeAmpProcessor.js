"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.GelosoG257TubeAmpDsp = exports.GELOSO_AMP_OS_LATENCY_SAMPLES = exports.GELOSO_OUTPUT_SYSTEMS = exports.DEFAULT_GELOSO_TUBE_AMP_PARAMS = exports.GELOSO_257_2_OT_CALIBRATION = exports.GELOSO_AMP_MOD_POWER_VARIANTS = exports.GELOSO_AMP_MOD_EVIDENCE_TABLE = void 0;
const cab_1 = require("../cab");
const BiquadFilter_1 = require("../filters/BiquadFilter");
const FastMath_1 = require("../filters/FastMath");
const HalfBandFir_1 = require("../filters/HalfBandFir");
const TascamPreamp_1 = require("../preamps/TascamPreamp");
exports.GELOSO_AMP_MOD_EVIDENCE_TABLE = [
    {
        subsystem: 'Arquitectura base G-257 (ECC83/12AX7 + EL95 + OT 257/2)',
        summary: 'Etapa de entrada/driver 12AX7, pentodo Clase A EL95 (~2 W) y transformador 257/2 (100/12694)',
        status: 'VERIFIED',
        notes: 'Boletines Geloso N.º 84 / 92 / 92-A. Variante 6AQ5 documentada sin crear amplificador aparte.',
    },
    {
        subsystem: 'Champ Mod (Preamp 12AX7)',
        summary: 'Capacitores de acoplamiento de 0,022 µF y re-polarización de cátodo en tríodos 12AX7',
        status: 'VERIFIED',
        notes: 'Conversión documentada para guitarra conservando etapa de potencia EL95 y transformador 257/2.',
    },
    {
        subsystem: 'Transformador Geloso 257/2 (100/12694) e impedancia 3,2–4 Ω',
        summary: 'Referencia provisional ~3,6 Ω, inductancia primaria/dispersión y lazo B-H calibrables',
        status: 'APPROXIMATION',
        notes: 'Sin hoja técnica LCR de fábrica disponible; parámetros expuestos para calibración y marcados PENDING.',
    },
    {
        subsystem: 'Parlantes alternativos (Jensen P8R 4Ω, Celestion Blue 8Ω, G12M Greenback 8Ω)',
        summary: 'fs, sensibilidad, Re, potencia e imán (Alnico/Cerámico) verificados; ruptura/compresión aproximadas',
        status: 'VERIFIED',
        notes: 'Specs base de fabricantes; curvas de ruptura de cono y compresión dinámica son modelos electroacústicos.',
    },
    {
        subsystem: 'Parlante original ~5" ovalado y gabinetes propuestos (1×8 OB, 1×12 OB, 1×12 CB)',
        summary: 'Recinto plástico G-257 y cajas C.A.S.E. dimensionadas según Vas/fs de cada parlante',
        status: 'APPROXIMATION',
        notes: 'Modelos propuestos de diseño para C.A.S.E., no especificaciones oficiales de fabricantes.',
    },
    {
        subsystem: 'Medición LCR/B-H de OT 257/2 y T/S del parlante ovalado original',
        summary: 'Requiere medición física en chasis original bajo carga real',
        status: 'PENDING',
        notes: 'Base abierta para calibración exacta futura sin alterar la topología DSP.',
    },
];
exports.GELOSO_AMP_MOD_POWER_VARIANTS = {
    committedTube: 'EL95 (7-pin miniature single-ended Class-A power pentode, ~2 W)',
    documentedAlternateRevision: '6AQ5 / EL90 (documented alternate production/service output tube variant; retained as hardware documentation, not exposed as a separate amplifier)',
};
exports.GELOSO_257_2_OT_CALIBRATION = {
    partCode: 'Geloso 257/2 (100/12694)',
    provisionalSecondaryOhms: 3.6, // Provisional 3.2–4 Ω reference center
    primaryInductanceH: 7.8,
    leakageInductanceMh: 24.0,
    windingCapacitancePf: 320.0,
    coreFluxKneeFactor: 1.0,
    hysteresisPinning: 0.42,
    hysteresisReversibility: 0.38,
    hysteresisAlpha: 0.14,
    eddyCutoffHz: 14500,
};
exports.DEFAULT_GELOSO_TUBE_AMP_PARAMS = {
    circuit: 1, // Champ Mod default (guitar conversion)
    gain: 0.55,
    tone: 0.55,
    master: 0.65,
    outputSystem: 2, // Speaker B: Celestion Blue 8 ohm 1x12 Open-Back
    outputLevelDb: 0.0,
    mix: 1.0,
};
exports.GELOSO_OUTPUT_SYSTEMS = [
    {
        id: 0,
        label: 'ORIGINAL (~5" Oval + Recinto Plástico G-257)',
        isLineOut: false,
        speakerId: 'geloso-original-5in',
        cabinetId: 'geloso-g257-plastic-chassis',
    },
    {
        id: 1,
        label: 'SPEAKER A — Jensen P8R (4 Ω · 1×8 Open-Back)',
        isLineOut: false,
        speakerId: 'jensen-p8r-4ohm',
        cabinetId: 'case-1x8-open-back',
    },
    {
        id: 2,
        label: 'SPEAKER B — Celestion Blue (8 Ω · 1×12 Open-Back)',
        isLineOut: false,
        speakerId: 'celestion-blue-8ohm',
        cabinetId: 'case-1x12-open-back',
    },
    {
        id: 3,
        label: 'SPEAKER C — Celestion G12M Greenback (8 Ω · 1×12 Closed-Back)',
        isLineOut: false,
        speakerId: 'celestion-g12m-8ohm',
        cabinetId: 'case-1x12-closed-back',
    },
    {
        id: 4,
        label: 'LINE (Preamp + EL95 + Trafo 257/2 sobre Carga Virtual)',
        isLineOut: true,
        speakerId: null,
        cabinetId: null,
    },
];
// 4x linear-phase halfband FIR oversampling (exact 33 samples latency at base sample rate)
exports.GELOSO_AMP_OS_LATENCY_SAMPLES = 33;
const DRY_RING_SIZE = 128;
const DRY_RING_MASK = DRY_RING_SIZE - 1;
class AmpChannelState {
    // Stage 1: Preamp 12AX7 filters (circuit-dependent coupling, cathode shaping, tone taper)
    preInputHpf;
    preV1VoiceShelf;
    preInterstageCapHpf; // 0.022 µF Champ Mod vs stock Geloso
    preToneLpf;
    preGridCapHpf; // 0.022 µF EL95 grid coupling in Champ Mod
    // Stage 2 & 3: EL95 Power Amp & OT 257/2 Load Interaction filters (base rate post-OS / pre-OS)
    otPrimaryHpf; // Primary inductance LF rolloff coupled to R_load
    otLeakageLpf; // Winding leakage & capacitance HF rolloff coupled to R_load
    loadImpedanceResPeak; // Z_spk(f) electrical resonance interaction on OT secondary
    loadVoiceCoilRise; // Reactive jwLe load reflection interaction
    // 4x Oversampling cascade (covers V1A -> V1B -> EL95 -> OT 257/2 B-H core)
    osStage1 = new HalfBandFir_1.HalfBand2xStage(HalfBandFir_1.HB_COEFFS_S1_K12, 0, true);
    osStage2 = new HalfBandFir_1.HalfBand2xStage(HalfBandFir_1.HB_COEFFS_S2_K6, 0, true);
    // Nonlinear 4x-rate tube & OT magnetic states
    v1aDcPrevIn = 0;
    v1aDcPrevOut = 0;
    v1bDcPrevIn = 0;
    v1bDcPrevOut = 0;
    bPlusSagEnv = 0;
    otFluxPreX1 = 0;
    otFluxPreY1 = 0;
    otFluxPostX1 = 0;
    otFluxPostY1 = 0;
    otPrevH = 0;
    otMagIrr = 0;
    otMagTotal = 0;
    otEddyState = 0;
    otDcPrevIn = 0;
    otDcPrevOut = 0;
    // PDC Dry Delay ring
    dryBuf = new Float32Array(DRY_RING_SIZE);
    dryWriteIdx = 0;
    constructor(sampleRate) {
        this.preInputHpf = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.preV1VoiceShelf = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.preInterstageCapHpf = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.preToneLpf = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.preGridCapHpf = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.otPrimaryHpf = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.otLeakageLpf = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.loadImpedanceResPeak = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.loadVoiceCoilRise = new BiquadFilter_1.BiquadFilter(sampleRate);
    }
    resetState() {
        this.preInputHpf.resetState();
        this.preV1VoiceShelf.resetState();
        this.preInterstageCapHpf.resetState();
        this.preToneLpf.resetState();
        this.preGridCapHpf.resetState();
        this.otPrimaryHpf.resetState();
        this.otLeakageLpf.resetState();
        this.loadImpedanceResPeak.resetState();
        this.loadVoiceCoilRise.resetState();
        this.osStage1.reset();
        this.osStage2.reset();
        this.v1aDcPrevIn = 0;
        this.v1aDcPrevOut = 0;
        this.v1bDcPrevIn = 0;
        this.v1bDcPrevOut = 0;
        this.bPlusSagEnv = 0;
        this.otFluxPreX1 = 0;
        this.otFluxPreY1 = 0;
        this.otFluxPostX1 = 0;
        this.otFluxPostY1 = 0;
        this.otPrevH = 0;
        this.otMagIrr = 0;
        this.otMagTotal = 0;
        this.otEddyState = 0;
        this.otDcPrevIn = 0;
        this.otDcPrevOut = 0;
        this.dryBuf.fill(0);
        this.dryWriteIdx = 0;
    }
}
class GelosoG257TubeAmpDsp {
    sampleRate;
    otCal;
    chL;
    chR;
    // Independent reusable Cab Simulator components
    speaker;
    cabinet;
    microphone;
    circuitMode = 1;
    outputSystemId = 2;
    isLineOut = false;
    // Target vs smoothed runtime controls
    targetGainDrive = 1.0;
    smoothedGainDrive = 1.0;
    targetMasterDrive = 1.0;
    smoothedMasterDrive = 1.0;
    targetOutputGain = 1.0;
    smoothedOutputGain = 1.0;
    paramSmoothAlpha;
    // 2x / 4x oversampled tube & OT constants
    maxOversamplingFactor = 32;
    activeOsFactor = 4;
    osLatencySamples = exports.GELOSO_AMP_OS_LATENCY_SAMPLES;
    osRate;
    v1aInvRef;
    v1aScaleBack;
    v1bInvRef;
    v1bScaleBack;
    el95InvRef;
    el95ScaleBack;
    otInvRef;
    otScaleBack;
    sagAttackAlpha = 0;
    sagReleaseAlpha = 0;
    osDcCoeff = 0;
    otPreB0 = 1;
    otPreB1 = 0;
    otPreA1 = 0;
    otPostB0 = 1;
    otPostB1 = 0;
    otPostA1 = 0;
    otAlphaEddy = 0;
    // Load-coupled runtime state (EL95 + OT 257/2 <-> Speaker/Virtual Load)
    loadPlateRatio = 1.0; // R_load / Z_ref_provisional
    loadSagScale = 1.0;
    loadTransferEfficiencyGain = 1.0;
    // Cached circuit-mode constants for 4x oversampled 12AX7 stages (avoid tanh/branch recomputation per sub-sample)
    v1aBias = 0.14;
    v1aTanhBias = Math.tanh(0.14);
    v1aSech2 = 1.0 - Math.tanh(0.14) * Math.tanh(0.14);
    v1bGainBoost = 1.28;
    v1bBias = -0.11;
    v1bTanhBias = Math.tanh(-0.11);
    v1bSech2 = 1.0 - Math.tanh(-0.11) * Math.tanh(-0.11);
    // Scratch buffers for 4x OS
    osScratch1 = new Float64Array(2);
    osScratch2 = new Float64Array(4);
    cabScratchOut = { left: 0, right: 0 };
    constructor(sampleRate, otCalibration = exports.GELOSO_257_2_OT_CALIBRATION) {
        this.sampleRate = Math.max(8000, sampleRate);
        this.osRate = this.sampleRate * 4;
        this.otCal = otCalibration;
        this.chL = new AmpChannelState(this.sampleRate);
        this.chR = new AmpChannelState(this.sampleRate);
        this.speaker = new cab_1.SpeakerDspComponent(this.sampleRate, 'celestion-blue-8ohm');
        this.cabinet = new cab_1.CabinetDspComponent(this.sampleRate, 'case-1x12-open-back');
        this.microphone = new cab_1.MicrophoneDspComponent(this.sampleRate, 'dynamic-57-close');
        this.paramSmoothAlpha = 1.0 - Math.exp(-1.0 / (0.015 * this.sampleRate));
        // Calibrated internal references around NOMINAL_0VU_INTERNAL = 0.1 (-20 dBFS)
        const v1aRef = TascamPreamp_1.NOMINAL_0VU_INTERNAL * 2.8;
        this.v1aInvRef = 1.0 / v1aRef;
        this.v1aScaleBack = v1aRef;
        const v1bRef = TascamPreamp_1.NOMINAL_0VU_INTERNAL * 2.4;
        this.v1bInvRef = 1.0 / v1bRef;
        this.v1bScaleBack = v1bRef;
        const el95Ref = TascamPreamp_1.NOMINAL_0VU_INTERNAL * 2.25;
        this.el95InvRef = 1.0 / el95Ref;
        this.el95ScaleBack = el95Ref;
        const otRef = TascamPreamp_1.NOMINAL_0VU_INTERNAL * 2.6 * this.otCal.coreFluxKneeFactor;
        this.otInvRef = 1.0 / otRef;
        this.otScaleBack = otRef;
        this.updateOversamplingCoefficients();
        this.configure(exports.DEFAULT_GELOSO_TUBE_AMP_PARAMS, true);
    }
    updateOversamplingCoefficients() {
        this.osRate = this.sampleRate * this.activeOsFactor;
        this.osLatencySamples = this.activeOsFactor === 2 ? 25 : exports.GELOSO_AMP_OS_LATENCY_SAMPLES;
        // EL95 screen/B+ supply sag envelope time constants (~42 ms attack, ~155 ms release)
        this.sagAttackAlpha = 1.0 - Math.exp(-1.0 / (0.042 * this.osRate));
        this.sagReleaseAlpha = 1.0 - Math.exp(-1.0 / (0.155 * this.osRate));
        this.osDcCoeff = Math.exp((-2 * Math.PI * 9.0) / this.osRate);
        // OT 257/2 Faraday primary magnetizing flux emphasis below ~130 Hz (+5 dB low flux stress)
        const omegaZ = 2 * Math.PI * 145.0;
        const omegaP = 2 * Math.PI * 78.0;
        const kW = 2 * this.osRate;
        const a0Pre = kW + omegaP;
        this.otPreB0 = (kW + omegaZ) / a0Pre;
        this.otPreB1 = (-kW + omegaZ) / a0Pre;
        this.otPreA1 = (-kW + omegaP) / a0Pre;
        const a0Post = kW + omegaZ;
        this.otPostB0 = (kW + omegaP) / a0Post;
        this.otPostB1 = (-kW + omegaP) / a0Post;
        this.otPostA1 = (-kW + omegaZ) / a0Post;
        this.otAlphaEddy = Math.exp((-2 * Math.PI * this.otCal.eddyCutoffHz) / this.osRate);
    }
    getActiveOversamplingFactor() {
        return this.activeOsFactor;
    }
    setMaxOversamplingFactor(maxFactor) {
        const nextMax = maxFactor <= 2 ? 2 : 32;
        if (nextMax === this.maxOversamplingFactor)
            return;
        this.maxOversamplingFactor = nextMax;
        this.activeOsFactor = nextMax <= 2 ? 2 : 4;
        this.chL.osStage1.reset();
        this.chL.osStage2.reset();
        this.chR.osStage1.reset();
        this.chR.osStage2.reset();
        this.chL.dryBuf.fill(0);
        this.chR.dryBuf.fill(0);
        this.updateOversamplingCoefficients();
    }
    getLatencySamples() {
        return this.osLatencySamples;
    }
    getOutputTransformerCalibration() {
        return this.otCal;
    }
    configure(params, immediate = false) {
        const circuitNum = Number.isFinite(params.circuit) ? Math.round(params.circuit) : exports.DEFAULT_GELOSO_TUBE_AMP_PARAMS.circuit;
        const nextCircuit = circuitNum <= 0 ? 0 : 1;
        const circuitChanged = nextCircuit !== this.circuitMode;
        this.circuitMode = nextCircuit;
        this.v1aBias = nextCircuit === 1 ? 0.14 : 0.22;
        this.v1aTanhBias = (0, FastMath_1.fastTanh)(this.v1aBias);
        this.v1aSech2 = 1.0 - this.v1aTanhBias * this.v1aTanhBias;
        this.v1bGainBoost = nextCircuit === 1 ? 1.28 : 1.05;
        this.v1bBias = nextCircuit === 1 ? -0.11 : -0.18;
        this.v1bTanhBias = (0, FastMath_1.fastTanh)(this.v1bBias);
        this.v1bSech2 = 1.0 - this.v1bTanhBias * this.v1bTanhBias;
        const gainNorm = Number.isFinite(params.gain)
            ? Math.max(0, Math.min(1, params.gain))
            : exports.DEFAULT_GELOSO_TUBE_AMP_PARAMS.gain;
        const toneNorm = Number.isFinite(params.tone)
            ? Math.max(0, Math.min(1, params.tone))
            : exports.DEFAULT_GELOSO_TUBE_AMP_PARAMS.tone;
        const masterNorm = Number.isFinite(params.master)
            ? Math.max(0, Math.min(1, params.master))
            : exports.DEFAULT_GELOSO_TUBE_AMP_PARAMS.master;
        const sysNum = Number.isFinite(params.outputSystem)
            ? Math.max(0, Math.min(4, Math.round(params.outputSystem)))
            : exports.DEFAULT_GELOSO_TUBE_AMP_PARAMS.outputSystem;
        const nextSysId = sysNum;
        const sysChanged = nextSysId !== this.outputSystemId;
        this.outputSystemId = nextSysId;
        const outDb = Number.isFinite(params.outputLevelDb)
            ? Math.max(-18, Math.min(12, params.outputLevelDb))
            : exports.DEFAULT_GELOSO_TUBE_AMP_PARAMS.outputLevelDb;
        // Preamp Gain maps exponentially (~ -6 dB clean to +22 dB hot 12AX7 overdrive)
        // Champ Mod pushes slightly hotter & tighter into V1B/EL95 drive
        const gainDb = -6.0 + gainNorm * (nextCircuit === 1 ? 26.5 : 23.0);
        this.targetGainDrive = Math.pow(10, gainDb / 20);
        // Master Volume controls drive from V1B into EL95 power tube (-14 dB clean to +14 dB full 2W crank)
        const masterDb = -14.0 + masterNorm * 28.0;
        this.targetMasterDrive = Math.pow(10, masterDb / 20);
        this.targetOutputGain = Math.pow(10, outDb / 20) * 0.85;
        if (immediate) {
            this.smoothedGainDrive = this.targetGainDrive;
            this.smoothedMasterDrive = this.targetMasterDrive;
            this.smoothedOutputGain = this.targetOutputGain;
        }
        const nyq = this.sampleRate * 0.45;
        const snapPreamp = immediate || circuitChanged;
        const snapLoad = immediate || sysChanged;
        // ─── 1. Preamp 12AX7 Circuit Voicing (G-257 ORIGINAL vs CHAMP MOD) ──────
        // G-257 ORIGINAL (0): stock Bollettino 84/92 playback/mic preamp (looser low-mid coupling, softer top)
        // CHAMP MOD (1): 0.022 µF coupling capacitors + 1.5kΩ/25µF Fender-style cathode rebiasing
        const inputHpfHz = nextCircuit === 1 ? 34.0 : 22.0; // Tighter guitar subsonic entry on Champ Mod
        const v1VoiceFreqHz = nextCircuit === 1 ? 1850.0 : 620.0;
        const v1VoiceDb = nextCircuit === 1 ? 2.4 : 1.8;
        const interstageCapHz = nextCircuit === 1 ? 32.0 : 14.0; // 0.022 uF interstage coupling cap pole
        const gridCapHz = nextCircuit === 1 ? 26.0 : 12.0; // 0.022 uF into EL95 grid leak
        const toneMinHz = nextCircuit === 1 ? 1900 : 1350;
        const toneMaxHz = nextCircuit === 1 ? 8200 : 5900;
        const toneCornerHz = Math.min(nyq, toneMinHz + Math.pow(toneNorm, 1.35) * (toneMaxHz - toneMinHz));
        // ─── 2. Output System + OT 257/2 Load Coupling ───────────────────────────
        const sysCfg = exports.GELOSO_OUTPUT_SYSTEMS[nextSysId];
        this.isLineOut = sysCfg.isLineOut;
        let zNominalOhms = this.otCal.provisionalSecondaryOhms; // Virtual LINE load matches ~3.6 ohm ref
        let resPeakHz = 120;
        let resPeakDb = 0.0; // Flat virtual dummy load for LINE (no speaker mechanical Z peak)
        let resPeakQ = 1.0;
        let voiceCoilRiseHz = 4500;
        let voiceCoilRiseDb = 0.0;
        if (!sysCfg.isLineOut && sysCfg.speakerId && sysCfg.cabinetId) {
            const cabSpec = cab_1.CABINET_PRESETS[sysCfg.cabinetId];
            const spkSpec = cab_1.SPEAKER_PRESETS[sysCfg.speakerId];
            this.cabinet.configure(sysCfg.cabinetId, snapLoad);
            this.speaker.configure(sysCfg.speakerId, cabSpec.speakerFsShiftHz, cabSpec.speakerQDelta, cabSpec.efficiencyMult, snapLoad);
            this.microphone.configure('dynamic-57-close', 0.28, snapLoad);
            zNominalOhms = spkSpec.nominalImpedanceOhms;
            // Coupled mechanical resonance reflected onto the EL95/OT secondary via finite damping factor
            resPeakHz = Math.max(50, spkSpec.resonanceFsHz + cabSpec.speakerFsShiftHz);
            resPeakDb = Math.min(3.6, 0.85 * Math.log2(spkSpec.impedancePeakRatioAtFs) * 1.45);
            resPeakQ = spkSpec.magnetType === 'alnico' ? 1.55 : 1.25;
            voiceCoilRiseHz = 2800;
            voiceCoilRiseDb = Math.min(2.4, (spkSpec.voiceCoilInductanceMh / 0.35) * 1.15);
        }
        // Load ratio relative to provisional 3.2-4 ohm OT tap (e.g., 4 ohm -> ~1.11, 8 ohm -> ~2.22)
        this.loadPlateRatio = zNominalOhms / this.otCal.provisionalSecondaryOhms;
        // Higher reflected load impedance on an SE pentode reduces plate current swing (softens headroom/sag)
        this.loadSagScale = 1.0 / Math.sqrt(Math.max(0.6, this.loadPlateRatio));
        // Gentle transfer coupling compensation so mismatched 8 ohm isn't overly quiet while keeping mismatch feel
        this.loadTransferEfficiencyGain = 1.0 / Math.pow(Math.max(0.75, this.loadPlateRatio), 0.18);
        // OT 257/2 physical poles shift with connected secondary load:
        // Primary inductance HPF: f_L = R_load_reflected / (2 * pi * L_pri) -> rises proportionally with R_load
        // Leakage inductance LPF: f_H = R_load_reflected / (2 * pi * L_leak) -> shifts with load damping
        const otPrimaryHpfHz = Math.min(nyq, Math.max(28, 44.0 * Math.pow(this.loadPlateRatio, 0.72)));
        const otLeakageLpfHz = Math.min(nyq, Math.max(4800, 9600.0 * Math.pow(this.loadPlateRatio, 0.22)));
        const configureCh = (ch) => {
            ch.preInputHpf.setParameters('highpass', Math.min(nyq, inputHpfHz), 0.707, 0, snapPreamp);
            ch.preV1VoiceShelf.setParameters('highshelf', Math.min(nyq, v1VoiceFreqHz), 0.68, v1VoiceDb, snapPreamp);
            ch.preInterstageCapHpf.setParameters('highpass', Math.min(nyq, interstageCapHz), 0.707, 0, snapPreamp);
            ch.preToneLpf.setParameters('lowpass', toneCornerHz, 0.65, 0, immediate);
            ch.preGridCapHpf.setParameters('highpass', Math.min(nyq, gridCapHz), 0.707, 0, snapPreamp);
            ch.otPrimaryHpf.setParameters('highpass', otPrimaryHpfHz, 0.68, 0, snapLoad);
            ch.otLeakageLpf.setParameters('lowpass', otLeakageLpfHz, 0.65, 0, snapLoad);
            ch.loadImpedanceResPeak.setParameters('peaking', Math.min(nyq, resPeakHz), resPeakQ, resPeakDb, snapLoad);
            ch.loadVoiceCoilRise.setParameters('highshelf', Math.min(nyq, voiceCoilRiseHz), 0.72, voiceCoilRiseDb, snapLoad);
        };
        configureCh(this.chL);
        configureCh(this.chR);
    }
    reset() {
        this.chL.resetState();
        this.chR.resetState();
        this.speaker.reset();
        this.cabinet.reset();
        this.microphone.reset();
        this.smoothedGainDrive = this.targetGainDrive;
        this.smoothedMasterDrive = this.targetMasterDrive;
        this.smoothedOutputGain = this.targetOutputGain;
    }
    /**
     * 4x Oversampled Analog Tube + OT Core:
     *   12AX7 V1A -> 12AX7 V1B -> EL95 Class-A Power Pentode (with B+ sag & load coupling)
     *   -> Geloso 257/2 (100/12694) Output Transformer B-H Hysteresis & Faraday Flux Core
     */
    evalTubeAndTransformerSample(ch, v1aIn, masterDrive) {
        // ─── Stage A: 12AX7 V1A Triode (different bias asymmetry for Original vs Champ Mod) ───
        const v1aBias = this.v1aBias;
        const nA = v1aIn * this.v1aInvRef;
        const tBiasA = this.v1aTanhBias;
        const sech2A = this.v1aSech2;
        const v1aOut = ((((0, FastMath_1.fastTanh)(nA + v1aBias) - tBiasA) / sech2A) * 0.92 + (0, FastMath_1.fastTanh)(nA * 0.65) * 0.08 / 0.65) * this.v1aScaleBack;
        // 12AX7 V1A->V1B coupling DC restore (prevents bias drift before V1B grid)
        const dcA = v1aOut - ch.v1aDcPrevIn + this.osDcCoeff * ch.v1aDcPrevOut;
        ch.v1aDcPrevIn = v1aOut;
        ch.v1aDcPrevOut = dcA;
        // ─── Stage B: 12AX7 V1B Driver Triode ───
        const v1bGainBoost = this.v1bGainBoost;
        const v1bBias = this.v1bBias;
        const nB = dcA * v1bGainBoost * this.v1bInvRef;
        const tBiasB = this.v1bTanhBias;
        const sech2B = this.v1bSech2;
        // Soft grid conduction clipping on positive half-cycle
        const posGridLimitB = nB > 0 ? (0, FastMath_1.fastTanh)(nB * 1.12) / 1.12 : nB;
        const v1bShaped = (((0, FastMath_1.fastTanh)(posGridLimitB + v1bBias) - tBiasB) / sech2B) * this.v1bScaleBack;
        const dcB = v1bShaped - ch.v1bDcPrevIn + this.osDcCoeff * ch.v1bDcPrevOut;
        ch.v1bDcPrevIn = v1bShaped;
        ch.v1bDcPrevOut = dcB;
        // ─── Stage C: EL95 Single-Ended Class-A Power Pentode (with B+ Sag & Load Coupling) ───
        const elGridIn = dcB * masterDrive;
        const absElNorm = Math.abs(elGridIn) * this.el95InvRef;
        const sAlpha = absElNorm > ch.bPlusSagEnv ? this.sagAttackAlpha : this.sagReleaseAlpha;
        ch.bPlusSagEnv += sAlpha * (absElNorm - ch.bPlusSagEnv);
        // B+ supply sag reduces headroom & shifts operating bias dynamically under heavy load
        const sagFactor = 1.0 / (1.0 + 0.22 * this.loadSagScale * Math.min(2.5, ch.bPlusSagEnv));
        // Higher load impedance (8 ohm vs 3.6 ohm tap) lowers effective current saturation threshold slightly
        const loadCurrentCompress = 1.0 + 0.14 * Math.max(0, this.loadPlateRatio - 1.0);
        const nEl = (elGridIn * this.el95InvRef * loadCurrentCompress) / Math.max(0.55, sagFactor);
        // Single-ended EL95 pentode bias shift + asymmetrical Class-A grid conduction & plate cutoff knee
        const elBiasShift = 0.18 + 0.08 * Math.min(1.5, ch.bPlusSagEnv);
        const tanhElShift = (0, FastMath_1.fastTanh)(elBiasShift);
        const invSech2El = 1.0 / (1.0 - tanhElShift * tanhElShift);
        const elShaped = (((0, FastMath_1.fastTanh)(nEl * 0.92 + elBiasShift) - tanhElShift) * invSech2El) / 0.92;
        const elPlateOut = elShaped * sagFactor * this.el95ScaleBack;
        // ─── Stage D: Geloso 257/2 (100/12694) Output Transformer Core ───
        // Faraday low-frequency flux stress (low notes saturate small 257/2 laminations faster)
        const otFluxIn = this.otPreB0 * elPlateOut + this.otPreB1 * ch.otFluxPreX1 - this.otPreA1 * ch.otFluxPreY1;
        ch.otFluxPreX1 = elPlateOut;
        ch.otFluxPreY1 = otFluxIn;
        const hInst = otFluxIn * this.otInvRef;
        const dH = hInst - ch.otPrevH;
        const hEff = hInst + this.otCal.hysteresisAlpha * ch.otMagTotal;
        const mAn = (0, FastMath_1.fastTanh)(hEff);
        const absDH = dH >= 0 ? dH : -dH;
        const dMAn = mAn - ch.otMagIrr;
        if (dH * dMAn > 0 && absDH > 1e-12) {
            const wIrr = absDH / (this.otCal.hysteresisPinning + absDH);
            ch.otMagIrr += dMAn * (wIrr * 1.1 < 1.0 ? wIrr * 1.1 : 1.0);
            if (ch.otMagIrr > 1.25)
                ch.otMagIrr = 1.25;
            else if (ch.otMagIrr < -1.25)
                ch.otMagIrr = -1.25;
        }
        ch.otMagTotal =
            (1.0 - this.otCal.hysteresisReversibility) * ch.otMagIrr +
                this.otCal.hysteresisReversibility * mAn;
        ch.otPrevH = hInst;
        const eddy = this.otAlphaEddy * ch.otEddyState + (1.0 - this.otAlphaEddy) * ch.otMagTotal;
        ch.otEddyState = eddy;
        // Symmetrical iron core saturation + laminated hysteresis difference
        const coreSaturated = (0, FastMath_1.fastTanh)(hInst * 0.9) / 0.9;
        const hystDiff = (ch.otMagTotal - eddy) * 0.24;
        const hWeight = Math.sqrt(hInst * hInst + 1e-6);
        const otCore = (coreSaturated + hystDiff * (hWeight / (1.0 + hWeight))) * this.otScaleBack;
        // Reciprocal Faraday differentiation + OT DC blocker (transformer blocks DC!)
        const otDiff = this.otPostB0 * otCore + this.otPostB1 * ch.otFluxPostX1 - this.otPostA1 * ch.otFluxPostY1;
        ch.otFluxPostX1 = otCore;
        ch.otFluxPostY1 = otDiff;
        const dcOt = otDiff - ch.otDcPrevIn + this.osDcCoeff * ch.otDcPrevOut;
        ch.otDcPrevIn = otDiff;
        ch.otDcPrevOut = dcOt;
        return dcOt;
    }
    advanceParameterSmoothers() {
        const a = this.paramSmoothAlpha;
        this.smoothedGainDrive += a * (this.targetGainDrive - this.smoothedGainDrive);
        this.smoothedMasterDrive += a * (this.targetMasterDrive - this.smoothedMasterDrive);
        this.smoothedOutputGain += a * (this.targetOutputGain - this.smoothedOutputGain);
    }
    getAlignedDry(ch, dryIn) {
        const buf = ch.dryBuf;
        const w = ch.dryWriteIdx;
        buf[w] = dryIn;
        const r = (w - this.osLatencySamples) & DRY_RING_MASK;
        const delayed = buf[r];
        ch.dryWriteIdx = (w + 1) & DRY_RING_MASK;
        return delayed;
    }
    processAmpHeadChannel(ch, sampleIn) {
        // 1. Preamp 12AX7 linear shaping (coupling caps, tone, voicing)
        let pre = ch.preInputHpf.processSample(sampleIn * this.smoothedGainDrive);
        pre = ch.preV1VoiceShelf.processSample(pre);
        pre = ch.preInterstageCapHpf.processSample(pre);
        pre = ch.preToneLpf.processSample(pre);
        pre = ch.preGridCapHpf.processSample(pre);
        // 2. 2x / 4x Linear-Phase Oversampled Tubes (12AX7 V1A/V1B + EL95) & OT 257/2 B-H Core
        const mDrive = this.smoothedMasterDrive;
        let otOut;
        if (this.activeOsFactor === 2) {
            const s1 = this.osScratch1;
            ch.osStage1.upsample(pre, s1, 0);
            s1[0] = this.evalTubeAndTransformerSample(ch, s1[0], mDrive);
            s1[1] = this.evalTubeAndTransformerSample(ch, s1[1], mDrive);
            otOut = ch.osStage1.downsample(s1[0], s1[1]);
        }
        else {
            const s1 = this.osScratch1;
            const s2 = this.osScratch2;
            ch.osStage1.upsample(pre, s1, 0);
            ch.osStage2.upsampleBlock(s1, 2, s2);
            s2[0] = this.evalTubeAndTransformerSample(ch, s2[0], mDrive);
            s2[1] = this.evalTubeAndTransformerSample(ch, s2[1], mDrive);
            s2[2] = this.evalTubeAndTransformerSample(ch, s2[2], mDrive);
            s2[3] = this.evalTubeAndTransformerSample(ch, s2[3], mDrive);
            ch.osStage2.downsampleBlock(s2, 2, s1);
            otOut = ch.osStage1.downsample(s1[0], s1[1]);
        }
        // 3. OT 257/2 Load-Dependent Frequency Bounds & Reactive Speaker Impedance Coupling
        otOut = ch.otPrimaryHpf.processSample(otOut);
        otOut = ch.otLeakageLpf.processSample(otOut);
        if (!this.isLineOut) {
            otOut = ch.loadImpedanceResPeak.processSample(otOut);
            otOut = ch.loadVoiceCoilRise.processSample(otOut);
        }
        return otOut * this.loadTransferEfficiencyGain;
    }
    process(inL, inR, dryRef, wetOut) {
        this.advanceParameterSmoothers();
        dryRef.left = this.getAlignedDry(this.chL, inL);
        dryRef.right = this.getAlignedDry(this.chR, inR);
        // Preamp -> Power Amp -> OT 257/2 (always active, including in LINE output!)
        const otL = this.processAmpHeadChannel(this.chL, inL);
        const otR = this.processAmpHeadChannel(this.chR, inR);
        if (this.isLineOut) {
            // LINE output: NO Speaker, NO Cabinet, NO Microphone
            wetOut.left = Number.isFinite(otL) ? otL * this.smoothedOutputGain : inL;
            wetOut.right = Number.isFinite(otR) ? otR * this.smoothedOutputGain : inR;
            return;
        }
        // Reusable Speaker -> Cabinet -> Microphone chain
        const tmp = this.cabScratchOut;
        this.speaker.processStereo(otL, otR, tmp);
        this.cabinet.processStereo(tmp.left, tmp.right, tmp);
        this.microphone.processStereo(tmp.left, tmp.right, tmp);
        const outL = tmp.left * this.smoothedOutputGain;
        const outR = tmp.right * this.smoothedOutputGain;
        wetOut.left = Number.isFinite(outL) ? outL : inL;
        wetOut.right = Number.isFinite(outR) ? outR : inR;
    }
    processMonoBlended(sample, mix, dryMix) {
        this.advanceParameterSmoothers();
        const alignedDry = this.getAlignedDry(this.chL, sample);
        let wet = this.processAmpHeadChannel(this.chL, sample);
        if (!this.isLineOut) {
            wet = this.speaker.processMono(wet);
            wet = this.cabinet.processMono(wet);
            wet = this.microphone.processMono(wet);
        }
        wet *= this.smoothedOutputGain;
        const out = alignedDry * dryMix + wet * mix;
        return Number.isFinite(out) ? out : sample;
    }
}
exports.GelosoG257TubeAmpDsp = GelosoG257TubeAmpDsp;
