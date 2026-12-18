"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const node_worker_threads_1 = require("node:worker_threads");
const CaseNativeDspSession_1 = require("./CaseNativeDspSession");
const SharedAudioRingSab_1 = require("./SharedAudioRingSab");
if (!node_worker_threads_1.parentPort) {
    throw new Error('CaseNativeDspWorker debe ejecutarse dentro de un worker_threads.Worker.');
}
const init = node_worker_threads_1.workerData;
const captureRing = (0, SharedAudioRingSab_1.attachSabAudioRingBuffer)(init.captureSab);
const renderRing = (0, SharedAudioRingSab_1.attachSabAudioRingBuffer)(init.renderSab);
const dspSession = new CaseNativeDspSession_1.CaseNativeDspSession({
    sampleRateHz: init.sampleRateHz || 48000,
    projectSampleRateHz: init.sampleRateHz || 48000,
    onOutbound: (msg) => {
        node_worker_threads_1.parentPort?.postMessage({ kind: 'dsp-outbound', msg });
    },
});
const inputScratch = new Float32Array(4096 * 8);
let running = true;
let lastNotifySeq = Atomics.load(captureRing.ctrl, 2);
let lastProcessedSeq = 0;
function drainCaptureRing() {
    let processedAny = 0;
    while (running) {
        // Enforce active queue ceiling <= 2 blocks so stalled scheduling never accumulates stale audio
        const popped = (0, SharedAudioRingSab_1.popSabAudioBlockInto)(captureRing, inputScratch, SharedAudioRingSab_1.SAB_ACTIVE_CAPTURE_CAP);
        if (!popped.ok)
            break;
        if (popped.trimmedStaleBlocks > 0) {
            (0, SharedAudioRingSab_1.recordSabWorkerControlEvent)(renderRing, 'recoveredBlock');
        }
        // Verify strict monotonic sequence ordering without duplicates or backwards blocks
        if (lastProcessedSeq > 0) {
            if (popped.seq <= lastProcessedSeq) {
                (0, SharedAudioRingSab_1.recordSabWorkerControlEvent)(captureRing, 'sequenceGap');
                continue;
            }
            const expectedNextSeq = (lastProcessedSeq + 1 + popped.trimmedStaleBlocks) | 0;
            if (popped.seq !== expectedNextSeq) {
                (0, SharedAudioRingSab_1.recordSabWorkerControlEvent)(captureRing, 'sequenceGap');
            }
        }
        lastProcessedSeq = popped.seq;
        const popTsUs = (0, SharedAudioRingSab_1.nowMonotonicUs)();
        if (popped.enqueueTsUs > 0 && popTsUs >= popped.enqueueTsUs) {
            (0, SharedAudioRingSab_1.recordSabStageTiming)(captureRing, 'capWait', popTsUs - popped.enqueueTsUs);
        }
        const dspT0 = (0, SharedAudioRingSab_1.nowMonotonicUs)();
        const outInterleaved = dspSession.processInterleavedBlock(inputScratch, popped.frames, popped.channels);
        const dspUs = Math.max(0, (0, SharedAudioRingSab_1.nowMonotonicUs)() - dspT0);
        (0, SharedAudioRingSab_1.recordSabStageTiming)(renderRing, 'dsp', dspUs);
        const quantumUs = (popped.frames * 1_000_000) / Math.max(8000, popped.sampleRateHz);
        if (dspUs > quantumUs * 2.5) {
            (0, SharedAudioRingSab_1.recordSabWorkerControlEvent)(renderRing, 'deadlineMiss');
        }
        // Bounded render output push (preserve original C++ timestamp_us cleanly through the pipe)
        (0, SharedAudioRingSab_1.pushSabAudioBlock)(renderRing, outInterleaved, popped.frames, 2, popped.sampleRateHz, popped.seq, popped.originTsUs);
        const timing = dspSession.getTimingStats();
        (0, SharedAudioRingSab_1.writeSabDspMetrics)(renderRing, timing.dspAvgUs, timing.dspMaxUs, timing.blocksProcessed);
        processedAny += 1;
        node_worker_threads_1.parentPort?.postMessage({ kind: 'render-ready', seq: popped.seq });
    }
    return processedAny;
}
node_worker_threads_1.parentPort.on('message', (ev) => {
    if (!ev || typeof ev !== 'object')
        return;
    if (ev.kind === 'dsp-inbound') {
        dspSession.handleInboundMessage(ev.msg);
    }
    else if (ev.kind === 'reconfigure') {
        dspSession.reconfigureSampleRate(ev.sampleRateHz, ev.projectSampleRateHz);
        lastProcessedSeq = 0;
    }
    else if (ev.kind === 'pump') {
        drainCaptureRing();
    }
    else if (ev.kind === 'shutdown') {
        running = false;
        dspSession.dispose();
    }
});
// Bounded low-jitter SAB loop: sleeps at most 2 ms on Atomics.wait when idle (never indefinitely),
// wakes immediately on Atomics.notify, and exits promptly on shutdown without touching RT callbacks.
function runLoopStep() {
    if (!running || (0, SharedAudioRingSab_1.isSabShutdown)(captureRing)) {
        return;
    }
    drainCaptureRing();
    lastNotifySeq = (0, SharedAudioRingSab_1.waitSabNotify)(captureRing, lastNotifySeq, 2);
    if (!running || (0, SharedAudioRingSab_1.isSabShutdown)(captureRing)) {
        return;
    }
    drainCaptureRing();
    setImmediate(runLoopStep);
}
function preWarmDspJit(sampleRateHz) {
    const warmSession = new CaseNativeDspSession_1.CaseNativeDspSession({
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
node_worker_threads_1.parentPort.postMessage({ kind: 'worker-ready' });
setImmediate(runLoopStep);
