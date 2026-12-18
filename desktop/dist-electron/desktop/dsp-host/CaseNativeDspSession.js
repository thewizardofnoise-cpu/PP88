"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CaseNativeDspSession = void 0;
const WorkletProcessorCore_1 = require("../../src/engine/WorkletProcessorCore");
const MAX_NATIVE_CHANNELS = 16;
function readNowUs() {
    if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
        return performance.now() * 1000;
    }
    return Date.now() * 1000;
}
/**
 * Executes C.A.S.E.'s EXACT existing DSP (WorkletProcessorCore -> Tascam244DspKernel ->
 * PRE, EQ, Inserts, Faders, Universal Routing, Tape, Multitrack Record/Play, Automation,
 * MIDI, and Mixdown) directly inside the Desktop native DSP host without rewriting
 * or duplicating any audio models.
 */
class CaseNativeDspSession {
    core;
    sampleRateHz;
    projectSampleRateHz;
    outboundListener;
    scratchCap = 0;
    planarIn = [];
    planarOutL = new Float32Array(0);
    planarOutR = new Float32Array(0);
    interleavedOut = new Float32Array(0);
    totalBlocksProcessed = 0;
    totalProcessUs = 0;
    maxProcessUs = 0;
    constructor(options) {
        this.sampleRateHz = options.sampleRateHz;
        this.projectSampleRateHz = options.projectSampleRateHz ?? options.sampleRateHz;
        this.outboundListener = options.onOutbound ?? null;
        this.core = new WorkletProcessorCore_1.WorkletProcessorCore(options.sampleRateHz, (msg) => {
            this.outboundListener?.(msg);
        }, options.initialLengthMeters, options.machineId, {
            projectSampleRate: this.projectSampleRateHz,
            performanceProfile: options.performanceProfile ?? 'low-latency',
            performanceInstrumentationEnabled: options.performanceInstrumentationEnabled ?? false,
        });
        this.ensureCapacity(512);
    }
    setOutboundListener(listener) {
        this.outboundListener = listener;
    }
    reconfigureSampleRate(sampleRateHz, projectSampleRateHz) {
        const targetProjectRate = projectSampleRateHz ?? this.projectSampleRateHz;
        if (sampleRateHz === this.sampleRateHz && targetProjectRate === this.projectSampleRateHz) {
            return;
        }
        this.sampleRateHz = sampleRateHz;
        this.projectSampleRateHz = targetProjectRate;
        this.core = new WorkletProcessorCore_1.WorkletProcessorCore(sampleRateHz, (msg) => {
            this.outboundListener?.(msg);
        }, undefined, undefined, {
            projectSampleRate: targetProjectRate,
            performanceProfile: 'low-latency',
        });
    }
    handleInboundMessage(msg) {
        this.core.handleMessage(msg);
    }
    processInterleavedBlock(interleavedInput, frames, inputChannels) {
        if (frames <= 0) {
            return this.interleavedOut.subarray(0, 0);
        }
        this.ensureCapacity(frames);
        const chCount = Math.max(1, Math.min(inputChannels, MAX_NATIVE_CHANNELS));
        for (let ch = 0; ch < MAX_NATIVE_CHANNELS; ch++) {
            this.planarIn[ch].fill(0, 0, frames);
        }
        for (let i = 0; i < frames; i++) {
            const base = i * chCount;
            for (let ch = 0; ch < chCount; ch++) {
                this.planarIn[ch][i] = interleavedInput[base + ch] ?? 0;
            }
        }
        const t0 = readNowUs();
        this.core.process(this.planarIn, this.planarOutL, this.planarOutR, frames);
        const dt = Math.max(0, readNowUs() - t0);
        this.totalBlocksProcessed += 1;
        this.totalProcessUs += dt;
        if (dt > this.maxProcessUs) {
            this.maxProcessUs = dt;
        }
        for (let i = 0; i < frames; i++) {
            const base = i * 2;
            this.interleavedOut[base] = this.planarOutL[i];
            this.interleavedOut[base + 1] = this.planarOutR[i];
        }
        return this.interleavedOut.subarray(0, frames * 2);
    }
    getTotalBlocksProcessed() {
        return this.totalBlocksProcessed;
    }
    getTimingStats() {
        return {
            dspAvgUs: this.totalBlocksProcessed > 0 ? this.totalProcessUs / this.totalBlocksProcessed : 0,
            dspMaxUs: this.maxProcessUs,
            blocksProcessed: this.totalBlocksProcessed,
        };
    }
    dispose() {
        this.core.handleMessage({ type: 'dispose' });
        this.outboundListener = null;
    }
    ensureCapacity(frames) {
        if (frames <= this.scratchCap)
            return;
        const nextCap = Math.max(frames, 1024);
        this.planarIn = Array.from({ length: MAX_NATIVE_CHANNELS }, () => new Float32Array(nextCap));
        this.planarOutL = new Float32Array(nextCap);
        this.planarOutR = new Float32Array(nextCap);
        this.interleavedOut = new Float32Array(nextCap * 2);
        this.scratchCap = nextCap;
    }
}
exports.CaseNativeDspSession = CaseNativeDspSession;
