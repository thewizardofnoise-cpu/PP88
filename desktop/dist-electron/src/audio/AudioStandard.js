"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.StreamingCubicResampler = exports.MAX_PHYSICAL_AUDIO_CHANNELS = exports.PROJECT_INTERNAL_FORMAT = exports.PROJECT_PCM_BIT_DEPTH = exports.PROJECT_SAMPLE_RATE = exports.SESSION_SAMPLE_RATES = void 0;
exports.resolveSessionSampleRate = resolveSessionSampleRate;
exports.getSessionSampleRateInfo = getSessionSampleRateInfo;
exports.scaleExpAlphaFrom48k = scaleExpAlphaFrom48k;
exports.scaleExpPoleFrom48k = scaleExpPoleFrom48k;
exports.resampleFloat32Sinc = resampleFloat32Sinc;
exports.SESSION_SAMPLE_RATES = [44100, 48000];
exports.PROJECT_SAMPLE_RATE = 48000;
exports.PROJECT_PCM_BIT_DEPTH = 24;
exports.PROJECT_INTERNAL_FORMAT = 'float32';
exports.MAX_PHYSICAL_AUDIO_CHANNELS = 32;
function resolveSessionSampleRate(value, fallback = exports.PROJECT_SAMPLE_RATE) {
    if (typeof value === 'number' && Number.isFinite(value)) {
        if (Math.abs(value - 44100) < 0.5)
            return 44100;
        if (Math.abs(value - 48000) < 0.5)
            return 48000;
    }
    return fallback;
}
function getSessionSampleRateInfo(sampleRate) {
    if (sampleRate === 44100) {
        return {
            sampleRate: 44100,
            mode: 'performance',
            modeLabel: 'PERFORMANCE',
            title: '44.1 kHz — PERFORMANCE',
            shortLabel: '44.1 kHz',
            badgeLabel: '44.1kHz PERF',
            description: 'PERFORMANCE: menor cantidad de muestras por segundo y potencial reducción de carga de CPU.',
        };
    }
    return {
        sampleRate: 48000,
        mode: 'reference',
        modeLabel: 'REFERENCE',
        title: '48 kHz — REFERENCE',
        shortLabel: '48 kHz',
        badgeLabel: '48kHz REF',
        description: 'REFERENCE: frecuencia de trabajo estándar de C.A.S.E., conservando la configuración de referencia actual.',
    };
}
/**
 * Scales an exponential smoothing step alpha calibrated at 48 kHz so any working sample rate
 * preserves the exact continuous-time constant tau (bit-identical at 48 kHz).
 */
function scaleExpAlphaFrom48k(alphaAt48k, sampleRate) {
    if (Math.abs(sampleRate - 48000) < 0.5)
        return alphaAt48k;
    const sr = Math.max(8000, sampleRate || 48000);
    return 1 - Math.pow(1 - alphaAt48k, 48000 / sr);
}
/**
 * Scales a per-sample exponential decay/DC pole r calibrated at 48 kHz so any working sample rate
 * preserves the exact continuous-time corner frequency (bit-identical at 48 kHz).
 */
function scaleExpPoleFrom48k(poleAt48k, sampleRate) {
    if (Math.abs(sampleRate - 48000) < 0.5)
        return poleAt48k;
    const sr = Math.max(8000, sampleRate || 48000);
    return Math.pow(poleAt48k, 48000 / sr);
}
/**
 * 4-point Catmull-Rom / cubic Hermite interpolation kernel.
 * Produces C1-continuous, click-free audio across sample boundaries without pitch drift.
 */
function cubicHermite(ym1, y0, y1, y2, t) {
    const c0 = y0;
    const c1 = 0.5 * (y1 - ym1);
    const c2 = ym1 - 2.5 * y0 + 2.0 * y1 - 0.5 * y2;
    const c3 = 0.5 * (y2 - ym1) + 1.5 * (y0 - y1);
    return ((c3 * t + c2) * t + c1) * t + c0;
}
/**
 * Zero-allocation, stateful streaming sample rate converter for AudioWorklet blocks.
 * Maintains a small sliding 4-sample history ring and exact fractional phase accumulator
 * so arbitrary device rates (44.1 kHz, 48 kHz, 96 kHz, etc.) convert cleanly without
 * changing pitch, speed, or introducing clicks across variable block sizes.
 */
class StreamingCubicResampler {
    sourceRate;
    targetRate;
    step;
    isIdentity;
    h0 = 0;
    h1 = 0;
    h2 = 0;
    h3 = 0;
    phase = 0;
    // Fixed pre-allocated work buffer holding [history(4) + current block]
    staging = new Float32Array(8192 + 16);
    constructor(sourceRate, targetRate) {
        this.sourceRate = Math.max(8000, sourceRate);
        this.targetRate = Math.max(8000, targetRate);
        this.isIdentity = Math.abs(this.sourceRate - this.targetRate) < 0.5;
        this.step = this.sourceRate / this.targetRate;
    }
    reset() {
        this.h0 = 0;
        this.h1 = 0;
        this.h2 = 0;
        this.h3 = 0;
        this.phase = 0;
        this.staging.fill(0);
    }
    /**
     * Computes exact number of source samples needed if pulling `outputCount` target samples
     * starting from the current fractional phase accumulator.
     */
    computeRequiredInputAdvance(outputCount) {
        if (this.isIdentity)
            return outputCount;
        const endPhase = this.phase + outputCount * this.step;
        return Math.floor(endPhase);
    }
    /**
     * Converts `inputCount` source samples into `outputCount` target samples.
     * For exact pitch & speed lock, caller pairs `inputCount` with `step` ratio.
     */
    processBlock(input, inputCount, output, outputCount, inputOffset = 0, ringMask = 0) {
        if (outputCount <= 0)
            return;
        if (this.isIdentity) {
            const copyCount = Math.min(inputCount, outputCount);
            if (ringMask > 0) {
                for (let i = 0; i < copyCount; i++)
                    output[i] = input[(inputOffset + i) & ringMask];
            }
            else if (inputOffset > 0) {
                for (let i = 0; i < copyCount; i++)
                    output[i] = input[inputOffset + i];
            }
            else {
                for (let i = 0; i < copyCount; i++)
                    output[i] = input[i];
            }
            for (let i = copyCount; i < outputCount; i++)
                output[i] = 0;
            return;
        }
        const neededStaging = 4 + inputCount + 2;
        if (this.staging.length < neededStaging) {
            this.staging = new Float32Array(neededStaging * 2);
        }
        this.staging[0] = this.h0;
        this.staging[1] = this.h1;
        this.staging[2] = this.h2;
        this.staging[3] = this.h3;
        let lastVal = this.h3;
        if (inputCount > 0) {
            if (ringMask > 0) {
                for (let i = 0; i < inputCount; i++) {
                    this.staging[4 + i] = input[(inputOffset + i) & ringMask];
                }
                lastVal = input[(inputOffset + inputCount - 1) & ringMask];
            }
            else if (inputOffset > 0) {
                for (let i = 0; i < inputCount; i++) {
                    this.staging[4 + i] = input[inputOffset + i];
                }
                lastVal = input[inputOffset + inputCount - 1];
            }
            else {
                for (let i = 0; i < inputCount; i++) {
                    this.staging[4 + i] = input[i];
                }
                lastVal = input[inputCount - 1];
            }
        }
        this.staging[4 + inputCount] = lastVal;
        this.staging[4 + inputCount + 1] = lastVal;
        // staging[0..3] = [h0, h1, h2, h3]; cursor is anchored at staging[1 + intIdx]
        const startPhase = this.phase;
        for (let i = 0; i < outputCount; i++) {
            const p = startPhase + i * this.step;
            const intIdx = Math.min(inputCount, Math.floor(p));
            const frac = Math.max(0, Math.min(1, p - intIdx));
            const base = 1 + intIdx;
            output[i] = cubicHermite(this.staging[base - 1], this.staging[base], this.staging[base + 1], this.staging[base + 2], frac);
        }
        const endPhase = startPhase + outputCount * this.step;
        this.phase = Math.max(0, Math.min(0.999999999, endPhase - inputCount));
        // Retain exact last 4 samples ending at staging[3 + inputCount]
        this.h0 = this.staging[inputCount];
        this.h1 = this.staging[inputCount + 1];
        this.h2 = this.staging[inputCount + 2];
        this.h3 = this.staging[inputCount + 3];
    }
}
exports.StreamingCubicResampler = StreamingCubicResampler;
/**
 * High-precision offline windowed-sinc sample rate converter (Lanczos-3 / Blackman windowed sinc).
 * Preserves exact duration, frequency/pitch, and high-frequency stopband rejection during
 * file import and mixdown export across arbitrary rates (e.g. 44.1 kHz <-> 48 kHz <-> 96 kHz).
 */
function resampleFloat32Sinc(input, sourceRate, targetRate) {
    if (input.length === 0)
        return new Float32Array(0);
    if (Math.abs(sourceRate - targetRate) < 0.5) {
        return new Float32Array(input);
    }
    const ratio = targetRate / sourceRate;
    const outputLen = Math.max(1, Math.round(input.length * ratio));
    const output = new Float32Array(outputLen);
    const cutoff = Math.min(1, ratio) * 0.96;
    const halfWidth = 12;
    for (let i = 0; i < outputLen; i++) {
        const srcPos = i / ratio;
        const center = Math.floor(srcPos);
        let acc = 0;
        let norm = 0;
        const kStart = center - halfWidth + 1;
        const kEnd = center + halfWidth;
        for (let k = kStart; k <= kEnd; k++) {
            if (k < 0 || k >= input.length)
                continue;
            const d = srcPos - k;
            const x = Math.PI * cutoff * d;
            const sinc = Math.abs(x) < 1e-7 ? 1 : Math.sin(x) / x;
            // Blackman window over [-halfWidth, halfWidth]
            const u = (d + halfWidth) / (2 * halfWidth);
            const win = 0.42 - 0.5 * Math.cos(2 * Math.PI * u) + 0.08 * Math.cos(4 * Math.PI * u);
            const w = sinc * win;
            acc += input[k] * w;
            norm += w;
        }
        output[i] = norm > 1e-8 ? acc / norm : 0;
    }
    return output;
}
