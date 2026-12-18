"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.HendrixUniVibeDsp = exports.BossPn2TremoloPanDsp = exports.BossVb2VibratoDsp = exports.BossPh3PhaserDsp = exports.BossBf3FlangerDsp = exports.EhxSmallCloneDsp = exports.BossCh1SuperChorusDsp = void 0;
const AudioStandard_1 = require("../../audio/AudioStandard");
const BiquadFilter_1 = require("../filters/BiquadFilter");
function readDelayLinear(buf, writeIdx, delaySamples, len) {
    let rp = writeIdx - delaySamples;
    while (rp < 0)
        rp += len;
    const f = Math.floor(rp);
    const i0 = f % len;
    const i1 = (i0 + 1) % len;
    const frac = rp - f;
    return buf[i0] + (buf[i1] - buf[i0]) * frac;
}
/**
 * 1. BOSS CH-1 Super Chorus (Stereo-only) — Clean stereo BBD chorus with wet HPF + EQ.
 */
class BossCh1SuperChorusDsp {
    sampleRate;
    bufL;
    bufR;
    hpfL;
    hpfR;
    eqL;
    eqR;
    writeIdx = 0;
    phase = 0;
    lastEq = -1;
    constructor(sampleRate) {
        this.sampleRate = sampleRate;
        const maxSamp = Math.ceil(sampleRate * 0.04) + 16;
        this.bufL = new Float32Array(maxSamp);
        this.bufR = new Float32Array(maxSamp);
        this.hpfL = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.hpfR = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.eqL = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.eqR = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.hpfL.setParameters('highpass', 160, 0.707, 0, true);
        this.hpfR.setParameters('highpass', 160, 0.707, 0, true);
        this.configure(0.6, true);
    }
    configure(eqNorm, immediate = false) {
        const eq = Math.max(0, Math.min(1, eqNorm));
        if (!immediate && Math.abs(eq - this.lastEq) < 0.005)
            return;
        this.lastEq = eq;
        const hz = 2200 + eq * 7800;
        this.eqL.setParameters('lowpass', hz, 0.707, 0, immediate);
        this.eqR.setParameters('lowpass', hz, 0.707, 0, immediate);
    }
    reset() {
        this.bufL.fill(0);
        this.bufR.fill(0);
        this.hpfL.resetState();
        this.hpfR.resetState();
        this.eqL.resetState();
        this.eqR.resetState();
        this.writeIdx = 0;
        this.phase = 0;
    }
    process(inL, inR, rateHz, depthMs, out) {
        const len = this.bufL.length;
        this.bufL[this.writeIdx] = this.hpfL.processSample(inL);
        this.bufR[this.writeIdx] = this.hpfR.processSample(inR);
        this.phase += (2 * Math.PI * rateHz) / this.sampleRate;
        if (this.phase > 2 * Math.PI)
            this.phase -= 2 * Math.PI;
        const baseSamp = (5.5 / 1000) * this.sampleRate;
        const depthSamp = (depthMs / 1000) * this.sampleRate;
        const dL = baseSamp + depthSamp * (0.5 + 0.5 * Math.sin(this.phase));
        const dR = baseSamp + depthSamp * (0.5 - 0.5 * Math.sin(this.phase));
        out.left = this.eqL.processSample(readDelayLinear(this.bufL, this.writeIdx, dL, len));
        out.right = this.eqR.processSample(readDelayLinear(this.bufR, this.writeIdx, dR, len));
        this.writeIdx = (this.writeIdx + 1) % len;
    }
}
exports.BossCh1SuperChorusDsp = BossCh1SuperChorusDsp;
/**
 * 2. EHX Small Clone (1979) — Deep, lush MN3007 analog BBD chorus with Depth switch.
 */
class EhxSmallCloneDsp {
    sampleRate;
    bufL;
    bufR;
    toneL;
    toneR;
    writeIdx = 0;
    phase = 0;
    constructor(sampleRate) {
        this.sampleRate = sampleRate;
        const maxSamp = Math.ceil(sampleRate * 0.05) + 16;
        this.bufL = new Float32Array(maxSamp);
        this.bufR = new Float32Array(maxSamp);
        this.toneL = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.toneR = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.toneL.setParameters('lowpass', 5200, 0.707, 0, true);
        this.toneR.setParameters('lowpass', 5200, 0.707, 0, true);
    }
    reset() {
        this.bufL.fill(0);
        this.bufR.fill(0);
        this.toneL.resetState();
        this.toneR.resetState();
        this.writeIdx = 0;
        this.phase = 0;
    }
    processMono(sample, rateHz, deepSwitch) {
        const len = this.bufL.length;
        this.bufL[this.writeIdx] = sample;
        this.phase += (2 * Math.PI * rateHz) / this.sampleRate;
        if (this.phase > 2 * Math.PI)
            this.phase -= 2 * Math.PI;
        const baseMs = deepSwitch >= 0.5 ? 10.5 : 7.5;
        const depthMs = deepSwitch >= 0.5 ? 6.5 : 3.2;
        const tri = 2 * Math.abs(this.phase / Math.PI - 1) - 1; // [-1, 1] triangle-like analog LFO
        const d = ((baseMs + depthMs * (0.5 + 0.5 * tri)) / 1000) * this.sampleRate;
        const wet = this.toneL.processSample(readDelayLinear(this.bufL, this.writeIdx, d, len));
        this.writeIdx = (this.writeIdx + 1) % len;
        return wet;
    }
    process(inL, inR, rateHz, deepSwitch, out) {
        const len = this.bufL.length;
        this.bufL[this.writeIdx] = inL;
        this.bufR[this.writeIdx] = inR;
        this.phase += (2 * Math.PI * rateHz) / this.sampleRate;
        if (this.phase > 2 * Math.PI)
            this.phase -= 2 * Math.PI;
        const baseMs = deepSwitch >= 0.5 ? 10.5 : 7.5;
        const depthMs = deepSwitch >= 0.5 ? 6.5 : 3.2;
        const tri = 2 * Math.abs(this.phase / Math.PI - 1) - 1;
        const d = ((baseMs + depthMs * (0.5 + 0.5 * tri)) / 1000) * this.sampleRate;
        out.left = this.toneL.processSample(readDelayLinear(this.bufL, this.writeIdx, d, len));
        out.right = this.toneR.processSample(readDelayLinear(this.bufR, this.writeIdx, d, len));
        this.writeIdx = (this.writeIdx + 1) % len;
    }
}
exports.EhxSmallCloneDsp = EhxSmallCloneDsp;
/**
 * 3. BOSS BF-3 Flanger — Standard, Ultra, Gate/Pan & Momentary flanging modes.
 */
class BossBf3FlangerDsp {
    sampleRate;
    bufL;
    bufR;
    writeIdx = 0;
    lfoPhase = 0;
    fbL = 0;
    fbR = 0;
    constructor(sampleRate) {
        this.sampleRate = sampleRate;
        const maxLen = Math.ceil(sampleRate * 0.035) + 16;
        this.bufL = new Float32Array(maxLen);
        this.bufR = new Float32Array(maxLen);
    }
    reset() {
        this.bufL.fill(0);
        this.bufR.fill(0);
        this.writeIdx = 0;
        this.lfoPhase = 0;
        this.fbL = 0;
        this.fbR = 0;
    }
    processMono(sample, mode, rateHz, depthMs, resonance, manualMs) {
        const len = this.bufL.length;
        this.lfoPhase += (2 * Math.PI * rateHz) / this.sampleRate;
        if (this.lfoPhase > 2 * Math.PI)
            this.lfoPhase -= 2 * Math.PI;
        const isUltra = Math.round(mode) === 1;
        const isGate = Math.round(mode) === 2;
        const sweepScale = isUltra ? 1.55 : 1.0;
        const lfo = 0.5 + 0.5 * Math.sin(this.lfoPhase);
        const gateGain = isGate ? (Math.sin(this.lfoPhase * 2) >= 0 ? 1.0 : 0.25) : 1.0;
        const dSamp = Math.max(2, ((manualMs + depthMs * sweepScale * lfo) / 1000) * this.sampleRate);
        const fb = Math.max(-0.88, Math.min(0.88, resonance));
        this.bufL[this.writeIdx] = Math.tanh(sample + this.fbL * fb);
        const delayed = readDelayLinear(this.bufL, this.writeIdx, dSamp, len);
        this.fbL = delayed;
        this.writeIdx = (this.writeIdx + 1) % len;
        return delayed * gateGain;
    }
    process(inL, inR, mode, rateHz, depthMs, resonance, manualMs, out) {
        const len = this.bufL.length;
        this.lfoPhase += (2 * Math.PI * rateHz) / this.sampleRate;
        if (this.lfoPhase > 2 * Math.PI)
            this.lfoPhase -= 2 * Math.PI;
        const m = Math.round(mode);
        const isUltra = m === 1;
        const isGatePan = m === 2;
        const sweepScale = isUltra ? 1.55 : 1.0;
        const lfoL = 0.5 + 0.5 * Math.sin(this.lfoPhase);
        const lfoR = 0.5 + 0.5 * Math.sin(this.lfoPhase + (isUltra || isGatePan ? Math.PI : Math.PI * 0.5));
        const dL = Math.max(2, ((manualMs + depthMs * sweepScale * lfoL) / 1000) * this.sampleRate);
        const dR = Math.max(2, ((manualMs + depthMs * sweepScale * lfoR) / 1000) * this.sampleRate);
        const fb = Math.max(-0.88, Math.min(0.88, resonance));
        this.bufL[this.writeIdx] = Math.tanh(inL + this.fbL * fb);
        this.bufR[this.writeIdx] = Math.tanh(inR + this.fbR * fb);
        const delL = readDelayLinear(this.bufL, this.writeIdx, dL, len);
        const delR = readDelayLinear(this.bufR, this.writeIdx, dR, len);
        this.fbL = delL;
        this.fbR = delR;
        this.writeIdx = (this.writeIdx + 1) % len;
        if (isGatePan) {
            const panGate = Math.sin(this.lfoPhase * 2) >= 0;
            out.left = delL * (panGate ? 1.0 : 0.2);
            out.right = delR * (panGate ? 0.2 : 1.0);
        }
        else {
            out.left = delL;
            out.right = delR;
        }
    }
}
exports.BossBf3FlangerDsp = BossBf3FlangerDsp;
/**
 * 4. BOSS PH-3 Phase Shifter — 4/8/10/12-stage + Rise/Fall/Step digital phaser.
 */
class BossPh3PhaserDsp {
    sampleRate;
    static MAX_STAGES = 12;
    apL = new Float64Array(BossPh3PhaserDsp.MAX_STAGES);
    apR = new Float64Array(BossPh3PhaserDsp.MAX_STAGES);
    lfoPhase = 0;
    fbL = 0;
    fbR = 0;
    constructor(sampleRate) {
        this.sampleRate = sampleRate;
    }
    reset() {
        this.apL.fill(0);
        this.apR.fill(0);
        this.lfoPhase = 0;
        this.fbL = 0;
        this.fbR = 0;
    }
    lfoValue(phase, mode) {
        const norm = phase / (2 * Math.PI);
        const m = Math.round(mode);
        if (m === 4)
            return norm; // Rise
        if (m === 5)
            return 1 - norm; // Fall
        if (m === 6)
            return Math.floor(norm * 8) / 7; // Step
        return 0.5 + 0.5 * Math.sin(phase);
    }
    activeStages(mode) {
        const m = Math.round(mode);
        if (m === 0)
            return 4;
        if (m === 1)
            return 8;
        if (m === 2)
            return 10;
        return 12; // 12-stage & Rise/Fall/Step
    }
    processMono(sample, mode, rateHz, depth, res) {
        this.lfoPhase += (2 * Math.PI * rateHz) / this.sampleRate;
        if (this.lfoPhase > 2 * Math.PI)
            this.lfoPhase -= 2 * Math.PI;
        const stages = this.activeStages(mode);
        const mod = this.lfoValue(this.lfoPhase, mode);
        const hz = 220 * Math.pow(12, mod * Math.max(0.1, depth));
        const tanW = Math.tan(Math.PI * Math.min(this.sampleRate * 0.42, hz) / this.sampleRate);
        const a = (1 - tanW) / (1 + tanW);
        let y = Math.tanh(sample + this.fbL * Math.max(-0.85, Math.min(0.85, res)));
        for (let s = 0; s < stages; s++) {
            const prev = this.apL[s];
            const next = a * y + prev;
            this.apL[s] = y - a * next;
            y = next;
        }
        this.fbL = y;
        return y;
    }
    process(inL, inR, mode, rateHz, depth, res, out) {
        this.lfoPhase += (2 * Math.PI * rateHz) / this.sampleRate;
        if (this.lfoPhase > 2 * Math.PI)
            this.lfoPhase -= 2 * Math.PI;
        const stages = this.activeStages(mode);
        const modL = this.lfoValue(this.lfoPhase, mode);
        const phaseR = (this.lfoPhase + Math.PI * 0.5) % (2 * Math.PI);
        const modR = this.lfoValue(phaseR, mode);
        const hzL = 220 * Math.pow(12, modL * Math.max(0.1, depth));
        const hzR = 220 * Math.pow(12, modR * Math.max(0.1, depth));
        const tL = Math.tan(Math.PI * Math.min(this.sampleRate * 0.42, hzL) / this.sampleRate);
        const tR = Math.tan(Math.PI * Math.min(this.sampleRate * 0.42, hzR) / this.sampleRate);
        const aL = (1 - tL) / (1 + tL);
        const aR = (1 - tR) / (1 + tR);
        const fbClamp = Math.max(-0.85, Math.min(0.85, res));
        let yL = Math.tanh(inL + this.fbL * fbClamp);
        let yR = Math.tanh(inR + this.fbR * fbClamp);
        for (let s = 0; s < stages; s++) {
            const pL = this.apL[s];
            const nL = aL * yL + pL;
            this.apL[s] = yL - aL * nL;
            yL = nL;
            const pR = this.apR[s];
            const nR = aR * yR + pR;
            this.apR[s] = yR - aR * nR;
            yR = nR;
        }
        this.fbL = yL;
        this.fbR = yR;
        out.left = yL;
        out.right = yR;
    }
}
exports.BossPh3PhaserDsp = BossPh3PhaserDsp;
/**
 * 5. BOSS VB-2 (1982) — True BBD pitch vibrato with Rise Time envelope.
 */
class BossVb2VibratoDsp {
    sampleRate;
    bufL;
    bufR;
    writeIdx = 0;
    phase = 0;
    sigEnv = 0;
    riseGain = 0;
    envAlpha;
    constructor(sampleRate) {
        this.sampleRate = sampleRate;
        this.envAlpha = (0, AudioStandard_1.scaleExpAlphaFrom48k)(0.01, sampleRate);
        const maxLen = Math.ceil(sampleRate * 0.03) + 16;
        this.bufL = new Float32Array(maxLen);
        this.bufR = new Float32Array(maxLen);
    }
    reset() {
        this.bufL.fill(0);
        this.bufR.fill(0);
        this.writeIdx = 0;
        this.phase = 0;
        this.sigEnv = 0;
        this.riseGain = 0;
    }
    updateRise(level, riseTimeSec) {
        this.sigEnv += (level - this.sigEnv) * this.envAlpha;
        const active = this.sigEnv > 0.002;
        if (riseTimeSec <= 0.02) {
            this.riseGain = 1;
        }
        else {
            const coeff = 1 / Math.max(1, riseTimeSec * this.sampleRate);
            if (active) {
                this.riseGain = Math.min(1, this.riseGain + coeff);
            }
            else {
                this.riseGain = Math.max(0, this.riseGain - coeff * 4);
            }
        }
        return this.riseGain;
    }
    processMono(sample, rateHz, depthMs, riseSec) {
        const len = this.bufL.length;
        this.bufL[this.writeIdx] = sample;
        this.phase += (2 * Math.PI * rateHz) / this.sampleRate;
        if (this.phase > 2 * Math.PI)
            this.phase -= 2 * Math.PI;
        const rise = this.updateRise(Math.abs(sample), riseSec);
        const centerSamp = (3.5 / 1000) * this.sampleRate;
        const modSamp = ((depthMs * rise) / 1000) * this.sampleRate * Math.sin(this.phase);
        const wet = readDelayLinear(this.bufL, this.writeIdx, Math.max(1, centerSamp + modSamp), len);
        this.writeIdx = (this.writeIdx + 1) % len;
        return wet;
    }
    process(inL, inR, rateHz, depthMs, riseSec, out) {
        const len = this.bufL.length;
        this.bufL[this.writeIdx] = inL;
        this.bufR[this.writeIdx] = inR;
        this.phase += (2 * Math.PI * rateHz) / this.sampleRate;
        if (this.phase > 2 * Math.PI)
            this.phase -= 2 * Math.PI;
        const rise = this.updateRise(Math.max(Math.abs(inL), Math.abs(inR)), riseSec);
        const centerSamp = (3.5 / 1000) * this.sampleRate;
        const modSamp = ((depthMs * rise) / 1000) * this.sampleRate * Math.sin(this.phase);
        const d = Math.max(1, centerSamp + modSamp);
        out.left = readDelayLinear(this.bufL, this.writeIdx, d, len);
        out.right = readDelayLinear(this.bufR, this.writeIdx, d, len);
        this.writeIdx = (this.writeIdx + 1) % len;
    }
}
exports.BossVb2VibratoDsp = BossVb2VibratoDsp;
/**
 * 6. BOSS PN-2 (1990) (Stereo-only) — Stereo Tremolo & Auto-Pan (Triangle/Square).
 */
class BossPn2TremoloPanDsp {
    sampleRate;
    phase = 0;
    constructor(sampleRate) {
        this.sampleRate = sampleRate;
    }
    reset() {
        this.phase = 0;
    }
    process(inL, inR, mode, rateHz, depth, out) {
        this.phase += (2 * Math.PI * rateHz) / this.sampleRate;
        if (this.phase > 2 * Math.PI)
            this.phase -= 2 * Math.PI;
        const m = Math.round(mode);
        const isSquare = m === 1 || m === 3;
        const isPan = m === 0 || m === 1;
        const norm = this.phase / (2 * Math.PI);
        const waveL = isSquare ? (norm < 0.5 ? 1 : 0) : 0.5 + 0.5 * Math.sin(this.phase);
        const waveR = isPan
            ? isSquare
                ? norm < 0.5
                    ? 0
                    : 1
                : 0.5 - 0.5 * Math.sin(this.phase)
            : waveL;
        const d = Math.max(0, Math.min(1, depth));
        out.left = inL * (1 - d + d * waveL);
        out.right = inR * (1 - d + d * waveR);
    }
}
exports.BossPn2TremoloPanDsp = BossPn2TremoloPanDsp;
/**
 * 7. Uni-Vibe Estilo Hendrix — 4 staggered optical photocell phase stages + Chorus/Vibrato switch.
 */
class HendrixUniVibeDsp {
    sampleRate;
    static BASE_FREQ_0 = 180;
    static BASE_FREQ_1 = 390;
    static BASE_FREQ_2 = 820;
    static BASE_FREQ_3 = 1750;
    apL = new Float64Array(4);
    apR = new Float64Array(4);
    piOverSr;
    maxFreqHz;
    lfoPhase = 0;
    constructor(sampleRate) {
        this.sampleRate = sampleRate;
        this.piOverSr = Math.PI / sampleRate;
        this.maxFreqHz = sampleRate * 0.42;
    }
    reset() {
        this.apL.fill(0);
        this.apR.fill(0);
        this.lfoPhase = 0;
    }
    stepStagesWithCoeffs(sample, apState, a0, a1, a2, a3) {
        let y = sample;
        let prev = apState[0];
        let next = a0 * y + prev;
        apState[0] = y - a0 * next;
        y = next;
        prev = apState[1];
        next = a1 * y + prev;
        apState[1] = y - a1 * next;
        y = next;
        prev = apState[2];
        next = a2 * y + prev;
        apState[2] = y - a2 * next;
        y = next;
        prev = apState[3];
        next = a3 * y + prev;
        apState[3] = y - a3 * next;
        return next;
    }
    computeAllpassCoeff(baseFreq, modScale) {
        const hz = baseFreq * modScale;
        const clampedHz = hz < this.maxFreqHz ? hz : this.maxFreqHz;
        const t = Math.tan(this.piOverSr * clampedHz);
        return (1 - t) / (1 + t);
    }
    processMono(sample, mode, speedHz, intensity) {
        this.lfoPhase += 2 * this.piOverSr * speedHz;
        if (this.lfoPhase > 2 * Math.PI)
            this.lfoPhase -= 2 * Math.PI;
        const lfoNorm = 0.5 + 0.5 * Math.sin(this.lfoPhase);
        const ldr = Math.pow(lfoNorm, 1.55) * Math.max(0.05, intensity);
        const modScale = 0.55 + 4.8 * ldr;
        const a0 = this.computeAllpassCoeff(HendrixUniVibeDsp.BASE_FREQ_0, modScale);
        const a1 = this.computeAllpassCoeff(HendrixUniVibeDsp.BASE_FREQ_1, modScale);
        const a2 = this.computeAllpassCoeff(HendrixUniVibeDsp.BASE_FREQ_2, modScale);
        const a3 = this.computeAllpassCoeff(HendrixUniVibeDsp.BASE_FREQ_3, modScale);
        const phased = this.stepStagesWithCoeffs(sample, this.apL, a0, a1, a2, a3);
        // Chorus mode = 50% dry + 50% phased throb; Vibrato mode = 100% phased pitch-warble
        return mode >= 0.5 ? phased : 0.5 * (sample + phased);
    }
    process(inL, inR, mode, speedHz, intensity, out) {
        this.lfoPhase += 2 * this.piOverSr * speedHz;
        if (this.lfoPhase > 2 * Math.PI)
            this.lfoPhase -= 2 * Math.PI;
        const lfoNorm = 0.5 + 0.5 * Math.sin(this.lfoPhase);
        const ldr = Math.pow(lfoNorm, 1.55) * Math.max(0.05, intensity);
        const modScale = 0.55 + 4.8 * ldr;
        const a0 = this.computeAllpassCoeff(HendrixUniVibeDsp.BASE_FREQ_0, modScale);
        const a1 = this.computeAllpassCoeff(HendrixUniVibeDsp.BASE_FREQ_1, modScale);
        const a2 = this.computeAllpassCoeff(HendrixUniVibeDsp.BASE_FREQ_2, modScale);
        const a3 = this.computeAllpassCoeff(HendrixUniVibeDsp.BASE_FREQ_3, modScale);
        const pL = this.stepStagesWithCoeffs(inL, this.apL, a0, a1, a2, a3);
        const pR = this.stepStagesWithCoeffs(inR, this.apR, a0, a1, a2, a3);
        if (mode >= 0.5) {
            out.left = pL;
            out.right = pR;
        }
        else {
            out.left = 0.5 * (inL + pL);
            out.right = 0.5 * (inR + pR);
        }
    }
}
exports.HendrixUniVibeDsp = HendrixUniVibeDsp;
