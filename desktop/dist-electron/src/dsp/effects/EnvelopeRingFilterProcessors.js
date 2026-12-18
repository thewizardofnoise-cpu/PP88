"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MoogMf102RingModDsp = exports.DodFx13GonkulatorDsp = exports.LovetoneMeatballDsp = exports.BossFt2Dsp = exports.DodFx25Dsp = void 0;
const AudioStandard_1 = require("../../audio/AudioStandard");
const TascamPreamp_1 = require("../preamps/TascamPreamp");
/**
 * Shared zero-GC Zavalishin TPT SVF core for dynamic envelope filters.
 */
class TptSvfChannel {
    ic1eq = 0;
    ic2eq = 0;
    reset() {
        this.ic1eq = 0;
        this.ic2eq = 0;
    }
    /** mode: 0 = Lowpass, 1 = Bandpass, 2 = Highpass */
    process(x, sampleRate, cutoffHz, q, mode) {
        const fc = Math.max(30, Math.min(sampleRate * 0.42, cutoffHz));
        const g = Math.tan((Math.PI * fc) / sampleRate);
        const k = 1 / Math.max(0.5, q);
        const a1 = 1 / (1 + g * (g + k));
        const a2 = g * a1;
        const a3 = g * a2;
        const v3 = x - this.ic2eq;
        const v1 = a1 * this.ic1eq + a2 * v3;
        const v2 = this.ic2eq + a2 * this.ic1eq + a3 * v3;
        this.ic1eq = 2 * v1 - this.ic1eq;
        this.ic2eq = 2 * v2 - this.ic2eq;
        const m = Math.round(mode);
        if (m === 1)
            return v1; // Bandpass
        if (m === 2)
            return x - k * v1 - v2; // Highpass
        return v2; // Lowpass
    }
}
/**
 * 1. DOD FX25 Envelope Filter (80s) — Classic responsive envelope-controlled resonant filter.
 */
class DodFx25Dsp {
    sampleRate;
    svfL = new TptSvfChannel();
    svfR = new TptSvfChannel();
    envL = 0;
    envR = 0;
    envAtkCoeff;
    envRelCoeff;
    constructor(sampleRate) {
        this.sampleRate = sampleRate;
        this.envAtkCoeff = (0, AudioStandard_1.scaleExpAlphaFrom48k)(0.045, sampleRate);
        this.envRelCoeff = (0, AudioStandard_1.scaleExpAlphaFrom48k)(0.0025, sampleRate);
    }
    reset() {
        this.svfL.reset();
        this.svfR.reset();
        this.envL = 0;
        this.envR = 0;
    }
    step(s, svf, isLeft, sensitivity, range) {
        const lvl = Math.abs(s) / TascamPreamp_1.NOMINAL_0VU_INTERNAL;
        const prev = isLeft ? this.envL : this.envR;
        const coeff = lvl > prev ? this.envAtkCoeff : this.envRelCoeff;
        const env = prev + (lvl - prev) * coeff;
        if (isLeft)
            this.envL = env;
        else
            this.envR = env;
        const baseHz = 180 + (1 - range) * 260;
        const sweepHz = Math.min(5800, baseHz + env * sensitivity * (1200 + range * 4200));
        const bp = svf.process(s, this.sampleRate, sweepHz, 2.8, 1);
        return 0.35 * s + 1.15 * bp;
    }
    processMono(sample, sensitivity, range) {
        return this.step(sample, this.svfL, true, sensitivity, range);
    }
    process(inL, inR, sensitivity, range, out) {
        out.left = this.step(inL, this.svfL, true, sensitivity, range);
        out.right = this.step(inR, this.svfR, false, sensitivity, range);
    }
}
exports.DodFx25Dsp = DodFx25Dsp;
/**
 * 2. BOSS FT-2 Dynamic Filter (1986) — Up / Down / Manual dynamic filter.
 */
class BossFt2Dsp {
    sampleRate;
    svfL = new TptSvfChannel();
    svfR = new TptSvfChannel();
    envL = 0;
    envR = 0;
    envAtkCoeff;
    envRelCoeff;
    constructor(sampleRate) {
        this.sampleRate = sampleRate;
        this.envAtkCoeff = (0, AudioStandard_1.scaleExpAlphaFrom48k)(0.05, sampleRate);
        this.envRelCoeff = (0, AudioStandard_1.scaleExpAlphaFrom48k)(0.0022, sampleRate);
    }
    reset() {
        this.svfL.reset();
        this.svfR.reset();
        this.envL = 0;
        this.envR = 0;
    }
    step(s, svf, isLeft, mode, cutoffHz, sens, q) {
        const lvl = Math.abs(s) / TascamPreamp_1.NOMINAL_0VU_INTERNAL;
        const prev = isLeft ? this.envL : this.envR;
        const coeff = lvl > prev ? this.envAtkCoeff : this.envRelCoeff;
        const env = prev + (lvl - prev) * coeff;
        if (isLeft)
            this.envL = env;
        else
            this.envR = env;
        const m = Math.round(mode); // 0=Up, 1=Down, 2=Manual
        let targetHz = cutoffHz;
        if (m === 0) {
            targetHz = cutoffHz * Math.pow(2, Math.min(4.2, env * sens * 3.8));
        }
        else if (m === 1) {
            targetHz = cutoffHz * Math.pow(2, -Math.min(3.5, env * sens * 3.2));
        }
        return svf.process(s, this.sampleRate, Math.max(60, Math.min(8500, targetHz)), q, 0);
    }
    processMono(sample, mode, cutoffHz, sens, q) {
        return this.step(sample, this.svfL, true, mode, cutoffHz, sens, q);
    }
    process(inL, inR, mode, cutoffHz, sens, q, out) {
        out.left = this.step(inL, this.svfL, true, mode, cutoffHz, sens, q);
        out.right = this.step(inR, this.svfR, false, mode, cutoffHz, sens, q);
    }
}
exports.BossFt2Dsp = BossFt2Dsp;
/**
 * 3. Lovetone Meatball (1995) — Experimental envelope + LFO resonant multimode filter.
 */
class LovetoneMeatballDsp {
    sampleRate;
    svfL = new TptSvfChannel();
    svfR = new TptSvfChannel();
    envL = 0;
    envR = 0;
    lfoPhase = 0;
    constructor(sampleRate) {
        this.sampleRate = sampleRate;
    }
    reset() {
        this.svfL.reset();
        this.svfR.reset();
        this.envL = 0;
        this.envR = 0;
        this.lfoPhase = 0;
    }
    step(s, svf, isLeft, filterMode, sensitivity, attackMs, decayMs, cutoffHz, resonance, modDepth, lfoVal) {
        const lvl = Math.abs(s) / TascamPreamp_1.NOMINAL_0VU_INTERNAL;
        const prev = isLeft ? this.envL : this.envR;
        const atkC = 1 - Math.exp(-1 / Math.max(1, (attackMs / 1000) * this.sampleRate));
        const decC = 1 - Math.exp(-1 / Math.max(1, (decayMs / 1000) * this.sampleRate));
        const env = prev + (lvl - prev) * (lvl > prev ? atkC : decC);
        if (isLeft)
            this.envL = env;
        else
            this.envR = env;
        const octShift = env * sensitivity * 3.8 + lfoVal * modDepth * 2.2;
        const freq = Math.max(55, Math.min(9500, cutoffHz * Math.pow(2, octShift)));
        return svf.process(s, this.sampleRate, freq, resonance, filterMode);
    }
    processMono(sample, filterMode, sensitivity, attackMs, decayMs, cutoffHz, resonance, modDepth) {
        this.lfoPhase += (2 * Math.PI * 1.4) / this.sampleRate;
        if (this.lfoPhase > 2 * Math.PI)
            this.lfoPhase -= 2 * Math.PI;
        return this.step(sample, this.svfL, true, filterMode, sensitivity, attackMs, decayMs, cutoffHz, resonance, modDepth, Math.sin(this.lfoPhase));
    }
    process(inL, inR, filterMode, sensitivity, attackMs, decayMs, cutoffHz, resonance, modDepth, out) {
        this.lfoPhase += (2 * Math.PI * 1.4) / this.sampleRate;
        if (this.lfoPhase > 2 * Math.PI)
            this.lfoPhase -= 2 * Math.PI;
        const lfoVal = Math.sin(this.lfoPhase);
        out.left = this.step(inL, this.svfL, true, filterMode, sensitivity, attackMs, decayMs, cutoffHz, resonance, modDepth, lfoVal);
        out.right = this.step(inR, this.svfR, false, filterMode, sensitivity, attackMs, decayMs, cutoffHz, resonance, modDepth, lfoVal);
    }
}
exports.LovetoneMeatballDsp = LovetoneMeatballDsp;
/**
 * 4. DOD FX13 Gonkulator (90s) — Grunge distortion + metallic inharmonic ring modulator.
 */
class DodFx13GonkulatorDsp {
    sampleRate;
    carrierPhase = 0;
    constructor(sampleRate) {
        this.sampleRate = sampleRate;
    }
    reset() {
        this.carrierPhase = 0;
    }
    processMono(sample, suckDist, smearRing, heaveLevelDb, ringFreqHz) {
        this.carrierPhase += (2 * Math.PI * ringFreqHz) / this.sampleRate;
        if (this.carrierPhase > 2 * Math.PI)
            this.carrierPhase -= 2 * Math.PI;
        const carrier = Math.sin(this.carrierPhase);
        const ref = TascamPreamp_1.NOMINAL_0VU_INTERNAL * 1.4;
        const distGain = 2.0 + suckDist * 26.0;
        const dist = Math.tanh((sample / ref) * distGain) * ref * 0.8;
        const ring = dist * carrier * 1.4;
        const out = dist * (1 - smearRing) + ring * smearRing;
        return out * Math.pow(10, heaveLevelDb / 20);
    }
    process(inL, inR, suckDist, smearRing, heaveLevelDb, ringFreqHz, out) {
        this.carrierPhase += (2 * Math.PI * ringFreqHz) / this.sampleRate;
        if (this.carrierPhase > 2 * Math.PI)
            this.carrierPhase -= 2 * Math.PI;
        const carrier = Math.sin(this.carrierPhase);
        const ref = TascamPreamp_1.NOMINAL_0VU_INTERNAL * 1.4;
        const distGain = 2.0 + suckDist * 26.0;
        const trim = Math.pow(10, heaveLevelDb / 20);
        const distL = Math.tanh((inL / ref) * distGain) * ref * 0.8;
        const distR = Math.tanh((inR / ref) * distGain) * ref * 0.8;
        out.left = (distL * (1 - smearRing) + distL * carrier * 1.4 * smearRing) * trim;
        out.right = (distR * (1 - smearRing) + distR * carrier * 1.4 * smearRing) * trim;
    }
}
exports.DodFx13GonkulatorDsp = DodFx13GonkulatorDsp;
/**
 * 5. Moog Moogerfooger MF-102 Ring Modulator — Standalone Moog carrier oscillator + LFO + Drive.
 */
class MoogMf102RingModDsp {
    sampleRate;
    carrierPhase = 0;
    lfoPhase = 0;
    constructor(sampleRate) {
        this.sampleRate = sampleRate;
    }
    reset() {
        this.carrierPhase = 0;
        this.lfoPhase = 0;
    }
    stepCarrier(rangeHi, carrierNorm, lfoWaveSq, lfoRateHz, lfoAmount) {
        this.lfoPhase += (2 * Math.PI * lfoRateHz) / this.sampleRate;
        if (this.lfoPhase > 2 * Math.PI)
            this.lfoPhase -= 2 * Math.PI;
        const lfoRaw = lfoWaveSq >= 0.5 ? (this.lfoPhase < Math.PI ? 1 : -1) : Math.sin(this.lfoPhase);
        // Lo: 0.6..80 Hz, Hi: 60..4000 Hz exponential sweep
        const baseHz = rangeHi >= 0.5
            ? 60 * Math.pow(4000 / 60, Math.max(0, Math.min(1, carrierNorm)))
            : 0.6 * Math.pow(80 / 0.6, Math.max(0, Math.min(1, carrierNorm)));
        const modHz = Math.max(0.2, Math.min(this.sampleRate * 0.42, baseHz * Math.pow(2, lfoRaw * lfoAmount * 2.5)));
        this.carrierPhase += (2 * Math.PI * modHz) / this.sampleRate;
        if (this.carrierPhase > 2 * Math.PI)
            this.carrierPhase -= 2 * Math.PI;
        return Math.sin(this.carrierPhase);
    }
    processMono(sample, drive, rangeHi, carrierNorm, lfoWaveSq, lfoRateHz, lfoAmount) {
        const carrier = this.stepCarrier(rangeHi, carrierNorm, lfoWaveSq, lfoRateHz, lfoAmount);
        const ref = TascamPreamp_1.NOMINAL_0VU_INTERNAL * 2.2;
        const driven = ref * Math.tanh((sample * drive) / ref);
        return driven * carrier;
    }
    process(inL, inR, drive, rangeHi, carrierNorm, lfoWaveSq, lfoRateHz, lfoAmount, out) {
        const carrier = this.stepCarrier(rangeHi, carrierNorm, lfoWaveSq, lfoRateHz, lfoAmount);
        const ref = TascamPreamp_1.NOMINAL_0VU_INTERNAL * 2.2;
        out.left = ref * Math.tanh((inL * drive) / ref) * carrier;
        out.right = ref * Math.tanh((inR * drive) / ref) * carrier;
    }
}
exports.MoogMf102RingModDsp = MoogMf102RingModDsp;
