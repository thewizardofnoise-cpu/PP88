/**
 * Lock-free Single-Producer / Single-Consumer (SPSC) binary slot ring over SharedArrayBuffer.
 * Zero heap allocations, zero mutexes, deterministic bounded queue depth, and atomic stage metrics
 * with P95/P99/jitter windows between NativeHostClient IPC I/O and CaseNativeDspWorker.
 */

export const SAB_CONTROL_INTS = 32;
export const SAB_MAX_SLOTS = 8; // Tight hardware cap (8 * 64f = 512f = 10.67 ms hard ring bound)
export const SAB_ACTIVE_CAPTURE_CAP = 2; // Keep at most 2 active capture blocks (<= 2.67 ms @ 64f/48kHz)
export const SAB_SLOT_META_INTS = 8; // [frames, channels, sampleRateHz, seqLow, enqLo, enqHi, origLo, origHi]
export const SAB_MAX_FLOATS_PER_SLOT = 4096 * 8;
export const SAB_METRIC_WINDOW = 256; // Lock-free fixed ring per metric for P95/P99/jitter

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

export interface SabAudioRingViews {
  sab: SharedArrayBuffer;
  ctrl: Int32Array;
  meta: Int32Array;
  capWaitSamples: Int32Array;
  dspSamples: Int32Array;
  renderWaitSamples: Int32Array;
  audio: Float32Array;
}

export interface SabMetricSummary {
  avgUs: number;
  p95Us: number;
  p99Us: number;
  maxUs: number;
  jitterUs: number;
  sampleCount: number;
}

export function nowMonotonicUs(): number {
  if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
    return Math.round(performance.now() * 1000);
  }
  return Date.now() * 1000;
}

function encodeU48(tsUs: number): [number, number] {
  const safe = Number.isFinite(tsUs) && tsUs > 0 ? Math.floor(tsUs) : 0;
  const lo = safe & 0x7fffffff;
  const hi = Math.floor(safe / 0x80000000) & 0x7fffffff;
  return [lo, hi];
}

function decodeU48(lo: number, hi: number): number {
  return (hi & 0x7fffffff) * 0x80000000 + (lo & 0x7fffffff);
}

export function createSabAudioRingBuffer(): SabAudioRingViews {
  const ctrlBytes = SAB_CONTROL_INTS * Int32Array.BYTES_PER_ELEMENT;
  const metaBytes = SAB_MAX_SLOTS * SAB_SLOT_META_INTS * Int32Array.BYTES_PER_ELEMENT;
  const metricBytes = 3 * SAB_METRIC_WINDOW * Int32Array.BYTES_PER_ELEMENT;
  const audioBytes = SAB_MAX_SLOTS * SAB_MAX_FLOATS_PER_SLOT * Float32Array.BYTES_PER_ELEMENT;
  const sab = new SharedArrayBuffer(ctrlBytes + metaBytes + metricBytes + audioBytes);
  return attachSabAudioRingBuffer(sab);
}

export function attachSabAudioRingBuffer(sab: SharedArrayBuffer): SabAudioRingViews {
  const ctrlBytes = SAB_CONTROL_INTS * Int32Array.BYTES_PER_ELEMENT;
  const metaBytes = SAB_MAX_SLOTS * SAB_SLOT_META_INTS * Int32Array.BYTES_PER_ELEMENT;
  const oneWinBytes = SAB_METRIC_WINDOW * Int32Array.BYTES_PER_ELEMENT;
  const winBase = ctrlBytes + metaBytes;
  const audioBase = winBase + 3 * oneWinBytes;
  return {
    sab,
    ctrl: new Int32Array(sab, 0, SAB_CONTROL_INTS),
    meta: new Int32Array(sab, ctrlBytes, SAB_MAX_SLOTS * SAB_SLOT_META_INTS),
    capWaitSamples: new Int32Array(sab, winBase, SAB_METRIC_WINDOW),
    dspSamples: new Int32Array(sab, winBase + oneWinBytes, SAB_METRIC_WINDOW),
    renderWaitSamples: new Int32Array(sab, winBase + 2 * oneWinBytes, SAB_METRIC_WINDOW),
    audio: new Float32Array(sab, audioBase, SAB_MAX_SLOTS * SAB_MAX_FLOATS_PER_SLOT),
  };
}

export function getSabPendingSlots(ring: SabAudioRingViews): number {
  const w = Atomics.load(ring.ctrl, CTRL_WRITE_IDX);
  const r = Atomics.load(ring.ctrl, CTRL_READ_IDX);
  return Math.max(0, w - r);
}

export function pushSabAudioBlock(
  ring: SabAudioRingViews,
  samples: Float32Array,
  frames: number,
  channels: number,
  sampleRateHz: number,
  seq: number,
  originTsUs = 0
): boolean {
  const sampleCount = frames * channels;
  if (sampleCount <= 0 || sampleCount > SAB_MAX_FLOATS_PER_SLOT) return false;

  const w = Atomics.load(ring.ctrl, CTRL_WRITE_IDX);
  const r = Atomics.load(ring.ctrl, CTRL_READ_IDX);
  if (w - r >= SAB_MAX_SLOTS) {
    Atomics.add(ring.ctrl, CTRL_DROP_COUNT, 1);
    return false;
  }

  const slot = w & (SAB_MAX_SLOTS - 1);
  const metaBase = slot * SAB_SLOT_META_INTS;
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

  const audioBase = slot * SAB_MAX_FLOATS_PER_SLOT;
  ring.audio.set(samples.subarray(0, sampleCount), audioBase);

  Atomics.store(ring.ctrl, CTRL_WRITE_IDX, w + 1);
  Atomics.add(ring.ctrl, CTRL_NOTIFY_SEQ, 1);
  Atomics.notify(ring.ctrl, CTRL_NOTIFY_SEQ, 1);
  return true;
}

export interface SabPoppedBlock {
  ok: true;
  frames: number;
  channels: number;
  sampleRateHz: number;
  seq: number;
  enqueueTsUs: number;
  originTsUs: number;
  trimmedStaleBlocks: number;
}

/**
 * Consumer-side bounded pop: if backlog exceeds maxBacklogSlots, explicitly trims the oldest
 * stale blocks (incrementing CTRL_STALE_DROPS) so live monitoring/DSP never plays ancient audio.
 */
export function popSabAudioBlockInto(
  ring: SabAudioRingViews,
  dst: Float32Array,
  maxBacklogSlots = SAB_MAX_SLOTS
): SabPoppedBlock | { ok: false } {
  let r = Atomics.load(ring.ctrl, CTRL_READ_IDX);
  const w = Atomics.load(ring.ctrl, CTRL_WRITE_IDX);
  if (w === r) return { ok: false };

  let trimmedStaleBlocks = 0;
  const pending = w - r;
  if (maxBacklogSlots > 0 && pending > maxBacklogSlots) {
    trimmedStaleBlocks = pending - maxBacklogSlots;
    r += trimmedStaleBlocks;
    Atomics.store(ring.ctrl, CTRL_READ_IDX, r);
    Atomics.add(ring.ctrl, CTRL_STALE_DROPS, trimmedStaleBlocks);
  }

  const slot = r & (SAB_MAX_SLOTS - 1);
  const metaBase = slot * SAB_SLOT_META_INTS;
  const frames = ring.meta[metaBase];
  const channels = ring.meta[metaBase + 1];
  const sampleRateHz = ring.meta[metaBase + 2];
  const seq = ring.meta[metaBase + 3];
  const enqueueTsUs = decodeU48(ring.meta[metaBase + 4], ring.meta[metaBase + 5]);
  const originTsUs = decodeU48(ring.meta[metaBase + 6], ring.meta[metaBase + 7]);

  const sampleCount = frames * channels;
  if (sampleCount > 0 && sampleCount <= dst.length) {
    const audioBase = slot * SAB_MAX_FLOATS_PER_SLOT;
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

export function markSabShutdown(ring: SabAudioRingViews): void {
  Atomics.store(ring.ctrl, CTRL_SHUTDOWN, 1);
  Atomics.add(ring.ctrl, CTRL_NOTIFY_SEQ, 1);
  Atomics.notify(ring.ctrl, CTRL_NOTIFY_SEQ, 1);
}

export function isSabShutdown(ring: SabAudioRingViews): boolean {
  return Atomics.load(ring.ctrl, CTRL_SHUTDOWN) !== 0;
}

export function waitSabNotify(ring: SabAudioRingViews, lastSeq: number, timeoutMs: number): number {
  const cur = Atomics.load(ring.ctrl, CTRL_NOTIFY_SEQ);
  if (
    cur !== lastSeq ||
    Atomics.load(ring.ctrl, CTRL_WRITE_IDX) !== Atomics.load(ring.ctrl, CTRL_READ_IDX)
  ) {
    return cur;
  }
  Atomics.wait(ring.ctrl, CTRL_NOTIFY_SEQ, cur, Math.min(Math.max(1, timeoutMs), 5));
  return Atomics.load(ring.ctrl, CTRL_NOTIFY_SEQ);
}

export function recordSabStageTiming(
  ring: SabAudioRingViews,
  kind: 'capWait' | 'dsp' | 'renderWait',
  micros: number
): void {
  const clamped = Math.max(0, Math.min(1000000, Math.round(micros)));
  const posCtrlIdx =
    kind === 'capWait'
      ? CTRL_CAP_WAIT_POS
      : kind === 'dsp'
        ? CTRL_DSP_HIST_POS
        : CTRL_RENDER_WAIT_POS;
  const targetArr =
    kind === 'capWait'
      ? ring.capWaitSamples
      : kind === 'dsp'
        ? ring.dspSamples
        : ring.renderWaitSamples;
  const idx = Atomics.add(ring.ctrl, posCtrlIdx, 1) & (SAB_METRIC_WINDOW - 1);
  Atomics.store(targetArr, idx, clamped);
}

export function recordSabWorkerControlEvent(
  ring: SabAudioRingViews,
  event: 'deadlineMiss' | 'sequenceGap' | 'recoveredBlock'
): void {
  if (event === 'deadlineMiss') {
    Atomics.add(ring.ctrl, CTRL_DEADLINE_MISSES, 1);
  } else if (event === 'sequenceGap') {
    Atomics.add(ring.ctrl, CTRL_SEQUENCE_GAPS, 1);
  } else {
    Atomics.add(ring.ctrl, CTRL_RECOVERED_BLOCKS, 1);
  }
}

export function writeSabDspMetrics(
  ring: SabAudioRingViews,
  avgUs: number,
  maxUs: number,
  blocksProcessed: number
): void {
  Atomics.store(ring.ctrl, CTRL_DSP_AVG_US_X10, Math.round(avgUs * 10));
  Atomics.store(ring.ctrl, CTRL_DSP_MAX_US_X10, Math.round(maxUs * 10));
  Atomics.store(ring.ctrl, CTRL_BLOCKS_PROCESSED, blocksProcessed | 0);
}

const summaryScratch = new Int32Array(SAB_METRIC_WINDOW);

export function summarizeSabTimingWindow(
  samples: Int32Array,
  writtenCount: number
): SabMetricSummary {
  const count = Math.min(Math.max(0, writtenCount >>> 0), SAB_METRIC_WINDOW);
  if (count === 0) {
    return { avgUs: 0, p95Us: 0, p99Us: 0, maxUs: 0, jitterUs: 0, sampleCount: 0 };
  }
  let sum = 0;
  let maxV = 0;
  for (let i = 0; i < count; i++) {
    const v = Atomics.load(samples, i);
    summaryScratch[i] = v;
    sum += v;
    if (v > maxV) maxV = v;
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

export function readSabDspMetrics(
  captureRing: SabAudioRingViews | null,
  renderRing: SabAudioRingViews | null
): {
  dspAvgUs: number;
  dspP95Us: number;
  dspP99Us: number;
  dspMaxUs: number;
  dspJitterUs: number;
  sabCaptureWaitAvgUs: number;
  sabCaptureWaitP99Us: number;
  sabCaptureWaitMaxUs: number;
  sabRenderWaitAvgUs: number;
  sabRenderWaitP99Us: number;
  sabRenderWaitMaxUs: number;
  blocksProcessed: number;
  sabDrops: number;
  captureSabStaleDrops: number;
  renderSabOverflowDrops: number;
  workerDeadlineMisses: number;
  workerSequenceGaps: number;
  workerRecoveredBlocks: number;
  sabCaptureDepthSlots: number;
  sabRenderDepthSlots: number;
} {
  const dspWin = renderRing
    ? summarizeSabTimingWindow(
        renderRing.dspSamples,
        Atomics.load(renderRing.ctrl, CTRL_DSP_HIST_POS)
      )
    : { avgUs: 0, p95Us: 0, p99Us: 0, maxUs: 0, jitterUs: 0, sampleCount: 0 };
  const capWin = captureRing
    ? summarizeSabTimingWindow(
        captureRing.capWaitSamples,
        Atomics.load(captureRing.ctrl, CTRL_CAP_WAIT_POS)
      )
    : { avgUs: 0, p95Us: 0, p99Us: 0, maxUs: 0, jitterUs: 0, sampleCount: 0 };
  const renWin = renderRing
    ? summarizeSabTimingWindow(
        renderRing.renderWaitSamples,
        Atomics.load(renderRing.ctrl, CTRL_RENDER_WAIT_POS)
      )
    : { avgUs: 0, p95Us: 0, p99Us: 0, maxUs: 0, jitterUs: 0, sampleCount: 0 };

  const capStale = captureRing ? Atomics.load(captureRing.ctrl, CTRL_STALE_DROPS) >>> 0 : 0;
  const capDrop = captureRing ? Atomics.load(captureRing.ctrl, CTRL_DROP_COUNT) >>> 0 : 0;
  const renDrop = renderRing ? Atomics.load(renderRing.ctrl, CTRL_DROP_COUNT) >>> 0 : 0;
  const renStale = renderRing ? Atomics.load(renderRing.ctrl, CTRL_STALE_DROPS) >>> 0 : 0;

  return {
    dspAvgUs:
      dspWin.sampleCount > 0
        ? dspWin.avgUs
        : renderRing
          ? Atomics.load(renderRing.ctrl, CTRL_DSP_AVG_US_X10) / 10
          : 0,
    dspP95Us: dspWin.p95Us,
    dspP99Us: dspWin.p99Us,
    dspMaxUs:
      dspWin.sampleCount > 0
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
