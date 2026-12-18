"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TremoloVibratoDsp = exports.OpticalPhaserDsp = exports.AnalogFlangerDsp = exports.VintageFuzzDsp = exports.AnalogDistortionDsp = exports.TubeOverdriveDsp = exports.SvfFilterDsp = exports.Console3BandEqDsp = void 0;
const AudioStandard_1 = require("../../audio/AudioStandard");
const BiquadFilter_1 = require("../filters/BiquadFilter");
const TascamPreamp_1 = require("../preamps/TascamPreamp");
function dbToLinear(db) {
    return Math.pow(10, db / 20);
}
class Console3BandEqDsp {
    lowL;
    lowR;
    midL;
    midR;
    highL;
    highR;
    constructor(sampleRate) {
        this.lowL = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.lowR = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.midL = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.midR = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.highL = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.highR = new BiquadFilter_1.BiquadFilter(sampleRate);
    }
    configure(params, immediate) {
        this.lowL.setParameters('lowshelf', params.lowFreqHz, 0.707, params.lowGainDb, immediate);
        this.lowR.setParameters('lowshelf', params.lowFreqHz, 0.707, params.lowGainDb, immediate);
        this.midL.setParameters('peaking', params.midFreqHz, params.midQ, params.midGainDb, immediate);
        this.midR.setParameters('peaking', params.midFreqHz, params.midQ, params.midGainDb, immediate);
        this.highL.setParameters('highshelf', params.highFreqHz, 0.707, params.highGainDb, immediate);
        this.highR.setParameters('highshelf', params.highFreqHz, 0.707, params.highGainDb, immediate);
    }
    reset() {
        this.lowL.resetState();
        this.lowR.resetState();
        this.midL.resetState();
        this.midR.resetState();
        this.highL.resetState();
        this.highR.resetState();
    }
    process(inL, inR, out) {
        out.left = this.highL.processSample(this.midL.processSample(this.lowL.processSample(inL)));
        out.right = this.highR.processSample(this.midR.processSample(this.lowR.processSample(inR)));
    }
    processStereoBlock(bufL, bufR, count, offset = 0) {
        if (count <= 0)
            return;
        this.lowL.processBlockInPlace(bufL, count, offset);
        this.midL.processBlockInPlace(bufL, count, offset);
        this.highL.processBlockInPlace(bufL, count, offset);
        this.lowR.processBlockInPlace(bufR, count, offset);
        this.midR.processBlockInPlace(bufR, count, offset);
        this.highR.processBlockInPlace(bufR, count, offset);
    }
    processMonoBlock(buf, count, offset = 0) {
        if (count <= 0)
            return;
        this.lowL.processBlockInPlace(buf, count, offset);
        this.midL.processBlockInPlace(buf, count, offset);
        this.highL.processBlockInPlace(buf, count, offset);
    }
}
exports.Console3BandEqDsp = Console3BandEqDsp;
/**
 * Zero-delay-feedback TPT State Variable Filter (LP / BP / HP).
 */
class SvfFilterDsp {
    sampleRate;
    smoothAlpha;
    ic1eqL = 0;
    ic2eqL = 0;
    ic1eqR = 0;
    ic2eqR = 0;
    lastMode = NaN;
    smoothedCutoffHz = 2200;
    smoothedResonance = 1.2;
    smoothedDrive = 1.0;
    lastCutoffHz = NaN;
    lastResonance = NaN;
    lastDrive = NaN;
    cachedK = 1 / 1.2;
    cachedA1 = 1;
    cachedA2 = 0;
    cachedA3 = 0;
    cachedDrv = 1;
    cachedModeRound = 0;
    constructor(sampleRate) {
        this.sampleRate = sampleRate;
        this.smoothAlpha = (0, AudioStandard_1.scaleExpAlphaFrom48k)(0.015, sampleRate);
    }
    reset() {
        this.ic1eqL = 0;
        this.ic2eqL = 0;
        this.ic1eqR = 0;
        this.ic2eqR = 0;
        this.lastCutoffHz = NaN;
        this.lastResonance = NaN;
        this.lastDrive = NaN;
    }
    process(inL, inR, mode, cutoffHz, resonance, drive, out) {
        const targetFc = Math.max(30, Math.min(this.sampleRate * 0.42, cutoffHz));
        const targetQ = Math.max(0.5, Math.min(10, resonance));
        const targetDrv = Math.max(0.5, Math.min(4, drive));
        if (Number.isNaN(this.lastCutoffHz)) {
            this.smoothedCutoffHz = targetFc;
            this.smoothedResonance = targetQ;
            this.smoothedDrive = targetDrv;
        }
        else {
            const df = targetFc - this.smoothedCutoffHz;
            this.smoothedCutoffHz = Math.abs(df) < 1e-4 ? targetFc : this.smoothedCutoffHz + df * this.smoothAlpha;
            const dq = targetQ - this.smoothedResonance;
            this.smoothedResonance = Math.abs(dq) < 1e-5 ? targetQ : this.smoothedResonance + dq * this.smoothAlpha;
            const dd = targetDrv - this.smoothedDrive;
            this.smoothedDrive = Math.abs(dd) < 1e-5 ? targetDrv : this.smoothedDrive + dd * this.smoothAlpha;
        }
        if (mode !== this.lastMode ||
            this.smoothedCutoffHz !== this.lastCutoffHz ||
            this.smoothedResonance !== this.lastResonance ||
            this.smoothedDrive !== this.lastDrive) {
            this.lastMode = mode;
            this.lastCutoffHz = this.smoothedCutoffHz;
            this.lastResonance = this.smoothedResonance;
            this.lastDrive = this.smoothedDrive;
            const g = Math.tan((Math.PI * this.smoothedCutoffHz) / this.sampleRate);
            const k = 1 / this.smoothedResonance;
            const a1 = 1 / (1 + g * (g + k));
            this.cachedK = k;
            this.cachedA1 = a1;
            this.cachedA2 = g * a1;
            this.cachedA3 = g * this.cachedA2;
            this.cachedDrv = this.smoothedDrive;
            this.cachedModeRound = Math.round(mode);
        }
        const ref = TascamPreamp_1.NOMINAL_0VU_INTERNAL * 2.5;
        const drv = this.cachedDrv;
        const a1 = this.cachedA1;
        const a2 = this.cachedA2;
        const a3 = this.cachedA3;
        const k = this.cachedK;
        const m = this.cachedModeRound;
        // Left
        const drivenL = drv > 1.01 ? ref * Math.tanh((inL * drv) / ref) : inL;
        const v3L = drivenL - this.ic2eqL;
        const v1L = a1 * this.ic1eqL + a2 * v3L;
        const v2L = this.ic2eqL + a2 * this.ic1eqL + a3 * v3L;
        this.ic1eqL = 2 * v1L - this.ic1eqL;
        this.ic2eqL = 2 * v2L - this.ic2eqL;
        out.left = m === 1 ? v1L : m === 2 ? drivenL - k * v1L - v2L : v2L;
        // Right
        const drivenR = drv > 1.01 ? ref * Math.tanh((inR * drv) / ref) : inR;
        const v3R = drivenR - this.ic2eqR;
        const v1R = a1 * this.ic1eqR + a2 * v3R;
        const v2R = this.ic2eqR + a2 * this.ic1eqR + a3 * v3R;
        this.ic1eqR = 2 * v1R - this.ic1eqR;
        this.ic2eqR = 2 * v2R - this.ic2eqR;
        out.right = m === 1 ? v1R : m === 2 ? drivenR - k * v1R - v2R : v2R;
    }
}
exports.SvfFilterDsp = SvfFilterDsp;
class TubeOverdriveDsp {
    toneL;
    toneR;
    dcPrevInL = 0;
    dcPrevOutL = 0;
    dcPrevInR = 0;
    dcPrevOutR = 0;
    lastDrive = NaN;
    lastWarmth = NaN;
    lastOutputDb = NaN;
    cachedScale = 1;
    cachedBias = 0.08;
    cachedTanhBias = 0;
    dcPole;
    constructor(sampleRate) {
        this.dcPole = (0, AudioStandard_1.scaleExpPoleFrom48k)(0.996, sampleRate);
        this.toneL = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.toneR = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.toneL.setParameters('lowpass', 3800, 0.707, 0, true);
        this.toneR.setParameters('lowpass', 3800, 0.707, 0, true);
    }
    configure(toneHz, immediate) {
        this.toneL.setParameters('lowpass', toneHz, 0.707, 0, immediate);
        this.toneR.setParameters('lowpass', toneHz, 0.707, 0, immediate);
    }
    reset() {
        this.toneL.resetState();
        this.toneR.resetState();
        this.dcPrevInL = 0;
        this.dcPrevOutL = 0;
        this.dcPrevInR = 0;
        this.dcPrevOutR = 0;
    }
    process(inL, inR, drive, warmth, outputDb, out) {
        const ref = TascamPreamp_1.NOMINAL_0VU_INTERNAL * 1.6;
        if (drive !== this.lastDrive || warmth !== this.lastWarmth || outputDb !== this.lastOutputDb) {
            this.lastDrive = drive;
            this.lastWarmth = warmth;
            this.lastOutputDb = outputDb;
            const outTrim = dbToLinear(outputDb);
            const compScale = 1 / Math.max(1, Math.pow(drive, 0.55));
            this.cachedScale = ref * compScale * outTrim;
            this.cachedBias = 0.08 + warmth * 0.24;
            this.cachedTanhBias = Math.tanh(this.cachedBias);
        }
        const bias = this.cachedBias;
        const tanhBias = this.cachedTanhBias;
        const scale = this.cachedScale;
        const invRefDrive = drive / ref;
        const nL = inL * invRefDrive + bias;
        const posL = nL >= 0 ? Math.tanh(nL * 1.15) : Math.tanh(nL * 0.85);
        const sL = (posL - tanhBias) * scale;
        const dcL = sL - this.dcPrevInL + this.dcPole * this.dcPrevOutL;
        this.dcPrevInL = sL;
        this.dcPrevOutL = dcL;
        const nR = inR * invRefDrive + bias;
        const posR = nR >= 0 ? Math.tanh(nR * 1.15) : Math.tanh(nR * 0.85);
        const sR = (posR - tanhBias) * scale;
        const dcR = sR - this.dcPrevInR + this.dcPole * this.dcPrevOutR;
        this.dcPrevInR = sR;
        this.dcPrevOutR = dcR;
        out.left = this.toneL.processSample(dcL);
        out.right = this.toneR.processSample(dcR);
    }
}
exports.TubeOverdriveDsp = TubeOverdriveDsp;
class AnalogDistortionDsp {
    toneL;
    toneR;
    lastDrive = NaN;
    lastOutputDb = NaN;
    cachedScale = 1;
    constructor(sampleRate) {
        this.toneL = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.toneR = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.toneL.setParameters('lowpass', 3200, 0.707, 0, true);
        this.toneR.setParameters('lowpass', 3200, 0.707, 0, true);
    }
    configure(toneHz, immediate) {
        this.toneL.setParameters('lowpass', toneHz, 0.707, 0, immediate);
        this.toneR.setParameters('lowpass', toneHz, 0.707, 0, immediate);
    }
    reset() {
        this.toneL.resetState();
        this.toneR.resetState();
    }
    process(inL, inR, drive, outputDb, out) {
        const ref = TascamPreamp_1.NOMINAL_0VU_INTERNAL * 1.4;
        if (drive !== this.lastDrive || outputDb !== this.lastOutputDb) {
            this.lastDrive = drive;
            this.lastOutputDb = outputDb;
            const outGain = dbToLinear(outputDb) / Math.max(1, Math.pow(drive, 0.62));
            this.cachedScale = (2 / Math.PI) * ref * outGain;
        }
        const scale = this.cachedScale;
        const k = (drive / ref) * 1.6;
        out.left = this.toneL.processSample(Math.atan(inL * k) * scale);
        out.right = this.toneR.processSample(Math.atan(inR * k) * scale);
    }
}
exports.AnalogDistortionDsp = AnalogDistortionDsp;
class VintageFuzzDsp {
    toneL;
    toneR;
    dcPrevInL = 0;
    dcPrevOutL = 0;
    dcPrevInR = 0;
    dcPrevOutR = 0;
    lastFuzz = NaN;
    lastBias = NaN;
    lastOutputDb = NaN;
    cachedScale = 1;
    cachedDeadZone = 0;
    cachedBiasTerm = 0;
    cachedTanhBias = 0;
    dcPole;
    constructor(sampleRate) {
        this.dcPole = (0, AudioStandard_1.scaleExpPoleFrom48k)(0.996, sampleRate);
        this.toneL = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.toneR = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.toneL.setParameters('lowpass', 2600, 0.75, 0, true);
        this.toneR.setParameters('lowpass', 2600, 0.75, 0, true);
    }
    configure(toneHz, immediate) {
        this.toneL.setParameters('lowpass', toneHz, 0.75, 0, immediate);
        this.toneR.setParameters('lowpass', toneHz, 0.75, 0, immediate);
    }
    reset() {
        this.toneL.resetState();
        this.toneR.resetState();
        this.dcPrevInL = 0;
        this.dcPrevOutL = 0;
        this.dcPrevInR = 0;
        this.dcPrevOutR = 0;
    }
    process(inL, inR, fuzz, bias, outputDb, out) {
        const ref = TascamPreamp_1.NOMINAL_0VU_INTERNAL * 1.1;
        if (fuzz !== this.lastFuzz || bias !== this.lastBias || outputDb !== this.lastOutputDb) {
            this.lastFuzz = fuzz;
            this.lastBias = bias;
            this.lastOutputDb = outputDb;
            const trim = dbToLinear(outputDb) / Math.max(1, Math.pow(fuzz, 0.7));
            this.cachedScale = ref * trim;
            this.cachedDeadZone = Math.abs(bias) * 0.14;
            this.cachedBiasTerm = bias * 0.65;
            this.cachedTanhBias = Math.tanh(this.cachedBiasTerm);
        }
        const invRefFuzz = fuzz / ref;
        const deadZone = this.cachedDeadZone;
        const biasTerm = this.cachedBiasTerm;
        const tanhBias = this.cachedTanhBias;
        const scale = this.cachedScale;
        const nL = inL * invRefFuzz;
        const gatedL = Math.abs(nL) < deadZone ? 0 : nL - Math.sign(nL) * deadZone;
        const gL = (Math.tanh(gatedL * 1.9 + biasTerm) - tanhBias) * scale;
        const dcL = gL - this.dcPrevInL + this.dcPole * this.dcPrevOutL;
        this.dcPrevInL = gL;
        this.dcPrevOutL = dcL;
        const nR = inR * invRefFuzz;
        const gatedR = Math.abs(nR) < deadZone ? 0 : nR - Math.sign(nR) * deadZone;
        const gR = (Math.tanh(gatedR * 1.9 + biasTerm) - tanhBias) * scale;
        const dcR = gR - this.dcPrevInR + this.dcPole * this.dcPrevOutR;
        this.dcPrevInR = gR;
        this.dcPrevOutR = dcR;
        out.left = this.toneL.processSample(dcL);
        out.right = this.toneR.processSample(dcR);
    }
}
exports.VintageFuzzDsp = VintageFuzzDsp;
class AnalogFlangerDsp {
    sampleRate;
    bufL;
    bufR;
    writeIdx = 0;
    phase = 0;
    fbL = 0;
    fbR = 0;
    constructor(sampleRate) {
        this.sampleRate = sampleRate;
        const maxLen = Math.ceil(sampleRate * 0.03) + 16;
        this.bufL = new Float32Array(maxLen);
        this.bufR = new Float32Array(maxLen);
    }
    reset() {
        this.bufL.fill(0);
        this.bufR.fill(0);
        this.writeIdx = 0;
        this.phase = 0;
        this.fbL = 0;
        this.fbR = 0;
    }
    readDelay(buf, d, len) {
        let rp = this.writeIdx - d;
        while (rp < 0)
            rp += len;
        const floorRp = Math.floor(rp);
        const i0 = floorRp % len;
        const i1 = (i0 + 1) % len;
        const frac = rp - floorRp;
        return buf[i0] + (buf[i1] - buf[i0]) * frac;
    }
    process(inL, inR, rateHz, depthMs, feedback, manualMs, out) {
        const len = this.bufL.length;
        const fb = Math.max(-0.85, Math.min(0.85, feedback));
        const rail = TascamPreamp_1.NOMINAL_0VU_INTERNAL * 3.0;
        this.bufL[this.writeIdx] = rail * Math.tanh((inL + this.fbL * fb) / rail);
        this.bufR[this.writeIdx] = rail * Math.tanh((inR + this.fbR * fb) / rail);
        this.phase += (2 * Math.PI * rateHz) / this.sampleRate;
        if (this.phase > 2 * Math.PI)
            this.phase -= 2 * Math.PI;
        const baseSamp = (manualMs / 1000) * this.sampleRate;
        const modSamp = (depthMs / 1000) * this.sampleRate;
        const dL = Math.max(1, Math.min(len - 4, baseSamp + modSamp * (0.5 + 0.5 * Math.sin(this.phase))));
        const dR = Math.max(1, Math.min(len - 4, baseSamp + modSamp * (0.5 + 0.5 * Math.sin(this.phase + Math.PI * 0.5))));
        const delL = this.readDelay(this.bufL, dL, len);
        const delR = this.readDelay(this.bufR, dR, len);
        this.fbL = delL;
        this.fbR = delR;
        this.writeIdx = (this.writeIdx + 1) % len;
        out.left = (inL + delL) * 0.72;
        out.right = (inR + delR) * 0.72;
    }
    processMono(sample, rateHz, depthMs, feedback, manualMs) {
        const len = this.bufL.length;
        const fb = Math.max(-0.85, Math.min(0.85, feedback));
        const rail = TascamPreamp_1.NOMINAL_0VU_INTERNAL * 3.0;
        this.bufL[this.writeIdx] = rail * Math.tanh((sample + this.fbL * fb) / rail);
        this.phase += (2 * Math.PI * rateHz) / this.sampleRate;
        if (this.phase > 2 * Math.PI)
            this.phase -= 2 * Math.PI;
        const baseSamp = (manualMs / 1000) * this.sampleRate;
        const modSamp = (depthMs / 1000) * this.sampleRate;
        const dL = Math.max(1, Math.min(len - 4, baseSamp + modSamp * (0.5 + 0.5 * Math.sin(this.phase))));
        const delL = this.readDelay(this.bufL, dL, len);
        this.fbL = delL;
        this.writeIdx = (this.writeIdx + 1) % len;
        return (sample + delL) * 0.72;
    }
}
exports.AnalogFlangerDsp = AnalogFlangerDsp;
class OpticalPhaserDsp {
    sampleRate;
    zL = new Float64Array(4);
    zR = new Float64Array(4);
    phase = 0;
    fbL = 0;
    fbR = 0;
    constructor(sampleRate) {
        this.sampleRate = sampleRate;
    }
    lastDepth = NaN;
    cachedLogSweepRatio = Math.log(2.2);
    reset() {
        this.zL.fill(0);
        this.zR.fill(0);
        this.phase = 0;
        this.fbL = 0;
        this.fbR = 0;
    }
    getLogSweepRatio(depth) {
        const d = Math.max(0.05, depth);
        if (d !== this.lastDepth) {
            this.lastDepth = d;
            this.cachedLogSweepRatio = Math.log(1 + d * 2.4);
        }
        return this.cachedLogSweepRatio;
    }
    runChannel(x, lfo, z, prevFb, centerHz, logSweepRatio, clampedFb) {
        const freq = Math.max(80, Math.min(this.sampleRate * 0.35, centerHz * Math.exp((lfo - 0.5) * logSweepRatio)));
        const w = (Math.PI * freq) / this.sampleRate;
        const a = (1 - w) / (1 + w);
        let y = x + prevFb * clampedFb;
        for (let s = 0; s < 4; s++) {
            const next = -a * y + z[s];
            z[s] = y + a * next;
            y = next;
        }
        return y;
    }
    process(inL, inR, rateHz, depth, centerHz, feedback, out) {
        this.phase += (2 * Math.PI * rateHz) / this.sampleRate;
        if (this.phase > 2 * Math.PI)
            this.phase -= 2 * Math.PI;
        const lfoL = 0.5 + 0.5 * Math.sin(this.phase);
        const lfoR = 0.5 + 0.5 * Math.sin(this.phase + Math.PI * 0.45);
        const logSweepRatio = this.getLogSweepRatio(depth);
        const clampedFb = Math.max(-0.75, Math.min(0.75, feedback));
        const yL = this.runChannel(inL, lfoL, this.zL, this.fbL, centerHz, logSweepRatio, clampedFb);
        const yR = this.runChannel(inR, lfoR, this.zR, this.fbR, centerHz, logSweepRatio, clampedFb);
        this.fbL = yL;
        this.fbR = yR;
        out.left = (inL + yL) * 0.65;
        out.right = (inR + yR) * 0.65;
    }
    processMono(sample, rateHz, depth, centerHz, feedback) {
        this.phase += (2 * Math.PI * rateHz) / this.sampleRate;
        if (this.phase > 2 * Math.PI)
            this.phase -= 2 * Math.PI;
        const lfo = 0.5 + 0.5 * Math.sin(this.phase);
        const logSweepRatio = this.getLogSweepRatio(depth);
        const clampedFb = Math.max(-0.75, Math.min(0.75, feedback));
        const yL = this.runChannel(sample, lfo, this.zL, this.fbL, centerHz, logSweepRatio, clampedFb);
        this.fbL = yL;
        return (sample + yL) * 0.65;
    }
}
exports.OpticalPhaserDsp = OpticalPhaserDsp;
class TremoloVibratoDsp {
    sampleRate;
    bufL;
    bufR;
    writeIdx = 0;
    phase = 0;
    constructor(sampleRate) {
        this.sampleRate = sampleRate;
        const len = Math.ceil(sampleRate * 0.025) + 16;
        this.bufL = new Float32Array(len);
        this.bufR = new Float32Array(len);
    }
    reset() {
        this.bufL.fill(0);
        this.bufR.fill(0);
        this.writeIdx = 0;
        this.phase = 0;
    }
    readDelay(buf, delaySamp, len) {
        let rp = this.writeIdx - delaySamp;
        while (rp < 0)
            rp += len;
        const floorRp = Math.floor(rp);
        const i0 = floorRp % len;
        const i1 = (i0 + 1) % len;
        const f = rp - floorRp;
        return buf[i0] + (buf[i1] - buf[i0]) * f;
    }
    process(inL, inR, rateHz, tremDepth, vibDepthMs, stereoPhaseDeg, out) {
        const len = this.bufL.length;
        this.bufL[this.writeIdx] = inL;
        this.bufR[this.writeIdx] = inR;
        this.phase += (2 * Math.PI * rateHz) / this.sampleRate;
        if (this.phase > 2 * Math.PI)
            this.phase -= 2 * Math.PI;
        const phaseOffset = (stereoPhaseDeg * Math.PI) / 180;
        const lfoL = Math.sin(this.phase);
        const lfoR = Math.sin(this.phase + phaseOffset);
        const baseDelay = 0.005 * this.sampleRate;
        const vibSamp = (vibDepthMs / 1000) * this.sampleRate;
        const vibL = vibDepthMs > 0.02 ? this.readDelay(this.bufL, Math.max(1, baseDelay + vibSamp * lfoL), len) : inL;
        const vibR = vibDepthMs > 0.02 ? this.readDelay(this.bufR, Math.max(1, baseDelay + vibSamp * lfoR), len) : inR;
        this.writeIdx = (this.writeIdx + 1) % len;
        const clampedTrem = Math.max(0, Math.min(1, tremDepth));
        const gainL = 1 - clampedTrem * (0.5 - 0.5 * lfoL);
        const gainR = 1 - clampedTrem * (0.5 - 0.5 * lfoR);
        out.left = vibL * gainL;
        out.right = vibR * gainR;
    }
    processMono(sample, rateHz, tremDepth, vibDepthMs) {
        const len = this.bufL.length;
        this.bufL[this.writeIdx] = sample;
        this.phase += (2 * Math.PI * rateHz) / this.sampleRate;
        if (this.phase > 2 * Math.PI)
            this.phase -= 2 * Math.PI;
        const lfo = Math.sin(this.phase);
        const baseDelay = 0.005 * this.sampleRate;
        const vibSamp = (vibDepthMs / 1000) * this.sampleRate;
        const vibL = vibDepthMs > 0.02
            ? this.readDelay(this.bufL, Math.max(1, baseDelay + vibSamp * lfo), len)
            : sample;
        this.writeIdx = (this.writeIdx + 1) % len;
        const clampedTrem = Math.max(0, Math.min(1, tremDepth));
        const gainL = 1 - clampedTrem * (0.5 - 0.5 * lfo);
        return vibL * gainL;
    }
}
exports.TremoloVibratoDsp = TremoloVibratoDsp;
