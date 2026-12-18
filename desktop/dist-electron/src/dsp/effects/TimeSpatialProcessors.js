"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.HaasSpatializerDsp = exports.StereoImagerDsp = exports.ReverseReverbDsp = exports.PlateReverbDsp = exports.ReverseDelayDsp = exports.PingPongDelayDsp = void 0;
const AudioStandard_1 = require("../../audio/AudioStandard");
const BiquadFilter_1 = require("../filters/BiquadFilter");
const TascamPreamp_1 = require("../preamps/TascamPreamp");
function dbToLinear(db) {
    return Math.pow(10, db / 20);
}
class PingPongDelayDsp {
    sampleRate;
    bufL;
    bufR;
    writeIdx = 0;
    lpL = 0;
    lpR = 0;
    lastTimeMs = NaN;
    lastToneHz = NaN;
    cachedDelaySamp = 1;
    cachedLpAlpha = 0.3;
    constructor(sampleRate) {
        this.sampleRate = sampleRate;
        const maxLen = Math.ceil(sampleRate * 1.2) + 16;
        this.bufL = new Float32Array(maxLen);
        this.bufR = new Float32Array(maxLen);
    }
    reset() {
        this.bufL.fill(0);
        this.bufR.fill(0);
        this.writeIdx = 0;
        this.lpL = 0;
        this.lpR = 0;
    }
    process(inL, inR, timeMs, feedback, toneHz, spread, out) {
        const len = this.bufL.length;
        if (timeMs !== this.lastTimeMs) {
            this.lastTimeMs = timeMs;
            this.cachedDelaySamp = Math.max(1, Math.min(len - 4, Math.round((timeMs / 1000) * this.sampleRate)));
        }
        if (toneHz !== this.lastToneHz) {
            this.lastToneHz = toneHz;
            const w = 2 * Math.PI * toneHz;
            this.cachedLpAlpha = Math.min(0.98, w / (this.sampleRate + w));
        }
        let readIdx = this.writeIdx - this.cachedDelaySamp;
        if (readIdx < 0)
            readIdx += len;
        const rawL = this.bufL[readIdx];
        const rawR = this.bufR[readIdx];
        const lpAlpha = this.cachedLpAlpha;
        this.lpL += (rawL - this.lpL) * lpAlpha;
        this.lpR += (rawR - this.lpR) * lpAlpha;
        const fb = Math.max(0, Math.min(0.88, feedback));
        const rail = TascamPreamp_1.NOMINAL_0VU_INTERNAL * 3.5;
        const monoFeed = (inL + inR) * 0.5;
        const leftSeed = monoFeed * (1 - 0.5 * spread) + inL * 0.5 * spread;
        // Cross-feed R -> L and L -> R for authentic stereo ping-pong
        this.bufL[this.writeIdx] = rail * Math.tanh((leftSeed + this.lpR * fb) / rail);
        this.bufR[this.writeIdx] = rail * Math.tanh((inR * 0.25 * (1 - spread) + this.lpL * fb) / rail);
        this.writeIdx = (this.writeIdx + 1) % len;
        out.left = this.lpL;
        out.right = this.lpR;
    }
}
exports.PingPongDelayDsp = PingPongDelayDsp;
/**
 * Dual crossfaded raised-cosine reverse window delay (zero allocations).
 */
class ReverseDelayDsp {
    sampleRate;
    bufL;
    bufR;
    writeIdx = 0;
    grainPhase = 0;
    lpL = 0;
    lpR = 0;
    lastWindowMs = NaN;
    lastToneHz = NaN;
    cachedWinSamp = 256;
    cachedStep = 1 / 256;
    cachedSpan = 508;
    cachedLpAlpha = 0.3;
    constructor(sampleRate) {
        this.sampleRate = sampleRate;
        const maxLen = Math.ceil(sampleRate * 1.1) + 16;
        this.bufL = new Float32Array(maxLen);
        this.bufR = new Float32Array(maxLen);
    }
    reset() {
        this.bufL.fill(0);
        this.bufR.fill(0);
        this.writeIdx = 0;
        this.grainPhase = 0;
        this.lpL = 0;
        this.lpR = 0;
    }
    readAtDelay(buf, d, len) {
        let rp = this.writeIdx - d;
        while (rp < 0)
            rp += len;
        const floorRp = Math.floor(rp);
        const i0 = floorRp % len;
        const i1 = (i0 + 1) % len;
        const f = rp - floorRp;
        return buf[i0] + (buf[i1] - buf[i0]) * f;
    }
    process(inL, inR, windowMs, feedback, toneHz, out) {
        const len = this.bufL.length;
        if (windowMs !== this.lastWindowMs) {
            this.lastWindowMs = windowMs;
            this.cachedWinSamp = Math.max(256, Math.min(Math.floor(len * 0.85), Math.round((windowMs / 1000) * this.sampleRate)));
            this.cachedStep = 1 / this.cachedWinSamp;
            this.cachedSpan = this.cachedWinSamp * 2 - 4;
        }
        if (toneHz !== this.lastToneHz) {
            this.lastToneHz = toneHz;
            const w = 2 * Math.PI * toneHz;
            this.cachedLpAlpha = Math.min(0.98, w / (this.sampleRate + w));
        }
        this.grainPhase += this.cachedStep;
        if (this.grainPhase >= 1)
            this.grainPhase -= 1;
        const pA = this.grainPhase;
        const pB = (this.grainPhase + 0.5) % 1;
        // Hann window envelope per grain eliminates boundary clicks
        const envA = 0.5 * (1 - Math.cos(2 * Math.PI * pA));
        const envB = 0.5 * (1 - Math.cos(2 * Math.PI * pB));
        // Read backwards within grain window relative to write head (always behind writeIdx)
        const dA = 2 + pA * this.cachedSpan;
        const dB = 2 + pB * this.cachedSpan;
        const revL = this.readAtDelay(this.bufL, dA, len) * envA + this.readAtDelay(this.bufL, dB, len) * envB;
        const revR = this.readAtDelay(this.bufR, dA, len) * envA + this.readAtDelay(this.bufR, dB, len) * envB;
        const lpAlpha = this.cachedLpAlpha;
        this.lpL += (revL - this.lpL) * lpAlpha;
        this.lpR += (revR - this.lpR) * lpAlpha;
        const fb = Math.max(0, Math.min(0.82, feedback));
        const rail = TascamPreamp_1.NOMINAL_0VU_INTERNAL * 3.0;
        this.bufL[this.writeIdx] = rail * Math.tanh((inL + this.lpL * fb) / rail);
        this.bufR[this.writeIdx] = rail * Math.tanh((inR + this.lpR * fb) / rail);
        this.writeIdx = (this.writeIdx + 1) % len;
        out.left = this.lpL;
        out.right = this.lpR;
    }
}
exports.ReverseDelayDsp = ReverseDelayDsp;
class PlateReverbDsp {
    sampleRate;
    predelayBufL;
    predelayBufR;
    predelayIdx = 0;
    static COMBS_L = [1117, 1327, 1559, 1787, 1993, 2237];
    static COMBS_R = [1151, 1373, 1601, 1823, 2039, 2281];
    static APS_L = [191, 313, 467];
    static APS_R = [211, 347, 503];
    combL;
    combR;
    combIdxL = [0, 0, 0, 0, 0, 0];
    combIdxR = [0, 0, 0, 0, 0, 0];
    combLpL = [0, 0, 0, 0, 0, 0];
    combLpR = [0, 0, 0, 0, 0, 0];
    apL;
    apR;
    apIdxL = [0, 0, 0];
    apIdxR = [0, 0, 0];
    lastDamping = NaN;
    cachedDamp = 0.3;
    constructor(sampleRate) {
        this.sampleRate = sampleRate;
        const srScale = Math.max(1, sampleRate / 44100);
        this.predelayBufL = new Float32Array(Math.ceil(sampleRate * 0.12) + 8);
        this.predelayBufR = new Float32Array(Math.ceil(sampleRate * 0.12) + 8);
        this.combL = PlateReverbDsp.COMBS_L.map((n) => new Float32Array(Math.ceil(n * srScale) + 8));
        this.combR = PlateReverbDsp.COMBS_R.map((n) => new Float32Array(Math.ceil(n * srScale) + 8));
        this.apL = PlateReverbDsp.APS_L.map((n) => new Float32Array(Math.ceil(n * srScale) + 8));
        this.apR = PlateReverbDsp.APS_R.map((n) => new Float32Array(Math.ceil(n * srScale) + 8));
    }
    reset() {
        this.predelayBufL.fill(0);
        this.predelayBufR.fill(0);
        this.predelayIdx = 0;
        for (let i = 0; i < 6; i++) {
            this.combL[i].fill(0);
            this.combR[i].fill(0);
            this.combIdxL[i] = 0;
            this.combIdxR[i] = 0;
            this.combLpL[i] = 0;
            this.combLpR[i] = 0;
        }
        for (let i = 0; i < 3; i++) {
            this.apL[i].fill(0);
            this.apR[i].fill(0);
            this.apIdxL[i] = 0;
            this.apIdxR[i] = 0;
        }
    }
    process(inL, inR, decay, predelayMs, damping, width, out) {
        const pdLen = this.predelayBufL.length;
        const pdSamp = Math.max(1, Math.min(pdLen - 2, Math.round((predelayMs / 1000) * this.sampleRate)));
        this.predelayBufL[this.predelayIdx] = inL;
        this.predelayBufR[this.predelayIdx] = inR;
        let pdRead = this.predelayIdx - pdSamp;
        if (pdRead < 0)
            pdRead += pdLen;
        const srcL = this.predelayBufL[pdRead];
        const srcR = this.predelayBufR[pdRead];
        this.predelayIdx = (this.predelayIdx + 1) % pdLen;
        const fb = 0.64 + Math.max(0.1, Math.min(0.95, decay)) * 0.31;
        if (damping !== this.lastDamping) {
            this.lastDamping = damping;
            const baseDamp = Math.max(0.05, Math.min(0.92, damping));
            this.cachedDamp = (0, AudioStandard_1.scaleExpPoleFrom48k)(baseDamp, this.sampleRate);
        }
        const damp = this.cachedDamp;
        const seed = (srcL + srcR) * 0.5;
        let sumL = 0;
        let sumR = 0;
        for (let c = 0; c < 6; c++) {
            const bL = this.combL[c];
            const iL = this.combIdxL[c];
            const yL = bL[iL];
            this.combLpL[c] = yL * (1 - damp) + this.combLpL[c] * damp;
            bL[iL] = seed * 0.6 + srcL * 0.4 + this.combLpL[c] * fb;
            this.combIdxL[c] = iL + 1 >= bL.length ? 0 : iL + 1;
            sumL += yL;
            const bR = this.combR[c];
            const iR = this.combIdxR[c];
            const yR = bR[iR];
            this.combLpR[c] = yR * (1 - damp) + this.combLpR[c] * damp;
            bR[iR] = seed * 0.6 + srcR * 0.4 + this.combLpR[c] * fb;
            this.combIdxR[c] = iR + 1 >= bR.length ? 0 : iR + 1;
            sumR += yR;
        }
        let diffL = sumL / 6;
        let diffR = sumR / 6;
        const g = 0.52;
        for (let a = 0; a < 3; a++) {
            const bL = this.apL[a];
            const iL = this.apIdxL[a];
            const dL = bL[iL];
            bL[iL] = diffL + g * dL;
            diffL = dL - g * bL[iL];
            this.apIdxL[a] = iL + 1 >= bL.length ? 0 : iL + 1;
            const bR = this.apR[a];
            const iR = this.apIdxR[a];
            const dR = bR[iR];
            bR[iR] = diffR + g * dR;
            diffR = dR - g * bR[iR];
            this.apIdxR[a] = iR + 1 >= bR.length ? 0 : iR + 1;
        }
        const mid = (diffL + diffR) * 0.5;
        const side = (diffL - diffR) * 0.5 * width;
        out.left = mid + side;
        out.right = mid - side;
    }
}
exports.PlateReverbDsp = PlateReverbDsp;
/**
 * Diffused multi-tap buffer with rising reverse-reverb impulse contour.
 * Real-time zero-allocation implementation.
 */
class ReverseReverbDsp {
    sampleRate;
    diffL;
    diffR;
    apL;
    apR;
    writeIdx = 0;
    apIdxL = 0;
    apIdxR = 0;
    lpL = 0;
    lpR = 0;
    static TAP_RATIOS = [0.12, 0.21, 0.31, 0.41, 0.52, 0.62, 0.72, 0.81, 0.89, 0.96];
    static SWELL_WEIGHTS = new Float64Array(ReverseReverbDsp.TAP_RATIOS.map((ratio, t) => Math.pow(ratio, 1.8) * (t === 9 ? 0.85 : 1.0)));
    static WEIGHT_NORM = 1 / Math.max(1, ReverseReverbDsp.SWELL_WEIGHTS.reduce((a, b) => a + b, 0) * 0.55);
    lastSizeMs = NaN;
    lastDamping = NaN;
    cachedDampCoeff = 0.7;
    tapDelaysL = new Int32Array(10);
    tapDelaysR = new Int32Array(10);
    constructor(sampleRate) {
        this.sampleRate = sampleRate;
        const maxLen = Math.ceil(sampleRate * 1.0) + 16;
        this.diffL = new Float32Array(maxLen);
        this.diffR = new Float32Array(maxLen);
        const apScale = Math.max(1, sampleRate / 44100);
        this.apL = new Float32Array(Math.ceil(389 * apScale) + 8);
        this.apR = new Float32Array(Math.ceil(431 * apScale) + 8);
    }
    reset() {
        this.diffL.fill(0);
        this.diffR.fill(0);
        this.apL.fill(0);
        this.apR.fill(0);
        this.writeIdx = 0;
        this.apIdxL = 0;
        this.apIdxR = 0;
        this.lpL = 0;
        this.lpR = 0;
    }
    process(inL, inR, sizeMs, damping, diffusion, width, out) {
        const len = this.diffL.length;
        if (sizeMs !== this.lastSizeMs) {
            this.lastSizeMs = sizeMs;
            const maxDelay = Math.max(512, Math.min(len - 32, Math.round((sizeMs / 1000) * this.sampleRate)));
            for (let t = 0; t < 10; t++) {
                const ratio = ReverseReverbDsp.TAP_RATIOS[t];
                this.tapDelaysL[t] = Math.max(1, Math.round(ratio * maxDelay));
                this.tapDelaysR[t] = Math.max(1, Math.round((ratio + (t % 2 === 0 ? 0.017 : -0.013)) * maxDelay));
            }
        }
        const apG = 0.25 + Math.max(0, Math.min(1, diffusion)) * 0.45;
        // Input diffusion allpass smears transients before tap cloud
        const dApL = this.apL[this.apIdxL];
        this.apL[this.apIdxL] = inL + apG * dApL;
        const smearedL = dApL - apG * this.apL[this.apIdxL];
        this.apIdxL = this.apIdxL + 1 >= this.apL.length ? 0 : this.apIdxL + 1;
        const dApR = this.apR[this.apIdxR];
        this.apR[this.apIdxR] = inR + apG * dApR;
        const smearedR = dApR - apG * this.apR[this.apIdxR];
        this.apIdxR = this.apIdxR + 1 >= this.apR.length ? 0 : this.apIdxR + 1;
        this.diffL[this.writeIdx] = smearedL + smearedR * 0.2;
        this.diffR[this.writeIdx] = smearedR + smearedL * 0.2;
        // Reverse envelope: earliest reflections quietest, late reflections swell upward toward cutoff
        let accL = 0;
        let accR = 0;
        const weights = ReverseReverbDsp.SWELL_WEIGHTS;
        const wi = this.writeIdx;
        for (let t = 0; t < 10; t++) {
            const swellWeight = weights[t];
            let rL = wi - this.tapDelaysL[t];
            if (rL < 0)
                rL += len;
            let rR = wi - this.tapDelaysR[t];
            if (rR < 0)
                rR += len;
            const signL = (t & 1) === 0 ? 1 : -1;
            const signR = t % 3 === 0 ? -1 : 1;
            accL += this.diffL[rL] * swellWeight * signL;
            accR += this.diffR[rR] * swellWeight * signR;
        }
        this.writeIdx = (this.writeIdx + 1) % len;
        const norm = ReverseReverbDsp.WEIGHT_NORM;
        if (damping !== this.lastDamping) {
            this.lastDamping = damping;
            const damp = Math.max(0.05, Math.min(0.9, damping));
            this.cachedDampCoeff = (0, AudioStandard_1.scaleExpAlphaFrom48k)(1 - damp * 0.72, this.sampleRate);
        }
        const dampCoeff = this.cachedDampCoeff;
        this.lpL += (accL * norm - this.lpL) * dampCoeff;
        this.lpR += (accR * norm - this.lpR) * dampCoeff;
        const mid = (this.lpL + this.lpR) * 0.5;
        const side = (this.lpL - this.lpR) * 0.5 * width;
        out.left = mid + side;
        out.right = mid - side;
    }
}
exports.ReverseReverbDsp = ReverseReverbDsp;
class StereoImagerDsp {
    lowPassL;
    lowPassR;
    constructor(sampleRate) {
        this.lowPassL = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.lowPassR = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.lowPassL.setParameters('lowpass', 90, 0.707, 0, true);
        this.lowPassR.setParameters('lowpass', 90, 0.707, 0, true);
    }
    configure(bassMonoHz, immediate) {
        const hz = Math.max(20, Math.min(250, bassMonoHz));
        this.lowPassL.setParameters('lowpass', hz, 0.707, 0, immediate);
        this.lowPassR.setParameters('lowpass', hz, 0.707, 0, immediate);
    }
    reset() {
        this.lowPassL.resetState();
        this.lowPassR.resetState();
    }
    process(inL, inR, width, balance, bassMonoHz, out) {
        let lowMono = 0;
        let hiL = inL;
        let hiR = inR;
        if (bassMonoHz > 25) {
            const lpL = this.lowPassL.processSample(inL);
            const lpR = this.lowPassR.processSample(inR);
            lowMono = (lpL + lpR) * 0.5;
            hiL = inL - lpL;
            hiR = inR - lpR;
        }
        const mid = (hiL + hiR) * 0.5;
        const side = (hiL - hiR) * 0.5 * Math.max(0, Math.min(2.2, width));
        let outL = lowMono + mid + side;
        let outR = lowMono + mid - side;
        const bal = Math.max(-1, Math.min(1, balance));
        if (bal < 0)
            outR *= 1 + bal;
        if (bal > 0)
            outL *= 1 - bal;
        out.left = outL;
        out.right = outR;
    }
}
exports.StereoImagerDsp = StereoImagerDsp;
class HaasSpatializerDsp {
    sampleRate;
    bufR;
    writeIdx = 0;
    lastSideBoostDb = NaN;
    cachedSideGain = 1;
    constructor(sampleRate) {
        this.sampleRate = sampleRate;
        this.bufR = new Float32Array(Math.ceil(sampleRate * 0.03) + 8);
    }
    reset() {
        this.bufR.fill(0);
        this.writeIdx = 0;
    }
    process(inL, inR, delayMs, sideBoostDb, crossfeed, out) {
        if (sideBoostDb !== this.lastSideBoostDb) {
            this.lastSideBoostDb = sideBoostDb;
            this.cachedSideGain = 0.5 * dbToLinear(sideBoostDb);
        }
        const len = this.bufR.length;
        this.bufR[this.writeIdx] = inR;
        const delaySamp = Math.max(1, Math.min(len - 4, (delayMs / 1000) * this.sampleRate));
        let rp = this.writeIdx - delaySamp;
        if (rp < 0)
            rp += len;
        const floorRp = Math.floor(rp);
        const i0 = floorRp % len;
        const i1 = (i0 + 1) % len;
        const frac = rp - floorRp;
        const delR = this.bufR[i0] + (this.bufR[i1] - this.bufR[i0]) * frac;
        this.writeIdx = (this.writeIdx + 1) % len;
        const cf = Math.max(0, Math.min(0.6, crossfeed)) * 0.35;
        const oneMinusCf = 1 - cf;
        const wideL = inL * oneMinusCf + delR * cf;
        const wideR = delR * oneMinusCf + inL * cf;
        const mid = (wideL + wideR) * 0.5;
        const side = (wideL - wideR) * this.cachedSideGain;
        out.left = mid + side;
        out.right = mid - side;
    }
}
exports.HaasSpatializerDsp = HaasSpatializerDsp;
