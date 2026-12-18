"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PerformanceInstrumentationTracker = void 0;
exports.createInitialPerformanceStats = createInitialPerformanceStats;
exports.copyPerformanceStats = copyPerformanceStats;
const PerformanceProfile_1 = require("./PerformanceProfile");
function createInitialPerformanceStats(sampleRate = 48000, activeProfile = PerformanceProfile_1.DEFAULT_PERFORMANCE_PROFILE, enabled = false) {
    return {
        enabled,
        activeProfile,
        sampleRate,
        lastBlockSize: 0,
        blockCount: 0,
        totalProcessedSamples: 0,
        budgetMs: 0,
        lastBlockMs: 0,
        avgBlockMs: 0,
        p50BlockMs: 0,
        p95BlockMs: 0,
        p99BlockMs: 0,
        maxBlockMs: 0,
        cpuLoadPercent: 0,
        peakCpuLoadPercent: 0,
        overrunCount: 0,
        vectorizedLinearChains: 0,
        idleGatedChains: 0,
        activeRoutingChains: 0,
    };
}
function copyPerformanceStats(target, source) {
    target.enabled = source.enabled;
    target.activeProfile = source.activeProfile;
    target.sampleRate = source.sampleRate;
    target.lastBlockSize = source.lastBlockSize;
    target.blockCount = source.blockCount;
    target.totalProcessedSamples = source.totalProcessedSamples;
    target.budgetMs = source.budgetMs;
    target.lastBlockMs = source.lastBlockMs;
    target.avgBlockMs = source.avgBlockMs;
    target.p50BlockMs = source.p50BlockMs;
    target.p95BlockMs = source.p95BlockMs;
    target.p99BlockMs = source.p99BlockMs;
    target.maxBlockMs = source.maxBlockMs;
    target.cpuLoadPercent = source.cpuLoadPercent;
    target.peakCpuLoadPercent = source.peakCpuLoadPercent;
    target.overrunCount = source.overrunCount;
    target.vectorizedLinearChains = source.vectorizedLinearChains;
    target.idleGatedChains = source.idleGatedChains;
    target.activeRoutingChains = source.activeRoutingChains;
    return target;
}
const PERF_RING_CAPACITY = 4096;
const PERF_RING_MASK = PERF_RING_CAPACITY - 1;
function sortFloat64SliceInPlace(arr, lo, hi) {
    if (hi - lo <= 16) {
        for (let i = lo + 1; i <= hi; i++) {
            const key = arr[i];
            let j = i - 1;
            while (j >= lo && arr[j] > key) {
                arr[j + 1] = arr[j];
                j -= 1;
            }
            arr[j + 1] = key;
        }
        return;
    }
    const mid = (lo + hi) >> 1;
    const pivot = arr[mid];
    let i = lo;
    let j = hi;
    while (i <= j) {
        while (arr[i] < pivot)
            i += 1;
        while (arr[j] > pivot)
            j -= 1;
        if (i <= j) {
            const tmp = arr[i];
            arr[i] = arr[j];
            arr[j] = tmp;
            i += 1;
            j -= 1;
        }
    }
    if (lo < j)
        sortFloat64SliceInPlace(arr, lo, j);
    if (i < hi)
        sortFloat64SliceInPlace(arr, i, hi);
}
/**
 * Zero-allocation permanent optional performance telemetry tracker for AudioWorklet and fallback DSP hosts.
 * When `enabled === false` (default), `now()` / timing calls are never invoked by the audio loop.
 */
class PerformanceInstrumentationTracker {
    getTimeMs;
    enabled;
    activeProfile;
    sampleRate;
    lastBlockSize = 0;
    blockCount = 0;
    totalProcessedSamples = 0;
    totalBlockMs = 0;
    budgetMs = 0;
    lastBlockMs = 0;
    avgBlockMs = 0;
    emaBlockMs = 0;
    maxBlockMs = 0;
    cpuLoadPercent = 0;
    peakCpuLoadPercent = 0;
    overrunCount = 0;
    vectorizedLinearChains = 0;
    idleGatedChains = 0;
    activeRoutingChains = 0;
    sampleRing = new Float64Array(PERF_RING_CAPACITY);
    sortedScratch = new Float64Array(PERF_RING_CAPACITY);
    ringWriteIdx = 0;
    ringCount = 0;
    constructor(sampleRate = 48000, activeProfile = PerformanceProfile_1.DEFAULT_PERFORMANCE_PROFILE, enabled = false) {
        this.sampleRate = Math.max(8000, sampleRate);
        this.activeProfile = activeProfile;
        this.enabled = enabled;
        const perf = typeof globalThis !== 'undefined' ? globalThis.performance : undefined;
        this.getTimeMs = perf && typeof perf.now === 'function' ? () => perf.now() : () => Date.now();
    }
    isEnabled() {
        return this.enabled;
    }
    setEnabled(enabled) {
        const next = Boolean(enabled);
        if (next !== this.enabled) {
            this.enabled = next;
            if (next) {
                this.resetCounters();
            }
        }
    }
    setProfile(profile) {
        this.activeProfile = profile;
    }
    getProfile() {
        return this.activeProfile;
    }
    setSampleRate(sampleRate) {
        this.sampleRate = Math.max(8000, sampleRate);
    }
    now() {
        return this.getTimeMs();
    }
    resetCounters() {
        this.lastBlockSize = 0;
        this.blockCount = 0;
        this.totalProcessedSamples = 0;
        this.totalBlockMs = 0;
        this.budgetMs = 0;
        this.lastBlockMs = 0;
        this.avgBlockMs = 0;
        this.emaBlockMs = 0;
        this.maxBlockMs = 0;
        this.cpuLoadPercent = 0;
        this.peakCpuLoadPercent = 0;
        this.overrunCount = 0;
        this.vectorizedLinearChains = 0;
        this.idleGatedChains = 0;
        this.activeRoutingChains = 0;
        this.ringWriteIdx = 0;
        this.ringCount = 0;
    }
    recordBlock(elapsedMs, blockSize, vectorizedLinearChains = 0, idleGatedChains = 0, activeRoutingChains = 0) {
        const safeElapsed = Number.isFinite(elapsedMs) && elapsedMs >= 0 ? elapsedMs : 0;
        const safeSamples = blockSize > 0 ? blockSize : 0;
        const budget = safeSamples > 0 ? (safeSamples / this.sampleRate) * 1000 : 0;
        this.blockCount += 1;
        this.lastBlockSize = safeSamples;
        this.totalProcessedSamples += safeSamples;
        this.budgetMs = budget;
        this.lastBlockMs = safeElapsed;
        this.totalBlockMs += safeElapsed;
        this.sampleRing[this.ringWriteIdx] = safeElapsed;
        this.ringWriteIdx = (this.ringWriteIdx + 1) & PERF_RING_MASK;
        if (this.ringCount < PERF_RING_CAPACITY) {
            this.ringCount += 1;
        }
        if (this.blockCount === 1) {
            this.emaBlockMs = safeElapsed;
            this.maxBlockMs = safeElapsed;
        }
        else {
            this.emaBlockMs += 0.12 * (safeElapsed - this.emaBlockMs);
            if (safeElapsed > this.maxBlockMs) {
                this.maxBlockMs = safeElapsed;
            }
        }
        this.avgBlockMs = this.totalBlockMs / this.blockCount;
        if (budget > 0) {
            this.cpuLoadPercent = (this.emaBlockMs / budget) * 100;
            const peakLoad = (this.maxBlockMs / budget) * 100;
            if (peakLoad > this.peakCpuLoadPercent) {
                this.peakCpuLoadPercent = peakLoad;
            }
            if (safeElapsed > budget) {
                this.overrunCount += 1;
            }
        }
        this.vectorizedLinearChains = vectorizedLinearChains;
        this.idleGatedChains = idleGatedChains;
        this.activeRoutingChains = activeRoutingChains;
    }
    updateChainCounters(vectorizedLinearChains, idleGatedChains, activeRoutingChains) {
        this.vectorizedLinearChains = vectorizedLinearChains;
        this.idleGatedChains = idleGatedChains;
        this.activeRoutingChains = activeRoutingChains;
    }
    fillSnapshot(out) {
        let p50 = 0;
        let p95 = 0;
        let p99 = 0;
        const n = this.ringCount;
        if (n > 0) {
            for (let i = 0; i < n; i++) {
                this.sortedScratch[i] = this.sampleRing[i];
            }
            if (n > 1) {
                sortFloat64SliceInPlace(this.sortedScratch, 0, n - 1);
            }
            p50 = this.sortedScratch[Math.min(n - 1, Math.floor((n - 1) * 0.5))];
            p95 = this.sortedScratch[Math.min(n - 1, Math.floor((n - 1) * 0.95))];
            p99 = this.sortedScratch[Math.min(n - 1, Math.floor((n - 1) * 0.99))];
        }
        out.enabled = this.enabled;
        out.activeProfile = this.activeProfile;
        out.sampleRate = this.sampleRate;
        out.lastBlockSize = this.lastBlockSize;
        out.blockCount = this.blockCount;
        out.totalProcessedSamples = this.totalProcessedSamples;
        out.budgetMs = this.budgetMs;
        out.lastBlockMs = this.lastBlockMs;
        out.avgBlockMs = this.avgBlockMs;
        out.p50BlockMs = p50;
        out.p95BlockMs = p95;
        out.p99BlockMs = p99;
        out.maxBlockMs = this.maxBlockMs;
        out.cpuLoadPercent = this.cpuLoadPercent;
        out.peakCpuLoadPercent = this.peakCpuLoadPercent;
        out.overrunCount = this.overrunCount;
        out.vectorizedLinearChains = this.vectorizedLinearChains;
        out.idleGatedChains = this.idleGatedChains;
        out.activeRoutingChains = this.activeRoutingChains;
        return out;
    }
}
exports.PerformanceInstrumentationTracker = PerformanceInstrumentationTracker;
