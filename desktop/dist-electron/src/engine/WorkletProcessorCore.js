"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.WorkletProcessorCore = void 0;
const AudioStandard_1 = require("../audio/AudioStandard");
const Cassette_1 = require("../cassette/Cassette");
const CassetteFormat_1 = require("../cassette/CassetteFormat");
const CassetteLibrary_1 = require("../cassette/CassetteLibrary");
const TapeCoreKernel_1 = require("../dsp/tape/TapeCoreKernel");
const MachineRegistry_1 = require("../machines/MachineRegistry");
const TransportEngine_1 = require("./TransportEngine");
const PerformanceInstrumentation_1 = require("./PerformanceInstrumentation");
const PerformanceProfile_1 = require("./PerformanceProfile");
const MAX_WORKLET_INPUT_CHANNELS = 6;
const INITIAL_SCRATCH_CAP = 8192;
const INPUT_QUEUE_CAP = 16384;
const INPUT_QUEUE_MASK = INPUT_QUEUE_CAP - 1;
const INPUT_ALIGN_RING_CAP = 8192;
const INPUT_ALIGN_RING_MASK = INPUT_ALIGN_RING_CAP - 1;
const MAX_INPUT_ALIGN_DELAY = 4096;
function isWorkletInputSilent(inBus, blockSize) {
    for (let ch = 0; ch < inBus.length; ch++) {
        const buf = inBus[ch];
        if (!buf)
            continue;
        const len = Math.min(blockSize, buf.length);
        for (let i = 0; i < len; i++) {
            const v = buf[i];
            if (!(v <= 1e-12 && v >= -1e-12))
                return false;
        }
    }
    return true;
}
/**
 * Pure, DOM-free AudioWorklet DSP host running Tascam244DspKernel at the session
 * project sample rate (44,100 Hz or 48,000 Hz) with zero-allocation per-block execution,
 * automatic conversion from/to arbitrary physical device sample rates, error isolation/recovery,
 * and throttled telemetry.
 */
class WorkletProcessorCore {
    deviceSampleRate;
    projectSampleRate = AudioStandard_1.PROJECT_SAMPLE_RATE;
    hardwareConfig;
    tape;
    secondaryTape = null;
    transport;
    kernel;
    postOutbound;
    disposed = false;
    errorCount = 0;
    totalDeviceSamplesProcessed = 0;
    samplesSinceLastTelemetry = 0;
    telemetryIntervalSamples;
    performanceProfile = PerformanceProfile_1.DEFAULT_PERFORMANCE_PROFILE;
    perfTracker;
    perfStatsScratch;
    simulatedErrorMessage = null;
    // Resamplers & SRC buffers (null when deviceSampleRate === projectSampleRate)
    isIdentityRate;
    inResamplers = null;
    outResamplerL = null;
    outResamplerR = null;
    // Pre-allocated audio scratch buffers (0 heap allocations in steady-state process loop)
    scratchCap = INITIAL_SCRATCH_CAP;
    resampIn = null;
    identityInScratch;
    kernelOutL = null;
    kernelOutR = null;
    kernelLineOutL;
    kernelLineOutR;
    emptyIn;
    identityOutputsTuple;
    identityLineOutTuple;
    identityBlockCtx;
    resampOutputsTuple = null;
    resampLineOutTuple = null;
    resampBlockCtx = null;
    inQueue = null;
    inQueueCap = INPUT_QUEUE_CAP;
    inQueueMask = INPUT_QUEUE_MASK;
    inRingReadIdx = null;
    inRingCount = null;
    perInputDelaySamples = [0, 0, 0, 0, 0, 0];
    hasAnyPerInputAlignDelay = false;
    inputAlignRings = null;
    inputAlignWriteIdx = [0, 0, 0, 0, 0, 0];
    alignedInScratch = null;
    // Track recording states & lossless delta/ACK chunk sync without approximate position estimates
    wasRecording = false;
    wasSecondaryRecording = false;
    pendingPerformanceProfile = null;
    inputSrcConversionCalls = 0;
    outputSrcConversionCalls = 0;
    fostexAnyTrackRec = false;
    fostexRecTrackMask = 0;
    clarionPunchInRec = false;
    cutecPunchInRec = false;
    yamahaHotPunchRec = false;
    yamahaRecTrackMask = 0;
    primaryTapeEpoch = 0;
    secondaryTapeEpoch = 0;
    primaryNextSyncSeq = 1;
    secondaryNextSyncSeq = 1;
    latestTransportSeq = 0;
    primaryUnacked = [new Map(), new Map(), new Map(), new Map()];
    secondaryUnacked = [new Map(), new Map()];
    drainedDirtyScratch = [];
    // Reusable telemetry payload shell
    telemetryMsg;
    sentIdleZeroTelemetry = false;
    lastSentErrorCount = -1;
    lastSentPdcLatencySamples = -1;
    lastSentLimiterLookaheadSamples = -1;
    lastSentActiveMonitorPlaybackDelaySamples = -1;
    lastHeadCoupling = null;
    lastAutomationState = null;
    realtimeMixdownRecording = false;
    idleInvalidatedByMessage = false;
    idleNonIdentitySettledBlocks = 0;
    bootKernelAwaitingFirstInit = true;
    bootPrimaryLengthMeters;
    bootPrimarySpeedMps;
    bootPrimaryTrackCount;
    bootSecondaryLengthMeters;
    bootSecondarySpeedMps;
    idleTransportSnapScratch = {
        state: 'STOP',
        positionMeters: 0,
        linearVelocityMetersPerSec: 0,
        headEngagement: 0,
        pitchFraction: 0,
        zeroReferenceMeters: 0,
    };
    lastSentIdleTransport = {
        state: 'STOP',
        positionMeters: -1,
        linearVelocityMetersPerSec: 0,
        headEngagement: 0,
        pitchFraction: 0,
        zeroReferenceMeters: 0,
    };
    constructor(deviceSampleRate, postOutbound, initialLengthMeters, machineId, options) {
        this.deviceSampleRate = Math.max(8000, deviceSampleRate || AudioStandard_1.PROJECT_SAMPLE_RATE);
        this.projectSampleRate = (0, AudioStandard_1.resolveSessionSampleRate)(options?.projectSampleRate, AudioStandard_1.PROJECT_SAMPLE_RATE);
        this.postOutbound = postOutbound;
        this.isIdentityRate = Math.abs(this.deviceSampleRate - this.projectSampleRate) < 0.5;
        const initProfileSpec = (0, PerformanceProfile_1.resolvePerformanceProfile)(options?.performanceProfile);
        this.performanceProfile = initProfileSpec.id;
        this.telemetryIntervalSamples = Math.max(512, Math.floor(this.deviceSampleRate / initProfileSpec.telemetryRateHz));
        const perfInitEnabled = Boolean(options?.performanceInstrumentationEnabled);
        this.perfTracker = new PerformanceInstrumentation_1.PerformanceInstrumentationTracker(this.deviceSampleRate, this.performanceProfile, perfInitEnabled);
        this.perfStatsScratch = (0, PerformanceInstrumentation_1.createInitialPerformanceStats)(this.deviceSampleRate, this.performanceProfile, perfInitEnabled);
        this.hardwareConfig = (0, MachineRegistry_1.resolveMachineHardwareConfig)(machineId).hardwareConfig;
        const resolvedLengthMeters = initialLengthMeters ??
            (0, CassetteFormat_1.getCassettePhysicalLengthMetersForFormat)(this.hardwareConfig.cassette.defaultLengthCode, this.hardwareConfig.cassette.defaultFormatSpec);
        const bootPrimarySpeedMps = this.hardwareConfig.cassette.defaultFormatSpec.nominalSpeedMetersPerSec;
        const bootPrimaryTrackCount = this.hardwareConfig.controls.trackCount;
        this.bootPrimaryLengthMeters = resolvedLengthMeters;
        this.bootPrimarySpeedMps = bootPrimarySpeedMps;
        this.bootPrimaryTrackCount = bootPrimaryTrackCount;
        this.tape = new Cassette_1.SparseTapeMedium(resolvedLengthMeters, bootPrimarySpeedMps, this.projectSampleRate, bootPrimaryTrackCount);
        if (this.hardwareConfig.controls.hasSecondaryStereoDeck) {
            this.bootSecondaryLengthMeters = 85.725;
            this.bootSecondarySpeedMps = 0.047625;
            this.secondaryTape = new Cassette_1.SparseTapeMedium(85.725, 0.047625, this.projectSampleRate, 2);
        }
        else {
            this.bootSecondaryLengthMeters = null;
            this.bootSecondarySpeedMps = null;
        }
        this.transport = new TransportEngine_1.TransportEngine(resolvedLengthMeters, this.hardwareConfig.transport, this.hardwareConfig.cassette.defaultFormatSpec, (0, TransportEngine_1.extractTransportControls)(this.hardwareConfig.controls));
        this.kernel = new TapeCoreKernel_1.Tascam244DspKernel(this.projectSampleRate, this.tape, this.transport, this.hardwareConfig, this.secondaryTape);
        this.kernel.setPerformanceProfile(this.performanceProfile);
        this.kernelLineOutL = new Float32Array(this.scratchCap);
        this.kernelLineOutR = new Float32Array(this.scratchCap);
        this.emptyIn = new Float32Array(this.scratchCap);
        this.identityInScratch = [
            this.emptyIn,
            this.emptyIn,
            this.emptyIn,
            this.emptyIn,
            this.emptyIn,
            this.emptyIn,
        ];
        this.identityOutputsTuple = [this.emptyIn, this.emptyIn];
        this.identityLineOutTuple = [this.kernelLineOutL, this.kernelLineOutR];
        this.identityBlockCtx = {
            inputs: this.identityInScratch,
            outputs: this.identityOutputsTuple,
            lineOut: this.identityLineOutTuple,
            blockSize: 0,
        };
        if (!this.isIdentityRate) {
            this.allocateSrcResources();
        }
        this.telemetryMsg = {
            type: 'telemetry',
            telemetry: this.kernel.getTelemetrySnapshot(),
            transport: this.transport.getSnapshot(),
            transportSeq: 0,
            errorCount: 0,
            processedSamples: 0,
            performanceProfile: this.performanceProfile,
        };
        this.postOutbound({
            type: 'ready',
            deviceSampleRate: this.deviceSampleRate,
            projectSampleRate: this.projectSampleRate,
            srcActive: !this.isIdentityRate,
            machineId: this.hardwareConfig.identity.machineId,
            performanceProfile: this.performanceProfile,
        });
    }
    isIdentitySampleRate() {
        return this.isIdentityRate;
    }
    hasAllocatedSrcBuffers() {
        return Boolean(this.inResamplers ||
            this.outResamplerL ||
            this.outResamplerR ||
            this.inQueue ||
            this.resampIn ||
            this.kernelOutL ||
            this.kernelOutR ||
            this.resampBlockCtx);
    }
    getSrcConversionStats() {
        return {
            inputSrcConversions: this.inputSrcConversionCalls,
            outputSrcConversions: this.outputSrcConversionCalls,
        };
    }
    allocateSrcResources() {
        const inResamplers = [];
        const resampIn = this.resampIn && this.resampIn.length === MAX_WORKLET_INPUT_CHANNELS
            ? this.resampIn
            : new Array(MAX_WORKLET_INPUT_CHANNELS);
        const inQueue = this.inQueue && this.inQueue.length === MAX_WORKLET_INPUT_CHANNELS
            ? this.inQueue
            : new Array(MAX_WORKLET_INPUT_CHANNELS);
        const inRingReadIdx = this.inRingReadIdx ?? [0, 0, 0, 0, 0, 0];
        const inRingCount = this.inRingCount ?? [2, 2, 2, 2, 2, 2];
        for (let i = 0; i < MAX_WORKLET_INPUT_CHANNELS; i++) {
            inResamplers.push(new AudioStandard_1.StreamingCubicResampler(this.deviceSampleRate, this.projectSampleRate));
            if (!resampIn[i] || resampIn[i].length < this.scratchCap) {
                resampIn[i] = new Float32Array(this.scratchCap);
            }
            if (!inQueue[i] || inQueue[i].length !== this.inQueueCap) {
                inQueue[i] = new Float32Array(this.inQueueCap);
            }
            else {
                inQueue[i].fill(0);
            }
            inRingReadIdx[i] = 0;
            inRingCount[i] = 2;
        }
        if (!this.kernelOutL || this.kernelOutL.length < this.scratchCap) {
            this.kernelOutL = new Float32Array(this.scratchCap);
        }
        if (!this.kernelOutR || this.kernelOutR.length < this.scratchCap) {
            this.kernelOutR = new Float32Array(this.scratchCap);
        }
        this.inResamplers = inResamplers;
        this.outResamplerL = new AudioStandard_1.StreamingCubicResampler(this.projectSampleRate, this.deviceSampleRate);
        this.outResamplerR = new AudioStandard_1.StreamingCubicResampler(this.projectSampleRate, this.deviceSampleRate);
        this.inQueue = inQueue;
        this.inRingReadIdx = inRingReadIdx;
        this.inRingCount = inRingCount;
        this.resampIn = resampIn;
        this.resampOutputsTuple = [this.kernelOutL, this.kernelOutR];
        this.resampLineOutTuple = [this.kernelLineOutL, this.kernelLineOutR];
        this.resampBlockCtx = {
            inputs: this.resampIn,
            outputs: this.resampOutputsTuple,
            lineOut: this.resampLineOutTuple,
            blockSize: 0,
        };
    }
    releaseSrcResources() {
        this.inResamplers = null;
        this.outResamplerL = null;
        this.outResamplerR = null;
        this.inQueue = null;
        this.inQueueCap = INPUT_QUEUE_CAP;
        this.inQueueMask = INPUT_QUEUE_MASK;
        this.inRingReadIdx = null;
        this.inRingCount = null;
        this.resampIn = null;
        this.kernelOutL = null;
        this.kernelOutR = null;
        this.resampOutputsTuple = null;
        this.resampLineOutTuple = null;
        this.resampBlockCtx = null;
    }
    resetSrcResamplers() {
        if (this.inResamplers) {
            for (let i = 0; i < this.inResamplers.length; i++) {
                this.inResamplers[i].reset();
            }
        }
        if (this.inQueue) {
            for (let i = 0; i < this.inQueue.length; i++) {
                this.inQueue[i].fill(0);
            }
        }
        this.inRingReadIdx?.fill(0);
        this.inRingCount?.fill(2);
        this.outResamplerL?.reset();
        this.outResamplerR?.reset();
    }
    configureSampleRateResamplers(targetProjectRate) {
        this.projectSampleRate = targetProjectRate;
        this.isIdentityRate = Math.abs(this.deviceSampleRate - this.projectSampleRate) < 0.5;
        this.inputSrcConversionCalls = 0;
        this.outputSrcConversionCalls = 0;
        this.idleNonIdentitySettledBlocks = 0;
        if (this.isIdentityRate) {
            this.releaseSrcResources();
        }
        else {
            this.allocateSrcResources();
        }
    }
    invalidateIdleSleep() {
        this.idleInvalidatedByMessage = true;
        this.idleNonIdentitySettledBlocks = 0;
        this.kernel.invalidateIdleSleep();
    }
    canUseIdleFastPath(inBus, blockSize) {
        if (this.idleInvalidatedByMessage ||
            this.realtimeMixdownRecording ||
            this.wasRecording ||
            this.wasSecondaryRecording ||
            this.pendingPerformanceProfile !== null ||
            this.tape.hasDirtyChunks() ||
            Boolean(this.secondaryTape?.hasDirtyChunks())) {
            return false;
        }
        if (!this.isIdentityRate && this.idleNonIdentitySettledBlocks < 4) {
            return false;
        }
        this.transport.fillSnapshot(this.idleTransportSnapScratch);
        const snap = this.idleTransportSnapScratch;
        if (snap.state !== 'STOP' ||
            this.transport.isHeadingToRecord() ||
            snap.linearVelocityMetersPerSec !== 0 ||
            snap.headEngagement > 1e-6) {
            return false;
        }
        if (!isWorkletInputSilent(inBus, blockSize)) {
            return false;
        }
        return this.kernel.isIdleSettledForHost(this.clarionPunchInRec);
    }
    isActivelyRecordingNow() {
        const st = this.transport.getState();
        const secSnap = this.kernel.getClarionStereoDeckTransportSnapshot();
        const secState = secSnap ? secSnap.state : 'STOP';
        return (this.wasRecording ||
            this.wasSecondaryRecording ||
            st === 'RECORD' ||
            secState === 'RECORD' ||
            ((st === 'PLAY' || st === 'STARTING' || st === 'SETTLING') &&
                (this.fostexAnyTrackRec || this.clarionPunchInRec || this.yamahaHotPunchRec)));
    }
    applyPerformanceProfile(profileId) {
        const spec = (0, PerformanceProfile_1.resolvePerformanceProfile)(profileId);
        const curSpec = (0, PerformanceProfile_1.resolvePerformanceProfile)(this.performanceProfile);
        if (this.isActivelyRecordingNow() &&
            spec.maxOversamplingFactor !== curSpec.maxOversamplingFactor) {
            // Defer oversampling/PDC topology change until active recording stops cleanly
            this.pendingPerformanceProfile = spec.id;
            return;
        }
        this.pendingPerformanceProfile = null;
        this.performanceProfile = spec.id;
        this.telemetryIntervalSamples = Math.max(512, Math.floor(this.deviceSampleRate / spec.telemetryRateHz));
        this.perfTracker.setProfile(spec.id);
        this.kernel.setPerformanceProfile(spec.id);
        this.sentIdleZeroTelemetry = false;
    }
    getPerformanceProfile() {
        return this.performanceProfile;
    }
    isPerformanceInstrumentationEnabled() {
        return this.perfTracker.isEnabled();
    }
    getPerformanceStatsSnapshot(target = (0, PerformanceInstrumentation_1.createInitialPerformanceStats)(this.deviceSampleRate, this.performanceProfile, this.perfTracker.isEnabled())) {
        return this.perfTracker.fillSnapshot(target);
    }
    getHardwareConfig() {
        return this.hardwareConfig;
    }
    getKernel() {
        return this.kernel;
    }
    getTransport() {
        return this.transport;
    }
    getTape() {
        return this.tape;
    }
    getErrorCount() {
        return this.errorCount;
    }
    isDisposed() {
        return this.disposed;
    }
    ensureScratchCapacity(needed) {
        if (needed <= this.scratchCap)
            return;
        this.scratchCap = Math.max(needed * 2, this.scratchCap * 2);
        this.kernelLineOutL = new Float32Array(this.scratchCap);
        this.kernelLineOutR = new Float32Array(this.scratchCap);
        this.emptyIn = new Float32Array(this.scratchCap);
        this.identityLineOutTuple[0] = this.kernelLineOutL;
        this.identityLineOutTuple[1] = this.kernelLineOutR;
        if (!this.isIdentityRate) {
            if (!this.resampIn) {
                this.resampIn = new Array(MAX_WORKLET_INPUT_CHANNELS);
            }
            for (let i = 0; i < MAX_WORKLET_INPUT_CHANNELS; i++) {
                this.resampIn[i] = new Float32Array(this.scratchCap);
            }
            this.kernelOutL = new Float32Array(this.scratchCap);
            this.kernelOutR = new Float32Array(this.scratchCap);
            if (this.resampOutputsTuple) {
                this.resampOutputsTuple[0] = this.kernelOutL;
                this.resampOutputsTuple[1] = this.kernelOutR;
            }
            else {
                this.resampOutputsTuple = [this.kernelOutL, this.kernelOutR];
            }
            if (this.resampLineOutTuple) {
                this.resampLineOutTuple[0] = this.kernelLineOutL;
                this.resampLineOutTuple[1] = this.kernelLineOutR;
            }
            else {
                this.resampLineOutTuple = [this.kernelLineOutL, this.kernelLineOutR];
            }
            if (this.resampBlockCtx) {
                this.resampBlockCtx.inputs = this.resampIn;
                this.resampBlockCtx.outputs = this.resampOutputsTuple;
                this.resampBlockCtx.lineOut = this.resampLineOutTuple;
            }
        }
    }
    ensureInQueueCapacity(neededCount) {
        if (neededCount <= this.inQueueCap || !this.inQueue || !this.inRingReadIdx || !this.inRingCount) {
            return;
        }
        let nextCap = this.inQueueCap;
        while (nextCap < neededCount) {
            nextCap *= 2;
        }
        const oldCap = this.inQueueCap;
        const oldMask = this.inQueueMask;
        for (let i = 0; i < this.inQueue.length; i++) {
            const prev = this.inQueue[i];
            const next = new Float32Array(nextCap);
            const qCount = Math.min(this.inRingCount[i], oldCap);
            if (qCount > 0) {
                const readIdx = this.inRingReadIdx[i];
                const firstLen = Math.min(qCount, oldCap - readIdx);
                next.set(prev.subarray(readIdx, readIdx + firstLen), 0);
                if (firstLen < qCount) {
                    const tailLen = Math.min(qCount - firstLen, oldCap);
                    next.set(prev.subarray(0, tailLen), firstLen);
                }
            }
            else {
                this.inRingCount[i] = 0;
            }
            this.inQueue[i] = next;
            this.inRingReadIdx[i] = 0;
        }
        this.inQueueCap = nextCap;
        this.inQueueMask = nextCap - 1;
        void oldMask;
    }
    prewarmTapeChunksIfRecording() {
        if (!this.kernel.isPrimaryWriteProtected()) {
            this.tape.prewarmSpareChunks(4);
        }
    }
    getSecondaryTape() {
        return this.secondaryTape;
    }
    resetDeckSyncTracker(deck, epoch) {
        if (deck === 'secondary') {
            this.secondaryUnacked[0].clear();
            this.secondaryUnacked[1].clear();
            this.secondaryNextSyncSeq = 1;
            if (epoch !== undefined)
                this.secondaryTapeEpoch = epoch;
        }
        else {
            for (let t = 0; t < 4; t++) {
                this.primaryUnacked[t].clear();
            }
            this.primaryNextSyncSeq = 1;
            if (epoch !== undefined)
                this.primaryTapeEpoch = epoch;
        }
    }
    writeIncomingChunksTo(targetTape, chunks, binaryChunks) {
        targetTape.setDirtyTrackingPaused(true);
        try {
            if (binaryChunks && binaryChunks.length > 0) {
                for (let i = 0; i < binaryChunks.length; i++) {
                    const c = binaryChunks[i];
                    if (c.cleared) {
                        const start = c.chunkId * Cassette_1.TAPE_CHUNK_SAMPLES;
                        targetTape.eraseRange(c.trackIndex, start, start + Cassette_1.TAPE_CHUNK_SAMPLES, 0);
                    }
                    else if (c.offset !== undefined && (c.offset > 0 || c.data.length < Cassette_1.TAPE_CHUNK_SAMPLES)) {
                        targetTape.writeBlock(c.trackIndex, c.chunkId * Cassette_1.TAPE_CHUNK_SAMPLES + c.offset, c.data, c.data.length);
                    }
                    else {
                        targetTape.writeOwnedChunk(c.trackIndex, c.chunkId, c.data);
                    }
                }
            }
            if (chunks && chunks.length > 0) {
                for (let i = 0; i < chunks.length; i++) {
                    const c = chunks[i];
                    const data = (0, CassetteLibrary_1.decodeSerializedSparseChunk)(c);
                    targetTape.writeOwnedChunk(c.trackIndex, c.chunkId, data);
                }
            }
        }
        finally {
            targetTape.setDirtyTrackingPaused(false);
        }
    }
    syncKernelExtensions() {
        if (this.lastHeadCoupling) {
            this.kernel.configureHeadCoupling(this.lastHeadCoupling);
        }
        if (this.lastAutomationState) {
            this.kernel.setAutomationState(this.lastAutomationState);
        }
    }
    applyChunksToTape(totalLengthMeters, chunks, binaryChunks, replaceExisting, deck = 'primary', nominalSpeedMetersPerSec, tapeEpoch, recordedTrackCount) {
        this.bootKernelAwaitingFirstInit = false;
        if (deck === 'secondary') {
            if (replaceExisting || !this.secondaryTape) {
                this.secondaryTape = new Cassette_1.SparseTapeMedium(totalLengthMeters, nominalSpeedMetersPerSec ?? 0.047625, this.projectSampleRate, 2);
                this.resetDeckSyncTracker('secondary', tapeEpoch);
                const prevConfig = this.kernel.getUniversalRoutingConfig();
                this.kernel.dispose();
                this.kernel = new TapeCoreKernel_1.Tascam244DspKernel(this.projectSampleRate, this.tape, this.transport, this.hardwareConfig, this.secondaryTape);
                this.kernel.setPerformanceProfile(this.performanceProfile);
                this.kernel.setUniversalRoutingConfig(prevConfig, true);
                this.syncKernelExtensions();
            }
            this.writeIncomingChunksTo(this.secondaryTape, chunks, binaryChunks);
            return;
        }
        if (replaceExisting) {
            this.tape = new Cassette_1.SparseTapeMedium(totalLengthMeters, nominalSpeedMetersPerSec ?? this.hardwareConfig.cassette.defaultFormatSpec.nominalSpeedMetersPerSec, this.projectSampleRate, recordedTrackCount ?? this.hardwareConfig.controls.trackCount);
            this.resetDeckSyncTracker('primary', tapeEpoch);
            this.transport = new TransportEngine_1.TransportEngine(totalLengthMeters, this.hardwareConfig.transport, this.hardwareConfig.cassette.defaultFormatSpec, (0, TransportEngine_1.extractTransportControls)(this.hardwareConfig.controls));
            const prevConfig = this.kernel.getUniversalRoutingConfig();
            this.kernel.dispose();
            this.kernel = new TapeCoreKernel_1.Tascam244DspKernel(this.projectSampleRate, this.tape, this.transport, this.hardwareConfig, this.secondaryTape);
            this.kernel.setPerformanceProfile(this.performanceProfile);
            this.kernel.setUniversalRoutingConfig(prevConfig, true);
            this.syncKernelExtensions();
        }
        this.writeIncomingChunksTo(this.tape, chunks, binaryChunks);
    }
    extractFullBinaryChunksFrom(sourceTape, maxTracks, deck, unackedMaps, syncSeq) {
        const out = [];
        for (let t = 0; t < maxTracks; t++) {
            for (const chunkId of sourceTape.getAllocatedChunkIds(t)) {
                const start = chunkId * Cassette_1.TAPE_CHUNK_SAMPLES;
                if (start >= sourceTape.totalSamplesPerTrack)
                    continue;
                const len = Math.min(Cassette_1.TAPE_CHUNK_SAMPLES, sourceTape.totalSamplesPerTrack - start);
                const data = new Float32Array(len);
                sourceTape.readBlock(t, start, data, len);
                out.push({ trackIndex: t, chunkId, offset: 0, data, deck });
                unackedMaps[t].set(chunkId, {
                    trackIndex: t,
                    chunkId,
                    minOffset: 0,
                    maxOffset: len,
                    syncSeq,
                    cleared: false,
                });
            }
        }
        return out;
    }
    extractDirtyBinaryChunksFrom(sourceTape, ranges, deck) {
        const out = [];
        for (let i = 0; i < ranges.length; i++) {
            const r = ranges[i];
            const base = r.chunkId * Cassette_1.TAPE_CHUNK_SAMPLES;
            if (base >= sourceTape.totalSamplesPerTrack)
                continue;
            const chunkMax = Math.min(Cassette_1.TAPE_CHUNK_SAMPLES, sourceTape.totalSamplesPerTrack - base);
            if (r.cleared) {
                out.push({
                    trackIndex: r.trackIndex,
                    chunkId: r.chunkId,
                    offset: 0,
                    cleared: true,
                    data: new Float32Array(0),
                    deck,
                });
                continue;
            }
            const startOff = Math.max(0, Math.min(chunkMax, r.minOffset));
            const endOff = Math.max(startOff, Math.min(chunkMax, r.maxOffset));
            const len = endOff - startOff;
            if (len <= 0)
                continue;
            const data = new Float32Array(len);
            sourceTape.readBlock(r.trackIndex, base + startOff, data, len);
            out.push({
                trackIndex: r.trackIndex,
                chunkId: r.chunkId,
                offset: startOff,
                data,
                deck,
            });
        }
        return out;
    }
    handleTapeSyncAck(syncSeq, deck, tapeEpoch, contiguousSeq) {
        const activeEpoch = deck === 'secondary' ? this.secondaryTapeEpoch : this.primaryTapeEpoch;
        if (tapeEpoch !== undefined && tapeEpoch !== activeEpoch) {
            return;
        }
        const maps = deck === 'secondary' ? this.secondaryUnacked : this.primaryUnacked;
        for (let t = 0; t < maps.length; t++) {
            const map = maps[t];
            if (map.size === 0)
                continue;
            for (const [chunkId, entry] of map.entries()) {
                if (entry.syncSeq === syncSeq ||
                    (contiguousSeq !== undefined && entry.syncSeq <= contiguousSeq)) {
                    map.delete(chunkId);
                }
            }
        }
        if (deck === 'primary' && this.isActivelyRecordingNow()) {
            this.prewarmTapeChunksIfRecording();
        }
    }
    flushDirtyChunks(requestId, forceFull = false, deck = 'primary', retryUnacked = false) {
        const isSecondary = deck === 'secondary';
        const sourceTape = isSecondary ? this.secondaryTape : this.tape;
        const epoch = isSecondary ? this.secondaryTapeEpoch : this.primaryTapeEpoch;
        const maxTracks = isSecondary ? 2 : 4;
        const unackedMaps = isSecondary ? this.secondaryUnacked : this.primaryUnacked;
        if (!sourceTape) {
            if (requestId || retryUnacked) {
                const syncSeq = isSecondary ? this.secondaryNextSyncSeq++ : this.primaryNextSyncSeq++;
                this.postOutbound({
                    type: 'tapeSync',
                    requestId,
                    binaryChunks: [],
                    transport: this.transport.getSnapshot(),
                    transportSeq: this.latestTransportSeq,
                    deck,
                    syncSeq,
                    tapeEpoch: epoch,
                });
            }
            return;
        }
        if (forceFull) {
            this.drainedDirtyScratch.length = 0;
            sourceTape.drainDirtyRanges(this.drainedDirtyScratch, maxTracks);
            for (let t = 0; t < maxTracks; t++) {
                unackedMaps[t].clear();
            }
            const syncSeq = isSecondary ? this.secondaryNextSyncSeq++ : this.primaryNextSyncSeq++;
            const binaryChunks = this.extractFullBinaryChunksFrom(sourceTape, maxTracks, deck, unackedMaps, syncSeq);
            for (let i = 0; i < this.drainedDirtyScratch.length; i++) {
                const d = this.drainedDirtyScratch[i];
                if (d.cleared && !unackedMaps[d.trackIndex].has(d.chunkId)) {
                    binaryChunks.push({
                        trackIndex: d.trackIndex,
                        chunkId: d.chunkId,
                        offset: 0,
                        cleared: true,
                        data: new Float32Array(0),
                        deck,
                    });
                    unackedMaps[d.trackIndex].set(d.chunkId, {
                        trackIndex: d.trackIndex,
                        chunkId: d.chunkId,
                        minOffset: 0,
                        maxOffset: Cassette_1.TAPE_CHUNK_SAMPLES,
                        syncSeq,
                        cleared: true,
                    });
                }
            }
            this.postOutbound({
                type: 'tapeSync',
                requestId,
                binaryChunks,
                transport: this.transport.getSnapshot(),
                transportSeq: this.latestTransportSeq,
                deck,
                syncSeq,
                tapeEpoch: epoch,
                retriedUnacked: true,
            });
            return;
        }
        this.drainedDirtyScratch.length = 0;
        sourceTape.drainDirtyRanges(this.drainedDirtyScratch, maxTracks);
        const includeAllUnacked = Boolean(retryUnacked || requestId);
        let hasUnacked = false;
        if (includeAllUnacked) {
            for (let t = 0; t < maxTracks; t++) {
                if (unackedMaps[t].size > 0) {
                    hasUnacked = true;
                    break;
                }
            }
        }
        if (this.drainedDirtyScratch.length === 0 && !hasUnacked && !requestId) {
            return;
        }
        const syncSeq = isSecondary ? this.secondaryNextSyncSeq++ : this.primaryNextSyncSeq++;
        const rangesToSend = [];
        for (let i = 0; i < this.drainedDirtyScratch.length; i++) {
            const d = this.drainedDirtyScratch[i];
            const map = unackedMaps[d.trackIndex];
            const existing = map.get(d.chunkId);
            let nextEntry;
            if (!existing) {
                nextEntry = {
                    trackIndex: d.trackIndex,
                    chunkId: d.chunkId,
                    minOffset: d.minOffset,
                    maxOffset: d.maxOffset,
                    syncSeq,
                    cleared: d.cleared,
                };
                map.set(d.chunkId, nextEntry);
            }
            else {
                if (d.cleared) {
                    existing.minOffset = 0;
                    existing.maxOffset = Cassette_1.TAPE_CHUNK_SAMPLES;
                    existing.cleared = true;
                }
                else if (existing.cleared) {
                    // Was deleted in an unacked batch and now rewritten: overwrite entire chunk
                    existing.minOffset = 0;
                    existing.maxOffset = Cassette_1.TAPE_CHUNK_SAMPLES;
                    existing.cleared = false;
                }
                else {
                    if (d.minOffset < existing.minOffset)
                        existing.minOffset = d.minOffset;
                    if (d.maxOffset > existing.maxOffset)
                        existing.maxOffset = d.maxOffset;
                }
                existing.syncSeq = syncSeq;
                nextEntry = existing;
            }
            if (!includeAllUnacked) {
                rangesToSend.push({
                    trackIndex: d.trackIndex,
                    chunkId: d.chunkId,
                    minOffset: nextEntry.minOffset,
                    maxOffset: nextEntry.maxOffset,
                    cleared: nextEntry.cleared,
                });
            }
        }
        if (includeAllUnacked) {
            for (let t = 0; t < maxTracks; t++) {
                for (const entry of unackedMaps[t].values()) {
                    entry.syncSeq = syncSeq;
                    rangesToSend.push({
                        trackIndex: entry.trackIndex,
                        chunkId: entry.chunkId,
                        minOffset: entry.minOffset,
                        maxOffset: entry.maxOffset,
                        cleared: entry.cleared,
                    });
                }
            }
        }
        const binaryChunks = this.extractDirtyBinaryChunksFrom(sourceTape, rangesToSend, deck);
        this.postOutbound({
            type: 'tapeSync',
            requestId,
            binaryChunks,
            transport: this.transport.getSnapshot(),
            transportSeq: this.latestTransportSeq,
            deck,
            syncSeq,
            tapeEpoch: epoch,
            retriedUnacked: hasUnacked ? true : undefined,
        });
    }
    handleMessage(msg) {
        if (!msg || typeof msg !== 'object')
            return;
        const m = msg;
        const maybeSeq = m.transportSeq;
        if (typeof maybeSeq === 'number' && maybeSeq > this.latestTransportSeq) {
            this.latestTransportSeq = maybeSeq;
        }
        try {
            if (m.type !== 'tapeSyncAck' &&
                m.type !== 'requestTapeSync' &&
                m.type !== 'resetPerformanceStats' &&
                m.type !== 'setPerformanceInstrumentation') {
                this.invalidateIdleSleep();
            }
            switch (m.type) {
                case 'dispose':
                    this.bootKernelAwaitingFirstInit = false;
                    if (this.wasRecording || this.tape.hasDirtyChunks()) {
                        this.wasRecording = false;
                        this.flushDirtyChunks();
                    }
                    if (this.secondaryTape &&
                        (this.wasSecondaryRecording || this.secondaryTape.hasDirtyChunks())) {
                        this.wasSecondaryRecording = false;
                        this.flushDirtyChunks(undefined, false, 'secondary');
                    }
                    this.disposed = true;
                    this.lastHeadCoupling = null;
                    this.lastAutomationState = null;
                    for (let t = 0; t < this.primaryUnacked.length; t++) {
                        this.primaryUnacked[t].clear();
                    }
                    for (let t = 0; t < this.secondaryUnacked.length; t++) {
                        this.secondaryUnacked[t].clear();
                    }
                    this.kernel.dispose();
                    this.releaseSrcResources();
                    return;
                case 'injectTestError':
                    this.simulatedErrorMessage = m.message ?? 'Simulated AudioWorklet DSP fault';
                    return;
                case 'setMachine': {
                    this.bootKernelAwaitingFirstInit = false;
                    if (this.wasRecording || this.tape.hasDirtyChunks()) {
                        this.wasRecording = false;
                        this.flushDirtyChunks();
                    }
                    if (this.secondaryTape &&
                        (this.wasSecondaryRecording || this.secondaryTape.hasDirtyChunks())) {
                        this.wasSecondaryRecording = false;
                        this.flushDirtyChunks(undefined, false, 'secondary');
                    }
                    this.hardwareConfig = (0, MachineRegistry_1.resolveMachineHardwareConfig)(m.machineId).hardwareConfig;
                    const totalLen = (0, CassetteFormat_1.getCassettePhysicalLengthMetersForFormat)(this.hardwareConfig.cassette.defaultLengthCode, this.hardwareConfig.cassette.defaultFormatSpec);
                    this.tape = new Cassette_1.SparseTapeMedium(totalLen, this.hardwareConfig.cassette.defaultFormatSpec.nominalSpeedMetersPerSec, this.projectSampleRate, this.hardwareConfig.controls.trackCount);
                    this.secondaryTape = this.hardwareConfig.controls.hasSecondaryStereoDeck
                        ? new Cassette_1.SparseTapeMedium(85.725, 0.047625, this.projectSampleRate, 2)
                        : null;
                    this.resetDeckSyncTracker('primary', m.tapeEpoch);
                    this.resetDeckSyncTracker('secondary', m.secondaryTapeEpoch);
                    this.transport = new TransportEngine_1.TransportEngine(totalLen, this.hardwareConfig.transport, this.hardwareConfig.cassette.defaultFormatSpec, (0, TransportEngine_1.extractTransportControls)(this.hardwareConfig.controls));
                    this.kernel.dispose();
                    this.kernel = new TapeCoreKernel_1.Tascam244DspKernel(this.projectSampleRate, this.tape, this.transport, this.hardwareConfig, this.secondaryTape);
                    this.kernel.setPerformanceProfile(this.performanceProfile);
                    this.syncKernelExtensions();
                    this.telemetryMsg.telemetry = (0, TapeCoreKernel_1.createIdleTelemetrySnapshot)(this.kernel.channelCount);
                    this.sentIdleZeroTelemetry = false;
                    return;
                }
                case 'setPerformanceProfile':
                    this.applyPerformanceProfile(m.profile);
                    return;
                case 'setPerformanceInstrumentation':
                    this.perfTracker.setEnabled(Boolean(m.enabled));
                    this.sentIdleZeroTelemetry = false;
                    return;
                case 'resetPerformanceStats':
                    this.perfTracker.resetCounters();
                    this.inputSrcConversionCalls = 0;
                    this.outputSrcConversionCalls = 0;
                    this.sentIdleZeroTelemetry = false;
                    return;
                case 'initState': {
                    const sameMachine = m.machineId === undefined || m.machineId === this.hardwareConfig.identity.machineId;
                    const nextProjectRate = m.sampleRate !== undefined
                        ? (0, AudioStandard_1.resolveSessionSampleRate)(m.sampleRate, this.projectSampleRate)
                        : this.projectSampleRate;
                    const rateChanged = nextProjectRate !== this.projectSampleRate;
                    if (rateChanged) {
                        this.configureSampleRateResamplers(nextProjectRate);
                    }
                    if (m.machineId !== undefined) {
                        this.hardwareConfig = (0, MachineRegistry_1.resolveMachineHardwareConfig)(m.machineId).hardwareConfig;
                    }
                    const targetPrimarySpeed = m.recordedSpeedMetersPerSec ??
                        this.hardwareConfig.cassette.defaultFormatSpec.nominalSpeedMetersPerSec;
                    const targetPrimaryTracks = m.recordedTrackCount ?? this.hardwareConfig.controls.trackCount;
                    const targetSecLen = this.hardwareConfig.controls.hasSecondaryStereoDeck
                        ? (m.secondaryCassette?.totalLengthMeters ?? 85.725)
                        : null;
                    const targetSecSpeed = this.hardwareConfig.controls.hasSecondaryStereoDeck
                        ? (m.secondaryCassette?.nominalSpeedMetersPerSec ?? 0.047625)
                        : null;
                    const canReuseFreshBootKernel = this.bootKernelAwaitingFirstInit &&
                        sameMachine &&
                        !rateChanged &&
                        Math.abs(m.totalLengthMeters - this.bootPrimaryLengthMeters) <= 1e-6 &&
                        Math.abs(targetPrimarySpeed - this.bootPrimarySpeedMps) <= 1e-6 &&
                        targetPrimaryTracks === this.bootPrimaryTrackCount &&
                        ((targetSecLen === null && this.bootSecondaryLengthMeters === null) ||
                            (targetSecLen !== null &&
                                this.bootSecondaryLengthMeters !== null &&
                                targetSecSpeed !== null &&
                                this.bootSecondarySpeedMps !== null &&
                                Math.abs(targetSecLen - this.bootSecondaryLengthMeters) <= 1e-6 &&
                                Math.abs(targetSecSpeed - this.bootSecondarySpeedMps) <= 1e-6));
                    this.bootKernelAwaitingFirstInit = false;
                    if (canReuseFreshBootKernel) {
                        if (m.binaryChunks && m.binaryChunks.length > 0) {
                            this.writeIncomingChunksTo(this.tape, undefined, m.binaryChunks);
                        }
                        else if (m.chunks && m.chunks.length > 0) {
                            this.writeIncomingChunksTo(this.tape, m.chunks, undefined);
                        }
                        if (this.secondaryTape && m.secondaryCassette) {
                            this.writeIncomingChunksTo(this.secondaryTape, m.secondaryCassette.chunks, m.secondaryCassette.binaryChunks);
                        }
                        this.resetDeckSyncTracker('primary', m.tapeEpoch);
                        this.resetDeckSyncTracker('secondary', m.secondaryTapeEpoch);
                    }
                    else if (!(m.preserveTape && sameMachine && !rateChanged)) {
                        if (this.wasRecording || this.tape.hasDirtyChunks()) {
                            this.wasRecording = false;
                            this.flushDirtyChunks();
                        }
                        if (this.secondaryTape &&
                            (this.wasSecondaryRecording || this.secondaryTape.hasDirtyChunks())) {
                            this.wasSecondaryRecording = false;
                            this.flushDirtyChunks(undefined, false, 'secondary');
                        }
                        this.tape = new Cassette_1.SparseTapeMedium(m.totalLengthMeters, targetPrimarySpeed, this.projectSampleRate, targetPrimaryTracks);
                        if (m.binaryChunks && m.binaryChunks.length > 0) {
                            this.writeIncomingChunksTo(this.tape, undefined, m.binaryChunks);
                        }
                        else if (m.chunks && m.chunks.length > 0) {
                            this.writeIncomingChunksTo(this.tape, m.chunks, undefined);
                        }
                        if (this.hardwareConfig.controls.hasSecondaryStereoDeck) {
                            const secLen = m.secondaryCassette?.totalLengthMeters ?? 85.725;
                            const secSpeed = m.secondaryCassette?.nominalSpeedMetersPerSec ?? 0.047625;
                            this.secondaryTape = new Cassette_1.SparseTapeMedium(secLen, secSpeed, this.projectSampleRate, 2);
                            if (m.secondaryCassette) {
                                this.writeIncomingChunksTo(this.secondaryTape, m.secondaryCassette.chunks, m.secondaryCassette.binaryChunks);
                            }
                        }
                        else {
                            this.secondaryTape = null;
                        }
                        this.resetDeckSyncTracker('primary', m.tapeEpoch);
                        this.resetDeckSyncTracker('secondary', m.secondaryTapeEpoch);
                        this.transport = new TransportEngine_1.TransportEngine(m.totalLengthMeters, this.hardwareConfig.transport, this.hardwareConfig.cassette.defaultFormatSpec, (0, TransportEngine_1.extractTransportControls)(this.hardwareConfig.controls));
                        this.kernel.dispose();
                        this.kernel = new TapeCoreKernel_1.Tascam244DspKernel(this.projectSampleRate, this.tape, this.transport, this.hardwareConfig, this.secondaryTape);
                        this.kernel.setPerformanceProfile(this.performanceProfile);
                        this.telemetryMsg.telemetry = (0, TapeCoreKernel_1.createIdleTelemetrySnapshot)(this.kernel.channelCount);
                        this.resetSrcResamplers();
                    }
                    if (m.performanceProfile) {
                        this.applyPerformanceProfile(m.performanceProfile);
                    }
                    else {
                        this.kernel.setPerformanceProfile(this.performanceProfile);
                    }
                    if (m.performanceInstrumentationEnabled !== undefined) {
                        this.perfTracker.setEnabled(Boolean(m.performanceInstrumentationEnabled));
                    }
                    this.transport.restoreSnapshot(m.transportSnapshot);
                    if (m.loop) {
                        this.transport.setLoopConfig(m.loop.enabled, m.loop.inMeters, m.loop.outMeters);
                    }
                    this.kernel.setRecordingMode(m.recordingMode);
                    this.kernel.setMonitoringMode(m.monitoringMode);
                    this.kernel.setDbxEnabled(m.dbxEnabled);
                    this.kernel.setDbxTrackSwitches(m.dbxTracks12Enabled ?? true, m.dbxTracks34Enabled ?? true, m.dbxTrack4SyncBypass ?? false);
                    this.kernel.setDolbyCServiceBypass(Boolean(m.dolbyCServiceBypass));
                    if (m.fostexTrackRecStates) {
                        this.kernel.setFostexTrackRecStates(m.fostexTrackRecStates);
                        let fMask = 0;
                        for (let t = 0; t < 4; t++) {
                            if (m.fostexTrackRecStates[t] === 'record')
                                fMask |= 1 << t;
                        }
                        this.fostexRecTrackMask = fMask;
                        this.fostexAnyTrackRec = fMask !== 0;
                    }
                    else {
                        this.fostexRecTrackMask = 0;
                        this.fostexAnyTrackRec = false;
                    }
                    if (m.fostexPhonesSource) {
                        this.kernel.setFostexPhonesSource(m.fostexPhonesSource);
                    }
                    if (m.fostexMeterMode) {
                        this.kernel.setFostexMeterMode(m.fostexMeterMode);
                    }
                    if (m.fostexAuxInLevels) {
                        this.kernel.setFostexAuxInLevels(m.fostexAuxInLevels[0], m.fostexAuxInLevels[1], true);
                    }
                    this.kernel.setMasterFader(Number.isFinite(m.masterFader) ? m.masterFader : 0.7, true);
                    this.kernel.setAuxReturnGain(Number.isFinite(m.auxReturnGain) ? m.auxReturnGain : 0, true);
                    this.kernel.aux.setLoopbackEnabled(Boolean(m.auxLoopback));
                    this.kernel.aux2.setLoopbackEnabled(Boolean(m.auxLoopback));
                    this.kernel.setPhonesLevel(Number.isFinite(m.phonesLevel) ? m.phonesLevel : 0, true);
                    this.kernel.setAvailablePhysicalInputs(m.availablePhysicalInputs);
                    this.kernel.setCassetteProfile(m.cassetteProfile.formulationId, m.cassetteProfile.biasOffset, m.cassetteProfile.coercivityRetention, m.cassetteProfile.defects, m.cassetteProfile.calibrationTrimDb ?? 0, m.cassetteProfile.writeProtected);
                    if (m.cassetteProfile.mediumWowFlutterPercent !== undefined) {
                        this.transport.setMediumWowFlutterPercent(m.cassetteProfile.mediumWowFlutterPercent);
                    }
                    const secProfile = m.secondaryCassetteProfile ?? m.secondaryCassette;
                    if (secProfile &&
                        (secProfile.coercivityRetention !== undefined ||
                            secProfile.defects !== undefined ||
                            secProfile.writeProtected !== undefined ||
                            secProfile.calibrationTrimDb !== undefined)) {
                        this.kernel.setSecondaryCassetteProfile(secProfile.coercivityRetention ?? 1.0, secProfile.defects ?? [], secProfile.writeProtected, secProfile.calibrationTrimDb ?? 0);
                    }
                    this.kernel.setUniversalRoutingConfig(m.universalRouting, true);
                    if (m.yamahaMt44Extension) {
                        this.kernel.applyYamahaMt44Extension(m.yamahaMt44Extension);
                        let yMask = 0;
                        const tracks = m.yamahaMt44Extension.mt44?.tracks;
                        if (tracks) {
                            const foil = m.yamahaMt44Extension.mt44.hasReflectiveFoil !== false;
                            for (let idx = 0; idx < tracks.length; idx++) {
                                if (tracks[idx].mode === 'rec' && (foil || idx < 2))
                                    yMask |= 1 << idx;
                            }
                        }
                        this.yamahaRecTrackMask = yMask;
                        this.yamahaHotPunchRec = yMask !== 0;
                    }
                    else {
                        this.yamahaRecTrackMask = 0;
                        this.yamahaHotPunchRec = false;
                    }
                    if (m.clarion5500Extension) {
                        this.kernel.applyClarion5500Extension(m.clarion5500Extension, true);
                        this.clarionPunchInRec =
                            Boolean(m.clarion5500Extension.xd5500?.punchInArmed) &&
                                Boolean(m.clarion5500Extension.xd5500?.channels?.some((c) => c.mode === 'rec'));
                        this.wasSecondaryRecording =
                            m.clarion5500Extension.xa5500?.stereoDeck?.transportSnapshot?.state === 'RECORD';
                    }
                    else {
                        this.clarionPunchInRec = false;
                        this.wasSecondaryRecording = false;
                    }
                    if (m.fostexX15Extension) {
                        this.kernel.applyFostexX15Extension(m.fostexX15Extension, true);
                    }
                    if (m.cutecMr402Extension) {
                        this.kernel.applyCutecMr402Extension(m.cutecMr402Extension, true);
                        this.cutecPunchInRec =
                            Boolean(m.cutecMr402Extension.remotePunchActive) &&
                                Boolean(m.cutecMr402Extension.channels?.some((c) => c.status === 'record'));
                    }
                    else {
                        this.cutecPunchInRec = false;
                    }
                    for (let i = 0; i < this.kernel.channelCount && i < m.channels.length; i++) {
                        this.kernel.setChannelState(i, m.channels[i], true);
                    }
                    if (m.headCoupling !== undefined) {
                        this.lastHeadCoupling = m.headCoupling;
                        this.kernel.configureHeadCoupling(m.headCoupling);
                    }
                    else {
                        this.syncKernelExtensions();
                    }
                    if (m.automation !== undefined) {
                        this.lastAutomationState = m.automation;
                        this.kernel.setAutomationState(m.automation);
                    }
                    if (m.recordCompensationSamples !== undefined || m.perInputDelaySamples !== undefined) {
                        this.applyLatencyCompensation(m.recordCompensationSamples ?? this.kernel.getRecordCompensationSamples(), m.perInputDelaySamples);
                    }
                    const initTrState = this.transport.getSnapshot().state;
                    this.wasRecording =
                        initTrState === 'RECORD' ||
                            (initTrState === 'PLAY' &&
                                (this.fostexAnyTrackRec ||
                                    this.clarionPunchInRec ||
                                    this.cutecPunchInRec ||
                                    this.yamahaHotPunchRec));
                    if (this.wasRecording || initTrState === 'RECORD_READY' || this.transport.isHeadingToRecord()) {
                        this.prewarmTapeChunksIfRecording();
                    }
                    this.sentIdleZeroTelemetry = false;
                    if (rateChanged) {
                        this.postOutbound({
                            type: 'ready',
                            deviceSampleRate: this.deviceSampleRate,
                            projectSampleRate: this.projectSampleRate,
                            srcActive: !this.isIdentityRate,
                            machineId: this.hardwareConfig.identity.machineId,
                            performanceProfile: this.performanceProfile,
                        });
                    }
                    return;
                }
                case 'play':
                    this.transport.pressPlay();
                    return;
                case 'stop':
                    this.transport.pressStop();
                    if (this.wasRecording) {
                        this.wasRecording = false;
                        this.flushDirtyChunks();
                    }
                    return;
                case 'pause':
                    this.transport.pressPause();
                    if (this.wasRecording) {
                        this.wasRecording = false;
                        this.flushDirtyChunks();
                    }
                    return;
                case 'record':
                    if (this.kernel.isPrimaryWriteProtected())
                        return;
                    this.prewarmTapeChunksIfRecording();
                    this.transport.pressRecord();
                    return;
                case 'recordReady':
                    if (this.kernel.isPrimaryWriteProtected())
                        return;
                    this.prewarmTapeChunksIfRecording();
                    this.transport.pressRecordReady();
                    return;
                case 'rewind':
                    this.transport.pressRewind();
                    if (this.wasRecording) {
                        this.wasRecording = false;
                        this.flushDirtyChunks();
                    }
                    return;
                case 'fastForward':
                    this.transport.pressFastForward();
                    if (this.wasRecording) {
                        this.wasRecording = false;
                        this.flushDirtyChunks();
                    }
                    return;
                case 'zeroReturn':
                    this.transport.pressZeroReturn();
                    if (this.wasRecording) {
                        this.wasRecording = false;
                        this.flushDirtyChunks();
                    }
                    return;
                case 'zeroReturnMode':
                    this.transport.setZeroReturnMode(m.value);
                    return;
                case 'searchMemory':
                    this.transport.pressSearchMemory();
                    if (this.wasRecording) {
                        this.wasRecording = false;
                        this.flushDirtyChunks();
                    }
                    return;
                case 'memoryMeters':
                    this.transport.setMemoryMeters(m.value);
                    return;
                case 'rehearsal':
                    this.transport.setRehearsalEnabled(m.value);
                    return;
                case 'tapeSpeed':
                    this.transport.setTapeSpeedIps(m.value);
                    return;
                case 'pitchEnabled':
                    this.transport.setPitchEnabled(m.value);
                    return;
                case 'resetZeroCounter':
                    this.transport.resetZeroCounter();
                    return;
                case 'punchOutToPlay':
                    this.transport.punchOutToPlay();
                    if (this.wasRecording) {
                        this.wasRecording = false;
                        this.flushDirtyChunks();
                    }
                    return;
                case 'restoreTransport':
                    if (this.wasRecording || this.tape.hasDirtyChunks()) {
                        this.flushDirtyChunks();
                    }
                    this.transport.restoreSnapshot(m.snapshot);
                    this.wasRecording =
                        m.snapshot.state === 'RECORD' ||
                            (m.snapshot.state === 'PLAY' &&
                                (this.fostexAnyTrackRec ||
                                    this.clarionPunchInRec ||
                                    this.cutecPunchInRec ||
                                    this.yamahaHotPunchRec));
                    this.sentIdleZeroTelemetry = false;
                    return;
                case 'loop':
                    this.transport.setLoopConfig(m.enabled, m.inMeters, m.outMeters);
                    return;
                case 'pitch':
                    this.transport.setPitch(m.value);
                    return;
                case 'channel':
                    this.kernel.setChannelState(m.index, m.params, Boolean(m.immediate));
                    return;
                case 'masterFader':
                    this.kernel.setMasterFader(m.value, Boolean(m.immediate));
                    return;
                case 'dbx':
                    this.kernel.setDbxEnabled(Boolean(m.value));
                    return;
                case 'dbxSwitches':
                    this.kernel.setDbxTrackSwitches(m.tracks12, m.tracks34, m.track4SyncBypass);
                    return;
                case 'dolbyCServiceBypass':
                    this.kernel.setDolbyCServiceBypass(Boolean(m.value));
                    return;
                case 'fostexTrackRecStates': {
                    const prevMask = this.fostexRecTrackMask;
                    this.kernel.setFostexTrackRecStates(m.states);
                    let nextMask = 0;
                    for (let t = 0; t < m.states.length && t < 4; t++) {
                        if (m.states[t] === 'record')
                            nextMask |= 1 << t;
                    }
                    this.fostexRecTrackMask = nextMask;
                    this.fostexAnyTrackRec = nextMask !== 0;
                    if (this.fostexAnyTrackRec) {
                        this.prewarmTapeChunksIfRecording();
                    }
                    if ((prevMask & ~nextMask) !== 0 && (this.wasRecording || this.tape.hasDirtyChunks())) {
                        this.wasRecording = this.transport.getState() === 'RECORD' || this.fostexAnyTrackRec;
                        this.flushDirtyChunks();
                    }
                    return;
                }
                case 'fostexPhonesSource':
                    this.kernel.setFostexPhonesSource(m.value);
                    return;
                case 'fostexMeterMode':
                    this.kernel.setFostexMeterMode(m.value);
                    return;
                case 'fostexAuxInLevels':
                    this.kernel.setFostexAuxInLevels(m.auxIn1, m.auxIn2, Boolean(m.immediate));
                    return;
                case 'yamahaMt44Extension': {
                    const prevMask = this.yamahaRecTrackMask;
                    this.kernel.applyYamahaMt44Extension(m.extension);
                    let nextMask = 0;
                    const tracks = m.extension.mt44?.tracks;
                    if (tracks) {
                        const foil = m.extension.mt44.hasReflectiveFoil !== false;
                        for (let idx = 0; idx < tracks.length; idx++) {
                            if (tracks[idx].mode === 'rec' && (foil || idx < 2))
                                nextMask |= 1 << idx;
                        }
                    }
                    this.yamahaRecTrackMask = nextMask;
                    this.yamahaHotPunchRec = nextMask !== 0;
                    if (this.yamahaHotPunchRec) {
                        this.prewarmTapeChunksIfRecording();
                    }
                    if ((prevMask & ~nextMask) !== 0 && (this.wasRecording || this.tape.hasDirtyChunks())) {
                        this.wasRecording = this.yamahaHotPunchRec || this.transport.getState() === 'RECORD';
                        this.flushDirtyChunks();
                    }
                    return;
                }
                case 'clarion5500Extension': {
                    const prevClarionPunch = this.clarionPunchInRec;
                    this.kernel.applyClarion5500Extension(m.extension);
                    this.clarionPunchInRec =
                        Boolean(m.extension.xd5500?.punchInArmed) &&
                            Boolean(m.extension.xd5500?.channels?.some((c) => c.mode === 'rec'));
                    if (this.clarionPunchInRec) {
                        this.prewarmTapeChunksIfRecording();
                    }
                    if (prevClarionPunch && !this.clarionPunchInRec && (this.wasRecording || this.tape.hasDirtyChunks())) {
                        this.wasRecording = this.transport.getState() === 'RECORD';
                        this.flushDirtyChunks();
                    }
                    return;
                }
                case 'fostexX15Extension':
                    this.kernel.applyFostexX15Extension(m.extension, Boolean(m.immediate));
                    return;
                case 'cutecMr402Extension': {
                    const prevCutecPunch = this.cutecPunchInRec;
                    this.kernel.applyCutecMr402Extension(m.extension, Boolean(m.immediate));
                    this.cutecPunchInRec =
                        Boolean(m.extension.remotePunchActive) &&
                            Boolean(m.extension.channels?.some((c) => c.status === 'record'));
                    if (this.cutecPunchInRec) {
                        this.prewarmTapeChunksIfRecording();
                    }
                    if (prevCutecPunch &&
                        !this.cutecPunchInRec &&
                        (this.wasRecording || this.tape.hasDirtyChunks())) {
                        this.wasRecording = this.transport.getState() === 'RECORD';
                        this.flushDirtyChunks();
                    }
                    return;
                }
                case 'cutecRecordInterlockFlash':
                    this.kernel.triggerCutecRecordInterlockFlash();
                    this.sentIdleZeroTelemetry = false;
                    return;
                case 'clarionStereoDeckCommand':
                    this.kernel.dispatchClarionStereoDeckCommand(m.command, m.value);
                    if ((this.wasSecondaryRecording || this.secondaryTape?.hasDirtyChunks()) &&
                        (m.command === 'stop' || m.command === 'pause' || m.command === 'rewind' || m.command === 'fastForward' || m.command === 'zeroReturn')) {
                        this.wasSecondaryRecording = false;
                        this.flushDirtyChunks(undefined, false, 'secondary');
                    }
                    return;
                case 'monitoring':
                    this.kernel.setMonitoringMode(m.value);
                    return;
                case 'recordingMode':
                    this.kernel.setRecordingMode(m.value);
                    return;
                case 'auxReturn':
                    this.kernel.setAuxReturnGain(m.value, Boolean(m.immediate));
                    return;
                case 'auxLoopback':
                    this.kernel.aux.setLoopbackEnabled(Boolean(m.value));
                    return;
                case 'phonesLevel':
                    this.kernel.setPhonesLevel(m.value, Boolean(m.immediate));
                    return;
                case 'availablePhysicalInputs':
                    this.kernel.setAvailablePhysicalInputs(m.value);
                    return;
                case 'cassetteProfile':
                    this.kernel.setCassetteProfile(m.formulationId, m.biasOffset, m.coercivityRetention, m.defects, m.calibrationTrimDb ?? 0, m.writeProtected);
                    if (m.mediumWowFlutterPercent !== undefined) {
                        this.transport.setMediumWowFlutterPercent(m.mediumWowFlutterPercent);
                    }
                    return;
                case 'secondaryCassetteProfile':
                    this.kernel.setSecondaryCassetteProfile(m.coercivityRetention, m.defects, m.writeProtected, m.calibrationTrimDb ?? 0);
                    return;
                case 'accessInsert':
                    this.kernel.setChannelAccessInsert(m.index, m.insert);
                    return;
                case 'universalRouting':
                    this.kernel.setUniversalRoutingConfig(m.config, Boolean(m.immediate));
                    return;
                case 'routingSlotParams':
                    this.kernel.routingEngine.updateSlotParameters(m.slotId, m.params ?? {}, m.bypassed, Boolean(m.immediate));
                    return;
                case 'setInspectedReelTapeSlot':
                    this.kernel.setInspectedReelTapeSlot(m.slotId ?? null);
                    return;
                case 'routingConnParams':
                    this.kernel.routingEngine.updateConnectionParams(m.connId, m.patch ?? {});
                    return;
                case 'routingReturnState':
                    this.kernel.routingEngine.updateReturnState(m.retId, m.patch ?? {});
                    return;
                case 'routingBusState':
                    this.kernel.routingEngine.updateBusState(m.busId, m.patch ?? {});
                    return;
                case 'latencyCompensation':
                    this.applyLatencyCompensation(m.recordCompensationSamples, m.perInputDelaySamples);
                    return;
                case 'headCoupling':
                    this.lastHeadCoupling = {
                        cassette: m.cassette,
                        activeMachineSpeedMps: m.activeMachineSpeedMps,
                        experimentalLab: m.experimentalLab,
                    };
                    this.kernel.configureHeadCoupling(this.lastHeadCoupling);
                    return;
                case 'automationState':
                    this.lastAutomationState = m.automation;
                    this.kernel.setAutomationState(m.automation);
                    return;
                case 'setRealtimeMixdownRecording':
                    this.realtimeMixdownRecording = Boolean(m.enabled);
                    return;
                case 'loadTapeChunks':
                    this.applyChunksToTape(m.totalLengthMeters, m.chunks, m.binaryChunks, Boolean(m.replaceExisting), m.deck ?? 'primary', m.nominalSpeedMetersPerSec, m.tapeEpoch, m.recordedTrackCount);
                    return;
                case 'eraseTrackRange':
                    this.bootKernelAwaitingFirstInit = false;
                    if (m.deck === 'secondary' && this.secondaryTape) {
                        this.secondaryTape.setDirtyTrackingPaused(true);
                        try {
                            this.secondaryTape.eraseRange(m.trackIndex, m.startSample, m.endSample, m.residualAttenuation ?? 0);
                        }
                        finally {
                            this.secondaryTape.setDirtyTrackingPaused(false);
                        }
                    }
                    else if (m.deck !== 'secondary') {
                        this.tape.setDirtyTrackingPaused(true);
                        try {
                            this.tape.eraseRange(m.trackIndex, m.startSample, m.endSample, m.residualAttenuation ?? 0);
                        }
                        finally {
                            this.tape.setDirtyTrackingPaused(false);
                        }
                    }
                    return;
                case 'requestTapeSync':
                    if ((m.deck ?? 'primary') === 'primary' && this.isActivelyRecordingNow()) {
                        this.prewarmTapeChunksIfRecording();
                    }
                    this.flushDirtyChunks(m.requestId, Boolean(m.full), m.deck ?? 'primary', Boolean(m.retryUnacked));
                    return;
                case 'tapeSyncAck':
                    this.handleTapeSyncAck(m.syncSeq, m.deck ?? 'primary', m.tapeEpoch, m.contiguousSeq);
                    return;
            }
        }
        catch (err) {
            this.errorCount += 1;
            this.postOutbound({
                type: 'error',
                message: err instanceof Error ? err.message : 'Error procesando mensaje en AudioWorklet.',
                errorCount: this.errorCount,
                recovered: true,
            });
        }
    }
    /**
     * Executes one real-time audio block of arbitrary size `blockSize` at `deviceSampleRate`.
     * Returns false only after explicit `dispose` to signal AudioWorklet termination.
     */
    process(inBus, outL, outR, blockSize) {
        if (this.disposed) {
            outL.fill(0, 0, blockSize);
            outR.fill(0, 0, blockSize);
            return false;
        }
        if (blockSize <= 0)
            return true;
        this.bootKernelAwaitingFirstInit = false;
        const perfEnabled = this.perfTracker.isEnabled();
        const perfStartMs = perfEnabled ? this.perfTracker.now() : 0;
        try {
            if (this.simulatedErrorMessage) {
                const msg = this.simulatedErrorMessage;
                this.simulatedErrorMessage = null;
                throw new Error(msg);
            }
            if (this.canUseIdleFastPath(inBus, blockSize)) {
                outL.fill(0, 0, blockSize);
                outR.fill(0, 0, blockSize);
            }
            else {
                this.idleInvalidatedByMessage = false;
                const startState = this.transport.getState();
                const secStartSnap = this.kernel.getClarionStereoDeckTransportSnapshot();
                const secStartState = secStartSnap ? secStartSnap.state : 'STOP';
                let capturedKernelFrames = 0;
                const chCount = this.kernel.channelCount;
                if (this.isIdentityRate) {
                    this.ensureScratchCapacity(blockSize);
                    for (let ch = 0; ch < chCount; ch++) {
                        const rawSrc = inBus[ch];
                        const baseSrc = rawSrc && rawSrc.length >= blockSize ? rawSrc : this.emptyIn;
                        this.identityInScratch[ch] = this.hasAnyPerInputAlignDelay
                            ? this.applyPerInputAlignment(ch, baseSrc, blockSize)
                            : baseSrc;
                    }
                    this.identityOutputsTuple[0] = outL;
                    this.identityOutputsTuple[1] = outR;
                    this.identityBlockCtx.blockSize = blockSize;
                    this.kernel.processBlock(this.identityBlockCtx);
                    capturedKernelFrames = blockSize;
                    if (!this.kernel.isFostex250Machine() &&
                        !this.kernel.isClarionSpeakerMonitorActive() &&
                        !this.kernel.getFostexX15System() &&
                        !this.kernel.getCutecMr402System() &&
                        this.kernel.monitoring.getMode() === 'remix' &&
                        this.kernel.monitoring.getTargetPhonesLevel() <= 0.005 &&
                        this.kernel.monitoring.getLastPhonesGain() <= 1e-4) {
                        for (let i = 0; i < blockSize; i++) {
                            outL[i] = this.kernelLineOutL[i];
                            outR[i] = this.kernelLineOutR[i];
                        }
                    }
                }
                else {
                    if (!this.outResamplerL ||
                        !this.outResamplerR ||
                        !this.inResamplers ||
                        !this.inQueue ||
                        !this.inRingReadIdx ||
                        !this.inRingCount ||
                        !this.resampIn ||
                        !this.kernelOutL ||
                        !this.kernelOutR ||
                        !this.resampBlockCtx) {
                        this.allocateSrcResources();
                    }
                    const outResamplerL = this.outResamplerL;
                    const outResamplerR = this.outResamplerR;
                    const inResamplers = this.inResamplers;
                    const inQueue = this.inQueue;
                    const inRingReadIdx = this.inRingReadIdx;
                    const inRingCount = this.inRingCount;
                    const resampIn = this.resampIn;
                    const kernelOutL = this.kernelOutL;
                    const kernelOutR = this.kernelOutR;
                    const resampBlockCtx = this.resampBlockCtx;
                    // Compute exact number of internal session-rate samples needed for this blockSize output
                    const neededInternal = outResamplerL.computeRequiredInputAdvance(blockSize);
                    // Keep output L and R phases locked by checking R matches L (same sampleRate -> identical)
                    void outResamplerR.computeRequiredInputAdvance(blockSize);
                    this.ensureScratchCapacity(Math.max(blockSize, neededInternal + 4));
                    for (let ch = 0; ch < chCount; ch++) {
                        const rawSrc = inBus[ch];
                        const src = this.hasAnyPerInputAlignDelay && rawSrc && rawSrc.length >= blockSize
                            ? this.applyPerInputAlignment(ch, rawSrc, blockSize)
                            : rawSrc;
                        let qCount = inRingCount[ch];
                        if (qCount + blockSize > this.inQueueCap) {
                            this.ensureInQueueCapacity(qCount + blockSize);
                        }
                        const q = inQueue[ch];
                        const ringMask = this.inQueueMask;
                        let readIdx = inRingReadIdx[ch];
                        // Append incoming device samples directly into circular ring without linear shifting
                        const writeIdx = (readIdx + qCount) & ringMask;
                        const firstLen = Math.min(blockSize, this.inQueueCap - writeIdx);
                        if (src && src.length >= blockSize) {
                            q.set(src.subarray(0, firstLen), writeIdx);
                            if (firstLen < blockSize) {
                                q.set(src.subarray(firstLen, blockSize), 0);
                            }
                        }
                        else {
                            q.fill(0, writeIdx, writeIdx + firstLen);
                            if (firstLen < blockSize) {
                                q.fill(0, 0, blockSize - firstLen);
                            }
                        }
                        qCount += blockSize;
                        const reqIn = inResamplers[ch].computeRequiredInputAdvance(neededInternal);
                        const pullCount = Math.min(reqIn, qCount);
                        inResamplers[ch].processBlock(q, pullCount, resampIn[ch], neededInternal, readIdx, ringMask);
                        this.inputSrcConversionCalls += 1;
                        readIdx = (readIdx + pullCount) & ringMask;
                        inRingReadIdx[ch] = readIdx;
                        inRingCount[ch] = qCount - pullCount;
                    }
                    if (neededInternal > 0) {
                        resampBlockCtx.blockSize = neededInternal;
                        this.kernel.processBlock(resampBlockCtx);
                        capturedKernelFrames = neededInternal;
                        if (!this.kernel.isFostex250Machine() &&
                            !this.kernel.isClarionSpeakerMonitorActive() &&
                            !this.kernel.getFostexX15System() &&
                            !this.kernel.getCutecMr402System() &&
                            this.kernel.monitoring.getMode() === 'remix' &&
                            this.kernel.monitoring.getTargetPhonesLevel() <= 0.005 &&
                            this.kernel.monitoring.getLastPhonesGain() <= 1e-4) {
                            for (let i = 0; i < neededInternal; i++) {
                                kernelOutL[i] = this.kernelLineOutL[i];
                                kernelOutR[i] = this.kernelLineOutR[i];
                            }
                        }
                    }
                    outResamplerL.processBlock(kernelOutL, neededInternal, outL, blockSize);
                    outResamplerR.processBlock(kernelOutR, neededInternal, outR, blockSize);
                    this.outputSrcConversionCalls += 2;
                    if (isWorkletInputSilent(inBus, blockSize) &&
                        this.kernel.isIdleSettledForHost(this.clarionPunchInRec)) {
                        this.idleNonIdentitySettledBlocks += 1;
                    }
                    else {
                        this.idleNonIdentitySettledBlocks = 0;
                    }
                }
                if (this.realtimeMixdownRecording && capturedKernelFrames > 0) {
                    const capL = new Float32Array(capturedKernelFrames);
                    const capR = new Float32Array(capturedKernelFrames);
                    capL.set(this.kernelLineOutL.subarray(0, capturedKernelFrames));
                    capR.set(this.kernelLineOutR.subarray(0, capturedKernelFrames));
                    this.postOutbound({
                        type: 'realtimeMixdownChunk',
                        left: capL,
                        right: capR,
                    });
                }
                // Hard NaN / runaway safety clamp at DAC boundary
                for (let i = 0; i < blockSize; i++) {
                    if (!Number.isFinite(outL[i]))
                        outL[i] = 0;
                    if (!Number.isFinite(outR[i]))
                        outR[i] = 0;
                }
                const endState = this.transport.getState();
                const recordingActiveNow = startState === 'RECORD' ||
                    endState === 'RECORD' ||
                    ((startState === 'PLAY' || endState === 'PLAY') &&
                        (this.fostexAnyTrackRec ||
                            this.clarionPunchInRec ||
                            this.cutecPunchInRec ||
                            this.yamahaHotPunchRec));
                if (recordingActiveNow) {
                    this.wasRecording = true;
                }
                else if (this.wasRecording || this.tape.hasDirtyChunks()) {
                    this.wasRecording = false;
                    this.flushDirtyChunks();
                }
                const secEndSnap = this.kernel.getClarionStereoDeckTransportSnapshot();
                const secEndState = secEndSnap ? secEndSnap.state : 'STOP';
                const secondaryRecNow = secStartState === 'RECORD' || secEndState === 'RECORD';
                if (secondaryRecNow) {
                    this.wasSecondaryRecording = true;
                }
                else if (this.wasSecondaryRecording ||
                    this.secondaryTape?.hasDirtyChunks()) {
                    this.wasSecondaryRecording = false;
                    this.flushDirtyChunks(undefined, false, 'secondary');
                }
                if (!recordingActiveNow && !secondaryRecNow && this.pendingPerformanceProfile) {
                    const pendingProfile = this.pendingPerformanceProfile;
                    this.pendingPerformanceProfile = null;
                    this.applyPerformanceProfile(pendingProfile);
                }
            }
            this.totalDeviceSamplesProcessed += blockSize;
            if (perfEnabled) {
                const perfElapsedMs = this.perfTracker.now() - perfStartMs;
                const re = this.kernel.routingEngine;
                this.perfTracker.recordBlock(perfElapsedMs, blockSize, re.getVectorizedLinearChainCount(), re.getIdleGatedChainCount(), re.getActiveChainCount());
            }
            this.samplesSinceLastTelemetry += blockSize;
            if (this.samplesSinceLastTelemetry >= this.telemetryIntervalSamples) {
                this.samplesSinceLastTelemetry = 0;
                const tel = this.kernel.fillTelemetrySnapshot(this.telemetryMsg.telemetry);
                const tSnap = this.transport.fillSnapshot(this.telemetryMsg.transport);
                const isStationaryState = tSnap.linearVelocityMetersPerSec === 0 &&
                    (tSnap.state === 'STOP' ||
                        tSnap.state === 'PAUSE' ||
                        tSnap.state === 'RECORD_READY' ||
                        tSnap.state === 'RECORD_PAUSE');
                let hasChannelMeterActivity = false;
                for (let ch = 0; ch < tel.channelMeters.length; ch++) {
                    const cm = tel.channelMeters[ch];
                    if (tel.channelOverloadLeds[ch] ||
                        cm.input.vu >= 1e-6 ||
                        cm.input.instant >= 1e-6 ||
                        cm.input.peak >= 1e-6 ||
                        cm.input.clip ||
                        cm.record.vu >= 1e-6 ||
                        cm.record.instant >= 1e-6 ||
                        cm.record.peak >= 1e-6 ||
                        cm.record.clip ||
                        cm.tapePlayback.vu >= 1e-6 ||
                        cm.tapePlayback.instant >= 1e-6 ||
                        cm.tapePlayback.peak >= 1e-6 ||
                        cm.tapePlayback.clip) {
                        hasChannelMeterActivity = true;
                        break;
                    }
                }
                const ct = tel.clarionTelemetry;
                const hasClarionActivity = Boolean(ct &&
                    (ct.xaApcActive ||
                        ct.xdRecordWaitingFlash ||
                        ct.rhythmDownbeatBarLed ||
                        ct.xaStereoDeckTransport?.state !== 'STOP' ||
                        ct.xaStereoDeckMeters[0] >= 1e-6 ||
                        ct.xaStereoDeckMeters[1] >= 1e-6 ||
                        ct.xd12SegLevels[0] >= 1e-6 ||
                        ct.xd12SegLevels[1] >= 1e-6 ||
                        ct.xd12SegLevels[2] >= 1e-6 ||
                        ct.xd12SegLevels[3] >= 1e-6));
                const xt = tel.fostexX15Telemetry;
                const hasX15Activity = Boolean(xt &&
                    (xt.feedbackLoopActive ||
                        xt.channelLedLevels[0] >= 1e-6 ||
                        xt.channelLedLevels[1] >= 1e-6));
                const cmr = tel.cutecTelemetry;
                const hasCutecActivity = Boolean(cmr &&
                    (cmr.recordInterlockFlash ||
                        cmr.recordLedActive ||
                        cmr.playLedActive ||
                        cmr.pauseLedActive ||
                        cmr.memoryStopTriggered ||
                        cmr.bounceHfCompensationActive ||
                        cmr.vuLevels[0] >= 1e-6 ||
                        cmr.vuLevels[1] >= 1e-6 ||
                        cmr.vuLevels[2] >= 1e-6 ||
                        cmr.vuLevels[3] >= 1e-6 ||
                        cmr.lineOutLevels[0] >= 1e-6 ||
                        cmr.lineOutLevels[1] >= 1e-6 ||
                        cmr.lineOutLevels[2] >= 1e-6 ||
                        cmr.lineOutLevels[3] >= 1e-6 ||
                        cmr.mixdownOutLevels[0] >= 1e-6 ||
                        cmr.mixdownOutLevels[1] >= 1e-6));
                const isZeroMeters = !hasChannelMeterActivity &&
                    !hasClarionActivity &&
                    !hasX15Activity &&
                    !hasCutecActivity &&
                    tel.masterLevelL < 1e-6 &&
                    tel.masterLevelR < 1e-6 &&
                    tel.masterMeters[0].peak < 1e-6 &&
                    tel.masterMeters[1].peak < 1e-6 &&
                    !tel.masterMeters[0].clip &&
                    !tel.masterMeters[1].clip &&
                    tel.masterPreFaderMeters[0].peak < 1e-6 &&
                    tel.masterPreFaderMeters[1].peak < 1e-6 &&
                    !tel.masterPreFaderMeters[0].clip &&
                    !tel.masterPreFaderMeters[1].clip &&
                    tel.masterInputLevelL < 1e-6 &&
                    tel.masterInputLevelR < 1e-6 &&
                    tel.trackLevels[0] < 1e-6 &&
                    tel.trackLevels[1] < 1e-6 &&
                    tel.trackLevels[2] < 1e-6 &&
                    tel.trackLevels[3] < 1e-6 &&
                    !tel.busOverloadL &&
                    !tel.busOverloadR &&
                    tel.reelTapeMeter.vu < 1e-6 &&
                    tel.reelTapeMeter.instant < 1e-6 &&
                    tel.reelTapeMeter.peak < 1e-6 &&
                    !tel.reelTapeMeter.clip;
                const latBreakdown = this.kernel.getLatencyBreakdownSamples();
                const activeMonDelay = this.kernel.getActivePlaybackMonitorDelaySamples();
                const latencyTelemetryUnchanged = latBreakdown.pdcLatencySamples === this.lastSentPdcLatencySamples &&
                    latBreakdown.limiterLookaheadSamples === this.lastSentLimiterLookaheadSamples &&
                    activeMonDelay === this.lastSentActiveMonitorPlaybackDelaySamples;
                const isUnchangedStationaryZero = !perfEnabled &&
                    isStationaryState &&
                    isZeroMeters &&
                    this.sentIdleZeroTelemetry &&
                    this.lastSentErrorCount === this.errorCount &&
                    latencyTelemetryUnchanged &&
                    (0, TransportEngine_1.transportSnapshotsEqual)(tSnap, this.lastSentIdleTransport);
                if (!isUnchangedStationaryZero) {
                    if (isStationaryState && isZeroMeters && !perfEnabled) {
                        this.sentIdleZeroTelemetry = true;
                        (0, TransportEngine_1.copyTransportSnapshot)(this.lastSentIdleTransport, tSnap);
                        this.lastSentErrorCount = this.errorCount;
                    }
                    else {
                        this.sentIdleZeroTelemetry = false;
                    }
                    this.lastSentPdcLatencySamples = latBreakdown.pdcLatencySamples;
                    this.lastSentLimiterLookaheadSamples = latBreakdown.limiterLookaheadSamples;
                    this.lastSentActiveMonitorPlaybackDelaySamples = activeMonDelay;
                    this.telemetryMsg.transportSeq = this.latestTransportSeq;
                    this.telemetryMsg.errorCount = this.errorCount;
                    this.telemetryMsg.processedSamples = this.totalDeviceSamplesProcessed;
                    this.telemetryMsg.performanceProfile = this.performanceProfile;
                    this.telemetryMsg.inputSrcConversions = this.inputSrcConversionCalls;
                    this.telemetryMsg.outputSrcConversions = this.outputSrcConversionCalls;
                    this.telemetryMsg.pdcLatencySamples = latBreakdown.pdcLatencySamples;
                    this.telemetryMsg.limiterLookaheadSamples = latBreakdown.limiterLookaheadSamples;
                    this.telemetryMsg.activeMonitorPlaybackDelaySamples = activeMonDelay;
                    this.telemetryMsg.perfStats = perfEnabled
                        ? this.perfTracker.fillSnapshot(this.perfStatsScratch)
                        : undefined;
                    this.postOutbound(this.telemetryMsg);
                }
            }
        }
        catch (err) {
            this.errorCount += 1;
            outL.fill(0, 0, blockSize);
            outR.fill(0, 0, blockSize);
            this.kernel.resetAllDspStates();
            this.resetSrcResamplers();
            this.postOutbound({
                type: 'error',
                message: err instanceof Error ? err.message : 'Fallo interno en AudioWorklet DSP.',
                errorCount: this.errorCount,
                recovered: true,
            });
        }
        return true;
    }
    applyLatencyCompensation(recordCompensationSamples, perInputDelaySamples) {
        this.kernel.setRecordCompensationSamples(recordCompensationSamples);
        if (!perInputDelaySamples)
            return;
        let anyNonZero = false;
        for (let ch = 0; ch < MAX_WORKLET_INPUT_CHANNELS; ch++) {
            const raw = perInputDelaySamples[ch];
            const clamped = typeof raw === 'number' && Number.isFinite(raw) && raw > 0
                ? Math.min(MAX_INPUT_ALIGN_DELAY, Math.round(raw))
                : 0;
            if (this.perInputDelaySamples[ch] !== clamped) {
                this.perInputDelaySamples[ch] = clamped;
                if (this.inputAlignRings && this.inputAlignRings[ch]) {
                    this.inputAlignRings[ch].fill(0);
                    this.inputAlignWriteIdx[ch] = 0;
                }
            }
            if (clamped > 0)
                anyNonZero = true;
        }
        if (anyNonZero && !this.inputAlignRings) {
            this.inputAlignRings = Array.from({ length: MAX_WORKLET_INPUT_CHANNELS }, () => new Float32Array(INPUT_ALIGN_RING_CAP));
            this.alignedInScratch = Array.from({ length: MAX_WORKLET_INPUT_CHANNELS }, () => new Float32Array(this.scratchCap));
        }
        this.hasAnyPerInputAlignDelay = anyNonZero;
    }
    applyPerInputAlignment(ch, src, blockSize) {
        const delay = this.perInputDelaySamples[ch];
        if (delay <= 0 || !this.inputAlignRings || !this.alignedInScratch) {
            return src;
        }
        const ring = this.inputAlignRings[ch];
        let out = this.alignedInScratch[ch];
        if (out.length < blockSize) {
            out = new Float32Array(Math.max(blockSize, this.scratchCap));
            this.alignedInScratch[ch] = out;
        }
        let w = this.inputAlignWriteIdx[ch];
        for (let i = 0; i < blockSize; i++) {
            ring[w] = src[i];
            out[i] = ring[(w - delay) & INPUT_ALIGN_RING_MASK];
            w = (w + 1) & INPUT_ALIGN_RING_MASK;
        }
        this.inputAlignWriteIdx[ch] = w;
        return out;
    }
}
exports.WorkletProcessorCore = WorkletProcessorCore;
