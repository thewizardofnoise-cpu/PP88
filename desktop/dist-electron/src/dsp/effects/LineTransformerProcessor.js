"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.LineTransformerDsp = exports.LINE_TRANSFORMER_LATENCIES = exports.OVERSAMPLING_FACTORS = exports.LINE_TRANSFORMER_VOICINGS = void 0;
const BiquadFilter_1 = require("../filters/BiquadFilter");
const FastMath_1 = require("../filters/FastMath");
const HalfBandFir_1 = require("../filters/HalfBandFir");
const TascamPreamp_1 = require("../preamps/TascamPreamp");
exports.LINE_TRANSFORMER_VOICINGS = [
    {
        index: 0,
        code: '108X',
        referenceHardware: 'UTC HA-108X',
        characterSummary: 'Cálido, grueso y rico en armónicos graves y medios-graves.',
        evidenceStatus: {
            nameAndRole: 'VERIFIED',
            linearNetwork: 'APPROXIMATION',
            nonlinearCore: 'APPROXIMATION',
        },
        hpfCutoffHz: 17,
        lowFreqHz: 115,
        lowGainDb: 0.9,
        lowQ: 0.68,
        midFreqHz: 3100,
        midGainDb: -0.35,
        midQ: 0.85,
        highFreqHz: 11000,
        highGainDb: -0.2,
        lpfCutoffHz: 24000,
        lpfQ: 0.65,
        boostInteractionDb: 0.45,
        boostInteractionFreqHz: 180,
        headroomScale: 0.92,
        subFluxWeight: 5.8,
        lowFluxWeight: 1.85,
        hfEddyWeight: 0.72,
        baseAsymBias: 0.22,
        morphAsymSpan: 0.68,
        jaReversibility: 0.36,
        jaPinning: 0.48,
        jaAlpha: 0.18,
        eddySlewHz: 16500,
    },
    {
        index: 1,
        code: '4001B',
        referenceHardware: 'Malotki E4-M 4001B',
        characterSummary: 'Alta fidelidad, ancho de banda extendido, dinámico y definido.',
        evidenceStatus: {
            nameAndRole: 'VERIFIED',
            linearNetwork: 'APPROXIMATION',
            nonlinearCore: 'APPROXIMATION',
        },
        hpfCutoffHz: 15,
        lowFreqHz: 85,
        lowGainDb: 0.2,
        lowQ: 0.65,
        midFreqHz: 2400,
        midGainDb: 0.15,
        midQ: 0.7,
        highFreqHz: 12500,
        highGainDb: 0.3,
        lpfCutoffHz: 32000,
        lpfQ: 0.7,
        boostInteractionDb: 0.2,
        boostInteractionFreqHz: 6000,
        headroomScale: 1.28,
        subFluxWeight: 3.8,
        lowFluxWeight: 1.35,
        hfEddyWeight: 0.56,
        baseAsymBias: 0.08,
        morphAsymSpan: 0.58,
        jaReversibility: 0.52,
        jaPinning: 0.28,
        jaAlpha: 0.1,
        eddySlewHz: 22000,
    },
    {
        index: 2,
        code: 'V178',
        referenceHardware: 'Haufe V178',
        characterSummary: 'Empuje en medios-graves y medios-agudos con notables armónicos impares (H3) al exigir.',
        evidenceStatus: {
            nameAndRole: 'VERIFIED',
            linearNetwork: 'APPROXIMATION',
            nonlinearCore: 'APPROXIMATION',
        },
        hpfCutoffHz: 26,
        lowFreqHz: 230,
        lowGainDb: 0.85,
        lowQ: 0.82,
        midFreqHz: 2750,
        midGainDb: 1.05,
        midQ: 0.9,
        highFreqHz: 10500,
        highGainDb: -0.25,
        lpfCutoffHz: 21500,
        lpfQ: 0.72,
        boostInteractionDb: 0.5,
        boostInteractionFreqHz: 2100,
        headroomScale: 0.98,
        subFluxWeight: 4.9,
        lowFluxWeight: 1.7,
        hfEddyWeight: 0.82,
        baseAsymBias: 0.05,
        morphAsymSpan: 0.54,
        jaReversibility: 0.3,
        jaPinning: 0.55,
        jaAlpha: 0.22,
        eddySlewHz: 15500,
    },
    {
        index: 3,
        code: '111C',
        referenceHardware: 'Western Electric 111C',
        characterSummary: 'Máximo headroom, transparencia de bus/master y densidad equilibrada al empujarse.',
        evidenceStatus: {
            nameAndRole: 'VERIFIED',
            linearNetwork: 'APPROXIMATION',
            nonlinearCore: 'APPROXIMATION',
        },
        hpfCutoffHz: 14,
        lowFreqHz: 68,
        lowGainDb: 0.35,
        lowQ: 0.62,
        midFreqHz: 1400,
        midGainDb: -0.1,
        midQ: 0.65,
        highFreqHz: 9500,
        highGainDb: 0.25,
        lpfCutoffHz: 29000,
        lpfQ: 0.68,
        boostInteractionDb: 0.25,
        boostInteractionFreqHz: 140,
        headroomScale: 1.58,
        subFluxWeight: 3.5,
        lowFluxWeight: 1.3,
        hfEddyWeight: 0.48,
        baseAsymBias: 0.1,
        morphAsymSpan: 0.55,
        jaReversibility: 0.48,
        jaPinning: 0.32,
        jaAlpha: 0.12,
        eddySlewHz: 21000,
    },
    {
        index: 4,
        code: '1166',
        referenceHardware: 'Marinair LO1166/A',
        characterSummary: 'Énfasis clásico en rango medio, textura densa de hierro británico y cohesión armónica.',
        evidenceStatus: {
            nameAndRole: 'VERIFIED',
            linearNetwork: 'APPROXIMATION',
            nonlinearCore: 'APPROXIMATION',
        },
        hpfCutoffHz: 32,
        lowFreqHz: 145,
        lowGainDb: 0.55,
        lowQ: 0.75,
        midFreqHz: 980,
        midGainDb: 1.1,
        midQ: 0.88,
        highFreqHz: 4600,
        highGainDb: 0.55,
        lpfCutoffHz: 19500,
        lpfQ: 0.74,
        boostInteractionDb: 0.55,
        boostInteractionFreqHz: 950,
        headroomScale: 0.84,
        subFluxWeight: 5.4,
        lowFluxWeight: 1.85,
        hfEddyWeight: 0.78,
        baseAsymBias: 0.18,
        morphAsymSpan: 0.66,
        jaReversibility: 0.34,
        jaPinning: 0.52,
        jaAlpha: 0.2,
        eddySlewHz: 14800,
    },
    {
        index: 5,
        code: 'O-12',
        referenceHardware: 'UTC O-12',
        characterSummary: 'Transformador compacto y agresivo; carácter marcado, pares prominentes y H3 incisivo.',
        evidenceStatus: {
            nameAndRole: 'VERIFIED',
            linearNetwork: 'APPROXIMATION',
            nonlinearCore: 'APPROXIMATION',
        },
        hpfCutoffHz: 44,
        lowFreqHz: 185,
        lowGainDb: 0.9,
        lowQ: 0.95,
        midFreqHz: 3600,
        midGainDb: 1.35,
        midQ: 1.05,
        highFreqHz: 11500,
        highGainDb: -0.65,
        lpfCutoffHz: 17500,
        lpfQ: 0.78,
        boostInteractionDb: 0.65,
        boostInteractionFreqHz: 3200,
        headroomScale: 0.68,
        subFluxWeight: 6.2,
        lowFluxWeight: 2.1,
        hfEddyWeight: 0.95,
        baseAsymBias: 0.34,
        morphAsymSpan: 0.72,
        jaReversibility: 0.28,
        jaPinning: 0.62,
        jaAlpha: 0.24,
        eddySlewHz: 13200,
    },
];
exports.OVERSAMPLING_FACTORS = [1, 2, 4, 8, 16, 32];
// Exact base-rate integer latencies per oversampling index (0..5 -> 1x..32x)
exports.LINE_TRANSFORMER_LATENCIES = [0, 25, 33, 35, 36, 37];
/**
 * Per-channel DSP state for LineTransformerDsp.
 * Zero dynamic heap allocations occur during processSample().
 */
class LineTransformerChannelState {
    // Pre-core linear transformer network (Stage A: low/mid body, Stage B: presence/leakage)
    preHpf;
    preLow;
    preMid;
    boostLoadFilter;
    postHigh;
    postLpf;
    dnaDispersion;
    // Oversampling cascade (up to 5 stages -> 32x)
    stages;
    osBuf = new Float64Array(64);
    // Magnetic flux pre-emphasis / exact reciprocal de-emphasis + Jiles-Atherton hysteresis state
    fluxPreX1 = 0;
    fluxPreY1 = 0;
    fluxPostX1 = 0;
    fluxPostY1 = 0;
    prevH = 0;
    magIrr = 0;
    magTotal = 0;
    eddyState = 0;
    // Optional base-rate DC blocker (4.5 Hz transparent 1st-order HPF)
    dcPrevIn = 0;
    dcPrevOut = 0;
    // Dry path alignment delay line (max latency 33 samples -> length 64)
    dryDelayBuf = new Float64Array(64);
    dryDelayIdx = 0;
    constructor(baseSampleRate) {
        this.preHpf = new BiquadFilter_1.BiquadFilter(baseSampleRate);
        this.preLow = new BiquadFilter_1.BiquadFilter(baseSampleRate);
        this.preMid = new BiquadFilter_1.BiquadFilter(baseSampleRate);
        this.boostLoadFilter = new BiquadFilter_1.BiquadFilter(baseSampleRate);
        this.postHigh = new BiquadFilter_1.BiquadFilter(baseSampleRate);
        this.postLpf = new BiquadFilter_1.BiquadFilter(baseSampleRate);
        this.dnaDispersion = new BiquadFilter_1.BiquadFilter(baseSampleRate);
        // Exact integer base-rate latencies per stage:
        // S1 (2x): d=25 -> 25 base samples (extra=0)
        // S2 (4x): d=13 at 2x rate + 3 at 2x rate = 16 at 2x rate -> 8 base samples
        // S3 (8x): d=7 at 4x rate + 1 at 4x rate = 8 at 4x rate -> 2 base samples
        // S4 (16x): d=7 at 8x rate + 1 at 8x rate = 8 at 8x rate -> 1 base sample
        // S5 (32x): d=7 at 16x rate + 9 at 16x rate = 16 at 16x rate -> 1 base sample
        this.stages = [
            new HalfBandFir_1.HalfBand2xStage(HalfBandFir_1.HB_COEFFS_S1_K12, 0, false),
            new HalfBandFir_1.HalfBand2xStage(HalfBandFir_1.HB_COEFFS_S2_K6, 3, false),
            new HalfBandFir_1.HalfBand2xStage(HalfBandFir_1.HB_COEFFS_S3_K3, 1, false),
            new HalfBandFir_1.HalfBand2xStage(HalfBandFir_1.HB_COEFFS_S3_K3, 1, false),
            new HalfBandFir_1.HalfBand2xStage(HalfBandFir_1.HB_COEFFS_S3_K3, 9, false),
        ];
    }
    reset() {
        this.preHpf.resetState();
        this.preLow.resetState();
        this.preMid.resetState();
        this.boostLoadFilter.resetState();
        this.postHigh.resetState();
        this.postLpf.resetState();
        this.dnaDispersion.resetState();
        for (let i = 0; i < 5; i++) {
            this.stages[i].reset();
        }
        this.osBuf.fill(0);
        this.fluxPreX1 = 0;
        this.fluxPreY1 = 0;
        this.fluxPostX1 = 0;
        this.fluxPostY1 = 0;
        this.prevH = 0;
        this.magIrr = 0;
        this.magTotal = 0;
        this.eddyState = 0;
        this.dcPrevIn = 0;
        this.dcPrevOut = 0;
        this.dryDelayBuf.fill(0);
        this.dryDelayIdx = 0;
    }
}
/**
 * Standalone, zero-allocation stereo/mono Line Transformer Saturation DSP processor.
 * Designed around hybrid linear transformer impedance networks, frequency-dependent
 * core flux saturation (flux ~ V / f), reduced Jiles-Atherton hysteresis memory,
 * and linear-phase polyphase half-band oversampling (1x to 32x) with exact integer PDC.
 */
class LineTransformerDsp {
    sampleRate;
    chL;
    chR;
    // Cached configuration scalars
    voicingIdx = 0;
    osIndex = 1; // 0..5 -> 1x..32x
    requestedOsIndex = 1;
    maxOsIndex = 5;
    osStagesCount = 1;
    osFactor = 2;
    latencySamples = exports.LINE_TRANSFORMER_LATENCIES[1];
    dnaEnabled = false;
    dcFilterEnabled = true;
    lastParams = {
        voicing: 0,
        crushDb: 6,
        crushX2: 0,
        boost: 0,
        strength: 5,
        morph: 0,
        dna: 0,
        oversampling: 1,
        dcFilter: 1,
        outGainDb: 0,
    };
    inputDrive = 1;
    crushGain = 1;
    outCompGain = 1;
    strengthCoupling = 1;
    effectiveAsym = 0;
    boostActive = false;
    // Oversampled Faraday flux pre/post reciprocal shelf + eddy coefficients
    preB0 = 1;
    preB1 = 0;
    preA1 = 0;
    postB0 = 1;
    postB1 = 0;
    postA1 = 0;
    alphaEddy = 0.5;
    oneMinusAlphaEddy = 0.5;
    dcCoeff = 0.999;
    // Current voicing constants cached for fast inner loop
    hfEddyWeight = 0.7;
    coreGDrive = 0.986;
    jaReversibility = 0.35;
    oneMinusJaReversibility = 0.65;
    jaPinning = 0.45;
    jaAlpha = 0.16;
    coreInvRef = 1.0 / (TascamPreamp_1.NOMINAL_0VU_INTERNAL * 2.8);
    coreDriveNorm = 1.0;
    scaleBack = TascamPreamp_1.NOMINAL_0VU_INTERNAL * 2.8;
    asymBiasShift = 0;
    tanhBiasShift = 0;
    bBias = 0;
    tanhBBias = 0;
    invSech2B = 1;
    invSech2BDivGDrive = 1;
    coreSubSteps = 1;
    // Scratch buffers for cascade processing (avoid allocations)
    stageScratch0 = new Float64Array(2);
    stageScratch1 = new Float64Array(4);
    stageScratch2 = new Float64Array(8);
    stageScratch3 = new Float64Array(16);
    stageScratch4 = new Float64Array(32);
    constructor(sampleRate) {
        this.sampleRate = sampleRate;
        this.chL = new LineTransformerChannelState(sampleRate);
        this.chR = new LineTransformerChannelState(sampleRate);
        this.dcCoeff = Math.exp((-2 * Math.PI * 4.5) / Math.max(8000, sampleRate));
        this.configure({
            voicing: 0,
            crushDb: 6,
            crushX2: 0,
            boost: 0,
            strength: 5,
            morph: 0,
            dna: 0,
            oversampling: 1,
            dcFilter: 1,
            outGainDb: 0,
        }, true);
    }
    getLatencySamples() {
        return this.latencySamples;
    }
    getEffectiveOversamplingFactor() {
        return this.osFactor;
    }
    setMaxOversamplingFactor(maxFactor) {
        const nextMaxIdx = maxFactor >= 32
            ? 5
            : maxFactor >= 16
                ? 4
                : maxFactor >= 8
                    ? 3
                    : maxFactor >= 4
                        ? 2
                        : maxFactor >= 2
                            ? 1
                            : 0;
        if (nextMaxIdx === this.maxOsIndex)
            return;
        this.maxOsIndex = nextMaxIdx;
        this.configure(this.lastParams, false);
    }
    reset() {
        this.chL.reset();
        this.chR.reset();
    }
    configure(p, immediate = false) {
        this.lastParams.voicing = p.voicing;
        this.lastParams.crushDb = p.crushDb;
        this.lastParams.crushX2 = p.crushX2;
        this.lastParams.boost = p.boost;
        this.lastParams.strength = p.strength;
        this.lastParams.morph = p.morph;
        this.lastParams.dna = p.dna;
        this.lastParams.oversampling = p.oversampling;
        this.lastParams.dcFilter = p.dcFilter;
        this.lastParams.outGainDb = p.outGainDb;
        const vIdx = Math.max(0, Math.min(5, Math.round(p.voicing)));
        const reqOsIdx = Math.max(0, Math.min(5, Math.round(p.oversampling)));
        this.requestedOsIndex = reqOsIdx;
        const osIdx = Math.min(this.maxOsIndex, reqOsIdx);
        const voicingChanged = vIdx !== this.voicingIdx;
        const osChanged = osIdx !== this.osIndex;
        this.voicingIdx = vIdx;
        this.osIndex = osIdx;
        this.osStagesCount = osIdx;
        this.osFactor = exports.OVERSAMPLING_FACTORS[osIdx];
        this.latencySamples = exports.LINE_TRANSFORMER_LATENCIES[osIdx];
        this.dnaEnabled = p.dna >= 0.5;
        this.dcFilterEnabled = p.dcFilter >= 0.5;
        this.boostActive = p.boost >= 0.5;
        const spec = exports.LINE_TRANSFORMER_VOICINGS[vIdx];
        // If oversampling changed, clear multi-rate ring buffers to avoid transient pops
        if (osChanged && !immediate) {
            for (let i = 0; i < 5; i++) {
                this.chL.stages[i].reset();
                this.chR.stages[i].reset();
            }
            this.chL.dryDelayBuf.fill(0);
            this.chR.dryDelayBuf.fill(0);
            this.chL.dryDelayIdx = 0;
            this.chR.dryDelayIdx = 0;
        }
        // ─── Drive, Boost, Strength & Auto-Gain Compensation ─────────────────────
        const crushDbClamped = Math.max(0, Math.min(24, p.crushDb));
        const effCrushDb = crushDbClamped * (p.crushX2 >= 0.5 ? 2.0 : 1.0);
        const crushGain = Math.pow(10, effCrushDb / 20);
        const boostGain = this.boostActive ? Math.SQRT2 : 1.0; // +3.01 dB input push
        const outTrimGain = Math.pow(10, Math.max(-12, Math.min(12, p.outGainDb)) / 20);
        // Strength: 5.0 = nominal reference (1.0).
        // < 5.0 widens clean headroom smoothly down to subtle coloration; > 5.0 pushes deeper.
        const strengthClamped = Math.max(0, Math.min(10, p.strength));
        const strengthNorm = strengthClamped <= 5.0
            ? Math.pow(strengthClamped / 5.0, 1.35) * 0.95 + 0.05 * (strengthClamped > 0 ? 1 : 0)
            : 1.0 + Math.pow((strengthClamped - 5.0) / 5.0, 1.15) * 1.45;
        this.strengthCoupling = strengthClamped <= 0.001 ? 0 : strengthNorm;
        this.crushGain = crushGain;
        this.inputDrive = crushGain * boostGain;
        // Auto-gain compensation calibrated around 0 VU (NOMINAL_0VU_INTERNAL = 0.1)
        // Keeps perceived loudness within ~±1 dB across Crush 0..24 dB while letting Boost (+3 dB)
        // behave as a true +3 dB input stage push.
        const a0 = 0.34;
        const crushComp = crushGain <= 1.0001
            ? 1.0
            : (a0 / Math.tanh(a0 * Math.pow(crushGain, 0.92))) * (1.0 / Math.pow(crushGain, 0.08));
        // Blend compensation cleanly if Strength is very low (where core doesn't compress yet)
        const activeCompressionBlend = Math.min(1.0, this.strengthCoupling * 0.85);
        const smallSignalInverse = 1.0 / crushGain;
        const effectiveCrushCompensation = smallSignalInverse + (crushComp - smallSignalInverse) * activeCompressionBlend;
        this.outCompGain = effectiveCrushCompensation * outTrimGain;
        // Morph tilts harmonic symmetry toward even harmonics (H2/H4)
        const morphClamped = Math.max(0, Math.min(1, p.morph));
        this.effectiveAsym = spec.baseAsymBias + morphClamped * spec.morphAsymSpan;
        // ─── Core & Hysteresis Parameters ───────────────────────────────────────
        const baseRef = TascamPreamp_1.NOMINAL_0VU_INTERNAL * 2.8 * spec.headroomScale;
        this.coreInvRef = 1.0 / baseRef;
        this.coreDriveNorm = this.coreInvRef * this.strengthCoupling;
        this.scaleBack = this.coreDriveNorm > 0 ? 1.0 / this.coreDriveNorm : baseRef;
        this.hfEddyWeight = spec.hfEddyWeight;
        this.coreGDrive = 0.65 + spec.hfEddyWeight * 0.48;
        this.jaReversibility = spec.jaReversibility;
        this.oneMinusJaReversibility = 1.0 - spec.jaReversibility;
        this.jaPinning = spec.jaPinning;
        this.jaAlpha = spec.jaAlpha;
        // Pre-cache static Morph / Bias hyperbolic constants outside sample loop
        this.asymBiasShift = this.effectiveAsym * 0.45;
        this.tanhBiasShift = Math.tanh(this.asymBiasShift);
        this.bBias = this.effectiveAsym * 0.62;
        this.tanhBBias = Math.tanh(this.bBias);
        const sech2B = 1.0 - this.tanhBBias * this.tanhBBias;
        this.invSech2B = 1.0 / Math.max(0.25, sech2B);
        this.invSech2BDivGDrive = this.invSech2B / this.coreGDrive;
        this.coreSubSteps = this.dnaEnabled && this.osFactor < 8 ? 2 : 1;
        // Sample-rate & oversampling-rate invariant Faraday flux pre/post reciprocal shelf:
        // H_pre(s) = (s + K * w0) / (s + w0), H_post(s) = 1 / H_pre(s)
        // Low frequencies hit core flux up to K_flux times harder while linear gain === 1.000 exactly!
        const coreRate = this.sampleRate * this.osFactor;
        const fluxK = 1.15 + spec.subFluxWeight * 0.32; // ~2.27x - 3.13x (+7.1 to +9.9 dB) low-freq flux rise
        const f0 = 48;
        const gPre = Math.tan((Math.PI * Math.min(coreRate * 0.25, f0)) / coreRate);
        const denomPre = 1.0 + gPre;
        const denomPost = 1.0 + fluxK * gPre;
        this.preB0 = (1.0 + fluxK * gPre) / denomPre;
        this.preB1 = (fluxK * gPre - 1.0) / denomPre;
        this.preA1 = (gPre - 1.0) / denomPre;
        this.postB0 = denomPre / denomPost;
        this.postB1 = (gPre - 1.0) / denomPost;
        this.postA1 = (fluxK * gPre - 1.0) / denomPost;
        const eddyHz = Math.min(coreRate * 0.42, spec.eddySlewHz * (this.dnaEnabled ? 1.15 : 1.0));
        this.alphaEddy = Math.exp((-2 * Math.PI * eddyHz) / coreRate);
        this.oneMinusAlphaEddy = 1.0 - this.alphaEddy;
        // ─── Linear Input/Output Transformer Filter Networks (base rate) ────────
        const nyquistSafe = this.sampleRate * 0.45;
        const imm = immediate || voicingChanged;
        const hpfHz = Math.min(nyquistSafe, spec.hpfCutoffHz);
        const lowHz = Math.min(nyquistSafe, spec.lowFreqHz);
        const midHz = Math.min(nyquistSafe, spec.midFreqHz);
        const highHz = Math.min(nyquistSafe, spec.highFreqHz);
        const lpfHz = Math.min(nyquistSafe, spec.lpfCutoffHz);
        const boostHz = Math.min(nyquistSafe, spec.boostInteractionFreqHz);
        const boostDb = this.boostActive ? spec.boostInteractionDb : 0;
        // DNA extends fine high-frequency transformer phase/presence contour
        const dnaPresenceDb = this.dnaEnabled ? 0.25 : 0;
        const dnaPresenceHz = Math.min(nyquistSafe, highHz * 0.85);
        this.configureChannelFilters(this.chL, hpfHz, lowHz, spec.lowGainDb, spec.lowQ, midHz, spec.midGainDb, spec.midQ, boostHz, boostDb, highHz, spec.highGainDb, lpfHz, spec.lpfQ, dnaPresenceHz, dnaPresenceDb, imm);
        this.configureChannelFilters(this.chR, hpfHz, lowHz, spec.lowGainDb, spec.lowQ, midHz, spec.midGainDb, spec.midQ, boostHz, boostDb, highHz, spec.highGainDb, lpfHz, spec.lpfQ, dnaPresenceHz, dnaPresenceDb, imm);
    }
    configureChannelFilters(ch, hpfHz, lowHz, lowDb, lowQ, midHz, midDb, midQ, boostHz, boostDb, highHz, highDb, lpfHz, lpfQ, dnaHz, dnaDb, immediate) {
        ch.preHpf.setParameters('highpass', hpfHz, 0.707, 0, immediate);
        ch.preLow.setParameters('peaking', lowHz, lowQ, lowDb, immediate);
        ch.preMid.setParameters('peaking', midHz, midQ, midDb, immediate);
        ch.boostLoadFilter.setParameters('peaking', boostHz, 0.85, boostDb, immediate);
        ch.postHigh.setParameters('highshelf', highHz, 0.707, highDb, immediate);
        ch.postLpf.setParameters('lowpass', lpfHz, lpfQ, 0, immediate);
        ch.dnaDispersion.setParameters('peaking', dnaHz, 0.75, dnaDb, immediate);
    }
    /**
     * Core magnetic saturation + reduced Jiles-Atherton hysteresis sample evaluator
     * executing at base rate (1x). Strictly bounded, monotonic in x, zero NaN/Inf.
     */
    evalCoreSample(ch, xDriven) {
        if (this.strengthCoupling <= 0) {
            return xDriven;
        }
        const xFlux = this.preB0 * xDriven + this.preB1 * ch.fluxPreX1 - this.preA1 * ch.fluxPreY1;
        ch.fluxPreX1 = xDriven;
        ch.fluxPreY1 = xFlux;
        const hInst = xFlux * this.coreDriveNorm;
        const c = this.jaReversibility;
        const oneMinusC = this.oneMinusJaReversibility;
        const kPin = this.jaPinning;
        const alpha = this.jaAlpha;
        const biasShift = this.asymBiasShift;
        const tanhBiasShift = this.tanhBiasShift;
        const prevH = ch.prevH;
        let mTotal = ch.magTotal;
        let mIrr = ch.magIrr;
        if (this.coreSubSteps === 1) {
            const dH = hInst - prevH;
            const mAn = (0, FastMath_1.fastTanh)(hInst + alpha * mTotal + biasShift) - tanhBiasShift;
            const absDH = dH >= 0 ? dH : -dH;
            const dMAn = mAn - mIrr;
            if (dH * dMAn > 0 && absDH > 1e-12) {
                const wIrr = (absDH / (kPin + absDH)) * 1.15;
                mIrr += dMAn * (wIrr < 1.0 ? wIrr : 1.0);
                if (mIrr > 1.25)
                    mIrr = 1.25;
                else if (mIrr < -1.25)
                    mIrr = -1.25;
            }
            mTotal = oneMinusC * mIrr + c * mAn;
        }
        else {
            const dHStep = (hInst - prevH) * 0.5;
            const absDH = dHStep >= 0 ? dHStep : -dHStep;
            const wIrr = absDH > 1e-12 ? Math.min(1.0, (absDH / (kPin + absDH)) * 1.15) : 0;
            let hCur = prevH;
            for (let s = 0; s < 2; s++) {
                hCur += dHStep;
                const mAn = (0, FastMath_1.fastTanh)(hCur + alpha * mTotal + biasShift) - tanhBiasShift;
                const dMAn = mAn - mIrr;
                if (dHStep * dMAn > 0 && wIrr > 0) {
                    mIrr += dMAn * wIrr;
                    if (mIrr > 1.25)
                        mIrr = 1.25;
                    else if (mIrr < -1.25)
                        mIrr = -1.25;
                }
                mTotal = oneMinusC * mIrr + c * mAn;
            }
        }
        ch.prevH = hInst;
        ch.magIrr = mIrr;
        ch.magTotal = mTotal;
        const eddy = this.alphaEddy * ch.eddyState + this.oneMinusAlphaEddy * mTotal;
        ch.eddyState = eddy;
        const shapedNorm = ((0, FastMath_1.fastTanh)(hInst * this.coreGDrive + this.bBias) - this.tanhBBias) *
            this.invSech2BDivGDrive;
        const hystDelta = (mTotal - eddy) * 0.14;
        const hAbsSmooth = Math.sqrt(hInst * hInst + 1e-6);
        const satFlux = (shapedNorm + hystDelta * (hAbsSmooth / (1 + hAbsSmooth))) * this.scaleBack;
        const out = this.postB0 * satFlux + this.postB1 * ch.fluxPostX1 - this.postA1 * ch.fluxPostY1;
        ch.fluxPostX1 = satFlux;
        ch.fluxPostY1 = out;
        return out;
    }
    /**
     * Block-hoisted register-local magnetic core loop for 2x..32x oversampled stages.
     * Loads all transformer/hysteresis constants and channel states once into CPU registers.
     */
    processCoreBlock(ch, buf, count) {
        const preB0 = this.preB0;
        const preB1 = this.preB1;
        const preA1 = this.preA1;
        const postB0 = this.postB0;
        const postB1 = this.postB1;
        const postA1 = this.postA1;
        const coreDriveNorm = this.coreDriveNorm;
        const scaleBack = this.scaleBack;
        const c = this.jaReversibility;
        const oneMinusC = this.oneMinusJaReversibility;
        const kPin = this.jaPinning;
        const alpha = this.jaAlpha;
        const biasShift = this.asymBiasShift;
        const tanhBiasShift = this.tanhBiasShift;
        const alphaEddy = this.alphaEddy;
        const oneMinusAlphaEddy = this.oneMinusAlphaEddy;
        const gDrive = this.coreGDrive;
        const bBias = this.bBias;
        const tanhBBias = this.tanhBBias;
        const invSech2BDivGDrive = this.invSech2BDivGDrive;
        let fluxPreX1 = ch.fluxPreX1;
        let fluxPreY1 = ch.fluxPreY1;
        let fluxPostX1 = ch.fluxPostX1;
        let fluxPostY1 = ch.fluxPostY1;
        let prevH = ch.prevH;
        let mIrr = ch.magIrr;
        let mTotal = ch.magTotal;
        let eddy = ch.eddyState;
        if (this.coreSubSteps === 1) {
            for (let i = 0; i < count; i++) {
                const xDriven = buf[i];
                const xFlux = preB0 * xDriven + preB1 * fluxPreX1 - preA1 * fluxPreY1;
                fluxPreX1 = xDriven;
                fluxPreY1 = xFlux;
                const hInst = xFlux * coreDriveNorm;
                const dH = hInst - prevH;
                const mAn = (0, FastMath_1.fastTanh)(hInst + alpha * mTotal + biasShift) - tanhBiasShift;
                const absDH = dH >= 0 ? dH : -dH;
                const dMAn = mAn - mIrr;
                if (dH * dMAn > 0 && absDH > 1e-12) {
                    const wIrr = (absDH / (kPin + absDH)) * 1.15;
                    mIrr += dMAn * (wIrr < 1.0 ? wIrr : 1.0);
                    if (mIrr > 1.25)
                        mIrr = 1.25;
                    else if (mIrr < -1.25)
                        mIrr = -1.25;
                }
                mTotal = oneMinusC * mIrr + c * mAn;
                prevH = hInst;
                eddy = alphaEddy * eddy + oneMinusAlphaEddy * mTotal;
                const shapedNorm = ((0, FastMath_1.fastTanh)(hInst * gDrive + bBias) - tanhBBias) * invSech2BDivGDrive;
                const hystDelta = (mTotal - eddy) * 0.14;
                const hAbsSmooth = Math.sqrt(hInst * hInst + 1e-6);
                const satFlux = (shapedNorm + hystDelta * (hAbsSmooth / (1.0 + hAbsSmooth))) * scaleBack;
                const out = postB0 * satFlux + postB1 * fluxPostX1 - postA1 * fluxPostY1;
                fluxPostX1 = satFlux;
                fluxPostY1 = out;
                buf[i] = out;
            }
        }
        else {
            for (let i = 0; i < count; i++) {
                const xDriven = buf[i];
                const xFlux = preB0 * xDriven + preB1 * fluxPreX1 - preA1 * fluxPreY1;
                fluxPreX1 = xDriven;
                fluxPreY1 = xFlux;
                const hInst = xFlux * coreDriveNorm;
                const dHStep = (hInst - prevH) * 0.5;
                const absDH = dHStep >= 0 ? dHStep : -dHStep;
                const wIrr = absDH > 1e-12 ? Math.min(1.0, (absDH / (kPin + absDH)) * 1.15) : 0;
                let hCur = prevH;
                for (let s = 0; s < 2; s++) {
                    hCur += dHStep;
                    const mAn = (0, FastMath_1.fastTanh)(hCur + alpha * mTotal + biasShift) - tanhBiasShift;
                    const dMAn = mAn - mIrr;
                    if (dHStep * dMAn > 0 && wIrr > 0) {
                        mIrr += dMAn * wIrr;
                        if (mIrr > 1.25)
                            mIrr = 1.25;
                        else if (mIrr < -1.25)
                            mIrr = -1.25;
                    }
                    mTotal = oneMinusC * mIrr + c * mAn;
                }
                prevH = hInst;
                eddy = alphaEddy * eddy + oneMinusAlphaEddy * mTotal;
                const shapedNorm = ((0, FastMath_1.fastTanh)(hInst * gDrive + bBias) - tanhBBias) * invSech2BDivGDrive;
                const hystDelta = (mTotal - eddy) * 0.14;
                const hAbsSmooth = Math.sqrt(hInst * hInst + 1e-6);
                const satFlux = (shapedNorm + hystDelta * (hAbsSmooth / (1.0 + hAbsSmooth))) * scaleBack;
                const out = postB0 * satFlux + postB1 * fluxPostX1 - postA1 * fluxPostY1;
                fluxPostX1 = satFlux;
                fluxPostY1 = out;
                buf[i] = out;
            }
        }
        ch.fluxPreX1 = fluxPreX1;
        ch.fluxPreY1 = fluxPreY1;
        ch.fluxPostX1 = fluxPostX1;
        ch.fluxPostY1 = fluxPostY1;
        ch.prevH = prevH;
        ch.magIrr = mIrr;
        ch.magTotal = mTotal;
        ch.eddyState = eddy;
    }
    processChannelSingle(ch, dryIn) {
        // Stage 0: Linear primary transformer network (pre-core)
        let x = ch.preHpf.processSample(dryIn);
        x = ch.preLow.processSample(x);
        x = ch.preMid.processSample(x);
        if (this.boostActive) {
            x = ch.boostLoadFilter.processSample(x);
        }
        // Apply input Crush & Boost drive into magnetic core
        const driven = x * this.inputDrive;
        // Stage 1: Polyphase linear-phase oversampling cascade around magnetic core
        let coreOut;
        const stagesCount = this.osStagesCount;
        const coreActive = this.strengthCoupling > 0;
        if (stagesCount === 0) {
            coreOut = coreActive ? this.evalCoreSample(ch, driven) : driven;
        }
        else if (stagesCount === 1) {
            // 2x fast path
            const s0 = this.stageScratch0;
            ch.stages[0].upsample(driven, s0, 0);
            if (coreActive)
                this.processCoreBlock(ch, s0, 2);
            coreOut = ch.stages[0].downsample(s0[0], s0[1]);
        }
        else if (stagesCount === 2) {
            // 4x
            const s0 = this.stageScratch0;
            const s1 = this.stageScratch1;
            ch.stages[0].upsample(driven, s0, 0);
            ch.stages[1].upsampleBlock(s0, 2, s1);
            if (coreActive)
                this.processCoreBlock(ch, s1, 4);
            ch.stages[1].downsampleBlock(s1, 2, s0);
            coreOut = ch.stages[0].downsample(s0[0], s0[1]);
        }
        else if (stagesCount === 3) {
            // 8x
            const s0 = this.stageScratch0;
            const s1 = this.stageScratch1;
            const s2 = this.stageScratch2;
            ch.stages[0].upsample(driven, s0, 0);
            ch.stages[1].upsampleBlock(s0, 2, s1);
            ch.stages[2].upsampleBlock(s1, 4, s2);
            if (coreActive)
                this.processCoreBlock(ch, s2, 8);
            ch.stages[2].downsampleBlock(s2, 4, s1);
            ch.stages[1].downsampleBlock(s1, 2, s0);
            coreOut = ch.stages[0].downsample(s0[0], s0[1]);
        }
        else if (stagesCount === 4) {
            // 16x
            const s0 = this.stageScratch0;
            const s1 = this.stageScratch1;
            const s2 = this.stageScratch2;
            const s3 = this.stageScratch3;
            ch.stages[0].upsample(driven, s0, 0);
            ch.stages[1].upsampleBlock(s0, 2, s1);
            ch.stages[2].upsampleBlock(s1, 4, s2);
            ch.stages[3].upsampleBlock(s2, 8, s3);
            if (coreActive)
                this.processCoreBlock(ch, s3, 16);
            ch.stages[3].downsampleBlock(s3, 8, s2);
            ch.stages[2].downsampleBlock(s2, 4, s1);
            ch.stages[1].downsampleBlock(s1, 2, s0);
            coreOut = ch.stages[0].downsample(s0[0], s0[1]);
        }
        else {
            // 32x
            const s0 = this.stageScratch0;
            const s1 = this.stageScratch1;
            const s2 = this.stageScratch2;
            const s3 = this.stageScratch3;
            const s4 = this.stageScratch4;
            ch.stages[0].upsample(driven, s0, 0);
            ch.stages[1].upsampleBlock(s0, 2, s1);
            ch.stages[2].upsampleBlock(s1, 4, s2);
            ch.stages[3].upsampleBlock(s2, 8, s3);
            ch.stages[4].upsampleBlock(s3, 16, s4);
            if (coreActive)
                this.processCoreBlock(ch, s4, 32);
            ch.stages[4].downsampleBlock(s4, 16, s3);
            ch.stages[3].downsampleBlock(s3, 8, s2);
            ch.stages[2].downsampleBlock(s2, 4, s1);
            ch.stages[1].downsampleBlock(s1, 2, s0);
            coreOut = ch.stages[0].downsample(s0[0], s0[1]);
        }
        // Stage 2: Auto-gain compensation + Out Gain + secondary transformer linear network
        let y = coreOut * this.outCompGain;
        y = ch.postHigh.processSample(y);
        y = ch.postLpf.processSample(y);
        if (this.dnaEnabled) {
            y = ch.dnaDispersion.processSample(y);
        }
        // Stage 3: Optional transparent 4.5 Hz DC filter
        if (this.dcFilterEnabled) {
            const dcOut = y - ch.dcPrevIn + this.dcCoeff * ch.dcPrevOut;
            ch.dcPrevIn = y;
            ch.dcPrevOut = dcOut;
            y = dcOut;
        }
        return Number.isFinite(y) ? y : dryIn;
    }
    getAlignedDry(ch, dryIn) {
        const lat = this.latencySamples;
        if (lat <= 0)
            return dryIn;
        const buf = ch.dryDelayBuf;
        const len = buf.length; // 32
        const wIdx = ch.dryDelayIdx;
        buf[wIdx] = dryIn;
        let rIdx = wIdx - lat;
        if (rIdx < 0)
            rIdx += len;
        const delayed = buf[rIdx];
        ch.dryDelayIdx = wIdx + 1 >= len ? 0 : wIdx + 1;
        return delayed;
    }
    /**
     * Stereo processing matching UniversalDspProcessorInstance's dryRef PDC contract.
     */
    process(inL, inR, dryRef, wetOut) {
        dryRef.left = this.getAlignedDry(this.chL, inL);
        dryRef.right = this.getAlignedDry(this.chR, inR);
        wetOut.left = this.processChannelSingle(this.chL, inL);
        wetOut.right = this.processChannelSingle(this.chR, inR);
    }
    /**
     * Native single-channel mono processing with latency-aligned dry/wet mix.
     * Executes only channel L (half CPU of stereo) for mono channel inserts.
     */
    processMonoBlended(sample, mix, dryMix) {
        const alignedDry = this.getAlignedDry(this.chL, sample);
        const wet = this.processChannelSingle(this.chL, sample);
        const out = alignedDry * dryMix + wet * mix;
        return Number.isFinite(out) ? out : sample;
    }
}
exports.LineTransformerDsp = LineTransformerDsp;
