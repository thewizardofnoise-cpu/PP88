"use strict";
/**
 * Lock-free Single-Producer / Single-Consumer (SPSC) binary slot ring over SharedArrayBuffer.
 * Zero heap allocations, zero mutexes, deterministic bounded queue depth, and atomic stage metrics
 * with P95/P99/jitter windows between NativeHostClient IPC I/O and CaseNativeDspWorker.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.SAB_METRIC_WINDOW = exports.SAB_MAX_FLOATS_PER_SLOT = exports.SAB_SLOT_META_INTS = exports.SAB_ACTIVE_CAPTURE_CAP = exports.SAB_MAX_SLOTS = exports.SAB_CONTROL_INTS = void 0;
exports.nowMonotonicUs = nowMonotonicUs;
exports.createSabAudioRingBuffer = createSabAudioRingBuffer;
exports.attachSabAudioRingBuffer = attachSabAudioRingBuffer;
exports.getSabPendingSlots = getSabPendingSlots;
exports.pushSabAudioBlock = pushSabAudioBlock;
exports.popSabAudioBlockInto = popSabAudioBlockInto;
exports.markSabShutdown = markSabShutdown;
exports.isSabShutdown = isSabShutdown;
exports.waitSabNotify = waitSabNotify;
exports.recordSabStageTiming = recordSabStageTiming;
exports.recordSabWorkerControlEvent = recordSabWorkerControlEvent;
exports.writeSabDspMetrics = writeSabDspMetrics;
exports.summarizeSabTimingWindow = summarizeSabTimingWindow;
exports.readSabDspMetrics = readSabDspMetrics;
exports.SAB_CONTROL_INTS = 32;
exports.SAB_MAX_SLOTS = 8; // Tight hardware cap (8 * 64f = 512f = 10.67 ms hard ring bound)
exports.SAB_ACTIVE_CAPTURE_CAP = 2; // Keep at most 2 active capture blocks (<= 2.67 ms @ 64f/48kHz)
exports.SAB_SLOT_META_INTS = 8; // [frames, channels, sampleRateHz, seqLow, enqLo, enqHi, origLo, origHi]
exports.SAB_MAX_FLOATS_PER_SLOT = 4096 * 8;
exports.SAB_METRIC_WINDOW = 256; // Lock-free fixed ring per metric for P95/P99/jitter
const CTRL_WRITE_IDX = 0;
const CTRL_READ_IDX = 1;
const CTRL_NOTIFY_SEQ = 2;
const CTRL_SHUTDOWN = 3;
const CTRL_DSP_AVG_US_X10 = 4;
const CTRL_DSP_MAX_US_X10 = 5;
const CTRL_BLOCKS_PROCESSED = 6;
const CTRL_DROP_COUNT = 7;
const CTRL_STALE_DROPS = 8;
const CTRL_DEADLINE_MISSES = 9;
const CTRL_SEQUENCE_GAPS = 10;
const CTRL_RECOVERED_BLOCKS = 11;
const CTRL_CAP_WAIT_POS = 12;
const CTRL_DSP_HIST_POS = 13;
const CTRL_RENDER_WAIT_POS = 14;
function nowMonotonicUs() {
    if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
        return Math.round(performance.now() * 1000);
    }
    return Date.now() * 1000;
}
function encodeU48(tsUs) {
    const safe = Number.isFinite(tsUs) && tsUs > 0 ? Math.floor(tsUs) : 0;
    const lo = safe & 0x7fffffff;
    const hi = Math.floor(safe / 0x80000000) & 0x7fffffff;
    return [lo, hi];
}
function decodeU48(lo, hi) {
    return (hi & 0x7fffffff) * 0x80000000 + (lo & 0x7fffffff);
}
function createSabAudioRingBuffer() {
    const ctrlBytes = exports.SAB_CONTROL_INTS * Int32Array.BYTES_PER_ELEMENT;
    const metaBytes = exports.SAB_MAX_SLOTS * exports.SAB_SLOT_META_INTS * Int32Array.BYTES_PER_ELEMENT;
    const metricBytes = 3 * exports.SAB_METRIC_WINDOW * Int32Array.BYTES_PER_ELEMENT;
    const audioBytes = exports.SAB_MAX_SLOTS * exports.SAB_MAX_FLOATS_PER_SLOT * Float32Array.BYTES_PER_ELEMENT;
    const sab = new SharedArrayBuffer(ctrlBytes + metaBytes + metricBytes + audioBytes);
    return attachSabAudioRingBuffer(sab);
}
function attachSabAudioRingBuffer(sab) {
    const ctrlBytes = exports.SAB_CONTROL_INTS * Int32Array.BYTES_PER_ELEMENT;
    const metaBytes = exports.SAB_MAX_SLOTS * exports.SAB_SLOT_META_INTS * Int32Array.BYTES_PER_ELEMENT;
    const oneWinBytes = exports.SAB_METRIC_WINDOW * Int32Array.BYTES_PER_ELEMENT;
    const winBase = ctrlBytes + metaBytes;
    const audioBase = winBase + 3 * oneWinBytes;
    return {
        sab,
        ctrl: new Int32Array(sab, 0, exports.SAB_CONTROL_INTS),
        meta: new Int32Array(sab, ctrlBytes, exports.SAB_MAX_SLOTS * exports.SAB_SLOT_META_INTS),
        capWaitSamples: new Int32Array(sab, winBase, exports.SAB_METRIC_WINDOW),
        dspSamples: new Int32Array(sab, winBase + oneWinBytes, exports.SAB_METRIC_WINDOW),
        renderWaitSamples: new Int32Array(sab, winBase + 2 * oneWinBytes, exports.SAB_METRIC_WINDOW),
        audio: new Float32Array(sab, audioBase, exports.SAB_MAX_SLOTS * exports.SAB_MAX_FLOATS_PER_SLOT),
    };
}
function getSabPendingSlots(ring) {
    const w = Atomics.load(ring.ctrl, CTRL_WRITE_IDX);
    const r = Atomics.load(ring.ctrl, CTRL_READ_IDX);
    return Math.max(0, w - r);
}
function pushSabAudioBlock(ring, samples, frames, channels, sampleRateHz, seq, originTsUs = 0) {
    const sampleCount = frames * channels;
    if (sampleCount <= 0 || sampleCount > exports.SAB_MAX_FLOATS_PER_SLOT)
        return false;
    const w = Atomics.load(ring.ctrl, CTRL_WRITE_IDX);
    const r = Atomics.load(ring.ctrl, CTRL_READ_IDX);
    if (w - r >= exports.SAB_MAX_SLOTS) {
        Atomics.add(ring.ctrl, CTRL_DROP_COUNT, 1);
        return false;
    }
    const slot = w & (exports.SAB_MAX_SLOTS - 1);
    const metaBase = slot * exports.SAB_SLOT_META_INTS;
    const enqueueUs = nowMonotonicUs();
    const [enqLo, enqHi] = encodeU48(enqueueUs);
    const [origLo, origHi] = encodeU48(originTsUs > 0 ? originTsUs : enqueueUs);
    ring.meta[metaBase] = frames;
    ring.meta[metaBase + 1] = channels;
    ring.meta[metaBase + 2] = sampleRateHz;
    ring.meta[metaBase + 3] = seq | 0;
    ring.meta[metaBase + 4] = enqLo;
    ring.meta[metaBase + 5] = enqHi;
    ring.meta[metaBase + 6] = origLo;
    ring.meta[metaBase + 7] = origHi;
    const audioBase = slot * exports.SAB_MAX_FLOATS_PER_SLOT;
    ring.audio.set(samples.subarray(0, sampleCount), audioBase);
    Atomics.store(ring.ctrl, CTRL_WRITE_IDX, w + 1);
    Atomics.add(ring.ctrl, CTRL_NOTIFY_SEQ, 1);
    Atomics.notify(ring.ctrl, CTRL_NOTIFY_SEQ, 1);
    return true;
}
/**
 * Consumer-side bounded pop: if backlog exceeds maxBacklogSlots, explicitly trims the oldest
 * stale blocks (incrementing CTRL_STALE_DROPS) so live monitoring/DSP never plays ancient audio.
 */
function popSabAudioBlockInto(ring, dst, maxBacklogSlots = exports.SAB_MAX_SLOTS) {
    let r = Atomics.load(ring.ctrl, CTRL_READ_IDX);
    const w = Atomics.load(ring.ctrl, CTRL_WRITE_IDX);
    if (w === r)
        return { ok: false };
    let trimmedStaleBlocks = 0;
    const pending = w - r;
    if (maxBacklogSlots > 0 && pending > maxBacklogSlots) {
        trimmedStaleBlocks = pending - maxBacklogSlots;
        r += trimmedStaleBlocks;
        Atomics.store(ring.ctrl, CTRL_READ_IDX, r);
        Atomics.add(ring.ctrl, CTRL_STALE_DROPS, trimmedStaleBlocks);
    }
    const slot = r & (exports.SAB_MAX_SLOTS - 1);
    const metaBase = slot * exports.SAB_SLOT_META_INTS;
    const frames = ring.meta[metaBase];
    const channels = ring.meta[metaBase + 1];
    const sampleRateHz = ring.meta[metaBase + 2];
    const seq = ring.meta[metaBase + 3];
    const enqueueTsUs = decodeU48(ring.meta[metaBase + 4], ring.meta[metaBase + 5]);
    const originTsUs = decodeU48(ring.meta[metaBase + 6], ring.meta[metaBase + 7]);
    const sampleCount = frames * channels;
    if (sampleCount > 0 && sampleCount <= dst.length) {
        const audioBase = slot * exports.SAB_MAX_FLOATS_PER_SLOT;
        dst.set(ring.audio.subarray(audioBase, audioBase + sampleCount), 0);
    }
    Atomics.store(ring.ctrl, CTRL_READ_IDX, r + 1);
    return {
        ok: true,
        frames,
        channels,
        sampleRateHz,
        seq,
        enqueueTsUs,
        originTsUs,
        trimmedStaleBlocks,
    };
}
function markSabShutdown(ring) {
    Atomics.store(ring.ctrl, CTRL_SHUTDOWN, 1);
    Atomics.add(ring.ctrl, CTRL_NOTIFY_SEQ, 1);
    Atomics.notify(ring.ctrl, CTRL_NOTIFY_SEQ, 1);
}
function isSabShutdown(ring) {
    return Atomics.load(ring.ctrl, CTRL_SHUTDOWN) !== 0;
}
function waitSabNotify(ring, lastSeq, timeoutMs) {
    const cur = Atomics.load(ring.ctrl, CTRL_NOTIFY_SEQ);
    if (cur !== lastSeq ||
        Atomics.load(ring.ctrl, CTRL_WRITE_IDX) !== Atomics.load(ring.ctrl, CTRL_READ_IDX)) {
        return cur;
    }
    Atomics.wait(ring.ctrl, CTRL_NOTIFY_SEQ, cur, Math.min(Math.max(1, timeoutMs), 5));
    return Atomics.load(ring.ctrl, CTRL_NOTIFY_SEQ);
}
function recordSabStageTiming(ring, kind, micros) {
    const clamped = Math.max(0, Math.min(1000000, Math.round(micros)));
    const posCtrlIdx = kind === 'capWait'
        ? CTRL_CAP_WAIT_POS
        : kind === 'dsp'
            ? CTRL_DSP_HIST_POS
            : CTRL_RENDER_WAIT_POS;
    const targetArr = kind === 'capWait'
        ? ring.capWaitSamples
        : kind === 'dsp'
            ? ring.dspSamples
            : ring.renderWaitSamples;
    const idx = Atomics.add(ring.ctrl, posCtrlIdx, 1) & (exports.SAB_METRIC_WINDOW - 1);
    Atomics.store(targetArr, idx, clamped);
}
function recordSabWorkerControlEvent(ring, event) {
    if (event === 'deadlineMiss') {
        Atomics.add(ring.ctrl, CTRL_DEADLINE_MISSES, 1);
    }
    else if (event === 'sequenceGap') {
        Atomics.add(ring.ctrl, CTRL_SEQUENCE_GAPS, 1);
    }
    else {
        Atomics.add(ring.ctrl, CTRL_RECOVERED_BLOCKS, 1);
    }
}
function writeSabDspMetrics(ring, avgUs, maxUs, blocksProcessed) {
    Atomics.store(ring.ctrl, CTRL_DSP_AVG_US_X10, Math.round(avgUs * 10));
    Atomics.store(ring.ctrl, CTRL_DSP_MAX_US_X10, Math.round(maxUs * 10));
    Atomics.store(ring.ctrl, CTRL_BLOCKS_PROCESSED, blocksProcessed | 0);
}
const summaryScratch = new Int32Array(exports.SAB_METRIC_WINDOW);
function summarizeSabTimingWindow(samples, writtenCount) {
    const count = Math.min(Math.max(0, writtenCount >>> 0), exports.SAB_METRIC_WINDOW);
    if (count === 0) {
        return { avgUs: 0, p95Us: 0, p99Us: 0, maxUs: 0, jitterUs: 0, sampleCount: 0 };
    }
    let sum = 0;
    let maxV = 0;
    for (let i = 0; i < count; i++) {
        const v = Atomics.load(samples, i);
        summaryScratch[i] = v;
        sum += v;
        if (v > maxV)
            maxV = v;
    }
    const avgUs = sum / count;
    let absDev = 0;
    for (let i = 0; i < count; i++) {
        absDev += Math.abs(summaryScratch[i] - avgUs);
    }
    const jitterUs = absDev / count;
    const view = summaryScratch.subarray(0, count);
    view.sort();
    const idx95 = Math.min(count - 1, Math.floor(0.95 * (count - 1)));
    const idx99 = Math.min(count - 1, Math.floor(0.99 * (count - 1)));
    return {
        avgUs,
        p95Us: view[idx95],
        p99Us: view[idx99],
        maxUs: maxV,
        jitterUs,
        sampleCount: count,
    };
}
function readSabDspMetrics(captureRing, renderRing) {
    const dspWin = renderRing
        ? summarizeSabTimingWindow(renderRing.dspSamples, Atomics.load(renderRing.ctrl, CTRL_DSP_HIST_POS))
        : { avgUs: 0, p95Us: 0, p99Us: 0, maxUs: 0, jitterUs: 0, sampleCount: 0 };
    const capWin = captureRing
        ? summarizeSabTimingWindow(captureRing.capWaitSamples, Atomics.load(captureRing.ctrl, CTRL_CAP_WAIT_POS))
        : { avgUs: 0, p95Us: 0, p99Us: 0, maxUs: 0, jitterUs: 0, sampleCount: 0 };
    const renWin = renderRing
        ? summarizeSabTimingWindow(renderRing.renderWaitSamples, Atomics.load(renderRing.ctrl, CTRL_RENDER_WAIT_POS))
        : { avgUs: 0, p95Us: 0, p99Us: 0, maxUs: 0, jitterUs: 0, sampleCount: 0 };
    const capStale = captureRing ? Atomics.load(captureRing.ctrl, CTRL_STALE_DROPS) >>> 0 : 0;
    const capDrop = captureRing ? Atomics.load(captureRing.ctrl, CTRL_DROP_COUNT) >>> 0 : 0;
    const renDrop = renderRing ? Atomics.load(renderRing.ctrl, CTRL_DROP_COUNT) >>> 0 : 0;
    const renStale = renderRing ? Atomics.load(renderRing.ctrl, CTRL_STALE_DROPS) >>> 0 : 0;
    return {
        dspAvgUs: dspWin.sampleCount > 0
            ? dspWin.avgUs
            : renderRing
                ? Atomics.load(renderRing.ctrl, CTRL_DSP_AVG_US_X10) / 10
                : 0,
        dspP95Us: dspWin.p95Us,
        dspP99Us: dspWin.p99Us,
        dspMaxUs: dspWin.sampleCount > 0
            ? dspWin.maxUs
            : renderRing
                ? Atomics.load(renderRing.ctrl, CTRL_DSP_MAX_US_X10) / 10
                : 0,
        dspJitterUs: dspWin.jitterUs,
        sabCaptureWaitAvgUs: capWin.avgUs,
        sabCaptureWaitP99Us: capWin.p99Us,
        sabCaptureWaitMaxUs: capWin.maxUs,
        sabRenderWaitAvgUs: renWin.avgUs,
        sabRenderWaitP99Us: renWin.p99Us,
        sabRenderWaitMaxUs: renWin.maxUs,
        blocksProcessed: renderRing ? Atomics.load(renderRing.ctrl, CTRL_BLOCKS_PROCESSED) >>> 0 : 0,
        sabDrops: capDrop + renDrop,
        captureSabStaleDrops: capStale + capDrop,
        renderSabOverflowDrops: renDrop + renStale,
        workerDeadlineMisses: renderRing
            ? Atomics.load(renderRing.ctrl, CTRL_DEADLINE_MISSES) >>> 0
            : 0,
        workerSequenceGaps: captureRing
            ? Atomics.load(captureRing.ctrl, CTRL_SEQUENCE_GAPS) >>> 0
            : 0,
        workerRecoveredBlocks: renderRing
            ? Atomics.load(renderRing.ctrl, CTRL_RECOVERED_BLOCKS) >>> 0
            : 0,
        sabCaptureDepthSlots: captureRing ? getSabPendingSlots(captureRing) : 0,
        sabRenderDepthSlots: renderRing ? getSabPendingSlots(renderRing) : 0,
    };
}
