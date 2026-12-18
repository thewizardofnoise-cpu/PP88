import { parentPort, workerData } from 'node:worker_threads';
import type { WorkletInboundMessage } from '../../src/engine/WorkletProcessorCore';
import { CaseNativeDspSession } from './CaseNativeDspSession';
import {
  attachSabAudioRingBuffer,
  isSabShutdown,
  nowMonotonicUs,
  popSabAudioBlockInto,
  pushSabAudioBlock,
  recordSabStageTiming,
  recordSabWorkerControlEvent,
  SAB_ACTIVE_CAPTURE_CAP,
  waitSabNotify,
  writeSabDspMetrics,
} from './SharedAudioRingSab';

interface WorkerInitData {
  captureSab: SharedArrayBuffer;
  renderSab: SharedArrayBuffer;
  sampleRateHz: number;
}

type WorkerControlMessage =
  | { kind: 'dsp-inbound'; msg: WorkletInboundMessage }
  | { kind: 'reconfigure'; sampleRateHz: number; projectSampleRateHz?: number }
  | { kind: 'pump' }
  | { kind: 'shutdown' };

if (!parentPort) {
  throw new Error('CaseNativeDspWorker debe ejecutarse dentro de un worker_threads.Worker.');
}

const init = workerData as WorkerInitData;
const captureRing = attachSabAudioRingBuffer(init.captureSab);
const renderRing = attachSabAudioRingBuffer(init.renderSab);

const dspSession = new CaseNativeDspSession({
  sampleRateHz: init.sampleRateHz || 48000,
  projectSampleRateHz: init.sampleRateHz || 48000,
  onOutbound: (msg) => {
    parentPort?.postMessage({ kind: 'dsp-outbound', msg });
  },
});

const inputScratch = new Float32Array(4096 * 8);
let running = true;
let lastNotifySeq = Atomics.load(captureRing.ctrl, 2);
let lastProcessedSeq = 0;

function drainCaptureRing(): number {
  let processedAny = 0;
  while (running) {
    // Enforce active queue ceiling <= 2 blocks so stalled scheduling never accumulates stale audio
    const popped = popSabAudioBlockInto(captureRing, inputScratch, SAB_ACTIVE_CAPTURE_CAP);
    if (!popped.ok) break;

    if (popped.trimmedStaleBlocks > 0) {
      recordSabWorkerControlEvent(renderRing, 'recoveredBlock');
    }

    // Verify strict monotonic sequence ordering without duplicates or backwards blocks
    if (lastProcessedSeq > 0) {
      if (popped.seq <= lastProcessedSeq) {
        recordSabWorkerControlEvent(captureRing, 'sequenceGap');
        continue;
      }
      const expectedNextSeq = (lastProcessedSeq + 1 + popped.trimmedStaleBlocks) | 0;
      if (popped.seq !== expectedNextSeq) {
        recordSabWorkerControlEvent(captureRing, 'sequenceGap');
      }
    }
    lastProcessedSeq = popped.seq;

    const popTsUs = nowMonotonicUs();
    if (popped.enqueueTsUs > 0 && popTsUs >= popped.enqueueTsUs) {
      recordSabStageTiming(captureRing, 'capWait', popTsUs - popped.enqueueTsUs);
    }

    const dspT0 = nowMonotonicUs();
    const outInterleaved = dspSession.processInterleavedBlock(
      inputScratch,
      popped.frames,
      popped.channels
    );
    const dspUs = Math.max(0, nowMonotonicUs() - dspT0);
    recordSabStageTiming(renderRing, 'dsp', dspUs);

    const quantumUs = (popped.frames * 1_000_000) / Math.max(8000, popped.sampleRateHz);
    if (dspUs > quantumUs * 2.5) {
      recordSabWorkerControlEvent(renderRing, 'deadlineMiss');
    }

    // Bounded render output push (preserve original C++ timestamp_us cleanly through the pipe)
    pushSabAudioBlock(
      renderRing,
      outInterleaved,
      popped.frames,
      2,
      popped.sampleRateHz,
      popped.seq,
      popped.originTsUs
    );
    const timing = dspSession.getTimingStats();
    writeSabDspMetrics(renderRing, timing.dspAvgUs, timing.dspMaxUs, timing.blocksProcessed);
    processedAny += 1;
    parentPort?.postMessage({ kind: 'render-ready', seq: popped.seq });
  }
  return processedAny;
}

parentPort.on('message', (ev: WorkerControlMessage) => {
  if (!ev || typeof ev !== 'object') return;
  if (ev.kind === 'dsp-inbound') {
    dspSession.handleInboundMessage(ev.msg);
  } else if (ev.kind === 'reconfigure') {
    dspSession.reconfigureSampleRate(ev.sampleRateHz, ev.projectSampleRateHz);
    lastProcessedSeq = 0;
  } else if (ev.kind === 'pump') {
    drainCaptureRing();
  } else if (ev.kind === 'shutdown') {
    running = false;
    dspSession.dispose();
  }
});

// Bounded low-jitter SAB loop: sleeps at most 2 ms on Atomics.wait when idle (never indefinitely),
// wakes immediately on Atomics.notify, and exits promptly on shutdown without touching RT callbacks.
function runLoopStep(): void {
  if (!running || isSabShutdown(captureRing)) {
    return;
  }
  drainCaptureRing();
  lastNotifySeq = waitSabNotify(captureRing, lastNotifySeq, 2);
  if (!running || isSabShutdown(captureRing)) {
    return;
  }
  drainCaptureRing();
  setImmediate(runLoopStep);
}

function preWarmDspJit(sampleRateHz: number): void {
  const warmSession = new CaseNativeDspSession({
    sampleRateHz,
    projectSampleRateHz: sampleRateHz,
  });
  const warmBuf = new Float32Array(64 * 2);
  for (let i = 0; i < 32; i++) {
    warmSession.processInterleavedBlock(warmBuf, 64, 2);
  }
  warmSession.dispose();
}

preWarmDspJit(init.sampleRateHz || 48000);
parentPort.postMessage({ kind: 'worker-ready' });
setImmediate(runLoopStep);
