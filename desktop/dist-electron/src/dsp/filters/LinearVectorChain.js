"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.LinearBiquadChain = void 0;
exports.blendLinearBuffers = blendLinearBuffers;
/**
 * Zero-allocation vectorized cascade of linear BiquadFilter stages.
 * Processes each filter stage sequentially across contiguous sample blocks so
 * coefficients and delay states remain hoisted in local registers.
 */
class LinearBiquadChain {
    stages;
    linearGain = 1.0;
    constructor(stages = [], linearGain = 1.0) {
        this.stages = stages;
        this.linearGain = linearGain;
    }
    setStages(stages, linearGain = 1.0) {
        this.stages.length = 0;
        for (let i = 0; i < stages.length; i++) {
            this.stages.push(stages[i]);
        }
        this.linearGain = linearGain;
    }
    getStageCount() {
        return this.stages.length;
    }
    setLinearGain(gain) {
        this.linearGain = gain;
    }
    reset() {
        for (let s = 0; s < this.stages.length; s++) {
            this.stages[s].resetState();
        }
    }
    processSample(x) {
        let y = x;
        for (let s = 0; s < this.stages.length; s++) {
            y = this.stages[s].processSample(y);
        }
        return y * this.linearGain;
    }
    processInPlace(buffer, count, offset = 0) {
        if (count <= 0)
            return;
        for (let s = 0; s < this.stages.length; s++) {
            this.stages[s].processBlockInPlace(buffer, count, offset);
        }
        const g = this.linearGain;
        if (g !== 1.0) {
            const end = offset + count;
            for (let i = offset; i < end; i++) {
                buffer[i] *= g;
            }
        }
    }
    processInto(input, output, count, inOffset = 0, outOffset = 0) {
        if (count <= 0)
            return;
        if (this.stages.length === 0) {
            const g = this.linearGain;
            for (let i = 0; i < count; i++) {
                output[outOffset + i] = input[inOffset + i] * g;
            }
            return;
        }
        this.stages[0].processBlock(input, output, count, inOffset, outOffset);
        for (let s = 1; s < this.stages.length; s++) {
            this.stages[s].processBlockInPlace(output, count, outOffset);
        }
        const g = this.linearGain;
        if (g !== 1.0) {
            const end = outOffset + count;
            for (let i = outOffset; i < end; i++) {
                output[i] *= g;
            }
        }
    }
}
exports.LinearBiquadChain = LinearBiquadChain;
/**
 * Vectorized linear dry/wet mix over contiguous typed buffers:
 * output[i] = dry[i] * dryGain + wet[i] * wetGain
 */
function blendLinearBuffers(dry, wet, output, count, dryGain, wetGain, offset = 0) {
    const end = offset + count;
    if (dryGain === 0) {
        if (wetGain === 1) {
            for (let i = offset; i < end; i++) {
                const y = wet[i];
                output[i] = Number.isFinite(y) ? y : 0;
            }
            return;
        }
        for (let i = offset; i < end; i++) {
            const y = wet[i] * wetGain;
            output[i] = Number.isFinite(y) ? y : 0;
        }
        return;
    }
    for (let i = offset; i < end; i++) {
        const y = dry[i] * dryGain + wet[i] * wetGain;
        output[i] = Number.isFinite(y) ? y : dry[i];
    }
}
