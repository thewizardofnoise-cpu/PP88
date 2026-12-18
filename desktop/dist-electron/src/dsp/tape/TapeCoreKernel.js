"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Tascam244DspKernel = void 0;
exports.createIdleTelemetrySnapshot = createIdleTelemetrySnapshot;
exports.telemetrySnapshotsEqual = telemetrySnapshotsEqual;
exports.copyTelemetrySnapshot = copyTelemetrySnapshot;
const AudioStandard_1 = require("../../audio/AudioStandard");
const TapePosition_1 = require("../../cassette/TapePosition");
const MonitoringEngine_1 = require("../../engine/MonitoringEngine");
const PerformanceProfile_1 = require("../../engine/PerformanceProfile");
const Machine_1 = require("../../machines/Machine");
const Fostex250Routing_1 = require("../../machines/fostex250/Fostex250Routing");
const Tascam244Config_1 = require("../../machines/tascam244/Tascam244Config");
const YamahaMt44System_1 = require("../../machines/yamahaMt44/YamahaMt44System");
const Clarion5500System_1 = require("../../machines/clarion5500/Clarion5500System");
const FostexX15System_1 = require("../../machines/fostexX15/FostexX15System");
const CutecMr402System_1 = require("../../machines/cutecMr402/CutecMr402System");
const Aux_1 = require("../../mixer/Aux");
const Bus_1 = require("../../mixer/Bus");
const Channel_1 = require("../../mixer/Channel");
const Master_1 = require("../../mixer/Master");
const TapeCue_1 = require("../../mixer/TapeCue");
const UniversalRoutingEngine_1 = require("../../routing/UniversalRoutingEngine");
const CaseAutomation_1 = require("../../session/CaseAutomation");
const HeadStage_1 = require("../heads/HeadStage");
const Teac144Head60574550_1 = require("../heads/Teac144Head60574550");
const Tascam244Head5600064600_1 = require("../heads/Tascam244Head5600064600");
const Fostex250HeadStage_1 = require("../heads/Fostex250HeadStage");
const PhysicalTapeHeadCoupler_1 = require("../heads/PhysicalTapeHeadCoupler");
const TapeDefectProcessor_1 = require("../noise/TapeDefectProcessor");
const DbxTypeII_1 = require("../noise-reduction/DbxTypeII");
const DolbyB_1 = require("../noise-reduction/DolbyB");
const DolbyC_1 = require("../noise-reduction/DolbyC");
const TascamPreamp_1 = require("../preamps/TascamPreamp");
const ChannelMeter_1 = require("../metering/ChannelMeter");
const MagneticTapeStage_1 = require("./MagneticTapeStage");
function createIdleTelemetrySnapshot(channelCount = 4) {
    const count = Math.max(2, Math.min(6, Math.floor(channelCount)));
    const channelOverloadLeds = [];
    const channelMeters = [];
    for (let i = 0; i < count; i++) {
        channelOverloadLeds.push(false);
        channelMeters.push((0, ChannelMeter_1.createIdleChannelTripleMeterTelemetry)());
    }
    return {
        trackLevels: [0, 0, 0, 0],
        masterInputLevelL: 0,
        masterInputLevelR: 0,
        masterLevelL: 0,
        masterLevelR: 0,
        channelOverloadLeds,
        busOverloadL: false,
        busOverloadR: false,
        channelMeters,
        busMeters: [
            (0, ChannelMeter_1.createIdleStageMeterTelemetry)(),
            (0, ChannelMeter_1.createIdleStageMeterTelemetry)(),
            (0, ChannelMeter_1.createIdleStageMeterTelemetry)(),
            (0, ChannelMeter_1.createIdleStageMeterTelemetry)(),
        ],
        masterMeters: [
            (0, ChannelMeter_1.createIdleStageMeterTelemetry)(),
            (0, ChannelMeter_1.createIdleStageMeterTelemetry)(),
        ],
        masterPreFaderMeters: [
            (0, ChannelMeter_1.createIdleStageMeterTelemetry)(),
            (0, ChannelMeter_1.createIdleStageMeterTelemetry)(),
        ],
        reelTapeMeter: (0, ChannelMeter_1.createIdleStageMeterTelemetry)(),
    };
}
function createIdleClarionTelemetry() {
    return {
        xd12SegLevels: [0, 0, 0, 0],
        xd12SegPeaks: [0, 0, 0, 0],
        xdRecordWaitingFlash: false,
        xaStereoDeckMeters: [0, 0],
        xaApcActive: false,
        xaApcDetectedGaps: 0,
        rhythmDownbeatBarLed: false,
        rhythmCurrentStep: 0,
        xaStereoDeckTransport: {
            state: 'STOP',
            positionMeters: 0,
            linearVelocityMetersPerSec: 0,
            headEngagement: 0,
            pitchFraction: 0,
            zeroReferenceMeters: 0,
        },
    };
}
function clarionTelemetryEqual(a, b) {
    if (!a && !b)
        return true;
    if (!a || !b)
        return false;
    if (a.xdRecordWaitingFlash !== b.xdRecordWaitingFlash ||
        a.xaApcActive !== b.xaApcActive ||
        a.xaApcDetectedGaps !== b.xaApcDetectedGaps ||
        a.rhythmDownbeatBarLed !== b.rhythmDownbeatBarLed ||
        a.rhythmCurrentStep !== b.rhythmCurrentStep ||
        a.xaStereoDeckMeters[0] !== b.xaStereoDeckMeters[0] ||
        a.xaStereoDeckMeters[1] !== b.xaStereoDeckMeters[1]) {
        return false;
    }
    for (let i = 0; i < 4; i++) {
        if (a.xd12SegLevels[i] !== b.xd12SegLevels[i] ||
            a.xd12SegPeaks[i] !== b.xd12SegPeaks[i]) {
            return false;
        }
    }
    const ta = a.xaStereoDeckTransport;
    const tb = b.xaStereoDeckTransport;
    if (Boolean(ta) !== Boolean(tb))
        return false;
    if (ta &&
        tb &&
        (ta.state !== tb.state ||
            ta.positionMeters !== tb.positionMeters ||
            ta.linearVelocityMetersPerSec !== tb.linearVelocityMetersPerSec ||
            ta.headEngagement !== tb.headEngagement ||
            ta.pitchFraction !== tb.pitchFraction ||
            ta.zeroReferenceMeters !== tb.zeroReferenceMeters)) {
        return false;
    }
    return true;
}
function copyClarionTelemetry(target, src) {
    for (let i = 0; i < 4; i++) {
        target.xd12SegLevels[i] = src.xd12SegLevels[i];
        target.xd12SegPeaks[i] = src.xd12SegPeaks[i];
    }
    target.xdRecordWaitingFlash = src.xdRecordWaitingFlash;
    target.xaStereoDeckMeters[0] = src.xaStereoDeckMeters[0];
    target.xaStereoDeckMeters[1] = src.xaStereoDeckMeters[1];
    target.xaApcActive = src.xaApcActive;
    target.xaApcDetectedGaps = src.xaApcDetectedGaps;
    target.rhythmDownbeatBarLed = src.rhythmDownbeatBarLed;
    target.rhythmCurrentStep = src.rhythmCurrentStep;
    if (src.xaStereoDeckTransport) {
        if (!target.xaStereoDeckTransport) {
            target.xaStereoDeckTransport = { ...src.xaStereoDeckTransport };
        }
        else {
            target.xaStereoDeckTransport.state = src.xaStereoDeckTransport.state;
            target.xaStereoDeckTransport.positionMeters = src.xaStereoDeckTransport.positionMeters;
            target.xaStereoDeckTransport.linearVelocityMetersPerSec =
                src.xaStereoDeckTransport.linearVelocityMetersPerSec;
            target.xaStereoDeckTransport.headEngagement = src.xaStereoDeckTransport.headEngagement;
            target.xaStereoDeckTransport.pitchFraction = src.xaStereoDeckTransport.pitchFraction;
            target.xaStereoDeckTransport.zeroReferenceMeters =
                src.xaStereoDeckTransport.zeroReferenceMeters;
        }
    }
    else {
        target.xaStereoDeckTransport = undefined;
    }
}
function createIdleFostexX15Telemetry() {
    return {
        channelMeters: [(0, ChannelMeter_1.createIdleStageMeterTelemetry)(), (0, ChannelMeter_1.createIdleStageMeterTelemetry)()],
        channelLedLevels: [0, 0],
        channelLedPeaks: [0, 0],
        feedbackLoopActive: false,
        feedbackTracks: [false, false, false, false],
    };
}
function fostexX15TelemetryEqual(a, b) {
    if (!a && !b)
        return true;
    if (!a || !b)
        return false;
    if (a.feedbackLoopActive !== b.feedbackLoopActive ||
        a.channelLedLevels[0] !== b.channelLedLevels[0] ||
        a.channelLedLevels[1] !== b.channelLedLevels[1] ||
        a.channelLedPeaks[0] !== b.channelLedPeaks[0] ||
        a.channelLedPeaks[1] !== b.channelLedPeaks[1] ||
        !(0, ChannelMeter_1.stageMeterTelemetryEqual)(a.channelMeters[0], b.channelMeters[0]) ||
        !(0, ChannelMeter_1.stageMeterTelemetryEqual)(a.channelMeters[1], b.channelMeters[1])) {
        return false;
    }
    for (let i = 0; i < 4; i++) {
        if (a.feedbackTracks[i] !== b.feedbackTracks[i])
            return false;
    }
    return true;
}
function copyFostexX15Telemetry(target, src) {
    (0, ChannelMeter_1.copyStageMeterTelemetry)(target.channelMeters[0], src.channelMeters[0]);
    (0, ChannelMeter_1.copyStageMeterTelemetry)(target.channelMeters[1], src.channelMeters[1]);
    target.channelLedLevels[0] = src.channelLedLevels[0];
    target.channelLedLevels[1] = src.channelLedLevels[1];
    target.channelLedPeaks[0] = src.channelLedPeaks[0];
    target.channelLedPeaks[1] = src.channelLedPeaks[1];
    target.feedbackLoopActive = src.feedbackLoopActive;
    for (let i = 0; i < 4; i++) {
        target.feedbackTracks[i] = src.feedbackTracks[i];
    }
}
function cutecTelemetryEqual(a, b) {
    if (!a && !b)
        return true;
    if (!a || !b)
        return false;
    if (a.recordLedActive !== b.recordLedActive ||
        a.playLedActive !== b.playLedActive ||
        a.pauseLedActive !== b.pauseLedActive ||
        a.recordInterlockFlash !== b.recordInterlockFlash ||
        a.memoryStopTriggered !== b.memoryStopTriggered ||
        a.bounceHfCompensationActive !== b.bounceHfCompensationActive ||
        a.mechanicalCounterDigits !== b.mechanicalCounterDigits ||
        a.pitchFraction !== b.pitchFraction ||
        a.mixdownOutLevels[0] !== b.mixdownOutLevels[0] ||
        a.mixdownOutLevels[1] !== b.mixdownOutLevels[1] ||
        a.phonesOutLevels[0] !== b.phonesOutLevels[0] ||
        a.phonesOutLevels[1] !== b.phonesOutLevels[1]) {
        return false;
    }
    for (let i = 0; i < 4; i++) {
        if (a.vuLevels[i] !== b.vuLevels[i] ||
            a.vuModes[i] !== b.vuModes[i] ||
            a.lineOutLevels[i] !== b.lineOutLevels[i]) {
            return false;
        }
    }
    return true;
}
function copyCutecTelemetry(target, src) {
    for (let i = 0; i < 4; i++) {
        target.vuLevels[i] = src.vuLevels[i];
        target.vuModes[i] = src.vuModes[i];
        target.lineOutLevels[i] = src.lineOutLevels[i];
    }
    target.recordLedActive = src.recordLedActive;
    target.playLedActive = src.playLedActive;
    target.pauseLedActive = src.pauseLedActive;
    target.recordInterlockFlash = src.recordInterlockFlash;
    target.memoryStopTriggered = src.memoryStopTriggered;
    target.bounceHfCompensationActive = src.bounceHfCompensationActive;
    target.mechanicalCounterDigits = src.mechanicalCounterDigits;
    target.pitchFraction = src.pitchFraction;
    target.mixdownOutLevels[0] = src.mixdownOutLevels[0];
    target.mixdownOutLevels[1] = src.mixdownOutLevels[1];
    target.phonesOutLevels[0] = src.phonesOutLevels[0];
    target.phonesOutLevels[1] = src.phonesOutLevels[1];
}
function telemetrySnapshotsEqual(a, b) {
    if (a.masterInputLevelL !== b.masterInputLevelL ||
        a.masterInputLevelR !== b.masterInputLevelR ||
        a.masterLevelL !== b.masterLevelL ||
        a.masterLevelR !== b.masterLevelR ||
        a.busOverloadL !== b.busOverloadL ||
        a.busOverloadR !== b.busOverloadR ||
        a.trackLevels[0] !== b.trackLevels[0] ||
        a.trackLevels[1] !== b.trackLevels[1] ||
        a.trackLevels[2] !== b.trackLevels[2] ||
        a.trackLevels[3] !== b.trackLevels[3] ||
        a.channelOverloadLeds.length !== b.channelOverloadLeds.length ||
        a.channelMeters.length !== b.channelMeters.length ||
        !(0, ChannelMeter_1.stageMeterTelemetryEqual)(a.busMeters[0], b.busMeters[0]) ||
        !(0, ChannelMeter_1.stageMeterTelemetryEqual)(a.busMeters[1], b.busMeters[1]) ||
        !(0, ChannelMeter_1.stageMeterTelemetryEqual)(a.busMeters[2], b.busMeters[2]) ||
        !(0, ChannelMeter_1.stageMeterTelemetryEqual)(a.busMeters[3], b.busMeters[3]) ||
        !(0, ChannelMeter_1.stageMeterTelemetryEqual)(a.masterMeters[0], b.masterMeters[0]) ||
        !(0, ChannelMeter_1.stageMeterTelemetryEqual)(a.masterMeters[1], b.masterMeters[1]) ||
        !(0, ChannelMeter_1.stageMeterTelemetryEqual)(a.masterPreFaderMeters[0], b.masterPreFaderMeters[0]) ||
        !(0, ChannelMeter_1.stageMeterTelemetryEqual)(a.masterPreFaderMeters[1], b.masterPreFaderMeters[1]) ||
        !(0, ChannelMeter_1.stageMeterTelemetryEqual)(a.reelTapeMeter, b.reelTapeMeter) ||
        !clarionTelemetryEqual(a.clarionTelemetry, b.clarionTelemetry) ||
        !fostexX15TelemetryEqual(a.fostexX15Telemetry, b.fostexX15Telemetry) ||
        !cutecTelemetryEqual(a.cutecTelemetry, b.cutecTelemetry)) {
        return false;
    }
    for (let ch = 0; ch < a.channelMeters.length; ch++) {
        if (a.channelOverloadLeds[ch] !== b.channelOverloadLeds[ch] ||
            !(0, ChannelMeter_1.stageMeterTelemetryEqual)(a.channelMeters[ch].input, b.channelMeters[ch].input) ||
            !(0, ChannelMeter_1.stageMeterTelemetryEqual)(a.channelMeters[ch].record, b.channelMeters[ch].record) ||
            !(0, ChannelMeter_1.stageMeterTelemetryEqual)(a.channelMeters[ch].tapePlayback, b.channelMeters[ch].tapePlayback)) {
            return false;
        }
    }
    return true;
}
function copyTelemetrySnapshot(target, src) {
    target.trackLevels[0] = src.trackLevels[0];
    target.trackLevels[1] = src.trackLevels[1];
    target.trackLevels[2] = src.trackLevels[2];
    target.trackLevels[3] = src.trackLevels[3];
    target.masterInputLevelL = src.masterInputLevelL;
    target.masterInputLevelR = src.masterInputLevelR;
    target.masterLevelL = src.masterLevelL;
    target.masterLevelR = src.masterLevelR;
    target.busOverloadL = src.busOverloadL;
    target.busOverloadR = src.busOverloadR;
    const copyChCount = Math.min(target.channelMeters.length, src.channelMeters.length);
    for (let ch = 0; ch < copyChCount; ch++) {
        target.channelOverloadLeds[ch] = Boolean(src.channelOverloadLeds[ch]);
        (0, ChannelMeter_1.copyStageMeterTelemetry)(target.channelMeters[ch].input, src.channelMeters[ch].input);
        (0, ChannelMeter_1.copyStageMeterTelemetry)(target.channelMeters[ch].record, src.channelMeters[ch].record);
        (0, ChannelMeter_1.copyStageMeterTelemetry)(target.channelMeters[ch].tapePlayback, src.channelMeters[ch].tapePlayback);
    }
    for (let b = 0; b < 4; b++) {
        (0, ChannelMeter_1.copyStageMeterTelemetry)(target.busMeters[b], src.busMeters[b]);
    }
    (0, ChannelMeter_1.copyStageMeterTelemetry)(target.masterMeters[0], src.masterMeters[0]);
    (0, ChannelMeter_1.copyStageMeterTelemetry)(target.masterMeters[1], src.masterMeters[1]);
    (0, ChannelMeter_1.copyStageMeterTelemetry)(target.masterPreFaderMeters[0], src.masterPreFaderMeters[0]);
    (0, ChannelMeter_1.copyStageMeterTelemetry)(target.masterPreFaderMeters[1], src.masterPreFaderMeters[1]);
    (0, ChannelMeter_1.copyStageMeterTelemetry)(target.reelTapeMeter, src.reelTapeMeter);
    if (src.clarionTelemetry) {
        if (!target.clarionTelemetry) {
            target.clarionTelemetry = createIdleClarionTelemetry();
        }
        copyClarionTelemetry(target.clarionTelemetry, src.clarionTelemetry);
    }
    else {
        target.clarionTelemetry = undefined;
    }
    if (src.fostexX15Telemetry) {
        if (!target.fostexX15Telemetry) {
            target.fostexX15Telemetry = createIdleFostexX15Telemetry();
        }
        copyFostexX15Telemetry(target.fostexX15Telemetry, src.fostexX15Telemetry);
    }
    else {
        target.fostexX15Telemetry = undefined;
    }
    if (src.cutecTelemetry) {
        if (!target.cutecTelemetry) {
            target.cutecTelemetry = (0, CutecMr402System_1.createIdleCutecMr402Telemetry)();
        }
        copyCutecTelemetry(target.cutecTelemetry, src.cutecTelemetry);
    }
    else {
        target.cutecTelemetry = undefined;
    }
    return target;
}
const MAX_SCRATCH_SAMPLES = 4096;
const MAX_CUTEC_MR402_CHUNK = 2048;
function makeDefaultChannelState(id, lowFreqHz = 250, highFreqHz = 3000, machineId, trackCount = 4) {
    return {
        id,
        preampModelId: machineId,
        eqModelId: machineId,
        inputSelect: id > trackCount ? 'off' : 'tape',
        monitorEnabled: false,
        monitorSource: 'channel',
        monitorLevel: 0,
        trimDb: 0,
        eqLowMidFreqHz: lowFreqHz,
        eqLowMidGainDb: 0,
        eqMidHighFreqHz: highFreqHz,
        eqMidHighGainDb: 0,
        auxMode: 'off',
        auxGain: 0,
        auxPan: 0,
        fader: 0.7,
        pan: 0,
        busLAssign: 'off',
        busRAssign: 'off',
        busAssignGroup: 'off',
        directOutToRecordIn: false,
        monmixLevel: 0.7,
        tapeCueGain: 0.7,
        tapeCuePan: 0,
    };
}
/**
 * Pure TypeScript DOM-free DSP kernel shared across AudioWorklet (realtime),
 * OfflineRenderer, and headless Vitest acceptance tests.
 * Zero heap allocations inside processBlock(); handles arbitrary blockSize <= 4096.
 */
class Tascam244DspKernel {
    sampleRate;
    smooth15Coeff;
    offlineMuteStepPerSample;
    hardwareConfig;
    channelCount;
    tape;
    secondaryTape;
    transport;
    channels;
    buses;
    aux;
    aux2;
    tapeCue;
    master;
    monitoring;
    routingEngine;
    dbxEncoders = null;
    dbxDecoders = null;
    dolbyEncoders = null;
    dolbyDecoders = null;
    dolbyCEncoders = null;
    dolbyCDecoders = null;
    tapeStages = null;
    headStages = null;
    // Isolated dedicated R/P head stages (P/N 60574550) activated exclusively for machineId === 'teac-144'
    isTeac144;
    teac144RecordHeads = null;
    previewTeac144RecordHeads = null;
    teac144PlaybackHeads = null;
    // Isolated dedicated R/P head stages (TEAC P/N 5600064600 / Ref. 53786008) activated exclusively for machineId === 'tascam-244'
    isTascam244;
    tascam244RecordHeads = null;
    previewTascam244RecordHeads = null;
    tascam244PlaybackHeads = null;
    // Isolated dedicated R/P head stages activated exclusively for machineId === 'fostex-250'
    isFostex250HeadModel;
    fostex250RecordHeads = null;
    previewFostex250RecordHeads = null;
    fostex250PlaybackHeads = null;
    // Isolated pre-allocated preview stages for RECORD metering prior to active tape write
    previewDbxEncoders = null;
    previewDolbyEncoders = null;
    previewDolbyCEncoders = null;
    previewTapeStages = null;
    channelStates;
    recordingMode;
    availablePhysicalInputs = 4;
    dbxEnabled;
    dbxTracks12Enabled = true;
    dbxTracks34Enabled = true;
    dbxTrack4SyncBypass = false;
    dolbyCServiceBypass = false;
    isFostex250;
    isDedicatedEngine;
    disposed = false;
    yamahaMt44System = null;
    yamahaPb44AccessoryBridge = null;
    yamahaCreativeDspHooks = null;
    yamahaMicLineInScratch = [null, null, null, null];
    yamahaBlockInputScratch = {
        micLineIn: this.yamahaMicLineInScratch,
        auxInL: null,
        auxInR: null,
        accessory: undefined,
        creativeHooks: undefined,
    };
    yamahaPostSnapScratch = {
        state: 'STOP',
        positionMeters: 0,
        linearVelocityMetersPerSec: 0,
        headEngagement: 0,
        pitchFraction: 0,
        zeroReferenceMeters: 0,
    };
    yamahaTrackRecMeterActive = new Uint8Array(4);
    clarion5500System = null;
    clarionCreativeDspHooks = null;
    clarionChannelOverloads = [false, false, false, false];
    clarionExtLineInScratch = [null, null, null, null];
    clarionBlockInputScratch = {
        extLineIn: this.clarionExtLineInScratch,
        creativeHooks: undefined,
    };
    fostexX15System = null;
    fostexX15ChannelOverloads = [false, false];
    cutecMr402System = null;
    cutecExtInScratch = [null, null, null, null];
    clarionStereoDeckSnapScratch = {
        state: 'STOP',
        positionMeters: 0,
        linearVelocityMetersPerSec: 0,
        headEngagement: 0,
        pitchFraction: 0,
        zeroReferenceMeters: 0,
    };
    lastSyncedMt44State = 'STOP';
    lastSyncedMt44Pos = 0;
    lastSyncedMt44Pitch = 0;
    lastSyncedMt44ZeroRef = 0;
    fostexTrackRecStates = [
        'safe',
        'safe',
        'safe',
        'safe',
    ];
    fostexPhonesSource = 'monmix';
    fostexMeterMode = 'recorder';
    fostexAuxInLevels = [0.7, 0.7];
    fostexAuxInSmoothed = [0.7, 0.7];
    fostexAuxInCachedGain = [1, 1];
    lastTapeSpeedRatio = 1.0;
    defects = [];
    offlineTapeReadMuted = false;
    offlineTapeReadGain = 1.0;
    // Pre-allocated scratch arrays (zero GC pressure in audio thread)
    rawTapeBuf = [0, 0, 0, 0];
    crosstalkBuf = [0, 0, 0, 0];
    reproTrackBuf = [0, 0, 0, 0];
    toRecordBuf = [0, 0, 0, 0];
    isArmedLookup = [false, false, false, false];
    effectiveRecActive = [false, false, false, false];
    dolbyEncoderIndexForTrack = [-1, -1, -1, -1];
    armedSourceType = ['none', 'none', 'none', 'none'];
    chPgmAssignMask;
    pgmRecTrackSum = new Float64Array(4);
    pgmCleanRecTrackSum = new Float64Array(4);
    bus2RecTrackSum = new Float64Array(4);
    bus2CleanRecTrackSum = new Float64Array(4);
    fostexBusGroup = new Uint8Array(4);
    fostexBusRaw = new Float64Array(4);
    fostexCleanBusRaw = new Float64Array(4);
    fostexBusPost = new Float64Array(4);
    fostexCleanBusPost = new Float64Array(4);
    fostexTrackRecFeed = new Float64Array(4);
    fostexTrackRecActive = [false, false, false, false];
    fostexMonmixTarget = new Float64Array(4);
    fostexMonmixSmoothed = new Float64Array(4);
    fostexMonmixCachedGain = new Float64Array(4);
    inputMeterSampleBuf;
    inputMeterClipBuf;
    recordMeterSampleBuf = [0, 0, 0, 0];
    recordMeterClipBuf = [false, false, false, false];
    adcConsecutiveRailSamples;
    inputMeters;
    recordMeters;
    tapePlaybackMeters;
    busMeterAccumulators;
    masterMeterL;
    masterMeterR;
    masterPreFaderMeterL;
    masterPreFaderMeterR;
    masterInsertScratch = { left: 0, right: 0 };
    mainPdcScratch = { left: 0, right: 0 };
    masterChainBufL = new Float64Array(MAX_SCRATCH_SAMPLES);
    masterChainBufR = new Float64Array(MAX_SCRATCH_SAMPLES);
    auxToRemixBufL = new Float64Array(MAX_SCRATCH_SAMPLES);
    auxToRemixBufR = new Float64Array(MAX_SCRATCH_SAMPLES);
    monPhonesGainBuf = new Float64Array(MAX_SCRATCH_SAMPLES);
    monRemixExtraBufL = new Float64Array(MAX_SCRATCH_SAMPLES);
    monRemixExtraBufR = new Float64Array(MAX_SCRATCH_SAMPLES);
    monMasterChainBufL = new Float64Array(MAX_SCRATCH_SAMPLES);
    monMasterChainBufR = new Float64Array(MAX_SCRATCH_SAMPLES);
    monChDirectBufL = new Float64Array(MAX_SCRATCH_SAMPLES);
    monChDirectBufR = new Float64Array(MAX_SCRATCH_SAMPLES);
    monShadowSampleFlagBuf = new Uint8Array(MAX_SCRATCH_SAMPLES);
    busOverloadLBuf = new Uint8Array(MAX_SCRATCH_SAMPLES);
    busOverloadRBuf = new Uint8Array(MAX_SCRATCH_SAMPLES);
    lastRecordSampleIdx = [-1, -1, -1, -1];
    lastRecordSampleVal = [0, 0, 0, 0];
    recordCompensationSamples = 0;
    recordMinWriteSampleIdx = [-1, -1, -1, -1];
    loopCrossfadeTotalSamples = 128;
    loopCrossfadeRemaining = 0;
    loopCrossfadeOutExactSample = 0;
    stepSnapScratch = {
        state: 'STOP',
        positionMeters: 0,
        linearVelocityMetersPerSec: 0,
        headEngagement: 0,
        pitchFraction: 0,
        zeroReferenceMeters: 0,
    };
    defectScratch = {
        amplitudeGain: 1,
        spacingLossSeverity: 0,
        azimuthLossDb: 0,
        transientThump: 0,
    };
    crosstalkLin;
    chMonEnabled;
    chMonSource;
    chMonTargetLevel;
    chMonSmoothedLevel;
    chMonCachedGain;
    anyChannelMonitorActive = false;
    channelMuteFlag;
    channelSoloFlag;
    channelActiveGainTarget;
    channelActiveGainSmoothed;
    hasCachedTelemetry = false;
    activeTelemetryCacheSlot = 0;
    telemetryCacheSlots;
    inspectedReelTapeSlotId = null;
    reelTapeMeterScratch = (0, ChannelMeter_1.createIdleStageMeterTelemetry)();
    performanceProfile = PerformanceProfile_1.DEFAULT_PERFORMANCE_PROFILE;
    useCubicTapeInterp = false;
    headCoupler;
    primaryWriteProtected = false;
    automationEvaluator = new CaseAutomation_1.AutomationCurveEvaluator();
    silentStopFrames = 0;
    lastBlockIdleFastPath = false;
    previewTailSamplesRemaining = [0, 0, 0, 0];
    previewTailMaxSamples;
    subChunkInputs = null;
    subChunkOutputs = null;
    subChunkLineOut = null;
    subChunkTrackOutputs = null;
    subChunkAuxOutputs = null;
    subChunkAuxOutputs2 = null;
    subChunkCtxScratch = null;
    constructor(sampleRate, tape, transport, hardwareConfig = Tascam244Config_1.TASCAM_244_HARDWARE_CONFIG, secondaryTape = null) {
        this.sampleRate = sampleRate;
        this.smooth15Coeff = (0, AudioStandard_1.scaleExpAlphaFrom48k)(0.015, sampleRate);
        this.offlineMuteStepPerSample = 1 / Math.max(1, Math.round(sampleRate * 0.004));
        this.previewTailMaxSamples = Math.max(512, Math.round(sampleRate * 0.5));
        this.hardwareConfig = hardwareConfig;
        this.channelCount = Math.max(2, Math.min(6, hardwareConfig.controls.channelCount));
        this.tape = tape;
        this.secondaryTape = secondaryTape;
        this.transport = transport;
        this.recordingMode = hardwareConfig.recording.defaultMode;
        this.isFostex250 = Boolean(hardwareConfig.controls.hasChannelBus12Off34Switch);
        const activeMachineId = hardwareConfig.identity.machineId;
        this.isTeac144 = activeMachineId === 'teac-144';
        this.isTascam244 = activeMachineId === 'tascam-244';
        this.isFostex250HeadModel = activeMachineId === 'fostex-250';
        this.isDedicatedEngine =
            activeMachineId === 'yamaha-mt44' ||
                activeMachineId === 'clarion-5500' ||
                activeMachineId === 'fostex-x15' ||
                activeMachineId === 'cutec-mr402';
        this.dbxEnabled =
            hardwareConfig.noiseReduction.system === 'dbx-type-ii' &&
                hardwareConfig.noiseReduction.enabledByDefault;
        const crosstalkDb = Math.abs(hardwareConfig.heads.crosstalkFloorDb.value);
        this.crosstalkLin =
            crosstalkDb !== 70
                ? Math.pow(10, -crosstalkDb / 20)
                : HeadStage_1.HEAD_CALIBRATION.adjacentCrosstalkLinear.value;
        this.routingEngine = new UniversalRoutingEngine_1.UniversalRoutingEngine(sampleRate, hardwareConfig.capabilities);
        this.headCoupler = new PhysicalTapeHeadCoupler_1.PhysicalTapeHeadCoupler(sampleRate);
        this.setPerformanceProfile(PerformanceProfile_1.DEFAULT_PERFORMANCE_PROFILE);
        if (hardwareConfig.identity.machineId === 'yamaha-mt44') {
            this.yamahaMt44System = new YamahaMt44System_1.YamahaMt44System({
                sampleRate,
                tapeMedium: tape,
            });
            this.yamahaMt44System.setHeadCoupler(this.headCoupler);
            this.yamahaMt44System.setAutomationEvaluator(this.automationEvaluator);
            this.yamahaPb44AccessoryBridge = {
                hasExternalRecordingInsert: (trackIndex) => this.routingEngine.shouldPrintChannelInsertsToRecord() &&
                    this.routingEngine.hasActiveChannelPoint(trackIndex, 6),
                processRecordingAccessory: (trackIndex, sample) => this.routingEngine.shouldPrintChannelInsertsToRecord()
                    ? this.routingEngine.processChannelPoint(trackIndex, 6, sample)
                    : sample,
                hasExternalReplayInsert: (trackIndex) => this.routingEngine.hasActiveTapePlaybackInsert(trackIndex),
                processReplayAccessory: (trackIndex, sample) => this.routingEngine.processTapePlaybackInsert(trackIndex, sample),
            };
            this.yamahaCreativeDspHooks = {
                beginSampleFrame: () => this.routingEngine.beginSampleFrame(),
                applyDynamicAutomation: (evaluator) => this.applyDynamicAutomationToRoutingAndMaster(evaluator, true),
                processChannelPrePreamp: (chIdx, sample) => this.routingEngine.processChannelPoint(chIdx, 0, sample),
                processChannelPostPreamp: (chIdx, sample) => this.routingEngine.processChannelPoint(chIdx, 1, sample),
                processChannelPreEq: (chIdx, sample) => this.routingEngine.processChannelPoint(chIdx, 2, sample),
                processChannelPostEq: (chIdx, sample) => this.routingEngine.processChannelPoint(chIdx, 3, sample),
                getChannelPostFx1Tap: (chIdx) => this.routingEngine.getChannelPostFx1Tap(chIdx),
                processChannelPreFader: (chIdx, sample) => this.routingEngine.processChannelPoint(chIdx, 4, sample),
                processChannelPostFader: (chIdx, sample) => this.routingEngine.processChannelPoint(chIdx, 5, sample),
                shouldPrintChannelInsertsToRecord: () => this.routingEngine.shouldPrintChannelInsertsToRecord(),
                hasChannelPreEqInserts: (chNum) => this.routingEngine.hasChannelPreEqInserts(chNum),
                processMachineBusInsert: (isRight, sample) => {
                    const postMain = this.routingEngine.processMachineBusInsert(isRight, sample);
                    return this.routingEngine.processLegacyMachineBusInsert(isRight, postMain);
                },
                processMachineAuxInsert: (inL, inR, out) => this.routingEngine.processMachineAuxInsert(inL, inR, out),
                emitSourceSignal: (sourceIndex, sampleL, sampleR, format) => {
                    this.routingEngine.emitIndexedSourceSignal(sourceIndex, sampleL, sampleR, format);
                },
                isTrackFedByRecordBus: (trackNumber) => this.routingEngine.isTrackFedByRecordBus(trackNumber),
                getTrackRecordBusContribution: (trackNumber) => this.routingEngine.getTrackRecordBusContribution(trackNumber),
                isRecordBusFedByExternalSource: (trackNumber, externalChannelMask, externalMachineBusMask = 0) => this.routingEngine.isRecordBusFedByExternalSource(trackNumber, externalChannelMask, externalMachineBusMask),
                emitChannelSends: (chIdx, postFaderPostInsert, preFaderPostInsert, preFaderPreInsert, postFaderPreInsert, postFx1PreFader, postFx1PostFader) => {
                    this.routingEngine.emitIndexedSourceSignal(UniversalRoutingEngine_1.SOURCE_IDX_CH_BASE + chIdx, postFaderPostInsert, postFaderPostInsert, 'mono', preFaderPostInsert, preFaderPreInsert, postFaderPreInsert, postFx1PreFader, postFx1PostFader);
                },
                processMasterBusAndReturns: (eqL, eqR, masterGain, out) => {
                    const univBusOut = this.routingEngine.processUniversalBusesAndReturnsSample();
                    this.routingEngine.compensateMainBusPair(eqL, eqR, this.mainPdcScratch);
                    const printReturns = this.routingEngine.shouldPrintReturnsToMixdown();
                    const extraL = univBusOut.subgroupMasterL + (printReturns ? univBusOut.auxReturnL : 0);
                    const extraR = univBusOut.subgroupMasterR + (printReturns ? univBusOut.auxReturnR : 0);
                    out.preMasterL = eqL + extraL;
                    out.preMasterR = eqR + extraR;
                    const fadedL = (this.mainPdcScratch.left + extraL) * masterGain;
                    const fadedR = (this.mainPdcScratch.right + extraR) * masterGain;
                    this.routingEngine.processMasterChainSample(fadedL, fadedR, this.masterInsertScratch);
                    out.stereoL = this.masterInsertScratch.left;
                    out.stereoR = this.masterInsertScratch.right;
                },
            };
        }
        else if (hardwareConfig.identity.machineId === 'clarion-5500') {
            this.clarion5500System = new Clarion5500System_1.Clarion5500System({
                sampleRate,
                tapeMedium: tape,
                transport,
                secondaryTapeMedium: secondaryTape,
            });
            this.clarion5500System.setHeadCoupler(this.headCoupler);
            this.clarion5500System.setAutomationEvaluator(this.automationEvaluator);
            this.clarionCreativeDspHooks = {
                beginSampleFrame: () => this.routingEngine.beginSampleFrame(),
                hasPendingActivity: () => this.routingEngine.hasPendingActivity(),
                hasActiveChannelInserts: (chIdx) => this.routingEngine.hasActiveChannelInserts(chIdx + 1),
                hasSourceSend: (chIdx) => this.routingEngine.hasSourceSend(UniversalRoutingEngine_1.SOURCE_IDX_CH_BASE + chIdx),
                hasActiveUniversalGraphWork: () => this.routingEngine.hasActiveUniversalGraphWork() ||
                    this.routingEngine.hasActiveMasterInserts(),
                applyDynamicAutomation: (evaluator) => this.applyDynamicAutomationToRoutingAndMaster(evaluator, true),
                processChannelPostPreamp: (chIdx, sample) => this.routingEngine.processChannelPoint(chIdx, 1, sample),
                processChannelPostEq: (chIdx, sample) => this.routingEngine.processChannelPoint(chIdx, 3, sample),
                getChannelPostFx1Tap: (chIdx) => this.routingEngine.getChannelPostFx1Tap(chIdx),
                emitChannelSends: (chIdx, postFaderPostInsert, preFaderPostInsert, preFaderPreInsert, postFaderPreInsert, postFx1PreFader, postFx1PostFader) => {
                    this.routingEngine.emitIndexedSourceSignal(UniversalRoutingEngine_1.SOURCE_IDX_CH_BASE + chIdx, postFaderPostInsert, postFaderPostInsert, 'mono', preFaderPostInsert, preFaderPreInsert, postFaderPreInsert, postFx1PreFader, postFx1PostFader);
                },
                processUniversalReturnsAndMaster: (stereoInL, stereoInR, out, preMasterInL = stereoInL, preMasterInR = stereoInR, preMasterOut) => {
                    const univBusOut = this.routingEngine.processUniversalBusesAndReturnsSample();
                    this.routingEngine.compensateMainBusPair(stereoInL, stereoInR, this.mainPdcScratch);
                    const printReturns = this.routingEngine.shouldPrintReturnsToMixdown();
                    const extraL = univBusOut.subgroupMasterL + (printReturns ? univBusOut.auxReturnL : 0);
                    const extraR = univBusOut.subgroupMasterR + (printReturns ? univBusOut.auxReturnR : 0);
                    if (preMasterOut) {
                        preMasterOut.left = preMasterInL + extraL;
                        preMasterOut.right = preMasterInR + extraR;
                    }
                    const preMasterL = this.mainPdcScratch.left + extraL;
                    const preMasterR = this.mainPdcScratch.right + extraR;
                    this.routingEngine.processMasterChainSample(preMasterL, preMasterR, this.masterInsertScratch);
                    out.left = this.masterInsertScratch.left;
                    out.right = this.masterInsertScratch.right;
                },
                isMasterExtraFedByExternalSource: (externalChannelMask, externalMachineBusMask = 0) => this.routingEngine.isMasterExtraFedByExternalSource(externalChannelMask, externalMachineBusMask),
            };
        }
        else if (hardwareConfig.identity.machineId === 'fostex-x15') {
            this.fostexX15System = new FostexX15System_1.FostexX15System({
                sampleRate,
                tapeMedium: tape,
                transport,
            });
            this.fostexX15System.setHeadCoupler(this.headCoupler);
            this.fostexX15System.setAutomationEvaluator(this.automationEvaluator);
        }
        else if (hardwareConfig.identity.machineId === 'cutec-mr402') {
            this.cutecMr402System = new CutecMr402System_1.CutecMr402System({
                sampleRate,
                tapeMedium: tape,
                transport,
            });
            this.cutecMr402System.setHeadCoupler(this.headCoupler);
            this.cutecMr402System.setAutomationEvaluator(this.automationEvaluator);
        }
        const isShelvingEq = hardwareConfig.equalizer.topology === 'two-band-shelving';
        const isBassTrebleEq = hardwareConfig.equalizer.topology === 'two-band-bass-treble';
        const isFostexEq = hardwareConfig.equalizer.topology === 'two-band-shelf-peak';
        const defaultLowHz = isShelvingEq || isBassTrebleEq
            ? hardwareConfig.equalizer.lowShelfCornerHz?.value ?? 100
            : isFostexEq
                ? hardwareConfig.equalizer.lowShelfCornerHz?.value ?? 300
                : 250;
        const defaultHighHz = isShelvingEq || isBassTrebleEq
            ? hardwareConfig.equalizer.highShelfCornerHz?.value ?? 10000
            : isFostexEq
                ? hardwareConfig.equalizer.highPeakCenterHz?.value ?? 4000
                : 3000;
        const hostMachineId = hardwareConfig.identity.machineId;
        const channelHardware = {
            machineId: hostMachineId,
            preamp: hardwareConfig.preamp,
            equalizer: hardwareConfig.equalizer,
            auxFormat: hardwareConfig.busesAndInserts.auxFormat,
        };
        this.channelStates = [];
        this.channels = [];
        this.inputMeters = [];
        this.inputMeterClipBuf = [];
        this.chMonEnabled = [];
        this.chMonSource = [];
        this.channelMuteFlag = [];
        this.channelSoloFlag = [];
        this.chPgmAssignMask = new Uint8Array(this.channelCount);
        this.inputMeterSampleBuf = new Float64Array(this.channelCount);
        this.adcConsecutiveRailSamples = new Int32Array(this.channelCount);
        this.chMonTargetLevel = new Float64Array(this.channelCount);
        this.chMonSmoothedLevel = new Float64Array(this.channelCount);
        this.chMonCachedGain = new Float64Array(this.channelCount);
        this.channelActiveGainTarget = new Float64Array(this.channelCount);
        this.channelActiveGainSmoothed = new Float64Array(this.channelCount);
        for (let c = 0; c < this.channelCount; c++) {
            const chState = makeDefaultChannelState((c + 1), defaultLowHz, defaultHighHz, hostMachineId, hardwareConfig.controls.trackCount);
            this.channelStates.push(chState);
            if (!this.isDedicatedEngine) {
                this.channels.push(new Channel_1.MixerChannel(sampleRate, chState, channelHardware));
            }
            this.inputMeters.push(new ChannelMeter_1.ChannelMeterAccumulator(sampleRate));
            this.inputMeterClipBuf.push(false);
            this.chMonEnabled.push(false);
            this.chMonSource.push('channel');
            this.channelMuteFlag.push(false);
            this.channelSoloFlag.push(false);
            this.channelActiveGainTarget[c] = 1;
            this.channelActiveGainSmoothed[c] = 1;
        }
        this.telemetryCacheSlots = [
            createIdleTelemetrySnapshot(this.channelCount),
            createIdleTelemetrySnapshot(this.channelCount),
        ];
        this.buses = new Bus_1.StereoBusPair(hardwareConfig.preamp);
        this.aux = new Aux_1.AuxSystem(sampleRate);
        this.aux2 = new Aux_1.AuxSystem(sampleRate);
        this.tapeCue = new TapeCue_1.TapeCueMixer(sampleRate);
        this.master = new Master_1.MasterSection(sampleRate);
        this.monitoring = new MonitoringEngine_1.MonitoringEngine(sampleRate);
        if (!this.isDedicatedEngine) {
            const nrSystem = hardwareConfig.noiseReduction.system;
            if (nrSystem === 'dbx-type-ii') {
                this.dbxEncoders = [
                    new DbxTypeII_1.DbxTypeIIEncoder(sampleRate),
                    new DbxTypeII_1.DbxTypeIIEncoder(sampleRate),
                    new DbxTypeII_1.DbxTypeIIEncoder(sampleRate),
                    new DbxTypeII_1.DbxTypeIIEncoder(sampleRate),
                ];
                this.dbxDecoders = [
                    new DbxTypeII_1.DbxTypeIIDecoder(sampleRate),
                    new DbxTypeII_1.DbxTypeIIDecoder(sampleRate),
                    new DbxTypeII_1.DbxTypeIIDecoder(sampleRate),
                    new DbxTypeII_1.DbxTypeIIDecoder(sampleRate),
                ];
                this.previewDbxEncoders = [
                    new DbxTypeII_1.DbxTypeIIEncoder(sampleRate),
                    new DbxTypeII_1.DbxTypeIIEncoder(sampleRate),
                    new DbxTypeII_1.DbxTypeIIEncoder(sampleRate),
                    new DbxTypeII_1.DbxTypeIIEncoder(sampleRate),
                ];
            }
            else if (nrSystem === 'dolby-b') {
                this.dolbyEncoders = [new DolbyB_1.DolbyBEncoder(sampleRate), new DolbyB_1.DolbyBEncoder(sampleRate)];
                this.dolbyDecoders = [
                    new DolbyB_1.DolbyBDecoder(sampleRate),
                    new DolbyB_1.DolbyBDecoder(sampleRate),
                    new DolbyB_1.DolbyBDecoder(sampleRate),
                    new DolbyB_1.DolbyBDecoder(sampleRate),
                ];
                this.previewDolbyEncoders = [new DolbyB_1.DolbyBEncoder(sampleRate), new DolbyB_1.DolbyBEncoder(sampleRate)];
            }
            else if (nrSystem === 'dolby-c') {
                this.dolbyCEncoders = [
                    new DolbyC_1.DolbyCEncoder(sampleRate),
                    new DolbyC_1.DolbyCEncoder(sampleRate),
                    new DolbyC_1.DolbyCEncoder(sampleRate),
                    new DolbyC_1.DolbyCEncoder(sampleRate),
                ];
                this.dolbyCDecoders = [
                    new DolbyC_1.DolbyCDecoder(sampleRate),
                    new DolbyC_1.DolbyCDecoder(sampleRate),
                    new DolbyC_1.DolbyCDecoder(sampleRate),
                    new DolbyC_1.DolbyCDecoder(sampleRate),
                ];
                this.previewDolbyCEncoders = [
                    new DolbyC_1.DolbyCEncoder(sampleRate),
                    new DolbyC_1.DolbyCEncoder(sampleRate),
                    new DolbyC_1.DolbyCEncoder(sampleRate),
                    new DolbyC_1.DolbyCEncoder(sampleRate),
                ];
            }
            this.tapeStages = [
                new MagneticTapeStage_1.MagneticTapeStage(sampleRate, hardwareConfig.tapeStage, 0),
                new MagneticTapeStage_1.MagneticTapeStage(sampleRate, hardwareConfig.tapeStage, 1),
                new MagneticTapeStage_1.MagneticTapeStage(sampleRate, hardwareConfig.tapeStage, 2),
                new MagneticTapeStage_1.MagneticTapeStage(sampleRate, hardwareConfig.tapeStage, 3),
            ];
            this.previewTapeStages = [
                new MagneticTapeStage_1.MagneticTapeStage(sampleRate, hardwareConfig.tapeStage, 0),
                new MagneticTapeStage_1.MagneticTapeStage(sampleRate, hardwareConfig.tapeStage, 1),
                new MagneticTapeStage_1.MagneticTapeStage(sampleRate, hardwareConfig.tapeStage, 2),
                new MagneticTapeStage_1.MagneticTapeStage(sampleRate, hardwareConfig.tapeStage, 3),
            ];
            if (this.isTeac144) {
                const teac144HeadParams = {
                    nominalSpeedMetersPerSec: hardwareConfig.transport.nominalSpeedCmPerSec.value / 100,
                    effectiveGapMeters: hardwareConfig.heads.effectiveGapMeters.value,
                    headBumpFreqHz: hardwareConfig.heads.headBumpFreqHz?.value,
                    headBumpGainDb: hardwareConfig.heads.headBumpGainDb?.value,
                    headBumpQ: hardwareConfig.heads.headBumpQ?.value,
                    nominalAzimuthLossDb: hardwareConfig.heads.nominalAzimuthLossDb?.value,
                    azimuthSensitivityScale: hardwareConfig.heads.azimuthSensitivityScale?.value,
                    recordCoreLossCornerHz: hardwareConfig.heads.recordCoreLossCornerHz?.value,
                    playbackCoreLossCornerHz: hardwareConfig.heads.playbackCoreLossCornerHz?.value,
                    wallaceFilterQ: hardwareConfig.heads.wallaceFilterQ?.value,
                };
                this.teac144RecordHeads = [
                    new Teac144Head60574550_1.Teac144RecordHeadStage(sampleRate, teac144HeadParams),
                    new Teac144Head60574550_1.Teac144RecordHeadStage(sampleRate, teac144HeadParams),
                    new Teac144Head60574550_1.Teac144RecordHeadStage(sampleRate, teac144HeadParams),
                    new Teac144Head60574550_1.Teac144RecordHeadStage(sampleRate, teac144HeadParams),
                ];
                this.previewTeac144RecordHeads = [
                    new Teac144Head60574550_1.Teac144RecordHeadStage(sampleRate, teac144HeadParams),
                    new Teac144Head60574550_1.Teac144RecordHeadStage(sampleRate, teac144HeadParams),
                    new Teac144Head60574550_1.Teac144RecordHeadStage(sampleRate, teac144HeadParams),
                    new Teac144Head60574550_1.Teac144RecordHeadStage(sampleRate, teac144HeadParams),
                ];
                this.teac144PlaybackHeads = [
                    new Teac144Head60574550_1.Teac144PlaybackHeadStage(sampleRate, teac144HeadParams),
                    new Teac144Head60574550_1.Teac144PlaybackHeadStage(sampleRate, teac144HeadParams),
                    new Teac144Head60574550_1.Teac144PlaybackHeadStage(sampleRate, teac144HeadParams),
                    new Teac144Head60574550_1.Teac144PlaybackHeadStage(sampleRate, teac144HeadParams),
                ];
            }
            else if (this.isTascam244) {
                const tascam244HeadParams = {
                    nominalSpeedMetersPerSec: hardwareConfig.transport.nominalSpeedCmPerSec.value / 100,
                    prototypeGapMeters: hardwareConfig.heads.prototypeGapMeters?.value,
                    headBumpFreqHz: hardwareConfig.heads.headBumpFreqHz?.value,
                    headBumpGainDb: hardwareConfig.heads.headBumpGainDb?.value,
                    headBumpQ: hardwareConfig.heads.headBumpQ?.value,
                    nominalAzimuthLossDb: hardwareConfig.heads.nominalAzimuthLossDb?.value,
                    azimuthSensitivityScale: hardwareConfig.heads.azimuthSensitivityScale?.value,
                    recordCoreLossCornerHz: hardwareConfig.heads.recordCoreLossCornerHz?.value,
                    playbackCoreLossCornerHz: hardwareConfig.heads.playbackCoreLossCornerHz?.value,
                };
                this.tascam244RecordHeads = [
                    new Tascam244Head5600064600_1.Tascam244RecordHeadStage(sampleRate, tascam244HeadParams),
                    new Tascam244Head5600064600_1.Tascam244RecordHeadStage(sampleRate, tascam244HeadParams),
                    new Tascam244Head5600064600_1.Tascam244RecordHeadStage(sampleRate, tascam244HeadParams),
                    new Tascam244Head5600064600_1.Tascam244RecordHeadStage(sampleRate, tascam244HeadParams),
                ];
                this.previewTascam244RecordHeads = [
                    new Tascam244Head5600064600_1.Tascam244RecordHeadStage(sampleRate, tascam244HeadParams),
                    new Tascam244Head5600064600_1.Tascam244RecordHeadStage(sampleRate, tascam244HeadParams),
                    new Tascam244Head5600064600_1.Tascam244RecordHeadStage(sampleRate, tascam244HeadParams),
                    new Tascam244Head5600064600_1.Tascam244RecordHeadStage(sampleRate, tascam244HeadParams),
                ];
                this.tascam244PlaybackHeads = [
                    new Tascam244Head5600064600_1.Tascam244PlaybackHeadStage(sampleRate, tascam244HeadParams),
                    new Tascam244Head5600064600_1.Tascam244PlaybackHeadStage(sampleRate, tascam244HeadParams),
                    new Tascam244Head5600064600_1.Tascam244PlaybackHeadStage(sampleRate, tascam244HeadParams),
                    new Tascam244Head5600064600_1.Tascam244PlaybackHeadStage(sampleRate, tascam244HeadParams),
                ];
            }
            else if (this.isFostex250HeadModel) {
                const fostex250HeadParams = {
                    nominalSpeedMetersPerSec: hardwareConfig.transport.nominalSpeedCmPerSec.value / 100,
                    prototypeGapMeters: hardwareConfig.heads.prototypeGapMeters?.value,
                    headBumpFreqHz: hardwareConfig.heads.headBumpFreqHz?.value,
                    headBumpGainDb: hardwareConfig.heads.headBumpGainDb?.value,
                    headBumpQ: hardwareConfig.heads.headBumpQ?.value,
                    nominalAzimuthLossDb: hardwareConfig.heads.nominalAzimuthLossDb?.value,
                    azimuthSensitivityScale: hardwareConfig.heads.azimuthSensitivityScale?.value,
                    recordCoreLossCornerHz: hardwareConfig.heads.recordCoreLossCornerHz?.value,
                    playbackCoreLossCornerHz: hardwareConfig.heads.playbackCoreLossCornerHz?.value,
                };
                this.fostex250RecordHeads = [
                    new Fostex250HeadStage_1.Fostex250RecordHeadStage(sampleRate, fostex250HeadParams),
                    new Fostex250HeadStage_1.Fostex250RecordHeadStage(sampleRate, fostex250HeadParams),
                    new Fostex250HeadStage_1.Fostex250RecordHeadStage(sampleRate, fostex250HeadParams),
                    new Fostex250HeadStage_1.Fostex250RecordHeadStage(sampleRate, fostex250HeadParams),
                ];
                this.previewFostex250RecordHeads = [
                    new Fostex250HeadStage_1.Fostex250RecordHeadStage(sampleRate, fostex250HeadParams),
                    new Fostex250HeadStage_1.Fostex250RecordHeadStage(sampleRate, fostex250HeadParams),
                    new Fostex250HeadStage_1.Fostex250RecordHeadStage(sampleRate, fostex250HeadParams),
                    new Fostex250HeadStage_1.Fostex250RecordHeadStage(sampleRate, fostex250HeadParams),
                ];
                this.fostex250PlaybackHeads = [
                    new Fostex250HeadStage_1.Fostex250PlaybackHeadStage(sampleRate, fostex250HeadParams),
                    new Fostex250HeadStage_1.Fostex250PlaybackHeadStage(sampleRate, fostex250HeadParams),
                    new Fostex250HeadStage_1.Fostex250PlaybackHeadStage(sampleRate, fostex250HeadParams),
                    new Fostex250HeadStage_1.Fostex250PlaybackHeadStage(sampleRate, fostex250HeadParams),
                ];
            }
            else {
                const headParams = {
                    nominalSpeedMetersPerSec: hardwareConfig.transport.nominalSpeedCmPerSec.value / 100,
                    effectiveGapMeters: hardwareConfig.heads.effectiveGapMeters.value ??
                        hardwareConfig.heads.prototypeGapMeters?.value,
                    headBumpFreqHz: hardwareConfig.heads.headBumpFreqHz?.value,
                    headBumpGainDb: hardwareConfig.heads.headBumpGainDb?.value,
                    nominalAzimuthLossDb: hardwareConfig.heads.nominalAzimuthLossDb?.value,
                    azimuthSensitivityScale: hardwareConfig.heads.azimuthSensitivityScale?.value,
                };
                this.headStages = [
                    new HeadStage_1.PermalloyHeadStage(sampleRate, headParams),
                    new HeadStage_1.PermalloyHeadStage(sampleRate, headParams),
                    new HeadStage_1.PermalloyHeadStage(sampleRate, headParams),
                    new HeadStage_1.PermalloyHeadStage(sampleRate, headParams),
                ];
            }
        }
        this.recordMeters = [
            new ChannelMeter_1.ChannelMeterAccumulator(sampleRate),
            new ChannelMeter_1.ChannelMeterAccumulator(sampleRate),
            new ChannelMeter_1.ChannelMeterAccumulator(sampleRate),
            new ChannelMeter_1.ChannelMeterAccumulator(sampleRate),
        ];
        this.tapePlaybackMeters = [
            new ChannelMeter_1.ChannelMeterAccumulator(sampleRate),
            new ChannelMeter_1.ChannelMeterAccumulator(sampleRate),
            new ChannelMeter_1.ChannelMeterAccumulator(sampleRate),
            new ChannelMeter_1.ChannelMeterAccumulator(sampleRate),
        ];
        this.busMeterAccumulators = [
            new ChannelMeter_1.ChannelMeterAccumulator(sampleRate),
            new ChannelMeter_1.ChannelMeterAccumulator(sampleRate),
            new ChannelMeter_1.ChannelMeterAccumulator(sampleRate),
            new ChannelMeter_1.ChannelMeterAccumulator(sampleRate),
        ];
        this.fostexMonmixTarget.fill(0.7);
        this.fostexMonmixSmoothed.fill(0.7);
        this.fostexMonmixCachedGain.fill(1);
        this.masterMeterL = new ChannelMeter_1.ChannelMeterAccumulator(sampleRate);
        this.masterMeterR = new ChannelMeter_1.ChannelMeterAccumulator(sampleRate);
        this.masterPreFaderMeterL = new ChannelMeter_1.ChannelMeterAccumulator(sampleRate);
        this.masterPreFaderMeterR = new ChannelMeter_1.ChannelMeterAccumulator(sampleRate);
        this.refreshArmedLookup();
    }
    setUniversalRoutingConfig(config, immediate = false) {
        this.routingEngine.applyConfig(config, immediate);
        this.invalidateIdleSleep();
    }
    getUniversalRoutingConfig() {
        return this.routingEngine.getConfig();
    }
    getTeac144RecordHeadStage(trackIndex) {
        return this.teac144RecordHeads?.[trackIndex] ?? null;
    }
    getTeac144PlaybackHeadStage(trackIndex) {
        return this.teac144PlaybackHeads?.[trackIndex] ?? null;
    }
    getTascam244RecordHeadStage(trackIndex) {
        return this.tascam244RecordHeads?.[trackIndex] ?? null;
    }
    getTascam244PlaybackHeadStage(trackIndex) {
        return this.tascam244PlaybackHeads?.[trackIndex] ?? null;
    }
    getFostex250RecordHeadStage(trackIndex) {
        return this.fostex250RecordHeads?.[trackIndex] ?? null;
    }
    getFostex250PlaybackHeadStage(trackIndex) {
        return this.fostex250PlaybackHeads?.[trackIndex] ?? null;
    }
    getYamahaMt44RecordHeadStage(trackIndex) {
        return this.yamahaMt44System?.mt44.getRecordHeadStage(trackIndex) ?? null;
    }
    getYamahaMt44PlaybackHeadStage(trackIndex) {
        return this.yamahaMt44System?.mt44.getPlaybackHeadStage(trackIndex) ?? null;
    }
    getCutecMr402RecordHeadStage(trackIndex) {
        return this.cutecMr402System?.getRecordHeadStage(trackIndex) ?? null;
    }
    getCutecMr402PlaybackHeadStage(trackIndex) {
        return this.cutecMr402System?.getPlaybackHeadStage(trackIndex) ?? null;
    }
    getClarionXd5500RecordHeadStage(trackIndex) {
        return this.clarion5500System?.getXd5500RecordHeadStage(trackIndex) ?? null;
    }
    getClarionXd5500PlaybackHeadStage(trackIndex) {
        return this.clarion5500System?.getXd5500PlaybackHeadStage(trackIndex) ?? null;
    }
    setInspectedReelTapeSlot(slotId) {
        this.inspectedReelTapeSlotId = slotId;
    }
    setPrimaryWriteProtected(protectedFlag) {
        this.primaryWriteProtected = Boolean(protectedFlag);
        this.invalidateIdleSleep();
        this.yamahaMt44System?.setPrimaryWriteProtected(this.primaryWriteProtected);
        this.clarion5500System?.setPrimaryWriteProtected(this.primaryWriteProtected);
        this.fostexX15System?.setPrimaryWriteProtected(this.primaryWriteProtected);
        this.cutecMr402System?.setPrimaryWriteProtected(this.primaryWriteProtected);
        if (this.primaryWriteProtected) {
            const st = this.transport.getState();
            if (st === 'RECORD') {
                this.transport.punchOutToPlay();
            }
            else if (st === 'RECORD_READY' || st === 'RECORD_PAUSE') {
                this.transport.pressStop();
            }
        }
    }
    isPrimaryWriteProtected() {
        return this.primaryWriteProtected;
    }
    configureHeadCoupling(params) {
        this.headCoupler.configure({
            cassette: params.cassette,
            hardwareConfig: this.hardwareConfig,
            activeMachineSpeedMps: params.activeMachineSpeedMps,
            experimentalLab: params.experimentalLab,
        });
        if (!this.isDedicatedEngine) {
            this.syncLabOverrideNrDecoders(this.headCoupler.getLabNrDecodeOverride());
        }
        this.invalidateIdleSleep();
    }
    syncLabOverrideNrDecoders(nrOverride) {
        if (this.isDedicatedEngine || this.disposed)
            return;
        const nativeNr = this.hardwareConfig.noiseReduction.system;
        if (nrOverride === 'dbx-type-ii') {
            if (!this.dbxDecoders) {
                this.dbxDecoders = [
                    new DbxTypeII_1.DbxTypeIIDecoder(this.sampleRate),
                    new DbxTypeII_1.DbxTypeIIDecoder(this.sampleRate),
                    new DbxTypeII_1.DbxTypeIIDecoder(this.sampleRate),
                    new DbxTypeII_1.DbxTypeIIDecoder(this.sampleRate),
                ];
            }
        }
        else if (nativeNr !== 'dbx-type-ii') {
            this.dbxDecoders = null;
        }
        if (nrOverride === 'dolby-b') {
            if (!this.dolbyDecoders) {
                this.dolbyDecoders = [
                    new DolbyB_1.DolbyBDecoder(this.sampleRate),
                    new DolbyB_1.DolbyBDecoder(this.sampleRate),
                    new DolbyB_1.DolbyBDecoder(this.sampleRate),
                    new DolbyB_1.DolbyBDecoder(this.sampleRate),
                ];
            }
        }
        else if (nativeNr !== 'dolby-b') {
            this.dolbyDecoders = null;
        }
        if (nrOverride === 'dolby-c') {
            if (!this.dolbyCDecoders) {
                this.dolbyCDecoders = [
                    new DolbyC_1.DolbyCDecoder(this.sampleRate),
                    new DolbyC_1.DolbyCDecoder(this.sampleRate),
                    new DolbyC_1.DolbyCDecoder(this.sampleRate),
                    new DolbyC_1.DolbyCDecoder(this.sampleRate),
                ];
            }
        }
        else if (nativeNr !== 'dolby-c') {
            this.dolbyCDecoders = null;
        }
    }
    setAutomationState(state) {
        this.automationEvaluator.loadState(state);
        this.invalidateIdleSleep();
    }
    setOfflineTapeReadMuted(muted) {
        this.offlineTapeReadMuted = muted;
        if (!muted) {
            this.offlineTapeReadGain = 1.0;
        }
        this.invalidateIdleSleep();
    }
    applyDynamicAutomationToRoutingAndMaster(evaluator, includeChannelFxSends) {
        const dynCount = evaluator.dynamicLaneCount;
        if (dynCount <= 0)
            return;
        const dKinds = evaluator.dynamicKinds;
        const dActive = evaluator.dynamicActiveMask;
        const dVals = evaluator.dynamicValues;
        const dArg0 = evaluator.dynamicArg0;
        const dArg1 = evaluator.dynamicArg1;
        const dStr0 = evaluator.dynamicStr0;
        const dStr1 = evaluator.dynamicStr1;
        for (let d = 0; d < dynCount; d++) {
            if (!dActive[d])
                continue;
            const kind = dKinds[d];
            const v = dVals[d];
            if (kind === 1 && includeChannelFxSends) {
                const paramCode = dArg1[d];
                if (paramCode === 23 || paramCode === 24) {
                    this.routingEngine.applyAutomatedChannelFxSend(dArg0[d] + 1, paramCode === 23 ? 1 : 2, v);
                }
            }
            else if (kind === 3 && dStr0[d]) {
                this.routingEngine.applyAutomatedReturnScalar(dStr0[d], dArg0[d], v);
            }
            else if (kind === 4) {
                const code = dArg0[d];
                if (code === 13) {
                    this.routingEngine.applyAutomatedMasterInsertChainBypass(v >= 0.5);
                }
                else if (code === 14 && dStr0[d]) {
                    this.routingEngine.applyAutomatedReturnScalar(dStr0[d], 4, v);
                }
            }
            else if (kind === 5 && dStr0[d]) {
                this.routingEngine.applyAutomatedBusScalar(dStr0[d], dArg0[d], v);
            }
            else if (kind === 6 && dStr0[d]) {
                this.routingEngine.applyAutomatedSlotBypass(dStr0[d], v >= 0.5);
            }
            else if (kind === 7 && dStr0[d] && dStr1[d]) {
                this.routingEngine.applyAutomatedSlotParam(dStr0[d], dStr1[d], v);
            }
        }
    }
    getHeadCouplerSnapshot() {
        return this.headCoupler.getSnapshot();
    }
    getHeadCoupler() {
        return this.headCoupler;
    }
    getYamahaMt44System() {
        return this.yamahaMt44System;
    }
    applyYamahaMt44Extension(ext) {
        if (!this.yamahaMt44System)
            return;
        this.yamahaMt44System.applyLiveSessionExtension(ext);
        const rawMm30 = ext.mm30;
        const mm30Phones = typeof rawMm30?.phonesLevel === 'number' && Number.isFinite(rawMm30.phonesLevel)
            ? rawMm30.phonesLevel
            : ext.mt44.phonesLevel;
        const activePhones = this.monitoring.getMode() === 'cue' ? ext.mt44.phonesLevel : mm30Phones;
        this.monitoring.setPhonesLevel(activePhones, true);
        if (typeof rawMm30?.masterFader === 'number' && Number.isFinite(rawMm30.masterFader)) {
            this.master.setMasterFader(rawMm30.masterFader, false);
        }
        if (Array.isArray(rawMm30?.channels)) {
            const foil = ext.mt44?.hasReflectiveFoil !== false;
            for (let idx = 0; idx < 4 && idx < this.channelCount; idx++) {
                const mmCh = rawMm30.channels[idx];
                const mtTr = ext.mt44?.tracks?.[idx];
                const cur = this.channelStates[idx];
                if (!mmCh || !cur)
                    continue;
                const mappedInput = mmCh.inputSource === 'off' ? 'off' : mmCh.inputSource === 'tape' ? 'tape' : 'mic-line';
                const nextPreamp = mmCh.preampModelId ?? cur.preampModelId ?? 'yamaha-mt44';
                const nextEq = mmCh.eqModelId ?? cur.eqModelId ?? 'yamaha-mt44';
                const nextHighDb = nextEq === 'yamaha-mt44'
                    ? mmCh.toneDb ?? cur.eqMidHighGainDb
                    : mmCh.eqMidHighGainDb ?? mmCh.toneDb ?? cur.eqMidHighGainDb;
                const nextRecArmed = mtTr
                    ? mtTr.mode === 'rec' && (foil || idx < 2)
                    : cur.recArmed;
                const nextMute = Boolean(mmCh.mute);
                const nextState = {
                    ...cur,
                    recArmed: nextRecArmed,
                    inputSelect: mappedInput,
                    preampModelId: nextPreamp,
                    eqModelId: nextEq,
                    trimDb: mmCh.trimDb ?? cur.trimDb,
                    eqLowMidFreqHz: mmCh.eqLowMidFreqHz ?? cur.eqLowMidFreqHz,
                    eqLowMidGainDb: mmCh.eqLowMidGainDb ?? cur.eqLowMidGainDb,
                    eqMidHighFreqHz: mmCh.eqMidHighFreqHz ?? cur.eqMidHighFreqHz,
                    eqMidHighGainDb: nextHighDb,
                    fader: mmCh.fader ?? cur.fader,
                    pan: mmCh.pan ?? cur.pan,
                    auxGain: mmCh.echoSend ?? cur.auxGain,
                    mute: nextMute,
                    audioInputDeviceId: mmCh.audioInputDeviceId !== undefined
                        ? mmCh.audioInputDeviceId ?? undefined
                        : cur.audioInputDeviceId,
                    audioInputChannel: mmCh.audioInputChannel ?? cur.audioInputChannel,
                };
                this.channelStates[idx] = nextState;
                this.channelMuteFlag[idx] = nextMute;
            }
            this.refreshChannelMuteTargets(false);
            this.refreshArmedLookup();
        }
        this.hasCachedTelemetry = false;
        this.invalidateIdleSleep();
    }
    getSecondaryTape() {
        return this.secondaryTape;
    }
    getClarion5500System() {
        return this.clarion5500System;
    }
    isClarionSpeakerMonitorActive() {
        return Boolean(this.clarion5500System?.isSpeakerMonitorEnabled());
    }
    getClarionStereoDeckTransportSnapshot() {
        if (!this.clarion5500System)
            return null;
        return this.clarion5500System.getStereoDeckTransportSnapshot(this.clarionStereoDeckSnapScratch);
    }
    dispatchClarionStereoDeckCommand(command, value) {
        if (!this.clarion5500System)
            return;
        this.clarion5500System.dispatchStereoDeckCommand(command, value);
        this.hasCachedTelemetry = false;
        this.invalidateIdleSleep();
    }
    applyClarion5500Extension(ext, restoreDeckTransport = false) {
        if (!this.clarion5500System)
            return;
        this.clarion5500System.applyLiveSessionExtension(ext, restoreDeckTransport);
        this.monitoring.setPhonesLevel(Math.max(ext.xd5500.phonesLevel, ext.xa5500.phonesLevel), true);
        this.hasCachedTelemetry = false;
        this.invalidateIdleSleep();
    }
    getFostexX15System() {
        return this.fostexX15System;
    }
    applyFostexX15Extension(ext, immediate = false) {
        if (!this.fostexX15System)
            return;
        this.fostexX15System.applySessionExtension(ext, immediate);
        this.monitoring.setPhonesLevel(ext.phonesLevel, immediate);
        for (let idx = 0; idx < 2 && idx < this.channelCount; idx++) {
            const ch = ext.channels[idx];
            const nextState = {
                ...this.channelStates[idx],
                id: (idx + 1),
                preampModelId: ch.preampModelId ?? 'fostex-x15',
                eqModelId: ch.eqModelId ?? 'fostex-x15',
                inputSelect: ch.inputSelect === 'off'
                    ? 'off'
                    : ch.inputSelect === 'remix'
                        ? 'tape'
                        : 'mic-line',
                trimDb: ch.inputSelect === 'line' ? 0 : ch.trimDb,
                eqLowMidFreqHz: ch.eqLowMidFreqHz ?? 100,
                eqLowMidGainDb: ch.bassDb,
                eqMidHighFreqHz: ch.eqMidHighFreqHz ?? 10000,
                eqMidHighGainDb: ch.trebleDb,
                eqHighFreqHz: ch.eqHighFreqHz,
                eqHighGainDb: ch.eqHighGainDb,
                fader: ch.fader,
                pan: idx === 0 ? -1 : 1,
                busLAssign: idx === 0 && (ch.recAssign === 1 || ch.recAssign === 3) ? ch.recAssign : 'off',
                busRAssign: idx === 1 && (ch.recAssign === 2 || ch.recAssign === 4) ? ch.recAssign : 'off',
                recArmed: ch.recAssign !== 'safe',
            };
            this.channelStates[idx] = nextState;
            this.channels[idx]?.applyState(nextState, immediate);
        }
        this.refreshArmedLookup();
        this.hasCachedTelemetry = false;
        this.invalidateIdleSleep();
    }
    getCutecMr402System() {
        return this.cutecMr402System;
    }
    applyCutecMr402Extension(ext, immediate = false) {
        if (!this.cutecMr402System)
            return;
        this.cutecMr402System.applySessionExtension(ext, immediate);
        this.monitoring.setPhonesLevel(ext.phonesLevel, immediate);
        this.master.setMasterFader(ext.masterFader, immediate);
        for (let idx = 0; idx < 4 && idx < this.channelCount; idx++) {
            const ch = ext.channels[idx];
            if (!ch)
                continue;
            const nextState = {
                ...this.channelStates[idx],
                id: (idx + 1),
                preampModelId: ch.preampModelId ?? 'cutec-mr402',
                eqModelId: ch.eqModelId ?? 'cutec-mr402',
                eqLowMidFreqHz: ch.eqLowMidFreqHz ?? 250,
                eqLowMidGainDb: ch.eqLowMidGainDb ?? 0,
                eqMidHighFreqHz: ch.eqMidHighFreqHz ?? 3000,
                eqMidHighGainDb: ch.eqMidHighGainDb ?? 0,
                eqHighFreqHz: ch.eqHighFreqHz,
                eqHighGainDb: ch.eqHighGainDb,
                inputSelect: 'mic-line',
                trimDb: ch.inputSource === 'mic' ? 40 : 0,
                fader: ch.recordLevel,
                tapeCueGain: ch.outputLevel,
                pan: ch.pan,
                recArmed: ch.status === 'record',
            };
            this.channelStates[idx] = nextState;
            this.channels[idx]?.applyState(nextState, immediate);
        }
        this.refreshArmedLookup();
        this.hasCachedTelemetry = false;
        this.invalidateIdleSleep();
    }
    triggerCutecRecordInterlockFlash() {
        this.cutecMr402System?.triggerRecordInterlockFlash();
        this.hasCachedTelemetry = false;
        this.invalidateIdleSleep();
    }
    setChannelState(index, next, immediate = false) {
        if (index < 0 || index >= this.channelCount)
            return;
        this.channelStates[index] = { ...next };
        this.channels[index]?.applyState(next, immediate);
        if (this.fostexX15System && index < 2) {
            this.fostexX15System.applyChannelMixerStates(this.channelStates, immediate);
        }
        if (index < 4) {
            this.tapeCue.setTrackCue(index, next.tapeCueGain, next.tapeCuePan, immediate);
        }
        if (this.isFostex250 && index < 4) {
            const grp = (0, Fostex250Routing_1.getFostexChannelBusGroup)(next);
            this.fostexBusGroup[index] = grp === '1-2' ? 1 : grp === '3-4' ? 2 : 0;
            const mmLvl = typeof next.monmixLevel === 'number' && Number.isFinite(next.monmixLevel)
                ? Math.max(0, Math.min(1, next.monmixLevel))
                : 0.7;
            this.fostexMonmixTarget[index] = mmLvl;
            if (immediate) {
                this.fostexMonmixSmoothed[index] = mmLvl;
                this.fostexMonmixCachedGain[index] =
                    mmLvl <= 0.005 ? 0 : Math.pow(mmLvl / 0.7, 1.5);
            }
            this.chPgmAssignMask[index] = grp === '1-2' ? 3 : grp === '3-4' ? 12 : 0;
        }
        else {
            let pgmMask = 0;
            if (Array.isArray(next.pgmAssign) && next.pgmAssign.length >= 4) {
                if (next.pgmAssign[0])
                    pgmMask |= 1;
                if (next.pgmAssign[1])
                    pgmMask |= 2;
                if (next.pgmAssign[2])
                    pgmMask |= 4;
                if (next.pgmAssign[3])
                    pgmMask |= 8;
            }
            else {
                if (next.busLAssign === 1)
                    pgmMask |= 1;
                if (next.busRAssign === 2)
                    pgmMask |= 2;
                if (next.busLAssign === 3)
                    pgmMask |= 4;
                if (next.busRAssign === 4)
                    pgmMask |= 8;
            }
            this.chPgmAssignMask[index] = pgmMask;
        }
        const monEnabled = Boolean(next.monitorEnabled);
        const monSource = next.monitorSource === 'input' ? 'input' : 'channel';
        const monLevel = typeof next.monitorLevel === 'number' && Number.isFinite(next.monitorLevel)
            ? Math.max(0, Math.min(1, next.monitorLevel))
            : 0;
        this.chMonEnabled[index] = monEnabled;
        this.chMonSource[index] = monSource;
        this.chMonTargetLevel[index] = monEnabled ? monLevel : 0;
        if (immediate) {
            this.chMonSmoothedLevel[index] = this.chMonTargetLevel[index];
            this.chMonCachedGain[index] =
                this.chMonSmoothedLevel[index] <= 0.005
                    ? 0
                    : Math.pow(this.chMonSmoothedLevel[index] / 0.7, 1.5);
        }
        let anyMon = false;
        for (let c = 0; c < this.channelCount; c++) {
            if (this.chMonEnabled[c] || this.chMonSmoothedLevel[c] > 0) {
                anyMon = true;
                break;
            }
        }
        this.anyChannelMonitorActive = anyMon;
        this.channelMuteFlag[index] = Boolean(next.mute);
        this.channelSoloFlag[index] = Boolean(next.solo);
        this.refreshChannelMuteTargets(immediate);
        this.refreshArmedLookup();
        this.invalidateIdleSleep();
    }
    refreshChannelMuteTargets(immediate = false) {
        let anySolo = false;
        for (let c = 0; c < this.channelCount; c++) {
            if (this.channelSoloFlag[c]) {
                anySolo = true;
                break;
            }
        }
        for (let ch = 0; ch < this.channelCount; ch++) {
            const effectivelyMuted = this.channelMuteFlag[ch] || (anySolo && !this.channelSoloFlag[ch]);
            const target = effectivelyMuted ? 0 : 1;
            this.channelActiveGainTarget[ch] = target;
            if (immediate) {
                this.channelActiveGainSmoothed[ch] = target;
            }
        }
    }
    setChannelAccessInsert(index, insert) {
        if (index < 0 || index >= this.channelCount)
            return;
        if (insert === 'bypass' || insert === 'hpf-80hz' || insert === 'soft-limiter' || insert === 'warm-tilt') {
            this.channels[index]?.setAccessInsert(insert);
        }
        this.routingEngine.setChannelAccessInsertProcessor(index + 1, insert);
        this.invalidateIdleSleep();
    }
    setRecordingMode(mode) {
        if (!this.hardwareConfig.recording.supportedModes.includes(mode)) {
            this.recordingMode = this.hardwareConfig.recording.defaultMode;
        }
        else {
            this.recordingMode = mode;
        }
        this.refreshArmedLookup();
        this.invalidateIdleSleep();
    }
    getRecordingMode() {
        return this.recordingMode;
    }
    setAvailablePhysicalInputs(count) {
        this.availablePhysicalInputs = Math.max(0, Math.floor(count));
        this.refreshArmedLookup();
        this.invalidateIdleSleep();
    }
    setDbxEnabled(enabled) {
        if (this.hardwareConfig.noiseReduction.system !== 'dbx-type-ii') {
            this.dbxEnabled = false;
            return;
        }
        this.dbxEnabled = enabled;
        this.invalidateIdleSleep();
    }
    setDbxTrackSwitches(tracks12Enabled, tracks34Enabled, track4SyncBypass) {
        this.dbxTracks12Enabled = Boolean(tracks12Enabled);
        this.dbxTracks34Enabled = Boolean(tracks34Enabled);
        this.dbxTrack4SyncBypass = Boolean(track4SyncBypass);
        this.invalidateIdleSleep();
    }
    setDolbyCServiceBypass(bypass) {
        this.dolbyCServiceBypass = Boolean(bypass);
        this.invalidateIdleSleep();
    }
    isDolbyCEnabled() {
        return (this.hardwareConfig.noiseReduction.system === 'dolby-c' &&
            !this.dolbyCServiceBypass);
    }
    setFostexTrackRecStates(states) {
        for (let i = 0; i < 4; i++) {
            const s = states[i];
            this.fostexTrackRecStates[i] =
                s === 'record' || s === 'record-ready' || s === 'safe' ? s : 'safe';
        }
        this.refreshArmedLookup();
        this.invalidateIdleSleep();
    }
    setFostexPhonesSource(source) {
        this.fostexPhonesSource = source;
        this.invalidateIdleSleep();
    }
    isFostexPhonesOff() {
        return this.isFostex250 && this.fostexPhonesSource === 'off';
    }
    isFostex250Machine() {
        return this.isFostex250;
    }
    setFostexMeterMode(mode) {
        this.fostexMeterMode = mode === 'mixer' ? 'mixer' : 'recorder';
        this.invalidateIdleSleep();
    }
    setFostexAuxInLevels(auxIn1, auxIn2, immediate = false) {
        const a1 = Number.isFinite(auxIn1) ? Math.max(0, Math.min(1, auxIn1)) : 0.7;
        const a2 = Number.isFinite(auxIn2) ? Math.max(0, Math.min(1, auxIn2)) : 0.7;
        this.fostexAuxInLevels[0] = a1;
        this.fostexAuxInLevels[1] = a2;
        if (immediate) {
            this.fostexAuxInSmoothed[0] = a1;
            this.fostexAuxInSmoothed[1] = a2;
            this.fostexAuxInCachedGain[0] = a1 <= 0.002 ? 0 : Math.pow(a1 / 0.7, 1.5);
            this.fostexAuxInCachedGain[1] = a2 <= 0.002 ? 0 : Math.pow(a2 / 0.7, 1.5);
        }
        this.invalidateIdleSleep();
    }
    isDbxEnabled() {
        return this.dbxEnabled;
    }
    isDolbyBEnabled() {
        if (this.clarion5500System) {
            return this.clarion5500System.xd5500.isDolbyBEnabled();
        }
        if (this.fostexX15System) {
            return this.fostexX15System.getSessionExtension().dolbyBEnabled !== false;
        }
        return (this.hardwareConfig.noiseReduction.system === 'dolby-b' &&
            this.hardwareConfig.noiseReduction.enabledByDefault);
    }
    getDolbyHardwareTopology() {
        if (this.hardwareConfig.noiseReduction.system === 'dolby-c') {
            return {
                encoderCount: this.dolbyCEncoders?.length ?? 0,
                decoderCount: this.dolbyCDecoders?.length ?? 0,
            };
        }
        return {
            encoderCount: this.dolbyEncoders?.length ?? 0,
            decoderCount: this.dolbyDecoders?.length ?? 0,
        };
    }
    isDisposed() {
        return this.disposed;
    }
    getAllocatedDspResources() {
        return {
            machineId: this.hardwareConfig.identity.machineId,
            dedicatedSystem: this.yamahaMt44System
                ? 'yamaha-mt44'
                : this.clarion5500System
                    ? 'clarion-5500'
                    : this.fostexX15System
                        ? 'fostex-x15'
                        : this.cutecMr402System
                            ? 'cutec-mr402'
                            : null,
            sharedChannels: this.channels.length,
            permalloyHeadStages: this.headStages?.length ?? 0,
            teac144HeadStages: (this.teac144RecordHeads?.length ?? 0) +
                (this.previewTeac144RecordHeads?.length ?? 0) +
                (this.teac144PlaybackHeads?.length ?? 0),
            tascam244HeadStages: (this.tascam244RecordHeads?.length ?? 0) +
                (this.previewTascam244RecordHeads?.length ?? 0) +
                (this.tascam244PlaybackHeads?.length ?? 0),
            fostex250HeadStages: (this.fostex250RecordHeads?.length ?? 0) +
                (this.previewFostex250RecordHeads?.length ?? 0) +
                (this.fostex250PlaybackHeads?.length ?? 0),
            tapeStages: this.tapeStages?.length ?? 0,
            previewTapeStages: this.previewTapeStages?.length ?? 0,
            dbxEncoders: this.dbxEncoders?.length ?? 0,
            dbxDecoders: this.dbxDecoders?.length ?? 0,
            previewDbxEncoders: this.previewDbxEncoders?.length ?? 0,
            dolbyBEncoders: this.dolbyEncoders?.length ?? 0,
            dolbyBDecoders: this.dolbyDecoders?.length ?? 0,
            previewDolbyBEncoders: this.previewDolbyEncoders?.length ?? 0,
            dolbyCEncoders: this.dolbyCEncoders?.length ?? 0,
            dolbyCDecoders: this.dolbyCDecoders?.length ?? 0,
            previewDolbyCEncoders: this.previewDolbyCEncoders?.length ?? 0,
        };
    }
    setMonitoringMode(mode) {
        this.monitoring.setMode(mode);
        this.invalidateIdleSleep();
    }
    setMasterFader(value, immediate = false) {
        this.master.setMasterFader(value, immediate);
        this.invalidateIdleSleep();
    }
    setAuxReturnGain(value, immediate = false) {
        this.aux.setAuxReturnGain(value, immediate);
        this.aux2.setAuxReturnGain(value, immediate);
        this.invalidateIdleSleep();
    }
    setPhonesLevel(value, immediate = false) {
        const usesDedicatedPhonesSmoother = Boolean(this.yamahaMt44System ||
            this.clarion5500System ||
            this.fostexX15System ||
            this.cutecMr402System);
        this.monitoring.setPhonesLevel(value, immediate || usesDedicatedPhonesSmoother);
        if (this.yamahaMt44System) {
            this.yamahaMt44System.mm30.setPhonesLevel(value);
            this.yamahaMt44System.mt44.setPhonesLevel(value);
        }
        if (this.fostexX15System) {
            this.fostexX15System.setPhonesLevel(value);
        }
        if (this.cutecMr402System) {
            this.cutecMr402System.setPhonesLevel(value, immediate);
        }
        this.invalidateIdleSleep();
    }
    setCassetteProfile(formulationId, machineBias = 0.5, coercivityRetention = 1.0, defects = [], calibrationTrimDb = 0, writeProtected) {
        this.defects = defects;
        if (typeof writeProtected === 'boolean') {
            this.setPrimaryWriteProtected(writeProtected);
        }
        if (this.tapeStages && this.previewTapeStages) {
            for (let i = 0; i < 4; i++) {
                this.tapeStages[i].configure(formulationId, machineBias, coercivityRetention, undefined, calibrationTrimDb);
                this.previewTapeStages[i].configure(formulationId, machineBias, coercivityRetention, undefined, calibrationTrimDb);
            }
        }
        this.yamahaMt44System?.setCassetteProfile(formulationId, machineBias, coercivityRetention, defects, calibrationTrimDb);
        this.clarion5500System?.setCassetteProfile(formulationId, machineBias, coercivityRetention, defects, calibrationTrimDb);
        this.fostexX15System?.setCassetteProfile(formulationId, machineBias, coercivityRetention, defects, calibrationTrimDb);
        this.cutecMr402System?.setCassetteProfile(formulationId, machineBias, coercivityRetention, defects);
        this.invalidateIdleSleep();
    }
    setSecondaryCassetteProfile(coercivityRetention = 1.0, defects = [], writeProtected, calibrationTrimDb = 0) {
        this.clarion5500System?.setSecondaryCassetteProfile(coercivityRetention, defects, writeProtected, calibrationTrimDb);
        this.invalidateIdleSleep();
    }
    setPerformanceProfile(profileId) {
        const spec = (0, PerformanceProfile_1.resolvePerformanceProfile)(profileId);
        this.performanceProfile = spec.id;
        this.useCubicTapeInterp =
            spec.tapeInterpolationMode === 'cubic' ||
                (spec.tapeInterpolationMode === 'machine-default' && this.isFostex250);
        this.routingEngine.setOversamplingCeiling(spec.maxOversamplingFactor);
        this.invalidateIdleSleep();
    }
    getPerformanceProfile() {
        return this.performanceProfile;
    }
    isCubicTapeInterpolationActive() {
        return this.useCubicTapeInterp;
    }
    setRecordCompensationSamples(samples) {
        const clean = typeof samples === 'number' && Number.isFinite(samples) && samples > 0
            ? Math.round(samples)
            : 0;
        if (clean !== this.recordCompensationSamples) {
            for (let ch = 0; ch < 4; ch++) {
                if (this.lastRecordSampleIdx[ch] >= 0) {
                    const nextMinGuard = this.lastRecordSampleIdx[ch] + 1;
                    if (this.recordMinWriteSampleIdx[ch] < nextMinGuard) {
                        this.recordMinWriteSampleIdx[ch] = nextMinGuard;
                    }
                }
            }
        }
        this.recordCompensationSamples = clean;
        this.yamahaMt44System?.setRecordCompensationSamples(clean);
        this.clarion5500System?.setRecordCompensationSamples(clean);
        this.fostexX15System?.setRecordCompensationSamples(clean);
        this.cutecMr402System?.setRecordCompensationSamples(clean);
    }
    getRecordCompensationSamples() {
        return this.recordCompensationSamples;
    }
    getLatencyBreakdownSamples() {
        return this.routingEngine.getLatencyBreakdownSamples();
    }
    /**
     * Exact DSP latency (in project-rate samples) experienced by previously recorded playback tracks
     * on the currently active user monitoring route. Used for exact overdub compensation.
     */
    getActivePlaybackMonitorDelaySamples() {
        const lat = this.routingEngine.getLatencyBreakdownSamples();
        const mainBusAndMasterDelay = this.routingEngine.getMainBusCompensatorSamples() +
            this.routingEngine.getMachineBusLatencySamples() +
            lat.masterLatencySamples;
        let maxTapeChInsert = 0;
        let maxTapePbInsert = 0;
        for (let i = 0; i < this.channelCount; i++) {
            const st = this.channelStates[i];
            if (!st || st.mute)
                continue;
            if (st.inputSelect === 'tape') {
                const chLat = this.routingEngine.getChannelInsertLatencySamples(i + 1, 'all');
                if (chLat > maxTapeChInsert)
                    maxTapeChInsert = chLat;
            }
        }
        for (let trk = 1; trk <= 4; trk++) {
            const pbLat = this.routingEngine.getTapePlaybackInsertLatencySamples(trk);
            if (pbLat > maxTapePbInsert)
                maxTapePbInsert = pbLat;
        }
        if (this.isDedicatedEngine) {
            if (this.yamahaMt44System) {
                return this.yamahaMt44System.getActivePlaybackMonitorDelaySamples(this.routingEngine, mainBusAndMasterDelay, this.monitoring.getMode(), this.monitoring.getTargetPhonesLevel());
            }
            if (this.clarion5500System) {
                return this.clarion5500System.getActivePlaybackMonitorDelaySamples(this.routingEngine, this.routingEngine.getMainBusCompensatorSamples() + lat.masterLatencySamples, this.monitoring.getTargetPhonesLevel(), this.monitoring.getMode());
            }
            if (this.fostexX15System) {
                return this.fostexX15System.getActivePlaybackMonitorDelaySamples(this.routingEngine, mainBusAndMasterDelay);
            }
            if (this.cutecMr402System) {
                return this.cutecMr402System.getActivePlaybackMonitorDelaySamples(this.routingEngine, mainBusAndMasterDelay);
            }
        }
        if (this.isFostex250) {
            // Fostex 250 PHONES selector (OFF / MONMIX / BUS 1-4) taps pre-Master
            if (this.fostexPhonesSource === 'off' || this.monitoring.getTargetPhonesLevel() <= 0.005) {
                return 0;
            }
            if (this.fostexPhonesSource === 'monmix') {
                return maxTapePbInsert;
            }
            // BUS 1-4 taps post-channel + machine-bus-l/r (pre-Master)
            return maxTapeChInsert + maxTapePbInsert + this.routingEngine.getMachineBusLatencySamples();
        }
        const mode = this.monitoring.getMode();
        if (mode === 'remix') {
            return mainBusAndMasterDelay + maxTapeChInsert + maxTapePbInsert;
        }
        if (mode === 'cue') {
            return maxTapePbInsert;
        }
        return 0;
    }
    resetAllDspStates() {
        this.dolbyEncoders?.[0].reset();
        this.dolbyEncoders?.[1].reset();
        this.previewDolbyEncoders?.[0].reset();
        this.previewDolbyEncoders?.[1].reset();
        for (let i = 0; i < this.channelCount; i++) {
            this.channels[i]?.reset();
            this.inputMeters[i].reset();
            this.inputMeterSampleBuf[i] = 0;
            this.inputMeterClipBuf[i] = false;
            this.adcConsecutiveRailSamples[i] = 0;
        }
        for (let i = 0; i < 4; i++) {
            this.dbxEncoders?.[i].reset();
            this.dbxDecoders?.[i].reset();
            this.dolbyDecoders?.[i].reset();
            this.dolbyCEncoders?.[i].reset();
            this.dolbyCDecoders?.[i].reset();
            this.previewDolbyCEncoders?.[i].reset();
            this.tapeStages?.[i].reset();
            this.previewDbxEncoders?.[i].reset();
            this.previewTapeStages?.[i].reset();
            this.headStages?.[i].reset();
            this.teac144RecordHeads?.[i].reset();
            this.previewTeac144RecordHeads?.[i].reset();
            this.teac144PlaybackHeads?.[i].reset();
            this.tascam244RecordHeads?.[i].reset();
            this.previewTascam244RecordHeads?.[i].reset();
            this.tascam244PlaybackHeads?.[i].reset();
            this.fostex250RecordHeads?.[i].reset();
            this.previewFostex250RecordHeads?.[i].reset();
            this.fostex250PlaybackHeads?.[i].reset();
            this.recordMeters[i].reset();
            this.tapePlaybackMeters[i].reset();
            this.busMeterAccumulators[i].reset();
            this.recordMeterSampleBuf[i] = 0;
            this.recordMeterClipBuf[i] = false;
            this.lastRecordSampleIdx[i] = -1;
            this.lastRecordSampleVal[i] = 0;
        }
        this.masterMeterL.reset();
        this.masterMeterR.reset();
        this.masterPreFaderMeterL.reset();
        this.masterPreFaderMeterR.reset();
        this.routingEngine.resetAllStates();
        this.headCoupler.resetFilterStates();
        this.previewTailSamplesRemaining.fill(0);
        if (this.yamahaMt44System) {
            this.yamahaMt44System.reset();
        }
        if (this.clarion5500System) {
            this.clarion5500System.reset();
        }
        if (this.fostexX15System) {
            this.fostexX15System.reset();
        }
        if (this.cutecMr402System) {
            this.cutecMr402System.reset();
        }
        this.hasCachedTelemetry = false;
        this.invalidateIdleSleep();
    }
    /**
     * Releases exclusive DSP engines, head stages, NR stages, tape stages, and
     * scratch references when switching machines or disposing this kernel.
     */
    dispose() {
        if (this.disposed)
            return;
        this.disposed = true;
        if (this.yamahaMt44System) {
            this.yamahaMt44System.reset();
            this.yamahaMt44System = null;
        }
        this.yamahaPb44AccessoryBridge = null;
        this.yamahaCreativeDspHooks = null;
        this.yamahaMicLineInScratch.fill(null);
        this.yamahaBlockInputScratch.auxInL = null;
        this.yamahaBlockInputScratch.auxInR = null;
        this.yamahaBlockInputScratch.accessory = undefined;
        this.yamahaBlockInputScratch.creativeHooks = undefined;
        if (this.clarion5500System) {
            this.clarion5500System.reset();
            this.clarion5500System = null;
        }
        this.clarionCreativeDspHooks = null;
        this.clarionExtLineInScratch.fill(null);
        this.clarionBlockInputScratch.creativeHooks = undefined;
        if (this.fostexX15System) {
            this.fostexX15System.reset();
            this.fostexX15System = null;
        }
        if (this.cutecMr402System) {
            this.cutecMr402System.reset();
            this.cutecMr402System = null;
        }
        this.cutecExtInScratch.fill(null);
        this.dbxEncoders = null;
        this.dbxDecoders = null;
        this.previewDbxEncoders = null;
        this.dolbyEncoders = null;
        this.dolbyDecoders = null;
        this.previewDolbyEncoders = null;
        this.dolbyCEncoders = null;
        this.dolbyCDecoders = null;
        this.previewDolbyCEncoders = null;
        this.tapeStages = null;
        this.previewTapeStages = null;
        this.headStages = null;
        this.teac144RecordHeads = null;
        this.previewTeac144RecordHeads = null;
        this.teac144PlaybackHeads = null;
        this.tascam244RecordHeads = null;
        this.previewTascam244RecordHeads = null;
        this.tascam244PlaybackHeads = null;
        this.fostex250RecordHeads = null;
        this.previewFostex250RecordHeads = null;
        this.fostex250PlaybackHeads = null;
        for (let i = 0; i < this.channels.length; i++) {
            this.channels[i].reset();
        }
        this.channels.length = 0;
        this.routingEngine.resetAllStates();
        this.headCoupler.resetDefaults();
        this.automationEvaluator.loadState(null);
        this.defects = [];
        this.hasCachedTelemetry = false;
        this.invalidateIdleSleep();
    }
    refreshArmedLookup() {
        this.isArmedLookup.fill(false);
        this.armedSourceType.fill('none');
        const resolved = this.hardwareConfig.controls.hasTrackRecStateMachine
            ? (0, Fostex250Routing_1.resolveFostex250RecordingRouting)(this.recordingMode, this.channelStates, this.availablePhysicalInputs, this.fostexTrackRecStates)
            : this.hardwareConfig.recording.resolveRouting(this.recordingMode, this.channelStates, this.availablePhysicalInputs);
        if (!resolved.valid)
            return;
        for (let i = 0; i < resolved.assignments.length; i++) {
            const a = resolved.assignments[i];
            this.isArmedLookup[a.trackIndex] = true;
            this.armedSourceType[a.trackIndex] = a.sourceType;
        }
    }
    syncEffectiveRecActive(isFostex, useDolbyB) {
        const maxRecTracks = Math.max(0, Math.min(4, this.hardwareConfig.recording.maxSimultaneousRecordings[this.recordingMode] ?? 2));
        let activeRecCount = 0;
        let dolbyEnc0InUse = false;
        let dolbyEnc1InUse = false;
        this.dolbyEncoderIndexForTrack[0] = -1;
        this.dolbyEncoderIndexForTrack[1] = -1;
        this.dolbyEncoderIndexForTrack[2] = -1;
        this.dolbyEncoderIndexForTrack[3] = -1;
        for (let ch = 0; ch < 4; ch++) {
            const want = isFostex
                ? this.fostexTrackRecStates[ch] !== 'safe'
                : this.isArmedLookup[ch] || this.routingEngine.isTrackFedByRecordBus(ch + 1);
            if (want && activeRecCount < maxRecTracks) {
                this.effectiveRecActive[ch] = true;
                activeRecCount++;
                if (useDolbyB) {
                    const preferBusR = this.armedSourceType[ch] === 'bus-r' ||
                        (this.armedSourceType[ch] !== 'bus-l' && ch % 2 === 1);
                    if (!preferBusR && !dolbyEnc0InUse) {
                        this.dolbyEncoderIndexForTrack[ch] = 0;
                        dolbyEnc0InUse = true;
                    }
                    else if (preferBusR && !dolbyEnc1InUse) {
                        this.dolbyEncoderIndexForTrack[ch] = 1;
                        dolbyEnc1InUse = true;
                    }
                    else if (!dolbyEnc0InUse) {
                        this.dolbyEncoderIndexForTrack[ch] = 0;
                        dolbyEnc0InUse = true;
                    }
                    else if (!dolbyEnc1InUse) {
                        this.dolbyEncoderIndexForTrack[ch] = 1;
                        dolbyEnc1InUse = true;
                    }
                }
            }
            else {
                this.effectiveRecActive[ch] = false;
            }
        }
    }
    getPrimaryTrackVuLevel(ch) {
        if (ch >= 4) {
            return (0, Machine_1.isExternalChannelInput)(this.channelStates[ch].inputSelect)
                ? this.inputMeters[ch].getVuLevel()
                : 0;
        }
        if (this.isFostex250) {
            if (this.fostexMeterMode === 'mixer') {
                return this.busMeterAccumulators[ch].getVuLevel();
            }
            const trState = this.transport.getState();
            const recState = this.fostexTrackRecStates[ch];
            const isActiveRecMeter = (trState === 'PLAY' && recState === 'record') ||
                (recState !== 'safe' &&
                    (trState === 'RECORD' ||
                        trState === 'STOP' ||
                        trState === 'RECORD_READY' ||
                        trState === 'RECORD_PAUSE' ||
                        this.transport.isHeadingToRecord()));
            if (isActiveRecMeter) {
                return this.recordMeters[ch].getVuLevel();
            }
            return this.tapePlaybackMeters[ch].getVuLevel();
        }
        const trState = this.transport.getState();
        const isRecordingFocus = trState === 'RECORD' ||
            trState === 'RECORD_READY' ||
            trState === 'RECORD_PAUSE' ||
            this.transport.isHeadingToRecord();
        if (isRecordingFocus && this.effectiveRecActive[ch]) {
            return this.recordMeters[ch].getVuLevel();
        }
        if (this.cutecMr402System) {
            return this.cutecMr402System.getChannelVuLevel(ch);
        }
        if (this.fostexX15System) {
            return this.tapePlaybackMeters[ch].getVuLevel();
        }
        if (ch < this.channelStates.length && (0, Machine_1.isExternalChannelInput)(this.channelStates[ch].inputSelect)) {
            return this.inputMeters[ch].getVuLevel();
        }
        return this.tapePlaybackMeters[ch].getVuLevel();
    }
    isChannelOverloadLedLit(ch) {
        if (this.cutecMr402System) {
            return false;
        }
        if (this.clarion5500System && ch < 4) {
            return this.clarionChannelOverloads[ch];
        }
        if (this.fostexX15System && ch < 2) {
            return this.fostexX15ChannelOverloads[ch];
        }
        if (this.yamahaMt44System && ch < 4) {
            return this.yamahaMt44System.mm30.isChannelOverloadLit(ch);
        }
        return this.channels[ch]?.preamp.isOverloadLedLit() ?? false;
    }
    fillTelemetrySnapshot(target) {
        const invNominal = 1 / TascamPreamp_1.NOMINAL_0VU_INTERNAL;
        const telChCount = Math.min(this.channelCount, target.channelMeters.length);
        for (let ch = 0; ch < telChCount; ch++) {
            this.inputMeters[ch].fillSnapshot(target.channelMeters[ch].input);
            if (ch < 4) {
                this.recordMeters[ch].fillSnapshot(target.channelMeters[ch].record);
                this.tapePlaybackMeters[ch].fillSnapshot(target.channelMeters[ch].tapePlayback);
                this.busMeterAccumulators[ch].fillSnapshot(target.busMeters[ch]);
                target.trackLevels[ch] = this.getPrimaryTrackVuLevel(ch);
            }
            target.channelOverloadLeds[ch] = this.isChannelOverloadLedLit(ch);
        }
        if (this.fostexX15System && telChCount < 4) {
            for (let t = telChCount; t < 4; t++) {
                target.trackLevels[t] = this.getPrimaryTrackVuLevel(t);
                this.busMeterAccumulators[t].fillSnapshot(target.busMeters[t]);
            }
        }
        this.masterMeterL.fillSnapshot(target.masterMeters[0]);
        this.masterMeterR.fillSnapshot(target.masterMeters[1]);
        this.masterPreFaderMeterL.fillSnapshot(target.masterPreFaderMeters[0]);
        this.masterPreFaderMeterR.fillSnapshot(target.masterPreFaderMeters[1]);
        target.masterInputLevelL = this.routingEngine.getMasterInputLevelL() * invNominal;
        target.masterInputLevelR = this.routingEngine.getMasterInputLevelR() * invNominal;
        target.masterLevelL = target.masterMeters[0].vu;
        target.masterLevelR = target.masterMeters[1].vu;
        target.busOverloadL = this.buses.isLeftOverloaded();
        target.busOverloadR = this.buses.isRightOverloaded();
        this.routingEngine.fillPrimaryReelTapeVuTelemetry(target.reelTapeMeter, this.inspectedReelTapeSlotId);
        if (this.clarion5500System) {
            if (!target.clarionTelemetry) {
                target.clarionTelemetry = createIdleClarionTelemetry();
            }
            this.clarion5500System.fillTelemetryData(target.clarionTelemetry);
        }
        else {
            target.clarionTelemetry = undefined;
        }
        if (this.fostexX15System) {
            if (!target.fostexX15Telemetry) {
                target.fostexX15Telemetry = createIdleFostexX15Telemetry();
            }
            this.fostexX15System.fillTelemetryData(target.fostexX15Telemetry);
        }
        else {
            target.fostexX15Telemetry = undefined;
        }
        if (this.cutecMr402System) {
            if (!target.cutecTelemetry) {
                target.cutecTelemetry = (0, CutecMr402System_1.createIdleCutecMr402Telemetry)();
            }
            this.cutecMr402System.fillTelemetryData(target.cutecTelemetry);
        }
        else {
            target.cutecTelemetry = undefined;
        }
        return target;
    }
    matchesCachedTelemetry() {
        if (this.cutecMr402System) {
            return false;
        }
        const c = this.telemetryCacheSlots[this.activeTelemetryCacheSlot];
        if (this.fostexX15System && !c.fostexX15Telemetry) {
            return false;
        }
        const invNominal = 1 / TascamPreamp_1.NOMINAL_0VU_INTERNAL;
        for (let ch = 0; ch < this.channelCount; ch++) {
            if (c.channelOverloadLeds[ch] !== this.isChannelOverloadLedLit(ch) ||
                !this.inputMeters[ch].matchesSnapshot(c.channelMeters[ch].input)) {
                return false;
            }
            if (ch < 4 &&
                (c.trackLevels[ch] !== this.getPrimaryTrackVuLevel(ch) ||
                    !this.busMeterAccumulators[ch].matchesSnapshot(c.busMeters[ch]) ||
                    !this.recordMeters[ch].matchesSnapshot(c.channelMeters[ch].record) ||
                    !this.tapePlaybackMeters[ch].matchesSnapshot(c.channelMeters[ch].tapePlayback))) {
                return false;
            }
        }
        this.routingEngine.fillPrimaryReelTapeVuTelemetry(this.reelTapeMeterScratch, this.inspectedReelTapeSlotId);
        return (this.masterMeterL.matchesSnapshot(c.masterMeters[0]) &&
            this.masterMeterR.matchesSnapshot(c.masterMeters[1]) &&
            this.masterPreFaderMeterL.matchesSnapshot(c.masterPreFaderMeters[0]) &&
            this.masterPreFaderMeterR.matchesSnapshot(c.masterPreFaderMeters[1]) &&
            c.masterInputLevelL === this.routingEngine.getMasterInputLevelL() * invNominal &&
            c.masterInputLevelR === this.routingEngine.getMasterInputLevelR() * invNominal &&
            c.masterLevelL === c.masterMeters[0].vu &&
            c.masterLevelR === c.masterMeters[1].vu &&
            c.busOverloadL === this.buses.isLeftOverloaded() &&
            c.busOverloadR === this.buses.isRightOverloaded() &&
            (0, ChannelMeter_1.stageMeterTelemetryEqual)(c.reelTapeMeter, this.reelTapeMeterScratch));
    }
    getTelemetrySnapshot() {
        if (this.hasCachedTelemetry && this.matchesCachedTelemetry()) {
            return this.telemetryCacheSlots[this.activeTelemetryCacheSlot];
        }
        const nextIdx = 1 - this.activeTelemetryCacheSlot;
        const next = this.fillTelemetrySnapshot(this.telemetryCacheSlots[nextIdx]);
        this.activeTelemetryCacheSlot = nextIdx;
        this.hasCachedTelemetry = true;
        return next;
    }
    wasIdleFastPath() {
        return this.lastBlockIdleFastPath;
    }
    invalidateIdleSleep() {
        this.silentStopFrames = 0;
        this.lastBlockIdleFastPath = false;
    }
    static isAudioBufferSilent(buf, count) {
        if (!buf || count <= 0)
            return true;
        const len = Math.min(count, buf.length);
        for (let i = 0; i < len; i++) {
            const v = buf[i];
            if (!(v <= 1e-12 && v >= -1e-12))
                return false;
        }
        return true;
    }
    computeClassicOrFostexTrackExternalRecMask(inputs, count, isFostex, hasPgm4, hasTrackRecBusFeed) {
        let anySolo = false;
        for (let c = 0; c < this.channelCount; c++) {
            if (this.channelSoloFlag[c]) {
                anySolo = true;
                break;
            }
        }
        const auxRetGain = this.aux.getAuxReturnGain();
        let extChMask = 0;
        let busLExt = false;
        let busRExt = false;
        let aux1Ext = false;
        let aux2Ext = false;
        let fostexAuxSendExt = false;
        for (let c = 0; c < this.channelCount; c++) {
            const st = this.channelStates[c];
            if (!st || !(0, Machine_1.isExternalChannelInput)(st.inputSelect))
                continue;
            if (this.channelMuteFlag[c] || (anySolo && !this.channelSoloFlag[c]))
                continue;
            extChMask |= 1 << c;
            if (st.fader > 0.002) {
                if (!isFostex || this.fostexBusGroup[c] === 1) {
                    if (st.pan < 0.999)
                        busLExt = true;
                    if (st.pan > -0.999)
                        busRExt = true;
                }
            }
            if (st.auxMode !== 'off' && st.auxGain > 0.002) {
                aux1Ext = true;
                if (auxRetGain > 0.002)
                    fostexAuxSendExt = true;
            }
            if (st.aux2Mode && st.aux2Mode !== 'off' && (st.aux2Gain ?? 0) > 0.002) {
                aux2Ext = true;
            }
        }
        const fostexAuxExtSignal = isFostex &&
            !this.aux.isLoopbackEnabled() &&
            auxRetGain > 0.002 &&
            ((this.fostexAuxInLevels[0] > 0.002 &&
                (!Tascam244DspKernel.isAudioBufferSilent(inputs[4], count) ||
                    !Tascam244DspKernel.isAudioBufferSilent(inputs[5], count))) ||
                (this.fostexAuxInLevels[1] > 0.002 &&
                    (!Tascam244DspKernel.isAudioBufferSilent(inputs[6], count) ||
                        !Tascam244DspKernel.isAudioBufferSilent(inputs[7], count))));
        if (fostexAuxExtSignal || (isFostex && fostexAuxSendExt)) {
            busLExt = true;
            busRExt = true;
        }
        const extMachineBusMask = (busLExt ? 1 : 0) |
            (busRExt ? 2 : 0) |
            (aux1Ext ? 4 : 0) |
            (aux2Ext ? 8 : 0);
        let trackExtMask = 0;
        for (let ch = 0; ch < 4; ch++) {
            let isTrackExt = false;
            if (isFostex) {
                const chSt = this.channelStates[ch];
                if (chSt.directOutToRecordIn) {
                    isTrackExt =
                        chSt.inputSelect !== 'tape' &&
                            (0, Machine_1.isExternalChannelInput)(chSt.inputSelect) &&
                            !this.channelMuteFlag[ch];
                }
                else {
                    const targetGrp = ch < 2 ? 1 : 2;
                    for (let c = 0; c < this.channelCount; c++) {
                        if ((extChMask & (1 << c)) === 0 || this.fostexBusGroup[c] !== targetGrp)
                            continue;
                        const pan = this.channelStates[c].pan;
                        if ((ch & 1) === 0 ? pan < 0.999 : pan > -0.999) {
                            isTrackExt = true;
                            break;
                        }
                    }
                    if (!isTrackExt && ch < 2 && (fostexAuxExtSignal || fostexAuxSendExt)) {
                        isTrackExt = true;
                    }
                }
            }
            else {
                const srcType = this.armedSourceType[ch];
                if (srcType === 'direct') {
                    isTrackExt =
                        (0, Machine_1.isExternalChannelInput)(this.channelStates[ch].inputSelect) &&
                            !this.channelMuteFlag[ch];
                }
                else if (srcType === 'bus-l' || srcType === 'bus-r') {
                    for (let c = 0; c < this.channelCount; c++) {
                        if ((extChMask & (1 << c)) === 0)
                            continue;
                        const st = this.channelStates[c];
                        if (st.recArmed === false)
                            continue;
                        if (hasPgm4) {
                            if ((this.chPgmAssignMask[c] & (1 << ch)) !== 0) {
                                isTrackExt = true;
                                break;
                            }
                        }
                        else if ((srcType === 'bus-l' && st.busLAssign === ch + 1) ||
                            (srcType === 'bus-r' && st.busRAssign === ch + 1)) {
                            isTrackExt = true;
                            break;
                        }
                    }
                }
            }
            if (!isTrackExt &&
                hasTrackRecBusFeed &&
                this.routingEngine.isTrackFedByRecordBus(ch + 1) &&
                this.routingEngine.isRecordBusFedByExternalSource(ch + 1, extChMask, extMachineBusMask)) {
                isTrackExt = true;
            }
            if (isTrackExt) {
                trackExtMask |= 1 << ch;
            }
        }
        return trackExtMask;
    }
    static zeroBlockOutputs(ctx, count) {
        ctx.outputs[0].fill(0, 0, count);
        ctx.outputs[1].fill(0, 0, count);
        if (ctx.lineOut) {
            ctx.lineOut[0].fill(0, 0, count);
            ctx.lineOut[1].fill(0, 0, count);
        }
        if (ctx.trackOutputs) {
            for (let t = 0; t < ctx.trackOutputs.length; t++) {
                ctx.trackOutputs[t].fill(0, 0, count);
            }
        }
        if (ctx.auxOutputs) {
            ctx.auxOutputs[0].fill(0, 0, count);
            ctx.auxOutputs[1].fill(0, 0, count);
        }
        if (ctx.auxOutputs2) {
            ctx.auxOutputs2[0].fill(0, 0, count);
            ctx.auxOutputs2[1].fill(0, 0, count);
        }
    }
    areBlockInputsSilent(inputs, count) {
        const maxCh = Math.max(this.channelCount, this.isFostex250 ? 8 : 0, inputs.length);
        for (let c = 0; c < maxCh; c++) {
            if (!Tascam244DspKernel.isAudioBufferSilent(inputs[c], count)) {
                return false;
            }
        }
        return true;
    }
    isMeterAccumulatorIdle(m) {
        return (m.getVuLevel() === 0 &&
            m.getInstantLevel() === 0 &&
            m.getPeakLevel() === 0 &&
            !m.isClipping());
    }
    isMetersSettledForIdle() {
        for (let ch = 0; ch < this.channelCount; ch++) {
            if (!this.isMeterAccumulatorIdle(this.inputMeters[ch]))
                return false;
            if (ch < 4) {
                if (!this.isMeterAccumulatorIdle(this.recordMeters[ch]) ||
                    !this.isMeterAccumulatorIdle(this.tapePlaybackMeters[ch]) ||
                    !this.isMeterAccumulatorIdle(this.busMeterAccumulators[ch])) {
                    return false;
                }
            }
        }
        return (this.isMeterAccumulatorIdle(this.masterMeterL) &&
            this.isMeterAccumulatorIdle(this.masterMeterR) &&
            this.isMeterAccumulatorIdle(this.masterPreFaderMeterL) &&
            this.isMeterAccumulatorIdle(this.masterPreFaderMeterR));
    }
    areClassicControlsAndTailsSettled() {
        if (!this.monitoring.isSettled() ||
            !this.aux.isSettled() ||
            !this.aux2.isSettled() ||
            !this.master.isSettled() ||
            !this.tapeCue.isSettled() ||
            this.routingEngine.hasPendingActivity() ||
            this.automationEvaluator.hasActiveLanes() ||
            this.loopCrossfadeRemaining !== 0 ||
            (this.offlineTapeReadMuted && this.offlineTapeReadGain > 0)) {
            return false;
        }
        for (let ch = 0; ch < this.channelCount; ch++) {
            const targetMon = this.chMonEnabled[ch] ? this.chMonTargetLevel[ch] : 0;
            if (!this.channels[ch].isSettled() ||
                this.channelActiveGainSmoothed[ch] !== this.channelActiveGainTarget[ch] ||
                this.chMonSmoothedLevel[ch] !== targetMon ||
                this.channels[ch].preamp.isOverloadLedLit() ||
                this.adcConsecutiveRailSamples[ch] !== 0) {
                return false;
            }
        }
        if (this.isFostex250) {
            if (this.fostexAuxInSmoothed[0] !== this.fostexAuxInLevels[0] ||
                this.fostexAuxInSmoothed[1] !== this.fostexAuxInLevels[1]) {
                return false;
            }
            for (let t = 0; t < 4; t++) {
                if (this.fostexMonmixSmoothed[t] !== this.fostexMonmixTarget[t]) {
                    return false;
                }
            }
        }
        for (let t = 0; t < 4; t++) {
            if (this.previewTailSamplesRemaining[t] !== 0) {
                return false;
            }
        }
        return this.isMetersSettledForIdle();
    }
    isIdleSettledForHost(clarionPunchInActive = false) {
        if (!this.lastBlockIdleFastPath) {
            return false;
        }
        this.transport.fillSnapshot(this.stepSnapScratch);
        const snap = this.stepSnapScratch;
        if (snap.state !== 'STOP' ||
            this.transport.isHeadingToRecord() ||
            snap.linearVelocityMetersPerSec !== 0 ||
            snap.headEngagement > 1e-6 ||
            this.automationEvaluator.hasActiveLanes() ||
            this.routingEngine.hasPendingActivity() ||
            !this.isMetersSettledForIdle()) {
            return false;
        }
        if (this.yamahaMt44System) {
            return (this.yamahaMt44System.wasIdleFastPath() &&
                this.yamahaMt44System.mt44.isSettled() &&
                this.yamahaMt44System.mm30.isSettled() &&
                this.lastSyncedMt44State === 'STOP' &&
                this.monitoring.isSettled());
        }
        if (this.clarion5500System) {
            return (!clarionPunchInActive &&
                this.clarion5500System.wasIdleFastPath() &&
                this.clarion5500System.xd5500.isSettled() &&
                this.clarion5500System.xa5500.isSettled() &&
                this.clarion5500System.stereoDeck.isSettled());
        }
        if (this.fostexX15System) {
            return this.fostexX15System.wasIdleFastPath();
        }
        if (this.cutecMr402System) {
            return (this.cutecMr402System.wasIdleFastPath() &&
                !this.cutecMr402System.isRecordInterlockFlashActive() &&
                this.monitoring.isSettled() &&
                this.master.isSettled());
        }
        return this.silentStopFrames >= 512 && this.areClassicControlsAndTailsSettled();
    }
    resetPreviewTrackState(ch, useDolbyB) {
        this.previewDbxEncoders?.[ch].reset();
        this.previewDolbyCEncoders?.[ch].reset();
        this.previewTapeStages?.[ch].reset();
        this.previewTeac144RecordHeads?.[ch].reset();
        this.previewTascam244RecordHeads?.[ch].reset();
        this.previewFostex250RecordHeads?.[ch].reset();
        if (useDolbyB && this.previewDolbyEncoders) {
            const dolbyIdx = this.dolbyEncoderIndexForTrack[ch];
            if (dolbyIdx === 0 || dolbyIdx === 1) {
                let sharedActive = false;
                for (let other = 0; other < 4; other++) {
                    if (other !== ch &&
                        this.dolbyEncoderIndexForTrack[other] === dolbyIdx &&
                        this.previewTailSamplesRemaining[other] > 0) {
                        sharedActive = true;
                        break;
                    }
                }
                if (!sharedActive) {
                    this.previewDolbyEncoders[dolbyIdx].reset();
                }
            }
        }
    }
    ensureSubChunkScratch(inputCount) {
        const neededInputs = Math.max(8, inputCount);
        if (!this.subChunkInputs || this.subChunkInputs.length < neededInputs) {
            const prevLen = this.subChunkInputs ? this.subChunkInputs.length : 0;
            const next = this.subChunkInputs ? this.subChunkInputs.slice() : new Array(neededInputs);
            for (let i = prevLen; i < neededInputs; i++) {
                next[i] = new Float32Array(MAX_SCRATCH_SAMPLES);
            }
            this.subChunkInputs = next;
        }
        if (!this.subChunkOutputs) {
            this.subChunkOutputs = [
                new Float32Array(MAX_SCRATCH_SAMPLES),
                new Float32Array(MAX_SCRATCH_SAMPLES),
            ];
        }
        if (!this.subChunkLineOut) {
            this.subChunkLineOut = [
                new Float32Array(MAX_SCRATCH_SAMPLES),
                new Float32Array(MAX_SCRATCH_SAMPLES),
            ];
        }
        if (!this.subChunkTrackOutputs) {
            this.subChunkTrackOutputs = [
                new Float32Array(MAX_SCRATCH_SAMPLES),
                new Float32Array(MAX_SCRATCH_SAMPLES),
                new Float32Array(MAX_SCRATCH_SAMPLES),
                new Float32Array(MAX_SCRATCH_SAMPLES),
            ];
        }
        if (!this.subChunkAuxOutputs) {
            this.subChunkAuxOutputs = [
                new Float32Array(MAX_SCRATCH_SAMPLES),
                new Float32Array(MAX_SCRATCH_SAMPLES),
            ];
        }
        if (!this.subChunkAuxOutputs2) {
            this.subChunkAuxOutputs2 = [
                new Float32Array(MAX_SCRATCH_SAMPLES),
                new Float32Array(MAX_SCRATCH_SAMPLES),
            ];
        }
        if (!this.subChunkCtxScratch) {
            this.subChunkCtxScratch = {
                inputs: this.subChunkInputs,
                outputs: this.subChunkOutputs,
                blockSize: 0,
            };
        }
        else {
            this.subChunkCtxScratch.inputs = this.subChunkInputs;
        }
        return this.subChunkCtxScratch;
    }
    processOversizedBlock(ctx, maxChunk) {
        const total = ctx.blockSize;
        const inCount = ctx.inputs.length;
        const subCtx = this.ensureSubChunkScratch(inCount);
        const subInputs = this.subChunkInputs;
        const subOut = this.subChunkOutputs;
        const subLineOut = ctx.lineOut ? this.subChunkLineOut : undefined;
        const subTrackOut = ctx.trackOutputs ? this.subChunkTrackOutputs : undefined;
        const subAuxOut = ctx.auxOutputs ? this.subChunkAuxOutputs : undefined;
        const subAuxOut2 = ctx.auxOutputs2 ? this.subChunkAuxOutputs2 : undefined;
        subCtx.lineOut = subLineOut;
        subCtx.trackOutputs = subTrackOut;
        subCtx.auxOutputs = subAuxOut;
        subCtx.auxOutputs2 = subAuxOut2;
        for (let ch = inCount; ch < subInputs.length; ch++) {
            subInputs[ch].fill(0, 0, maxChunk);
        }
        let offset = 0;
        while (offset < total) {
            const n = Math.min(maxChunk, total - offset);
            for (let ch = 0; ch < inCount; ch++) {
                const src = ctx.inputs[ch];
                const dst = subInputs[ch];
                if (src && offset < src.length) {
                    const avail = Math.min(n, src.length - offset);
                    for (let i = 0; i < avail; i++) {
                        dst[i] = src[offset + i];
                    }
                    if (avail < n) {
                        dst.fill(0, avail, n);
                    }
                }
                else {
                    dst.fill(0, 0, n);
                }
            }
            subCtx.blockSize = n;
            this.processSingleBlock(subCtx);
            const dstOutL = ctx.outputs[0];
            const dstOutR = ctx.outputs[1];
            const srcOutL = subOut[0];
            const srcOutR = subOut[1];
            for (let i = 0; i < n; i++) {
                dstOutL[offset + i] = srcOutL[i];
                dstOutR[offset + i] = srcOutR[i];
            }
            if (ctx.lineOut && subLineOut) {
                const dstL = ctx.lineOut[0];
                const dstR = ctx.lineOut[1];
                const srcL = subLineOut[0];
                const srcR = subLineOut[1];
                for (let i = 0; i < n; i++) {
                    dstL[offset + i] = srcL[i];
                    dstR[offset + i] = srcR[i];
                }
            }
            if (ctx.trackOutputs && subTrackOut) {
                const trkLen = Math.min(ctx.trackOutputs.length, subTrackOut.length);
                for (let t = 0; t < trkLen; t++) {
                    const dstT = ctx.trackOutputs[t];
                    const srcT = subTrackOut[t];
                    for (let i = 0; i < n; i++) {
                        dstT[offset + i] = srcT[i];
                    }
                }
            }
            if (ctx.auxOutputs && subAuxOut) {
                const dstL = ctx.auxOutputs[0];
                const dstR = ctx.auxOutputs[1];
                const srcL = subAuxOut[0];
                const srcR = subAuxOut[1];
                for (let i = 0; i < n; i++) {
                    dstL[offset + i] = srcL[i];
                    dstR[offset + i] = srcR[i];
                }
            }
            if (ctx.auxOutputs2 && subAuxOut2) {
                const dstL = ctx.auxOutputs2[0];
                const dstR = ctx.auxOutputs2[1];
                const srcL = subAuxOut2[0];
                const srcR = subAuxOut2[1];
                for (let i = 0; i < n; i++) {
                    dstL[offset + i] = srcL[i];
                    dstR[offset + i] = srcR[i];
                }
            }
            offset += n;
        }
    }
    processBlock(ctx) {
        if (ctx.blockSize <= 0)
            return;
        if (this.disposed) {
            Tascam244DspKernel.zeroBlockOutputs(ctx, ctx.blockSize);
            return;
        }
        const chunkLimit = this.cutecMr402System ? MAX_CUTEC_MR402_CHUNK : MAX_SCRATCH_SAMPLES;
        if (ctx.blockSize > chunkLimit) {
            this.processOversizedBlock(ctx, chunkLimit);
            return;
        }
        this.processSingleBlock(ctx);
    }
    processSingleBlock(ctx) {
        if (this.yamahaMt44System) {
            this.processYamahaMt44Block(ctx);
            return;
        }
        if (this.clarion5500System) {
            this.processClarion5500Block(ctx);
            return;
        }
        if (this.fostexX15System) {
            this.processFostexX15Block(ctx);
            return;
        }
        if (this.cutecMr402System) {
            this.processCutecMr402Block(ctx);
            return;
        }
        const count = Math.min(MAX_SCRATCH_SAMPLES, ctx.blockSize);
        const outL = ctx.outputs[0];
        const outR = ctx.outputs[1];
        this.transport.fillSnapshot(this.stepSnapScratch);
        const preSnap = this.stepSnapScratch;
        const preStopSettled = preSnap.state === 'STOP' &&
            !this.transport.isHeadingToRecord() &&
            preSnap.linearVelocityMetersPerSec === 0 &&
            preSnap.headEngagement <= 1e-6;
        const inputsSilent = this.areBlockInputsSilent(ctx.inputs, count);
        if (count > 0 &&
            preStopSettled &&
            inputsSilent &&
            this.silentStopFrames >= 512 &&
            this.areClassicControlsAndTailsSettled()) {
            Tascam244DspKernel.zeroBlockOutputs(ctx, count);
            this.lastBlockIdleFastPath = true;
            return;
        }
        this.lastBlockIdleFastPath = false;
        const tapeStages = this.tapeStages;
        const previewTapeStages = this.previewTapeStages;
        const nominalSpeed = this.hardwareConfig.tapeSpeed.nominalSpeedMetersPerSec;
        const activeSpeedRatio = this.transport.getActiveNominalSpeedMetersPerSec() / nominalSpeed;
        if (Math.abs(activeSpeedRatio - this.lastTapeSpeedRatio) > 1e-4) {
            this.lastTapeSpeedRatio = activeSpeedRatio;
            for (let t = 0; t < 4; t++) {
                tapeStages[t].setTapeSpeedRatio(activeSpeedRatio);
                previewTapeStages[t].setTapeSpeedRatio(activeSpeedRatio);
            }
        }
        const eraseLeadMeters = this.hardwareConfig.heads.eraseToRecGapMeters.value;
        const useDbx = this.dbxEnabled && this.hardwareConfig.noiseReduction.system === 'dbx-type-ii';
        const hasRearDbxSwitches = Boolean(this.hardwareConfig.controls.hasRearDbxSwitches);
        const useDbxTrack0 = useDbx && (!hasRearDbxSwitches || this.dbxTracks12Enabled);
        const useDbxTrack1 = useDbx && (!hasRearDbxSwitches || this.dbxTracks12Enabled);
        const useDbxTrack2 = useDbx && (!hasRearDbxSwitches || this.dbxTracks34Enabled);
        const useDbxTrack3 = useDbx && (!hasRearDbxSwitches || (this.dbxTracks34Enabled && !this.dbxTrack4SyncBypass));
        const useDolbyB = this.hardwareConfig.noiseReduction.system === 'dolby-b' &&
            this.hardwareConfig.noiseReduction.enabledByDefault;
        const useDolbyC = this.hardwareConfig.noiseReduction.system === 'dolby-c' &&
            !this.dolbyCServiceBypass;
        const isFostex = this.isFostex250;
        const hasAux2 = (this.hardwareConfig.controls.auxSendCount ?? 1) >= 2;
        const hasPgm4 = (this.hardwareConfig.controls.trackAssignButtonCount ?? 2) === 4;
        const dtPerSample = 1 / this.sampleRate;
        // External output scale converts internal 0.1 = 0 VU reference up to comfortable Web Audio output
        const internalToAudioScale = 2.5;
        const snap = this.stepSnapScratch;
        this.syncEffectiveRecActive(isFostex, useDolbyB);
        const isRemixMode = this.monitoring.getMode() === 'remix';
        let hasMasterOrPdcInserts = this.routingEngine.hasActiveMasterInserts();
        let useRemixMonitorShadow = !isFostex && isRemixMode && this.anyChannelMonitorActive && hasMasterOrPdcInserts;
        this.routingEngine.setRemixMonitorMasterMirrorActive(useRemixMonitorShadow);
        const useCoupler = this.headCoupler.isActive();
        const effectiveReadSpeed = useCoupler
            ? this.headCoupler.getEffectiveReadSpeedMps()
            : nominalSpeed;
        const nrOverride = useCoupler
            ? this.headCoupler.getLabNrDecodeOverride()
            : 'machine-default';
        if (nrOverride !== 'machine-default' && nrOverride !== 'bypass') {
            this.syncLabOverrideNrDecoders(nrOverride);
        }
        const headStages = this.headStages;
        const teac144RecordHeads = this.teac144RecordHeads;
        const previewTeac144RecordHeads = this.previewTeac144RecordHeads;
        const teac144PlaybackHeads = this.teac144PlaybackHeads;
        const tascam244RecordHeads = this.tascam244RecordHeads;
        const previewTascam244RecordHeads = this.previewTascam244RecordHeads;
        const tascam244PlaybackHeads = this.tascam244PlaybackHeads;
        const fostex250RecordHeads = this.fostex250RecordHeads;
        const previewFostex250RecordHeads = this.previewFostex250RecordHeads;
        const fostex250PlaybackHeads = this.fostex250PlaybackHeads;
        // Hoisted block invariants & pre-resolved routing capabilities
        const hasDefects = this.defects.length > 0;
        const useCubicInterp = this.useCubicTapeInterp;
        const writePermitted = !this.primaryWriteProtected && this.headCoupler.isCompatibleOrLabEnabled();
        const reproClipThresh = TascamPreamp_1.NOMINAL_0VU_INTERNAL * 2.0; // +6 VU analog repro overload
        const busClipThresh = TascamPreamp_1.NOMINAL_0VU_INTERNAL * 2.0;
        const printChInsertsToRec = this.routingEngine.shouldPrintChannelInsertsToRecord();
        const printReturns = this.routingEngine.shouldPrintReturnsToMixdown();
        const lineScale = this.routingEngine.getLineOutputScale();
        const hasTrackOutputs = Boolean(ctx.trackOutputs);
        const hasLineOut = Boolean(ctx.lineOut);
        const hasAuxOutputs = Boolean(ctx.auxOutputs);
        const hasAuxOutputs2 = Boolean(ctx.auxOutputs2);
        const hasAutomationLanes = this.automationEvaluator.hasActiveLanes();
        let hasMasterInsertDynAutomation = false;
        if (hasAutomationLanes && this.automationEvaluator.dynamicLaneCount > 0) {
            const dynCount = this.automationEvaluator.dynamicLaneCount;
            const dKinds = this.automationEvaluator.dynamicKinds;
            const dArg0 = this.automationEvaluator.dynamicArg0;
            for (let d = 0; d < dynCount; d++) {
                const k = dKinds[d];
                if (k === 6 || k === 7 || (k === 4 && dArg0[d] === 13)) {
                    hasMasterInsertDynAutomation = true;
                    break;
                }
            }
        }
        let hasAnySourceSends = this.routingEngine.hasAnySourceSends();
        let hasMachineAuxInsert = this.routingEngine.hasActiveMachineAuxInsert();
        let hasMachineBusLInsert = this.routingEngine.hasActiveMachineBusInsert(false);
        let hasMachineBusRInsert = this.routingEngine.hasActiveMachineBusInsert(true);
        let hasUniversalGraphWork = this.routingEngine.hasActiveUniversalGraphWork();
        let hasMainBusPdc = this.routingEngine.hasMainBusPdcDelay();
        let hasTrackRecBusFeed = this.routingEngine.hasAnyTrackRecordBusFeed();
        let hasAnyTapePlaybackInserts = this.routingEngine.hasActiveTapePlaybackInsert(0) ||
            this.routingEngine.hasActiveTapePlaybackInsert(1) ||
            this.routingEngine.hasActiveTapePlaybackInsert(2) ||
            this.routingEngine.hasActiveTapePlaybackInsert(3);
        let lastMasterChunkStart = 0;
        let lastMonMasterChunkStart = 0;
        let anyChMonSeen = this.anyChannelMonitorActive;
        let anyShadowMonSeen = useRemixMonitorShadow;
        let classicTrackExternalMask = this.computeClassicOrFostexTrackExternalRecMask(ctx.inputs, count, isFostex, hasPgm4, hasTrackRecBusFeed);
        for (let i = 0; i < count; i++) {
            // Clear only active routing accumulators before within-sample source emissions
            this.routingEngine.beginSampleFrame();
            this.transport.stepMotionSample(dtPerSample, snap);
            const wrapOutMeters = this.transport.consumeLoopWrapOutMeters();
            if (wrapOutMeters !== null) {
                const loopCfg = this.transport.getLoopConfig();
                const spanMeters = loopCfg.inMeters !== null && loopCfg.outMeters !== null
                    ? Math.max(1e-5, loopCfg.outMeters - loopCfg.inMeters)
                    : 1;
                const maxSafeXfade = Math.max(8, Math.floor(((spanMeters / effectiveReadSpeed) * this.sampleRate) / 3));
                this.loopCrossfadeTotalSamples = Math.min(Math.max(32, Math.round(this.sampleRate * 0.0025)), maxSafeXfade);
                this.loopCrossfadeRemaining = this.loopCrossfadeTotalSamples;
                this.loopCrossfadeOutExactSample = (wrapOutMeters / effectiveReadSpeed) * this.sampleRate;
            }
            const isMovingAudio = snap.state === 'PLAY' ||
                snap.state === 'RECORD' ||
                snap.state === 'STARTING' ||
                snap.state === 'SETTLING' ||
                snap.state === 'DECELERATING' ||
                snap.state === 'BRAKING';
            const isRecording = snap.state === 'RECORD';
            let anyTrackRecording = isRecording;
            if (isFostex) {
                anyTrackRecording = false;
                for (let ch = 0; ch < 4; ch++) {
                    const st = this.fostexTrackRecStates[ch];
                    const active = (snap.state === 'RECORD' && st !== 'safe') ||
                        (snap.state === 'PLAY' && st === 'record');
                    this.fostexTrackRecActive[ch] = active;
                    if (active)
                        anyTrackRecording = true;
                }
            }
            const exactSamplePos = (snap.positionMeters / effectiveReadSpeed) * this.sampleRate;
            const idx0 = Math.floor(exactSamplePos);
            const frac = exactSamplePos - idx0;
            const eraseSampleIdx = (0, TapePosition_1.metersToSampleIndex)(snap.positionMeters + eraseLeadMeters, this.sampleRate, nominalSpeed);
            // 1. Playback from Magnetic Tape -> Defects -> Crosstalk -> Head -> Tape Stage -> Optional DBX / Dolby B / Dolby C Decoder
            const headMoving = isMovingAudio && snap.headEngagement > 0.04;
            const xfadeActive = this.loopCrossfadeRemaining > 0 && headMoving && !anyTrackRecording;
            const xfadeElapsed = xfadeActive
                ? this.loopCrossfadeTotalSamples - this.loopCrossfadeRemaining
                : 0;
            const xfadeAlpha = xfadeActive
                ? 0.5 * (1 - Math.cos((Math.PI * (xfadeElapsed + 1)) / this.loopCrossfadeTotalSamples))
                : 1;
            if (this.offlineTapeReadMuted && this.offlineTapeReadGain > 0) {
                this.offlineTapeReadGain = Math.max(0, this.offlineTapeReadGain - this.offlineMuteStepPerSample);
            }
            const tapeReadEnabled = !this.offlineTapeReadMuted || this.offlineTapeReadGain > 1e-6;
            const tapeReadGain = this.offlineTapeReadMuted ? this.offlineTapeReadGain : 1.0;
            let anyRawTape = false;
            for (let ch = 0; ch < 4; ch++) {
                const trackRecActive = isFostex
                    ? this.fostexTrackRecActive[ch]
                    : isRecording && this.effectiveRecActive[ch];
                // In 2-head deck, armed recording track cannot reproduce off-tape simultaneously
                if (headMoving && !trackRecActive && tapeReadEnabled) {
                    let interp;
                    if (useCoupler) {
                        interp = this.headCoupler.readCoupledTrackSample(this.tape, ch, snap.positionMeters, useCubicInterp);
                    }
                    else {
                        const s0 = this.tape.readSample(ch, idx0);
                        const s1 = this.tape.readSample(ch, idx0 + 1);
                        if (useCubicInterp) {
                            const sm1 = this.tape.readSample(ch, Math.max(0, idx0 - 1));
                            const s2 = this.tape.readSample(ch, idx0 + 2);
                            const t2 = frac * frac;
                            const t3 = t2 * frac;
                            interp =
                                0.5 *
                                    (2 * s0 +
                                        (-sm1 + s1) * frac +
                                        (2 * sm1 - 5 * s0 + 4 * s1 - s2) * t2 +
                                        (-sm1 + 3 * s0 - 3 * s1 + s2) * t3);
                        }
                        else {
                            interp = s0 + (s1 - s0) * frac;
                        }
                    }
                    if (xfadeActive) {
                        const outExact = this.loopCrossfadeOutExactSample + xfadeElapsed;
                        let outTail;
                        if (useCoupler) {
                            const outMeters = (outExact * effectiveReadSpeed) / this.sampleRate;
                            outTail = this.headCoupler.readCoupledTrackSample(this.tape, ch, outMeters, false);
                        }
                        else {
                            const oIdx = Math.floor(outExact);
                            const oFrac = outExact - oIdx;
                            const o0 = this.tape.readSample(ch, oIdx);
                            const o1 = this.tape.readSample(ch, oIdx + 1);
                            outTail = o0 + (o1 - o0) * oFrac;
                        }
                        interp = outTail * (1 - xfadeAlpha) + interp * xfadeAlpha;
                    }
                    const couplerSpacingLoss = useCoupler ? this.headCoupler.getSpacingLossSeverity(ch) : 0;
                    const couplerAzimuthDb = useCoupler ? this.headCoupler.getAzimuthLossDb(ch) : 0;
                    if (hasDefects) {
                        const def = (0, TapeDefectProcessor_1.evaluateTapeDefectsAtPosition)(this.defects, snap.positionMeters, (ch + 1), this.defectScratch);
                        this.rawTapeBuf[ch] = interp * def.amplitudeGain + def.transientThump;
                        const totalSpacing = Math.min(1, def.spacingLossSeverity + couplerSpacingLoss);
                        const totalAzimuth = def.azimuthLossDb + couplerAzimuthDb;
                        if (teac144PlaybackHeads) {
                            teac144PlaybackHeads[ch].updateDynamicHeadGeometry(snap.headEngagement, snap.linearVelocityMetersPerSec, totalSpacing, false, totalAzimuth);
                        }
                        else if (tascam244PlaybackHeads) {
                            tascam244PlaybackHeads[ch].updateDynamicHeadGeometry(snap.headEngagement, snap.linearVelocityMetersPerSec, totalSpacing, false, totalAzimuth);
                        }
                        else if (fostex250PlaybackHeads) {
                            fostex250PlaybackHeads[ch].updateDynamicHeadGeometry(snap.headEngagement, snap.linearVelocityMetersPerSec, totalSpacing, false, totalAzimuth);
                        }
                        else if (headStages) {
                            headStages[ch].updateDynamicHeadGeometry(snap.headEngagement, snap.linearVelocityMetersPerSec, totalSpacing, false, totalAzimuth);
                        }
                    }
                    else {
                        this.rawTapeBuf[ch] = interp;
                        if (teac144PlaybackHeads) {
                            teac144PlaybackHeads[ch].updateDynamicHeadGeometry(snap.headEngagement, snap.linearVelocityMetersPerSec, couplerSpacingLoss, false, couplerAzimuthDb);
                        }
                        else if (tascam244PlaybackHeads) {
                            tascam244PlaybackHeads[ch].updateDynamicHeadGeometry(snap.headEngagement, snap.linearVelocityMetersPerSec, couplerSpacingLoss, false, couplerAzimuthDb);
                        }
                        else if (fostex250PlaybackHeads) {
                            fostex250PlaybackHeads[ch].updateDynamicHeadGeometry(snap.headEngagement, snap.linearVelocityMetersPerSec, couplerSpacingLoss, false, couplerAzimuthDb);
                        }
                        else if (headStages) {
                            headStages[ch].updateDynamicHeadGeometry(snap.headEngagement, snap.linearVelocityMetersPerSec, couplerSpacingLoss, false, couplerAzimuthDb);
                        }
                    }
                    anyRawTape = true;
                }
                else {
                    this.rawTapeBuf[ch] = 0;
                }
            }
            if (this.loopCrossfadeRemaining > 0) {
                this.loopCrossfadeRemaining =
                    headMoving && !anyTrackRecording ? this.loopCrossfadeRemaining - 1 : 0;
            }
            if (anyRawTape) {
                (0, HeadStage_1.applyTrackCrosstalk)(this.rawTapeBuf[0], this.rawTapeBuf[1], this.rawTapeBuf[2], this.rawTapeBuf[3], this.crosstalkBuf, this.crosstalkLin);
            }
            else {
                this.crosstalkBuf[0] = 0;
                this.crosstalkBuf[1] = 0;
                this.crosstalkBuf[2] = 0;
                this.crosstalkBuf[3] = 0;
            }
            for (let ch = 0; ch < 4; ch++) {
                const trackRecActive = isFostex
                    ? this.fostexTrackRecActive[ch]
                    : isRecording && this.effectiveRecActive[ch];
                if (headMoving && !trackRecActive && tapeReadEnabled) {
                    const headOut = teac144PlaybackHeads
                        ? teac144PlaybackHeads[ch].processPlaybackSample(this.crosstalkBuf[ch])
                        : tascam244PlaybackHeads
                            ? tascam244PlaybackHeads[ch].processPlaybackSample(this.crosstalkBuf[ch])
                            : fostex250PlaybackHeads
                                ? fostex250PlaybackHeads[ch].processPlaybackSample(this.crosstalkBuf[ch])
                                : headStages
                                    ? headStages[ch].processPlaybackSample(this.crosstalkBuf[ch])
                                    : this.crosstalkBuf[ch];
                    const tapeAmpOut = tapeStages[ch].processPlaybackSample(headOut, true);
                    const dbxActiveTrack = ch === 0
                        ? useDbxTrack0
                        : ch === 1
                            ? useDbxTrack1
                            : ch === 2
                                ? useDbxTrack2
                                : useDbxTrack3;
                    let decoded;
                    if (nrOverride === 'bypass') {
                        decoded = tapeAmpOut;
                    }
                    else if (nrOverride === 'dbx-type-ii') {
                        decoded = this.dbxDecoders ? this.dbxDecoders[ch].processSample(tapeAmpOut) : tapeAmpOut;
                    }
                    else if (nrOverride === 'dolby-c') {
                        decoded = this.dolbyCDecoders ? this.dolbyCDecoders[ch].processSample(tapeAmpOut) : tapeAmpOut;
                    }
                    else if (nrOverride === 'dolby-b') {
                        decoded = this.dolbyDecoders ? this.dolbyDecoders[ch].processSample(tapeAmpOut) : tapeAmpOut;
                    }
                    else {
                        decoded =
                            dbxActiveTrack && this.dbxDecoders
                                ? this.dbxDecoders[ch].processSample(tapeAmpOut)
                                : useDolbyC && this.dolbyCDecoders
                                    ? this.dolbyCDecoders[ch].processSample(tapeAmpOut)
                                    : useDolbyB && this.dolbyDecoders
                                        ? this.dolbyDecoders[ch].processSample(tapeAmpOut)
                                        : tapeAmpOut;
                    }
                    const tapeInserted = (hasAnyTapePlaybackInserts
                        ? this.routingEngine.processTapePlaybackInsert(ch, decoded)
                        : decoded) * tapeReadGain;
                    this.reproTrackBuf[ch] = tapeInserted;
                    if (hasAnySourceSends) {
                        this.routingEngine.emitIndexedSourceSignal(UniversalRoutingEngine_1.SOURCE_IDX_TAPE_BASE + ch, tapeInserted, tapeInserted, 'mono');
                    }
                }
                else {
                    this.reproTrackBuf[ch] = 0;
                }
                if (hasTrackOutputs) {
                    ctx.trackOutputs[ch][i] = this.reproTrackBuf[ch] * internalToAudioScale;
                }
            }
            // 2. Mixer Channels (inputSelect picks mic-line/line/line-b vs reproduced tape track vs off) + Universal Inserts/Sends
            let busLSum = 0;
            let busRSum = 0;
            let cleanBusLSum = 0;
            let cleanBusRSum = 0;
            let auxLSum = 0;
            let auxRSum = 0;
            let aux2LSum = 0;
            let aux2RSum = 0;
            let chMonL = 0;
            let chMonR = 0;
            let chRemixMonSubL = 0;
            let chRemixMonSubR = 0;
            let directCh0 = 0;
            let directCh1 = 0;
            let directCh2 = 0;
            let directCh3 = 0;
            let cleanDirectCh0 = 0;
            let cleanDirectCh1 = 0;
            let cleanDirectCh2 = 0;
            let cleanDirectCh3 = 0;
            if (isFostex) {
                this.fostexBusRaw.fill(0);
                this.fostexCleanBusRaw.fill(0);
            }
            else if (hasPgm4) {
                this.pgmRecTrackSum[0] = 0;
                this.pgmRecTrackSum[1] = 0;
                this.pgmRecTrackSum[2] = 0;
                this.pgmRecTrackSum[3] = 0;
                this.pgmCleanRecTrackSum[0] = 0;
                this.pgmCleanRecTrackSum[1] = 0;
                this.pgmCleanRecTrackSum[2] = 0;
                this.pgmCleanRecTrackSum[3] = 0;
            }
            else {
                this.bus2RecTrackSum[0] = 0;
                this.bus2RecTrackSum[1] = 0;
                this.bus2RecTrackSum[2] = 0;
                this.bus2RecTrackSum[3] = 0;
                this.bus2CleanRecTrackSum[0] = 0;
                this.bus2CleanRecTrackSum[1] = 0;
                this.bus2CleanRecTrackSum[2] = 0;
                this.bus2CleanRecTrackSum[3] = 0;
            }
            if ((i & 15) === 0 && hasAutomationLanes) {
                if (hasMasterInsertDynAutomation && i > lastMasterChunkStart) {
                    this.routingEngine.processMasterChainBlock(this.masterChainBufL, this.masterChainBufR, i - lastMasterChunkStart, lastMasterChunkStart);
                    if (useRemixMonitorShadow && i > lastMonMasterChunkStart) {
                        this.routingEngine.processMonitorMasterChainBlock(this.monMasterChainBufL, this.monMasterChainBufR, i - lastMonMasterChunkStart, lastMonMasterChunkStart);
                        lastMonMasterChunkStart = i;
                    }
                    lastMasterChunkStart = i;
                }
                this.automationEvaluator.evaluateAtPosition(snap.positionMeters);
                const mask = this.automationEvaluator.activeMask;
                const vals = this.automationEvaluator.values;
                let muteDirty = false;
                for (let ch = 0; ch < this.channelCount; ch++) {
                    const base = ch * 8;
                    if (mask[base] ||
                        mask[base + 1] ||
                        mask[base + 3] ||
                        mask[base + 4] ||
                        mask[base + 5] ||
                        mask[base + 6] ||
                        mask[base + 7]) {
                        this.channels[ch].setAutomationScalars(mask[base] ? vals[base] : undefined, mask[base + 1] ? vals[base + 1] : undefined, mask[base + 3] ? vals[base + 3] : undefined, mask[base + 4] ? vals[base + 4] : undefined, mask[base + 5] ? vals[base + 5] : undefined, mask[base + 6] ? vals[base + 6] : undefined, mask[base + 7] ? vals[base + 7] : undefined);
                    }
                    if (mask[base + 2]) {
                        const nextMute = vals[base + 2] >= 0.5;
                        if (this.channelMuteFlag[ch] !== nextMute) {
                            this.channelMuteFlag[ch] = nextMute;
                            muteDirty = true;
                        }
                    }
                }
                if (muteDirty) {
                    this.refreshChannelMuteTargets(false);
                }
                if (mask[96]) {
                    this.master.setMasterFader(vals[96], false);
                }
                if (mask[97]) {
                    this.aux.setAuxReturnGain(vals[97], false);
                    this.aux2.setAuxReturnGain(vals[97], false);
                }
                const dynCount = this.automationEvaluator.dynamicLaneCount;
                if (dynCount > 0) {
                    const dKinds = this.automationEvaluator.dynamicKinds;
                    const dActive = this.automationEvaluator.dynamicActiveMask;
                    const dVals = this.automationEvaluator.dynamicValues;
                    const dArg0 = this.automationEvaluator.dynamicArg0;
                    const dArg1 = this.automationEvaluator.dynamicArg1;
                    let dynMuteDirty = false;
                    let dynRecRoutingDirty = false;
                    for (let d = 0; d < dynCount; d++) {
                        if (!dActive[d])
                            continue;
                        const kind = dKinds[d];
                        const v = dVals[d];
                        if (kind === 1) {
                            const ch = dArg0[d];
                            const code = dArg1[d];
                            if (ch < 0 || ch >= this.channelCount)
                                continue;
                            if (code === 1) {
                                const nextSolo = v >= 0.5;
                                if (this.channelSoloFlag[ch] !== nextSolo) {
                                    this.channelSoloFlag[ch] = nextSolo;
                                    dynMuteDirty = true;
                                }
                            }
                            else if (code >= 2 && code <= 10) {
                                this.channels[ch].setAutomationExtendedScalar(code, v);
                            }
                            else if (code === 11 && ch < 4) {
                                if (Math.abs(v - this.channelStates[ch].tapeCueGain) > 1e-5) {
                                    this.channelStates[ch].tapeCueGain = v;
                                    this.tapeCue.setTrackCue(ch, v, this.channelStates[ch].tapeCuePan, false);
                                }
                            }
                            else if (code === 12 && ch < 4) {
                                if (Math.abs(v - this.channelStates[ch].tapeCuePan) > 1e-5) {
                                    this.channelStates[ch].tapeCuePan = v;
                                    this.tapeCue.setTrackCue(ch, this.channelStates[ch].tapeCueGain, v, false);
                                }
                            }
                            else if (code === 13 && isFostex && ch < 4) {
                                this.fostexMonmixTarget[ch] = Math.max(0, Math.min(1, v));
                            }
                            else if (code === 14) {
                                const clampedMon = Math.max(0, Math.min(1, v));
                                if (Math.abs(clampedMon - this.chMonTargetLevel[ch]) > 1e-5) {
                                    this.chMonTargetLevel[ch] = clampedMon;
                                    if (clampedMon > 0.005) {
                                        this.chMonEnabled[ch] = true;
                                        this.anyChannelMonitorActive = true;
                                    }
                                }
                            }
                            else if (code === 15 && isFostex && ch < 4) {
                                const grpCode = v >= 1.5 ? 2 : v >= 0.5 ? 1 : 0;
                                if (this.fostexBusGroup[ch] !== grpCode) {
                                    this.fostexBusGroup[ch] = grpCode;
                                    this.chPgmAssignMask[ch] = grpCode === 1 ? 3 : grpCode === 2 ? 12 : 0;
                                    this.channelStates[ch].busAssignGroup =
                                        grpCode === 2 ? '3-4' : grpCode === 1 ? '1-2' : 'off';
                                    dynRecRoutingDirty = true;
                                }
                            }
                            else if (code === 16) {
                                const nextBusL = v >= 1.5 ? 3 : v >= 0.5 ? 1 : 'off';
                                let m = this.chPgmAssignMask[ch] & ~5;
                                if (nextBusL === 3)
                                    m |= 4;
                                else if (nextBusL === 1)
                                    m |= 1;
                                this.chPgmAssignMask[ch] = m;
                                if (this.channelStates[ch].busLAssign !== nextBusL) {
                                    this.channelStates[ch].busLAssign = nextBusL;
                                    dynRecRoutingDirty = true;
                                }
                            }
                            else if (code === 17) {
                                const nextBusR = v >= 1.5 ? 4 : v >= 0.5 ? 2 : 'off';
                                let m = this.chPgmAssignMask[ch] & ~10;
                                if (nextBusR === 4)
                                    m |= 8;
                                else if (nextBusR === 2)
                                    m |= 2;
                                this.chPgmAssignMask[ch] = m;
                                if (this.channelStates[ch].busRAssign !== nextBusR) {
                                    this.channelStates[ch].busRAssign = nextBusR;
                                    dynRecRoutingDirty = true;
                                }
                            }
                            else if (code >= 18 && code <= 21) {
                                const pgmIdx = code - 18;
                                const bit = 1 << pgmIdx;
                                const active = v >= 0.5;
                                if (active)
                                    this.chPgmAssignMask[ch] |= bit;
                                else
                                    this.chPgmAssignMask[ch] &= ~bit;
                                const pgmArr = this.channelStates[ch].pgmAssign;
                                if (Array.isArray(pgmArr) && pgmArr.length > pgmIdx && pgmArr[pgmIdx] !== active) {
                                    pgmArr[pgmIdx] = active;
                                    dynRecRoutingDirty = true;
                                }
                            }
                            else if (code === 23 || code === 24) {
                                this.routingEngine.applyAutomatedChannelFxSend(ch + 1, code === 23 ? 1 : 2, v);
                            }
                        }
                        else if (kind === 4) {
                            const code = dArg0[d];
                            if (code === 1 && isFostex) {
                                this.fostexAuxInLevels[0] = Math.max(0, Math.min(1, v));
                            }
                            else if (code === 2 && isFostex) {
                                this.fostexAuxInLevels[1] = Math.max(0, Math.min(1, v));
                            }
                            else if (code === 12) {
                                this.monitoring.setPhonesLevel(v, false);
                            }
                        }
                    }
                    if (dynMuteDirty) {
                        this.refreshChannelMuteTargets(false);
                    }
                    if (dynRecRoutingDirty) {
                        this.refreshArmedLookup();
                        this.syncEffectiveRecActive(isFostex, useDolbyB);
                    }
                    this.applyDynamicAutomationToRoutingAndMaster(this.automationEvaluator, false);
                    hasAnySourceSends = this.routingEngine.hasAnySourceSends();
                    hasMachineAuxInsert = this.routingEngine.hasActiveMachineAuxInsert();
                    hasMachineBusLInsert = this.routingEngine.hasActiveMachineBusInsert(false);
                    hasMachineBusRInsert = this.routingEngine.hasActiveMachineBusInsert(true);
                    hasUniversalGraphWork = this.routingEngine.hasActiveUniversalGraphWork();
                    hasMainBusPdc = this.routingEngine.hasMainBusPdcDelay();
                    hasTrackRecBusFeed = this.routingEngine.hasAnyTrackRecordBusFeed();
                    hasAnyTapePlaybackInserts =
                        this.routingEngine.hasActiveTapePlaybackInsert(0) ||
                            this.routingEngine.hasActiveTapePlaybackInsert(1) ||
                            this.routingEngine.hasActiveTapePlaybackInsert(2) ||
                            this.routingEngine.hasActiveTapePlaybackInsert(3);
                    hasMasterOrPdcInserts = this.routingEngine.hasActiveMasterInserts();
                    const nextShadow = !isFostex && isRemixMode && this.anyChannelMonitorActive && hasMasterOrPdcInserts;
                    if (this.anyChannelMonitorActive && !anyChMonSeen) {
                        if (i > 0) {
                            this.monRemixExtraBufL.fill(0, 0, i);
                            this.monRemixExtraBufR.fill(0, 0, i);
                        }
                        anyChMonSeen = true;
                    }
                    if (nextShadow !== useRemixMonitorShadow) {
                        if (useRemixMonitorShadow && i > lastMonMasterChunkStart) {
                            this.routingEngine.processMonitorMasterChainBlock(this.monMasterChainBufL, this.monMasterChainBufR, i - lastMonMasterChunkStart, lastMonMasterChunkStart);
                        }
                        this.routingEngine.setRemixMonitorMasterMirrorActive(nextShadow);
                        if (nextShadow && !anyShadowMonSeen) {
                            if (i > 0) {
                                this.monShadowSampleFlagBuf.fill(0, 0, i);
                                this.monChDirectBufL.fill(0, 0, i);
                                this.monChDirectBufR.fill(0, 0, i);
                            }
                            anyShadowMonSeen = true;
                        }
                        lastMonMasterChunkStart = i;
                        useRemixMonitorShadow = nextShadow;
                    }
                    classicTrackExternalMask = this.computeClassicOrFostexTrackExternalRecMask(ctx.inputs, count, isFostex, hasPgm4, hasTrackRecBusFeed);
                }
            }
            for (let ch = 0; ch < this.channelCount; ch++) {
                const mode = this.channelStates[ch].inputSelect;
                const rawAdc = ctx.inputs[ch]?.[i] ?? 0;
                const absAdc = rawAdc < 0 ? -rawAdc : rawAdc;
                if (absAdc >= 0.9995) {
                    this.adcConsecutiveRailSamples[ch]++;
                }
                else {
                    this.adcConsecutiveRailSamples[ch] = 0;
                }
                const adcClipped = absAdc >= 1.0001 || this.adcConsecutiveRailSamples[ch] >= 2;
                const extInput = rawAdc * TascamPreamp_1.NOMINAL_0VU_INTERNAL;
                const isExt = (0, Machine_1.isExternalChannelInput)(mode);
                const rawIn = isExt
                    ? extInput
                    : mode === 'tape' && ch < 4
                        ? this.reproTrackBuf[ch]
                        : 0;
                if (isExt && hasAnySourceSends) {
                    this.routingEngine.emitIndexedSourceSignal(UniversalRoutingEngine_1.SOURCE_IDX_IN_BASE + ch, rawIn, rawIn, 'mono');
                }
                const chOut = this.channels[ch].processSample(rawIn, this.routingEngine, ch + 1);
                if (isExt) {
                    // Etapa A (INPUT LEVEL): post-asignación física + post-preamp/Trim/Line-B, pre-EQ/fader/grabación
                    const preampedSample = chOut.preFaderPreInsert;
                    this.inputMeterSampleBuf[ch] = preampedSample;
                    this.inputMeterClipBuf[ch] =
                        adcClipped ||
                            this.channels[ch].preamp.isOverloadLedLit() ||
                            Math.abs(preampedSample) >= ChannelMeter_1.METER_CALIBRATION.digital0DbfsInternal;
                }
                else if (this.chMonEnabled[ch] && this.chMonSource[ch] === 'input') {
                    this.inputMeterSampleBuf[ch] = extInput;
                    this.inputMeterClipBuf[ch] = adcClipped;
                }
                else {
                    this.inputMeterSampleBuf[ch] = 0;
                    this.inputMeterClipBuf[ch] = false;
                }
                const targetActiveGain = this.channelActiveGainTarget[ch];
                if (this.channelActiveGainSmoothed[ch] !== targetActiveGain) {
                    const diff = targetActiveGain - this.channelActiveGainSmoothed[ch];
                    if (Math.abs(diff) < 1e-13) {
                        this.channelActiveGainSmoothed[ch] = targetActiveGain;
                    }
                    else {
                        this.channelActiveGainSmoothed[ch] += diff * this.smooth15Coeff;
                    }
                }
                const chActiveGain = this.channelActiveGainSmoothed[ch];
                const oddBusSample = chOut.busL * chActiveGain;
                const evenBusSample = chOut.busR * chActiveGain;
                if (isFostex) {
                    if (mode !== 'off') {
                        const grp = this.fostexBusGroup[ch];
                        if (grp === 1) {
                            this.fostexBusRaw[0] += oddBusSample;
                            this.fostexBusRaw[1] += evenBusSample;
                            busLSum += oddBusSample;
                            busRSum += evenBusSample;
                            if (!printChInsertsToRec) {
                                const cleanOdd = chOut.cleanBusL * chActiveGain;
                                const cleanEven = chOut.cleanBusR * chActiveGain;
                                this.fostexCleanBusRaw[0] += cleanOdd;
                                this.fostexCleanBusRaw[1] += cleanEven;
                                cleanBusLSum += cleanOdd;
                                cleanBusRSum += cleanEven;
                            }
                        }
                        else if (grp === 2) {
                            this.fostexBusRaw[2] += oddBusSample;
                            this.fostexBusRaw[3] += evenBusSample;
                            if (!printChInsertsToRec) {
                                const cleanOdd = chOut.cleanBusL * chActiveGain;
                                const cleanEven = chOut.cleanBusR * chActiveGain;
                                this.fostexCleanBusRaw[2] += cleanOdd;
                                this.fostexCleanBusRaw[3] += cleanEven;
                            }
                        }
                    }
                }
                else {
                    busLSum += oddBusSample;
                    busRSum += evenBusSample;
                    if (!printChInsertsToRec) {
                        cleanBusLSum += chOut.cleanBusL * chActiveGain;
                        cleanBusRSum += chOut.cleanBusR * chActiveGain;
                    }
                    if (hasPgm4 && mode !== 'off' && this.channelStates[ch].recArmed !== false) {
                        const pgmMask = this.chPgmAssignMask[ch];
                        if (pgmMask !== 0) {
                            if (pgmMask & 1)
                                this.pgmRecTrackSum[0] += oddBusSample;
                            if (pgmMask & 2)
                                this.pgmRecTrackSum[1] += evenBusSample;
                            if (pgmMask & 4)
                                this.pgmRecTrackSum[2] += oddBusSample;
                            if (pgmMask & 8)
                                this.pgmRecTrackSum[3] += evenBusSample;
                            if (!printChInsertsToRec) {
                                const cleanOdd = chOut.cleanBusL * chActiveGain;
                                const cleanEven = chOut.cleanBusR * chActiveGain;
                                if (pgmMask & 1)
                                    this.pgmCleanRecTrackSum[0] += cleanOdd;
                                if (pgmMask & 2)
                                    this.pgmCleanRecTrackSum[1] += cleanEven;
                                if (pgmMask & 4)
                                    this.pgmCleanRecTrackSum[2] += cleanOdd;
                                if (pgmMask & 8)
                                    this.pgmCleanRecTrackSum[3] += cleanEven;
                            }
                        }
                    }
                    else if (!hasPgm4 && mode !== 'off' && this.channelStates[ch].recArmed !== false) {
                        const st = this.channelStates[ch];
                        if (st.busLAssign === 1)
                            this.bus2RecTrackSum[0] += oddBusSample;
                        else if (st.busLAssign === 3)
                            this.bus2RecTrackSum[2] += oddBusSample;
                        if (st.busRAssign === 2)
                            this.bus2RecTrackSum[1] += evenBusSample;
                        else if (st.busRAssign === 4)
                            this.bus2RecTrackSum[3] += evenBusSample;
                        if (!printChInsertsToRec) {
                            const cleanOdd = chOut.cleanBusL * chActiveGain;
                            const cleanEven = chOut.cleanBusR * chActiveGain;
                            if (st.busLAssign === 1)
                                this.bus2CleanRecTrackSum[0] += cleanOdd;
                            else if (st.busLAssign === 3)
                                this.bus2CleanRecTrackSum[2] += cleanOdd;
                            if (st.busRAssign === 2)
                                this.bus2CleanRecTrackSum[1] += cleanEven;
                            else if (st.busRAssign === 4)
                                this.bus2CleanRecTrackSum[3] += cleanEven;
                        }
                    }
                }
                auxLSum += chOut.auxL * chActiveGain;
                auxRSum += chOut.auxR * chActiveGain;
                if (hasAux2) {
                    aux2LSum += chOut.aux2L * chActiveGain;
                    aux2RSum += chOut.aux2R * chActiveGain;
                }
                if (!isFostex && this.anyChannelMonitorActive) {
                    const targetLvl = this.chMonEnabled[ch] ? this.chMonTargetLevel[ch] : 0;
                    if (this.chMonSmoothedLevel[ch] !== targetLvl) {
                        const diff = targetLvl - this.chMonSmoothedLevel[ch];
                        if (Math.abs(diff) < 1e-13) {
                            this.chMonSmoothedLevel[ch] = targetLvl;
                        }
                        else {
                            this.chMonSmoothedLevel[ch] += diff * this.smooth15Coeff;
                        }
                        this.chMonCachedGain[ch] =
                            this.chMonSmoothedLevel[ch] <= 0.005
                                ? 0
                                : Math.pow(this.chMonSmoothedLevel[ch] / 0.7, 1.5);
                    }
                    const srcKind = this.chMonSource[ch];
                    if (this.chMonEnabled[ch] && isRemixMode && isExt) {
                        chRemixMonSubL += oddBusSample;
                        chRemixMonSubR += evenBusSample;
                    }
                    const monGain = this.chMonCachedGain[ch];
                    if (monGain > 0) {
                        const monSig = srcKind === 'input'
                            ? extInput
                            : isExt
                                ? chOut.postEqSample
                                : 0;
                        const contrib = monSig * monGain * Math.SQRT1_2 * chActiveGain;
                        chMonL += contrib;
                        chMonR += contrib;
                    }
                }
                if (mode !== 'off' && hasAnySourceSends) {
                    this.routingEngine.emitIndexedSourceSignal(UniversalRoutingEngine_1.SOURCE_IDX_CH_BASE + ch, chOut.postEqFaderSample * chActiveGain, chOut.postEqFaderSample * chActiveGain, 'mono', chOut.postEqSample * chActiveGain, chOut.preFaderPreInsert * chActiveGain, chOut.postFaderPreInsert * chActiveGain, chOut.postFx1Sample * chActiveGain, chOut.postFx1PostFader * chActiveGain);
                }
                if (ch < 4) {
                    const directSample = this.channelMuteFlag[ch] ? 0 : chOut.directToTrack;
                    const cleanDirectSample = this.channelMuteFlag[ch] ? 0 : chOut.cleanDirectToTrack;
                    if (ch === 0) {
                        directCh0 = directSample;
                        cleanDirectCh0 = cleanDirectSample;
                    }
                    else if (ch === 1) {
                        directCh1 = directSample;
                        cleanDirectCh1 = cleanDirectSample;
                    }
                    else if (ch === 2) {
                        directCh2 = directSample;
                        cleanDirectCh2 = cleanDirectSample;
                    }
                    else {
                        directCh3 = directSample;
                        cleanDirectCh3 = cleanDirectSample;
                    }
                }
            }
            // 3. Machine Buses + AUX Send/Return -> Universal Routing Graph
            let auxInExtL = 0;
            let auxInExtR = 0;
            if (isFostex) {
                for (let a = 0; a < 2; a++) {
                    const targetA = this.fostexAuxInLevels[a];
                    if (this.fostexAuxInSmoothed[a] !== targetA) {
                        const diff = targetA - this.fostexAuxInSmoothed[a];
                        if (Math.abs(diff) < 1e-13) {
                            this.fostexAuxInSmoothed[a] = targetA;
                        }
                        else {
                            this.fostexAuxInSmoothed[a] += diff * this.smooth15Coeff;
                        }
                        this.fostexAuxInCachedGain[a] =
                            this.fostexAuxInSmoothed[a] <= 0.002
                                ? 0
                                : Math.pow(this.fostexAuxInSmoothed[a] / 0.7, 1.5);
                    }
                }
                const a1L = (ctx.inputs[4]?.[i] ?? 0) * TascamPreamp_1.NOMINAL_0VU_INTERNAL * this.fostexAuxInCachedGain[0];
                const a1R = (ctx.inputs[5]?.[i] ?? 0) * TascamPreamp_1.NOMINAL_0VU_INTERNAL * this.fostexAuxInCachedGain[0];
                const a2L = (ctx.inputs[6]?.[i] ?? 0) * TascamPreamp_1.NOMINAL_0VU_INTERNAL * this.fostexAuxInCachedGain[1];
                const a2R = (ctx.inputs[7]?.[i] ?? 0) * TascamPreamp_1.NOMINAL_0VU_INTERNAL * this.fostexAuxInCachedGain[1];
                auxInExtL = a1L + a2L;
                auxInExtR = a1R + a2R;
            }
            let auxBusPostL = auxLSum;
            let auxBusPostR = auxRSum;
            if (hasMachineAuxInsert) {
                this.routingEngine.processMachineAuxInsert(auxLSum, auxRSum, this.masterInsertScratch);
                auxBusPostL = this.masterInsertScratch.left;
                auxBusPostR = this.masterInsertScratch.right;
            }
            const auxRes = isFostex
                ? this.aux.processSample(auxBusPostL, auxBusPostR, auxInExtL, auxInExtR)
                : this.aux.processSample(auxBusPostL, auxBusPostR);
            const aux2Res = !isFostex && hasAux2 ? this.aux2.processSample(aux2LSum, aux2RSum) : null;
            if (isFostex) {
                // Fostex 250: AUX IN 1 & 2 scaled by common RCV 1-2 return to Buses 1 & 2
                const rcvScale = auxInExtL !== 0 || auxInExtR !== 0
                    ? this.aux.getAuxReturnGain() <= 0.002
                        ? 0
                        : 1
                    : 1;
                const rcvBus1 = (this.aux.isLoopbackEnabled() ? auxRes.auxReturnL * this.fostexAuxInCachedGain[0] : auxRes.auxReturnL) * rcvScale;
                const rcvBus2 = (this.aux.isLoopbackEnabled() ? auxRes.auxReturnR * this.fostexAuxInCachedGain[0] : auxRes.auxReturnR) * rcvScale;
                this.fostexBusRaw[0] += rcvBus1;
                this.fostexBusRaw[1] += rcvBus2;
                busLSum += rcvBus1;
                busRSum += rcvBus2;
                if (!printChInsertsToRec) {
                    this.fostexCleanBusRaw[0] += rcvBus1;
                    this.fostexCleanBusRaw[1] += rcvBus2;
                    cleanBusLSum += rcvBus1;
                    cleanBusRSum += rcvBus2;
                }
            }
            const limitedBuses = this.buses.sumAndLimit(busLSum, busRSum);
            const busLInserted = hasMachineBusLInsert
                ? this.routingEngine.processMachineBusInsert(false, limitedBuses.left)
                : limitedBuses.left;
            const busRInserted = hasMachineBusRInsert
                ? this.routingEngine.processMachineBusInsert(true, limitedBuses.right)
                : limitedBuses.right;
            if (isFostex) {
                this.fostexBusPost[0] = busLInserted;
                this.fostexBusPost[1] = busRInserted;
                const raw2 = this.buses.shapeSumSample(this.fostexBusRaw[2]);
                const raw3 = this.buses.shapeSumSample(this.fostexBusRaw[3]);
                this.fostexBusPost[2] = hasMachineBusLInsert
                    ? this.routingEngine.processMachineBusInsert(false, raw2)
                    : raw2;
                this.fostexBusPost[3] = hasMachineBusRInsert
                    ? this.routingEngine.processMachineBusInsert(true, raw3)
                    : raw3;
                if (!printChInsertsToRec) {
                    const clean0 = this.buses.shapeSumSample(this.fostexCleanBusRaw[0]);
                    const clean1 = this.buses.shapeSumSample(this.fostexCleanBusRaw[1]);
                    const clean2 = this.buses.shapeSumSample(this.fostexCleanBusRaw[2]);
                    const clean3 = this.buses.shapeSumSample(this.fostexCleanBusRaw[3]);
                    this.fostexCleanBusPost[0] = hasMachineBusLInsert
                        ? this.routingEngine.processMachineBusInsert(false, clean0)
                        : clean0;
                    this.fostexCleanBusPost[1] = hasMachineBusRInsert
                        ? this.routingEngine.processMachineBusInsert(true, clean1)
                        : clean1;
                    this.fostexCleanBusPost[2] = hasMachineBusLInsert
                        ? this.routingEngine.processMachineBusInsert(false, clean2)
                        : clean2;
                    this.fostexCleanBusPost[3] = hasMachineBusRInsert
                        ? this.routingEngine.processMachineBusInsert(true, clean3)
                        : clean3;
                }
            }
            if (hasAnySourceSends) {
                this.routingEngine.emitIndexedSourceSignal(UniversalRoutingEngine_1.SOURCE_IDX_BUS_L, busLInserted, busLInserted, 'mono');
                this.routingEngine.emitIndexedSourceSignal(UniversalRoutingEngine_1.SOURCE_IDX_BUS_R, busRInserted, busRInserted, 'mono');
                this.routingEngine.emitIndexedSourceSignal(UniversalRoutingEngine_1.SOURCE_IDX_AUX_1, auxLSum, auxRSum, 'stereo');
                if (hasAux2) {
                    this.routingEngine.emitIndexedSourceSignal(UniversalRoutingEngine_1.SOURCE_IDX_AUX_2, aux2LSum, aux2RSum, 'stereo');
                }
            }
            let univSubL = 0;
            let univSubR = 0;
            let univRetL = 0;
            let univRetR = 0;
            if (hasUniversalGraphWork) {
                const univBusOut = this.routingEngine.processUniversalBusesAndReturnsSample();
                univSubL = univBusOut.subgroupMasterL;
                univSubR = univBusOut.subgroupMasterR;
                univRetL = univBusOut.auxReturnL;
                univRetR = univBusOut.auxReturnR;
            }
            // Phase-align direct main bus pair with parallel compensated Subgroup & FX Return branches
            let compMainL = busLInserted;
            let compMainR = busRInserted;
            if (hasMainBusPdc) {
                this.routingEngine.compensateMainBusPair(busLInserted, busRInserted, this.mainPdcScratch);
                compMainL = this.mainPdcScratch.left;
                compMainR = this.mainPdcScratch.right;
            }
            const preMasterL = compMainL + univSubL + (printReturns ? univRetL : 0);
            const preMasterR = compMainR + univSubR + (printReturns ? univRetR : 0);
            const masterOut = this.master.processSample(preMasterL, preMasterR);
            // Buffer post-master-fader signal for block-level Master Insert Chain processing
            this.masterChainBufL[i] = masterOut.masterL;
            this.masterChainBufR[i] = masterOut.masterR;
            if (useRemixMonitorShadow) {
                const monShapedL = this.buses.shapeSumSample(busLSum - chRemixMonSubL);
                const monShapedR = this.buses.shapeSumSample(busRSum - chRemixMonSubR);
                const monBusL = hasMachineBusLInsert
                    ? this.routingEngine.processMonitorMachineBusInsert(false, monShapedL)
                    : monShapedL;
                const monBusR = hasMachineBusRInsert
                    ? this.routingEngine.processMonitorMachineBusInsert(true, monShapedR)
                    : monShapedR;
                let compMonMainL = monBusL;
                let compMonMainR = monBusR;
                if (hasMainBusPdc) {
                    this.routingEngine.compensateMonitorMainBusPair(monBusL, monBusR, this.mainPdcScratch);
                    compMonMainL = this.mainPdcScratch.left;
                    compMonMainR = this.mainPdcScratch.right;
                }
                const monPreMasterL = compMonMainL + univSubL + (printReturns ? univRetL : 0);
                const monPreMasterR = compMonMainR + univSubR + (printReturns ? univRetR : 0);
                this.monMasterChainBufL[i] = monPreMasterL * masterOut.masterGain;
                this.monMasterChainBufR[i] = monPreMasterR * masterOut.masterGain;
            }
            // On Fostex 250, RCV 1-2 is already applied onto Buses 1 & 2 above (not added twice post-master)
            const auxToRemixL = !isFostex && printReturns
                ? auxRes.auxReturnL + (aux2Res ? aux2Res.auxReturnL : 0)
                : 0;
            const auxToRemixR = !isFostex && printReturns
                ? auxRes.auxReturnR + (aux2Res ? aux2Res.auxReturnR : 0)
                : 0;
            this.auxToRemixBufL[i] = auxToRemixL;
            this.auxToRemixBufR[i] = auxToRemixR;
            const busOverloadL = this.buses.isLeftOverloaded();
            const busOverloadR = this.buses.isRightOverloaded();
            this.busOverloadLBuf[i] = busOverloadL ? 1 : 0;
            this.busOverloadRBuf[i] = busOverloadR ? 1 : 0;
            const preFaderMasterL = preMasterL + auxToRemixL;
            const preFaderMasterR = preMasterR + auxToRemixR;
            if (hasAuxOutputs) {
                ctx.auxOutputs[0][i] = auxRes.auxOutL * internalToAudioScale;
                ctx.auxOutputs[1][i] = auxRes.auxOutR * internalToAudioScale;
            }
            if (hasAuxOutputs2 && aux2Res) {
                ctx.auxOutputs2[0][i] = aux2Res.auxOutL * internalToAudioScale;
                ctx.auxOutputs2[1][i] = aux2Res.auxOutR * internalToAudioScale;
            }
            if (isFostex) {
                this.busMeterAccumulators[2].processSample(this.fostexBusPost[2], Math.abs(this.fostexBusPost[2]) >= busClipThresh);
                this.busMeterAccumulators[3].processSample(this.fostexBusPost[3], Math.abs(this.fostexBusPost[3]) >= busClipThresh);
            }
            // Compute Fostex 250 per-track RECORD IN feed before MONMIX & tape write
            const headingToRec = this.transport.isHeadingToRecord();
            if (isFostex) {
                const directArr0 = printChInsertsToRec ? directCh0 : cleanDirectCh0;
                const directArr1 = printChInsertsToRec ? directCh1 : cleanDirectCh1;
                const directArr2 = printChInsertsToRec ? directCh2 : cleanDirectCh2;
                const directArr3 = printChInsertsToRec ? directCh3 : cleanDirectCh3;
                for (let ch = 0; ch < 4; ch++) {
                    const trackRecFeed = hasTrackRecBusFeed
                        ? this.routingEngine.getTrackRecordBusContribution(ch + 1)
                        : 0;
                    const chSt = this.channelStates[ch];
                    if (chSt.directOutToRecordIn) {
                        // Prevent closed-loop self-feedback if channel input is set to TAPE
                        const directVal = chSt.inputSelect === 'tape'
                            ? 0
                            : ch === 0
                                ? directArr0
                                : ch === 1
                                    ? directArr1
                                    : ch === 2
                                        ? directArr2
                                        : directArr3;
                        this.fostexTrackRecFeed[ch] = trackRecFeed + directVal;
                    }
                    else {
                        const busVal = printChInsertsToRec
                            ? this.fostexBusPost[ch]
                            : this.fostexCleanBusPost[ch];
                        this.fostexTrackRecFeed[ch] = trackRecFeed + busVal;
                    }
                }
            }
            // 4. Monitoring Selection
            if (isFostex) {
                // Keep Phones gain smoother stepped
                this.monitoring.selectMonitorOutputValues(0, 0, 0, 0, 0, 0);
                const phonesGain = this.monitoring.getLastPhonesGain();
                if (this.fostexPhonesSource === 'off') {
                    outL[i] = 0;
                    outR[i] = 0;
                }
                else if (this.fostexPhonesSource === 'monmix') {
                    let monmixSum = 0;
                    const isStaticOrPreRec = snap.state === 'STOP' ||
                        snap.state === 'RECORD_READY' ||
                        snap.state === 'RECORD_PAUSE' ||
                        headingToRec;
                    for (let ch = 0; ch < 4; ch++) {
                        const targetMm = this.fostexMonmixTarget[ch];
                        if (this.fostexMonmixSmoothed[ch] !== targetMm) {
                            const diff = targetMm - this.fostexMonmixSmoothed[ch];
                            if (Math.abs(diff) < 1e-13) {
                                this.fostexMonmixSmoothed[ch] = targetMm;
                            }
                            else {
                                this.fostexMonmixSmoothed[ch] += diff * this.smooth15Coeff;
                            }
                            this.fostexMonmixCachedGain[ch] =
                                this.fostexMonmixSmoothed[ch] <= 0.005
                                    ? 0
                                    : Math.pow(this.fostexMonmixSmoothed[ch] / 0.7, 1.5);
                        }
                        const mmGain = this.fostexMonmixCachedGain[ch];
                        if (mmGain > 0) {
                            const monitorInputSrc = this.fostexTrackRecActive[ch] ||
                                (isStaticOrPreRec && this.fostexTrackRecStates[ch] !== 'safe');
                            const monSrcSig = monitorInputSrc
                                ? this.fostexTrackRecFeed[ch]
                                : this.reproTrackBuf[ch];
                            monmixSum += monSrcSig * mmGain;
                        }
                    }
                    const phonesSample = monmixSum * phonesGain * internalToAudioScale;
                    outL[i] = phonesSample;
                    outR[i] = phonesSample;
                }
                else {
                    const busIdx = this.fostexPhonesSource === 'bus-1'
                        ? 0
                        : this.fostexPhonesSource === 'bus-2'
                            ? 1
                            : this.fostexPhonesSource === 'bus-3'
                                ? 2
                                : 3;
                    const busPhonesSample = this.fostexBusPost[busIdx] * phonesGain * internalToAudioScale;
                    outL[i] = busPhonesSample;
                    outR[i] = busPhonesSample;
                }
            }
            else {
                const cueOut = this.tapeCue.processTracks(this.reproTrackBuf[0], this.reproTrackBuf[1], this.reproTrackBuf[2], this.reproTrackBuf[3]);
                const mon = this.monitoring.selectMonitorOutputValues(0, 0, cueOut.cueL, cueOut.cueR, auxRes.auxOutL + auxRes.auxReturnL + (aux2Res ? aux2Res.auxOutL + aux2Res.auxReturnL : 0) + univRetL, auxRes.auxOutR + auxRes.auxReturnR + (aux2Res ? aux2Res.auxOutR + aux2Res.auxReturnR : 0) + univRetR);
                if (isRemixMode) {
                    const monPhonesGain = this.monitoring.getLastPhonesGain();
                    this.monPhonesGainBuf[i] = monPhonesGain;
                    if (useRemixMonitorShadow) {
                        this.monShadowSampleFlagBuf[i] = 1;
                        this.monChDirectBufL[i] = chMonL;
                        this.monChDirectBufR[i] = chMonR;
                    }
                    else {
                        if (anyShadowMonSeen) {
                            this.monShadowSampleFlagBuf[i] = 0;
                        }
                        if (this.anyChannelMonitorActive) {
                            const remixDedupScale = masterOut.masterGain * lineScale * monPhonesGain;
                            this.monRemixExtraBufL[i] =
                                chMonL - (chRemixMonSubL !== 0 ? chRemixMonSubL * remixDedupScale : 0);
                            this.monRemixExtraBufR[i] =
                                chMonR - (chRemixMonSubR !== 0 ? chRemixMonSubR * remixDedupScale : 0);
                        }
                        else if (anyChMonSeen) {
                            this.monRemixExtraBufL[i] = 0;
                            this.monRemixExtraBufR[i] = 0;
                        }
                    }
                }
                else if (this.anyChannelMonitorActive) {
                    outL[i] = (mon.outL + chMonL) * internalToAudioScale;
                    outR[i] = (mon.outR + chMonR) * internalToAudioScale;
                }
                else {
                    outL[i] = mon.outL * internalToAudioScale;
                    outR[i] = mon.outR * internalToAudioScale;
                }
            }
            // 5. Magnetic Recording (Ferrite Erase + Optional DBX/Dolby B/Dolby C Encoder -> Record Amp/Tape Stage -> Permalloy Write)
            const isRecordPreviewState = isFostex
                ? snap.state === 'STOP' ||
                    snap.state === 'PLAY' ||
                    snap.state === 'RECORD_READY' ||
                    snap.state === 'RECORD_PAUSE' ||
                    headingToRec
                : !isRecording &&
                    (snap.state === 'STOP' ||
                        snap.state === 'RECORD_READY' ||
                        snap.state === 'RECORD_PAUSE' ||
                        headingToRec);
            if (anyTrackRecording || isRecordPreviewState) {
                const directArr0 = printChInsertsToRec ? directCh0 : cleanDirectCh0;
                const directArr1 = printChInsertsToRec ? directCh1 : cleanDirectCh1;
                const directArr2 = printChInsertsToRec ? directCh2 : cleanDirectCh2;
                const directArr3 = printChInsertsToRec ? directCh3 : cleanDirectCh3;
                for (let ch = 0; ch < 4; ch++) {
                    const trackRecActive = isFostex ? this.fostexTrackRecActive[ch] : isRecording && this.effectiveRecActive[ch];
                    const shouldComputePreviewOrWrite = isFostex
                        ? trackRecActive || this.fostexTrackRecStates[ch] !== 'safe'
                        : this.effectiveRecActive[ch];
                    if (!shouldComputePreviewOrWrite) {
                        if (this.previewTailSamplesRemaining[ch] > 0) {
                            this.previewTailSamplesRemaining[ch] = 0;
                            this.resetPreviewTrackState(ch, useDolbyB);
                        }
                        this.lastRecordSampleIdx[ch] = -1;
                        this.recordMinWriteSampleIdx[ch] = -1;
                        this.toRecordBuf[ch] = 0;
                        this.recordMeterSampleBuf[ch] = 0;
                        this.recordMeterClipBuf[ch] = false;
                        continue;
                    }
                    let recFeed = 0;
                    if (isFostex) {
                        recFeed = this.fostexTrackRecFeed[ch];
                    }
                    else {
                        const trackRecFeed = hasTrackRecBusFeed
                            ? this.routingEngine.getTrackRecordBusContribution(ch + 1)
                            : 0;
                        recFeed = trackRecFeed;
                        const srcType = this.armedSourceType[ch];
                        if (hasPgm4 && (srcType === 'bus-l' || srcType === 'bus-r')) {
                            const rawPgmSum = printChInsertsToRec
                                ? this.pgmRecTrackSum[ch]
                                : this.pgmCleanRecTrackSum[ch];
                            const isRightBus = ch === 1 || ch === 3;
                            const hasBusInsert = isRightBus ? hasMachineBusRInsert : hasMachineBusLInsert;
                            if (rawPgmSum < -1e-12 ||
                                rawPgmSum > 1e-12 ||
                                (hasBusInsert && this.routingEngine.hasMachineBusInsertPending(isRightBus))) {
                                const shapedPgm = this.buses.shapeSumSample(rawPgmSum);
                                const pgmBusVal = hasBusInsert
                                    ? this.routingEngine.processMachineBusInsert(isRightBus, shapedPgm)
                                    : shapedPgm;
                                recFeed += pgmBusVal * masterOut.masterGain;
                            }
                        }
                        else if (srcType === 'bus-l' || srcType === 'bus-r') {
                            const rawBus2Sum = printChInsertsToRec
                                ? this.bus2RecTrackSum[ch]
                                : this.bus2CleanRecTrackSum[ch];
                            const isRightBus = srcType === 'bus-r';
                            const hasBusInsert = isRightBus ? hasMachineBusRInsert : hasMachineBusLInsert;
                            if (rawBus2Sum < -1e-12 ||
                                rawBus2Sum > 1e-12 ||
                                (hasBusInsert && this.routingEngine.hasMachineBusInsertPending(isRightBus))) {
                                const shapedBus2 = this.buses.shapeSumSample(rawBus2Sum);
                                const bus2Val = hasBusInsert
                                    ? this.routingEngine.processMachineBusInsert(isRightBus, shapedBus2)
                                    : shapedBus2;
                                recFeed += bus2Val * masterOut.masterGain;
                            }
                        }
                        else if (srcType === 'direct') {
                            recFeed +=
                                ch === 0 ? directArr0 : ch === 1 ? directArr1 : ch === 2 ? directArr2 : directArr3;
                        }
                    }
                    if (!trackRecActive) {
                        this.recordMinWriteSampleIdx[ch] = -1;
                        const hasRecFeedSignal = !(recFeed <= 1e-12 && recFeed >= -1e-12);
                        if (hasRecFeedSignal) {
                            this.previewTailSamplesRemaining[ch] = this.previewTailMaxSamples;
                        }
                        else if (this.previewTailSamplesRemaining[ch] > 0) {
                            this.previewTailSamplesRemaining[ch]--;
                            if (this.previewTailSamplesRemaining[ch] === 0) {
                                this.resetPreviewTrackState(ch, useDolbyB);
                                this.lastRecordSampleIdx[ch] = -1;
                                this.toRecordBuf[ch] = 0;
                                this.recordMeterSampleBuf[ch] = 0;
                                this.recordMeterClipBuf[ch] = false;
                                continue;
                            }
                        }
                        else {
                            this.lastRecordSampleIdx[ch] = -1;
                            this.toRecordBuf[ch] = 0;
                            this.recordMeterSampleBuf[ch] = 0;
                            this.recordMeterClipBuf[ch] = false;
                            continue;
                        }
                    }
                    else {
                        this.previewTailSamplesRemaining[ch] = 0;
                    }
                    let encoded = recFeed;
                    const tapeStg = trackRecActive ? tapeStages[ch] : previewTapeStages[ch];
                    const dbxActiveTrack = ch === 0
                        ? useDbxTrack0
                        : ch === 1
                            ? useDbxTrack1
                            : ch === 2
                                ? useDbxTrack2
                                : useDbxTrack3;
                    if (dbxActiveTrack) {
                        const dbxEnc = trackRecActive ? this.dbxEncoders?.[ch] : this.previewDbxEncoders?.[ch];
                        if (dbxEnc)
                            encoded = dbxEnc.processSample(recFeed);
                    }
                    else if (useDolbyC) {
                        const dolbyCEnc = trackRecActive ? this.dolbyCEncoders?.[ch] : this.previewDolbyCEncoders?.[ch];
                        if (dolbyCEnc)
                            encoded = dolbyCEnc.processSample(recFeed);
                    }
                    else if (useDolbyB) {
                        const dolbyIdx = this.dolbyEncoderIndexForTrack[ch];
                        if (dolbyIdx === 0 || dolbyIdx === 1) {
                            const dolbyArr = trackRecActive ? this.dolbyEncoders : this.previewDolbyEncoders;
                            if (dolbyArr)
                                encoded = dolbyArr[dolbyIdx].processSample(recFeed);
                        }
                    }
                    const tapeMagnetized = tapeStg.processRecordSample(encoded);
                    let magnetized = tapeMagnetized;
                    if (teac144RecordHeads && previewTeac144RecordHeads) {
                        const recHead = trackRecActive
                            ? teac144RecordHeads[ch]
                            : previewTeac144RecordHeads[ch];
                        const couplerSpacingLoss = trackRecActive && useCoupler ? this.headCoupler.getSpacingLossSeverity(ch) : 0;
                        const recHeadVel = trackRecActive && snap.linearVelocityMetersPerSec > 0.02
                            ? snap.linearVelocityMetersPerSec
                            : nominalSpeed;
                        const recHeadEng = trackRecActive && snap.headEngagement > 0.04 ? snap.headEngagement : 1.0;
                        recHead.updateDynamicHeadGeometry(recHeadEng, recHeadVel, couplerSpacingLoss, false);
                        magnetized = recHead.processRecordSample(tapeMagnetized);
                    }
                    else if (tascam244RecordHeads && previewTascam244RecordHeads) {
                        const recHead = trackRecActive
                            ? tascam244RecordHeads[ch]
                            : previewTascam244RecordHeads[ch];
                        const couplerSpacingLoss = trackRecActive && useCoupler ? this.headCoupler.getSpacingLossSeverity(ch) : 0;
                        const recHeadVel = trackRecActive && snap.linearVelocityMetersPerSec > 0.02
                            ? snap.linearVelocityMetersPerSec
                            : nominalSpeed;
                        const recHeadEng = trackRecActive && snap.headEngagement > 0.04 ? snap.headEngagement : 1.0;
                        recHead.updateDynamicHeadGeometry(recHeadEng, recHeadVel, couplerSpacingLoss, false);
                        magnetized = recHead.processRecordSample(tapeMagnetized);
                    }
                    else if (fostex250RecordHeads && previewFostex250RecordHeads) {
                        const recHead = trackRecActive
                            ? fostex250RecordHeads[ch]
                            : previewFostex250RecordHeads[ch];
                        const couplerSpacingLoss = trackRecActive && useCoupler ? this.headCoupler.getSpacingLossSeverity(ch) : 0;
                        const recHeadVel = trackRecActive && snap.linearVelocityMetersPerSec > 0.02
                            ? snap.linearVelocityMetersPerSec
                            : nominalSpeed;
                        const recHeadEng = trackRecActive && snap.headEngagement > 0.04 ? snap.headEngagement : 1.0;
                        recHead.updateDynamicHeadGeometry(recHeadEng, recHeadVel, couplerSpacingLoss, false);
                        magnetized = recHead.processRecordSample(tapeMagnetized);
                    }
                    // Etapa B (RECORD LEVEL): señal efectiva inmediatamente antes de escritura en cinta (`magnetized`),
                    // reflejando preamp, inserts, EQ, fader, routing, bus L/R + master (en SYNC), codificación NR (DBX/Dolby B/Dolby C), MagneticTapeStage y cabezal de grabación TEAC 144 si aplica.
                    this.recordMeterSampleBuf[ch] = magnetized;
                    const molCeil = tapeStg.getMolCeiling();
                    this.recordMeterClipBuf[ch] =
                        Math.abs(magnetized) >= molCeil ||
                            Math.abs(encoded) >= ChannelMeter_1.METER_CALIBRATION.digital0DbfsInternal ||
                            Math.abs(recFeed) >= ChannelMeter_1.METER_CALIBRATION.digital0DbfsInternal;
                    if (trackRecActive && writePermitted) {
                        const compSamples = (classicTrackExternalMask & (1 << ch)) !== 0
                            ? this.recordCompensationSamples
                            : 0;
                        if (this.recordMinWriteSampleIdx[ch] < 0) {
                            this.recordMinWriteSampleIdx[ch] = Math.max(0, idx0);
                        }
                        const minGuardIdx = this.recordMinWriteSampleIdx[ch];
                        const compEraseIdx = eraseSampleIdx - compSamples;
                        const compWriteIdx = idx0 - compSamples;
                        if (compEraseIdx >= minGuardIdx && compEraseIdx < this.tape.totalSamplesPerTrack) {
                            this.tape.eraseRange(ch, compEraseIdx, compEraseIdx + 2);
                        }
                        this.toRecordBuf[ch] = recFeed;
                        if (compWriteIdx >= minGuardIdx && compWriteIdx < this.tape.totalSamplesPerTrack) {
                            const prevIdx = this.lastRecordSampleIdx[ch];
                            if (prevIdx >= 0 && compWriteIdx > prevIdx + 1 && compWriteIdx - prevIdx <= 8) {
                                const span = compWriteIdx - prevIdx;
                                const prevVal = this.lastRecordSampleVal[ch];
                                for (let k = 1; k < span; k++) {
                                    const interpIdx = prevIdx + k;
                                    if (interpIdx >= minGuardIdx && interpIdx < this.tape.totalSamplesPerTrack) {
                                        const t = k / span;
                                        this.tape.writeSample(ch, interpIdx, prevVal + (magnetized - prevVal) * t);
                                    }
                                }
                            }
                            this.tape.writeSample(ch, compWriteIdx, magnetized);
                            this.lastRecordSampleIdx[ch] = compWriteIdx;
                            this.lastRecordSampleVal[ch] = magnetized;
                        }
                        else {
                            this.lastRecordSampleIdx[ch] = -1;
                            this.lastRecordSampleVal[ch] = magnetized;
                        }
                    }
                    else {
                        this.toRecordBuf[ch] = 0;
                        this.lastRecordSampleIdx[ch] = -1;
                        this.recordMinWriteSampleIdx[ch] = -1;
                    }
                }
            }
            else {
                for (let ch = 0; ch < 4; ch++) {
                    if (this.previewTailSamplesRemaining[ch] > 0) {
                        this.previewTailSamplesRemaining[ch] = 0;
                        this.resetPreviewTrackState(ch, useDolbyB);
                    }
                    this.lastRecordSampleIdx[ch] = -1;
                    this.recordMinWriteSampleIdx[ch] = -1;
                    this.toRecordBuf[ch] = 0;
                    this.recordMeterSampleBuf[ch] = 0;
                    this.recordMeterClipBuf[ch] = false;
                }
            }
            // 6. Real-time Independent Three-Stage + Master Ballistic Meter Tracking
            for (let ch = 0; ch < this.channelCount; ch++) {
                this.inputMeters[ch].processSample(this.inputMeterSampleBuf[ch], this.inputMeterClipBuf[ch]);
                if (ch < 4) {
                    this.recordMeters[ch].processSample(this.recordMeterSampleBuf[ch], this.recordMeterClipBuf[ch]);
                    // Etapa C (TAPE PLAYBACK LEVEL): señal leída de pista tras cabezal, etapa de cinta, decodificación NR y insert de reproducción
                    const reproSig = this.reproTrackBuf[ch];
                    const reproClip = Math.abs(reproSig) >= reproClipThresh ||
                        Math.abs(reproSig) >= ChannelMeter_1.METER_CALIBRATION.digital0DbfsInternal;
                    this.tapePlaybackMeters[ch].processSample(reproSig, reproClip);
                }
            }
            this.masterPreFaderMeterL.processSample(preFaderMasterL, busOverloadL || Math.abs(preFaderMasterL) >= ChannelMeter_1.METER_CALIBRATION.digital0DbfsInternal);
            this.masterPreFaderMeterR.processSample(preFaderMasterR, busOverloadR || Math.abs(preFaderMasterR) >= ChannelMeter_1.METER_CALIBRATION.digital0DbfsInternal);
        }
        // 7. Block-level Master Insert Chain + Post-Master Output, Monitoring & Metering
        if (count > 0) {
            if (count > lastMasterChunkStart) {
                this.routingEngine.processMasterChainBlock(this.masterChainBufL, this.masterChainBufR, count - lastMasterChunkStart, lastMasterChunkStart);
            }
            if (useRemixMonitorShadow && count > lastMonMasterChunkStart) {
                this.routingEngine.processMonitorMasterChainBlock(this.monMasterChainBufL, this.monMasterChainBufR, count - lastMonMasterChunkStart, lastMonMasterChunkStart);
            }
            const lineOutL = hasLineOut ? ctx.lineOut[0] : null;
            const lineOutR = hasLineOut ? ctx.lineOut[1] : null;
            const writeRemixMonitor = !isFostex && isRemixMode;
            for (let i = 0; i < count; i++) {
                const remixL = this.masterChainBufL[i] + this.auxToRemixBufL[i];
                const remixR = this.masterChainBufR[i] + this.auxToRemixBufR[i];
                if (hasLineOut) {
                    lineOutL[i] = remixL * lineScale * internalToAudioScale;
                    lineOutR[i] = remixR * lineScale * internalToAudioScale;
                }
                if (isFostex) {
                    this.busMeterAccumulators[0].processSample(remixL, this.busOverloadLBuf[i] !== 0 || Math.abs(remixL) >= busClipThresh);
                    this.busMeterAccumulators[1].processSample(remixR, this.busOverloadRBuf[i] !== 0 || Math.abs(remixR) >= busClipThresh);
                }
                else if (writeRemixMonitor) {
                    const phonesGain = this.monPhonesGainBuf[i];
                    if (anyShadowMonSeen && this.monShadowSampleFlagBuf[i] !== 0) {
                        const monRemixL = this.monMasterChainBufL[i] + this.auxToRemixBufL[i];
                        const monRemixR = this.monMasterChainBufR[i] + this.auxToRemixBufR[i];
                        const baseMonNoExtL = (monRemixL * lineScale) * phonesGain;
                        const baseMonNoExtR = (monRemixR * lineScale) * phonesGain;
                        outL[i] = (baseMonNoExtL + this.monChDirectBufL[i]) * internalToAudioScale;
                        outR[i] = (baseMonNoExtR + this.monChDirectBufR[i]) * internalToAudioScale;
                    }
                    else {
                        const baseMonL = (remixL * lineScale) * phonesGain;
                        const baseMonR = (remixR * lineScale) * phonesGain;
                        if (anyChMonSeen) {
                            outL[i] = (baseMonL + this.monRemixExtraBufL[i]) * internalToAudioScale;
                            outR[i] = (baseMonR + this.monRemixExtraBufR[i]) * internalToAudioScale;
                        }
                        else {
                            outL[i] = baseMonL * internalToAudioScale;
                            outR[i] = baseMonR * internalToAudioScale;
                        }
                    }
                }
                this.masterMeterL.processSample(remixL, this.busOverloadLBuf[i] !== 0 || Math.abs(remixL) >= ChannelMeter_1.METER_CALIBRATION.digital0DbfsInternal);
                this.masterMeterR.processSample(remixR, this.busOverloadRBuf[i] !== 0 || Math.abs(remixR) >= ChannelMeter_1.METER_CALIBRATION.digital0DbfsInternal);
            }
        }
        if (count > 0 &&
            preStopSettled &&
            inputsSilent &&
            this.areClassicControlsAndTailsSettled()) {
            this.silentStopFrames += count;
        }
        else {
            this.silentStopFrames = 0;
        }
    }
    /**
     * Procesamiento DSP completo del Yamaha Producer Series MT44 System (1983):
     * delega la cadena modular MM30 <-> PB44 <-> MT44 al sistema dedicado compartiendo
     * el mismo SparseTapeMedium, UniversalRoutingEngine (PB44 Recording/Replay Accessories + Master)
     * y telemetría de C.A.S.E., manteniendo aislados al 100 % los cuatro modelos previos.
     */
    processYamahaMt44Block(ctx) {
        const sys = this.yamahaMt44System;
        const count = Math.min(MAX_SCRATCH_SAMPLES, ctx.blockSize);
        const outL = ctx.outputs[0];
        const outR = ctx.outputs[1];
        const internalToAudioScale = 2.5;
        // 1. Sincronizar comandos/saltos del transporte maestro C.A.S.E. hacia el CM270A del MT44
        this.transport.fillSnapshot(this.stepSnapScratch);
        const hostSnap = this.stepSnapScratch;
        const posJumped = Math.abs(hostSnap.positionMeters - this.lastSyncedMt44Pos) > 1e-9;
        const zeroRefChanged = Math.abs(hostSnap.zeroReferenceMeters - this.lastSyncedMt44ZeroRef) > 1e-5;
        if (posJumped || zeroRefChanged) {
            sys.mt44.transport.restoreSnapshot(hostSnap);
        }
        if (Math.abs(hostSnap.pitchFraction - this.lastSyncedMt44Pitch) > 1e-5) {
            sys.mt44.setPitchFraction(hostSnap.pitchFraction);
        }
        if (hostSnap.zeroReturnMode && hostSnap.zeroReturnMode !== sys.mt44.transport.getZeroReturnMode()) {
            sys.mt44.transport.setZeroReturnMode(hostSnap.zeroReturnMode);
        }
        if (hostSnap.state !== this.lastSyncedMt44State) {
            switch (hostSnap.state) {
                case 'PLAY':
                    sys.mt44.pressPlay();
                    break;
                case 'STARTING':
                    if (this.transport.isHeadingToRecord()) {
                        if (!sys.mt44.pressRecord()) {
                            sys.mt44.pressPlay();
                        }
                    }
                    else {
                        sys.mt44.pressPlay();
                    }
                    break;
                case 'RECORD':
                    if (!sys.mt44.pressRecord()) {
                        sys.mt44.pressPlay();
                    }
                    break;
                case 'RECORD_READY':
                case 'RECORD_PAUSE':
                    if (!sys.mt44.pressRecordPause()) {
                        sys.mt44.pressPause();
                    }
                    break;
                case 'PAUSE':
                    sys.mt44.pressPause();
                    break;
                case 'STOP':
                case 'DECELERATING':
                case 'BRAKING':
                    sys.mt44.pressStop();
                    break;
                case 'REWIND':
                    sys.mt44.pressRewind();
                    break;
                case 'FAST_FORWARD':
                    sys.mt44.pressFastForward();
                    break;
                case 'ZERO_RETURN':
                    sys.mt44.pressZeroReturn();
                    break;
            }
        }
        // 2. Ejecutar bloque completo MM30 <-> PB44 (con UniversalRoutingEngine) <-> MT44 sin asignaciones
        this.yamahaMicLineInScratch[0] = ctx.inputs[0] ?? null;
        this.yamahaMicLineInScratch[1] = ctx.inputs[1] ?? null;
        this.yamahaMicLineInScratch[2] = ctx.inputs[2] ?? null;
        this.yamahaMicLineInScratch[3] = ctx.inputs[3] ?? null;
        this.yamahaBlockInputScratch.auxInL = ctx.inputs[4] ?? null;
        this.yamahaBlockInputScratch.auxInR = ctx.inputs[5] ?? null;
        this.yamahaBlockInputScratch.accessory = this.yamahaPb44AccessoryBridge ?? undefined;
        this.yamahaBlockInputScratch.creativeHooks = this.yamahaCreativeDspHooks ?? undefined;
        const sysOut = sys.processBlockDsp(this.yamahaBlockInputScratch, count);
        const hasLineOut = Boolean(ctx.lineOut);
        const hasTrackOut = Boolean(ctx.trackOutputs);
        const phonesLevel = this.monitoring.getTargetPhonesLevel();
        const phonesGain = phonesLevel <= 0.005 ? 0 : Math.pow(phonesLevel / 0.7, 1.5);
        const monMode = this.monitoring.getMode();
        const recMeterActive = this.yamahaTrackRecMeterActive;
        for (let t = 0; t < 4; t++) {
            this.effectiveRecActive[t] = sysOut.trackArmedActive[t] !== 0;
            recMeterActive[t] =
                sysOut.trackRecordingNow[t] !== 0 || sys.mt44.isTrackModeRecFast(t)
                    ? 1
                    : 0;
        }
        sys.mt44.transport.fillBaseSnapshot(this.yamahaPostSnapScratch);
        const postSnap = this.yamahaPostSnapScratch;
        if (sys.wasIdleFastPath() &&
            postSnap.state === 'STOP' &&
            hostSnap.state === 'STOP' &&
            !this.transport.isHeadingToRecord() &&
            !this.routingEngine.hasPendingActivity() &&
            !this.automationEvaluator.hasActiveLanes() &&
            this.monitoring.isSettled() &&
            this.isMetersSettledForIdle()) {
            Tascam244DspKernel.zeroBlockOutputs(ctx, count);
            this.transport.restoreSnapshot(postSnap);
            this.lastSyncedMt44State = postSnap.state;
            this.lastSyncedMt44Pos = postSnap.positionMeters;
            this.lastSyncedMt44Pitch = hostSnap.pitchFraction;
            this.lastSyncedMt44ZeroRef = postSnap.zeroReferenceMeters;
            this.lastBlockIdleFastPath = true;
            return;
        }
        this.lastBlockIdleFastPath = false;
        // 3. Poblar salidas y telemetría C.A.S.E. (inserts de canal, FX A/B, retornos y Master Fader ya procesados muestra a muestra)
        for (let i = 0; i < count; i++) {
            const masterL = sysOut.stereoOutL[i];
            const masterR = sysOut.stereoOutR[i];
            const phL = monMode === 'cue' ? sysOut.mt44PhonesL[i] : sysOut.mm30PhonesL[i];
            const phR = monMode === 'cue' ? sysOut.mt44PhonesR[i] : sysOut.mm30PhonesR[i];
            if (hasLineOut) {
                // phL/phR ya vienen escalados por MM30/MT44 PHONES LEVEL: phonesGain actúa únicamente como compuerta (mute <= 0.005)
                ctx.lineOut[0][i] = masterL * internalToAudioScale;
                ctx.lineOut[1][i] = masterR * internalToAudioScale;
                outL[i] = phonesGain > 1e-4 ? phL * internalToAudioScale : 0;
                outR[i] = phonesGain > 1e-4 ? phR * internalToAudioScale : 0;
            }
            else {
                outL[i] = masterL * internalToAudioScale;
                outR[i] = masterR * internalToAudioScale;
            }
            for (let ch = 0; ch < 4; ch++) {
                const chInTap = sysOut.channelInputTap[ch][i];
                const chInClip = sysOut.channelInputOverload[ch][i] !== 0 ||
                    Math.abs(chInTap) >= ChannelMeter_1.METER_CALIBRATION.digital0DbfsInternal;
                this.inputMeters[ch].processSample(chInTap, chInClip);
                const trkOut = sysOut.mt44LineOut[ch][i];
                const trkClip = Math.abs(trkOut) >= TascamPreamp_1.NOMINAL_0VU_INTERNAL * 2.0;
                if (recMeterActive[ch] !== 0) {
                    this.recordMeters[ch].processSample(trkOut, trkClip);
                }
                else {
                    this.recordMeters[ch].processSample(0, false);
                }
                this.tapePlaybackMeters[ch].processSample(trkOut, trkClip);
                this.busMeterAccumulators[ch].processSample(trkOut, trkClip);
                if (hasTrackOut) {
                    ctx.trackOutputs[ch][i] = trkOut * internalToAudioScale;
                }
            }
            const preMasterL = sysOut.preMasterOutL[i];
            const preMasterR = sysOut.preMasterOutR[i];
            this.masterPreFaderMeterL.processSample(preMasterL, Math.abs(preMasterL) >= ChannelMeter_1.METER_CALIBRATION.digital0DbfsInternal);
            this.masterPreFaderMeterR.processSample(preMasterR, Math.abs(preMasterR) >= ChannelMeter_1.METER_CALIBRATION.digital0DbfsInternal);
            this.masterMeterL.processSample(masterL, Math.abs(masterL) >= ChannelMeter_1.METER_CALIBRATION.digital0DbfsInternal);
            this.masterMeterR.processSample(masterR, Math.abs(masterR) >= ChannelMeter_1.METER_CALIBRATION.digital0DbfsInternal);
        }
        // 4. Reflejar estado físico real del transporte CM270A de vuelta al host sin asignar snapshot
        this.transport.restoreSnapshot(postSnap);
        this.lastSyncedMt44State = postSnap.state;
        this.lastSyncedMt44Pos = postSnap.positionMeters;
        this.lastSyncedMt44Pitch = hostSnap.pitchFraction;
        this.lastSyncedMt44ZeroRef = postSnap.zeroReferenceMeters;
        this.hasCachedTelemetry = false;
    }
    /**
     * Procesamiento DSP completo del Clarion XD-5500 + XA-5500 (1983):
     * ejecuta XD-5500 (2 cabezales, 3¾ ips, Dolby B, 12-seg LEDs) <-> XA-5500 (mixer,
     * Graphic EQ 7b, Echo, 8 ritmos fijos, 30W / XS-5500) <-> XA-5500 Stereo Mastering Deck
     * conservando inserts de canal, FX A/B, PRE/EQ intercambiables y medidores PRE/POST.
     */
    processClarion5500Block(ctx) {
        const sys = this.clarion5500System;
        const count = Math.min(MAX_SCRATCH_SAMPLES, ctx.blockSize);
        const outL = ctx.outputs[0];
        const outR = ctx.outputs[1];
        const internalToAudioScale = 2.5;
        this.clarionExtLineInScratch[0] = ctx.inputs[0] ?? null;
        this.clarionExtLineInScratch[1] = ctx.inputs[1] ?? null;
        this.clarionExtLineInScratch[2] = ctx.inputs[2] ?? null;
        this.clarionExtLineInScratch[3] = ctx.inputs[3] ?? null;
        this.clarionBlockInputScratch.creativeHooks = this.clarionCreativeDspHooks ?? undefined;
        const sysOut = sys.processBlock(this.clarionBlockInputScratch, count);
        const hasLineOut = Boolean(ctx.lineOut);
        const hasTrackOut = Boolean(ctx.trackOutputs);
        const phonesLevel = this.monitoring.getTargetPhonesLevel();
        const phonesGain = phonesLevel <= 0.005 ? 0 : Math.pow(phonesLevel / 0.7, 1.5);
        const speakerMonitorOn = sys.isSpeakerMonitorEnabled();
        this.clarionChannelOverloads.fill(false);
        for (let t = 0; t < 4; t++) {
            this.effectiveRecActive[t] = sys.xd5500.isChannelRecArmed(t);
        }
        if (sys.wasIdleFastPath() &&
            !this.routingEngine.hasPendingActivity() &&
            !this.automationEvaluator.hasActiveLanes() &&
            this.isMetersSettledForIdle()) {
            Tascam244DspKernel.zeroBlockOutputs(ctx, count);
            this.lastBlockIdleFastPath = true;
            return;
        }
        this.lastBlockIdleFastPath = false;
        for (let i = 0; i < count; i++) {
            const masterL = sysOut.stereoOutL[i];
            const masterR = sysOut.stereoOutR[i];
            const spkL = sysOut.speakerOutL[i];
            const spkR = sysOut.speakerOutR[i];
            const phL = sysOut.phonesOutL[i];
            const phR = sysOut.phonesOutR[i];
            if (hasLineOut) {
                // Line Out y Mixdown WAV nunca reciben coloración de altavoces XS-5500.
                // phL/phR ya vienen escalados por XD/XA PHONES LEVEL, por lo que phonesGain actúa solo como compuerta.
                ctx.lineOut[0][i] = masterL * internalToAudioScale;
                ctx.lineOut[1][i] = masterR * internalToAudioScale;
                if (speakerMonitorOn) {
                    outL[i] = spkL * internalToAudioScale;
                    outR[i] = spkR * internalToAudioScale;
                }
                else {
                    outL[i] = phonesGain > 1e-4 ? phL * internalToAudioScale : 0;
                    outR[i] = phonesGain > 1e-4 ? phR * internalToAudioScale : 0;
                }
            }
            else {
                if (speakerMonitorOn) {
                    outL[i] = spkL * internalToAudioScale;
                    outR[i] = spkR * internalToAudioScale;
                }
                else {
                    outL[i] = masterL * internalToAudioScale;
                    outR[i] = masterR * internalToAudioScale;
                }
            }
            for (let ch = 0; ch < 4; ch++) {
                const chInTap = sysOut.channelInputTap[ch][i];
                const chOv = sysOut.channelInputOverload[ch][i] !== 0;
                if (chOv)
                    this.clarionChannelOverloads[ch] = true;
                const chInClip = chOv || Math.abs(chInTap) >= ChannelMeter_1.METER_CALIBRATION.digital0DbfsInternal;
                this.inputMeters[ch].processSample(chInTap, chInClip);
                const xdTrk = sysOut.xdTrackOut[ch][i];
                const xdClip = Math.abs(xdTrk) >= TascamPreamp_1.NOMINAL_0VU_INTERNAL * 2.0;
                this.recordMeters[ch].processSample(xdTrk, xdClip);
                this.tapePlaybackMeters[ch].processSample(xdTrk, xdClip);
                this.busMeterAccumulators[ch].processSample(xdTrk, xdClip);
                if (hasTrackOut) {
                    ctx.trackOutputs[ch][i] = xdTrk * internalToAudioScale;
                }
            }
            const preMasterL = sysOut.preMasterOutL[i];
            const preMasterR = sysOut.preMasterOutR[i];
            this.masterPreFaderMeterL.processSample(preMasterL, Math.abs(preMasterL) >= ChannelMeter_1.METER_CALIBRATION.digital0DbfsInternal);
            this.masterPreFaderMeterR.processSample(preMasterR, Math.abs(preMasterR) >= ChannelMeter_1.METER_CALIBRATION.digital0DbfsInternal);
            this.masterMeterL.processSample(masterL, Math.abs(masterL) >= ChannelMeter_1.METER_CALIBRATION.digital0DbfsInternal);
            this.masterMeterR.processSample(masterR, Math.abs(masterR) >= ChannelMeter_1.METER_CALIBRATION.digital0DbfsInternal);
        }
        this.hasCachedTelemetry = false;
    }
    /**
     * Procesamiento DSP completo del Fostex X-15 Multitracker (1983):
     * delega la arquitectura 4×2 (2 entradas A/B MIC/LINE/REMIX, 4 MONMIX GAIN+PAN,
     * 1⅞ ips ±15%, 2 cabezales sin simul-sync, Dolby B Sanyo LA2730, TAPE OUT pre-MONMIX
     * y realimentación real de ping-pong) manteniendo 0 asignaciones por bloque.
     */
    processFostexX15Block(ctx) {
        const sys = this.fostexX15System;
        const count = Math.min(MAX_SCRATCH_SAMPLES, ctx.blockSize);
        const outL = ctx.outputs[0];
        const outR = ctx.outputs[1];
        const internalToAudioScale = 2.5;
        const sysOut = sys.processBlock({
            extInA: ctx.inputs[0] ?? null,
            extInB: ctx.inputs[1] ?? null,
            routingEngine: this.routingEngine,
        }, count);
        const hasLineOut = Boolean(ctx.lineOut);
        const hasTrackOut = Boolean(ctx.trackOutputs);
        this.fostexX15ChannelOverloads.fill(false);
        for (let t = 0; t < 4; t++) {
            this.effectiveRecActive[t] = sysOut.activeRecTracks[t];
        }
        if (sys.wasIdleFastPath() &&
            !this.routingEngine.hasPendingActivity() &&
            !this.automationEvaluator.hasActiveLanes() &&
            this.isMetersSettledForIdle()) {
            Tascam244DspKernel.zeroBlockOutputs(ctx, count);
            this.lastBlockIdleFastPath = true;
            return;
        }
        this.lastBlockIdleFastPath = false;
        for (let i = 0; i < count; i++) {
            const lineL = sysOut.lineOutL[i];
            const lineR = sysOut.lineOutR[i];
            const phL = sysOut.phonesL[i];
            const phR = sysOut.phonesR[i];
            if (hasLineOut) {
                ctx.lineOut[0][i] = lineL * internalToAudioScale;
                ctx.lineOut[1][i] = lineR * internalToAudioScale;
                outL[i] = phL * internalToAudioScale;
                outR[i] = phR * internalToAudioScale;
            }
            else {
                outL[i] = lineL * internalToAudioScale;
                outR[i] = lineR * internalToAudioScale;
            }
            for (let ch = 0; ch < 2; ch++) {
                const chTap = sysOut.channelMeters[ch][i];
                const chOv = sysOut.channelClip[ch][i] !== 0;
                if (chOv)
                    this.fostexX15ChannelOverloads[ch] = true;
                const chClip = chOv || Math.abs(chTap) >= ChannelMeter_1.METER_CALIBRATION.digital0DbfsInternal;
                this.inputMeters[ch].processSample(chTap, chClip);
            }
            for (let t = 0; t < 4; t++) {
                const tapeOutSig = sysOut.tapeOut[t][i];
                const recSig = sysOut.recordMeters[t][i];
                const recClip = Math.abs(recSig) >= TascamPreamp_1.NOMINAL_0VU_INTERNAL * 2.0;
                const pbClip = Math.abs(tapeOutSig) >= TascamPreamp_1.NOMINAL_0VU_INTERNAL * 2.0;
                this.recordMeters[t].processSample(recSig, recClip);
                this.tapePlaybackMeters[t].processSample(tapeOutSig, pbClip);
                this.busMeterAccumulators[t].processSample(tapeOutSig, pbClip);
                if (hasTrackOut) {
                    ctx.trackOutputs[t][i] = tapeOutSig * internalToAudioScale;
                }
            }
            const preMasterL = sysOut.preMasterOutL[i];
            const preMasterR = sysOut.preMasterOutR[i];
            this.masterPreFaderMeterL.processSample(preMasterL, Math.abs(preMasterL) >= ChannelMeter_1.METER_CALIBRATION.digital0DbfsInternal);
            this.masterPreFaderMeterR.processSample(preMasterR, Math.abs(preMasterR) >= ChannelMeter_1.METER_CALIBRATION.digital0DbfsInternal);
            this.masterMeterL.processSample(lineL, Math.abs(lineL) >= ChannelMeter_1.METER_CALIBRATION.digital0DbfsInternal);
            this.masterMeterR.processSample(lineR, Math.abs(lineR) >= ChannelMeter_1.METER_CALIBRATION.digital0DbfsInternal);
        }
        this.hasCachedTelemetry = false;
    }
    /**
     * Procesamiento DSP completo del CUTEC MR402 (1983):
     * delega la arquitectura de 4 canales independientes (MIC −60 dBV / LINE −20 dBV,
     * RECORD LEVEL 45mm, OUTPUT LEVEL, PAN, estados RECORD/PLAY/SEND, 3¾ ips ±10% Type II sin NR/EQ,
     * compensación HF en bounce SEND->RECORD y sección violeta MONITOR mono / MIXDOWN estéreo).
     */
    processCutecMr402Block(ctx) {
        const sys = this.cutecMr402System;
        const count = Math.min(MAX_SCRATCH_SAMPLES, ctx.blockSize);
        const outL = ctx.outputs[0];
        const outR = ctx.outputs[1];
        const internalToAudioScale = 2.5;
        this.cutecExtInScratch[0] = ctx.inputs[0] ?? null;
        this.cutecExtInScratch[1] = ctx.inputs[1] ?? null;
        this.cutecExtInScratch[2] = ctx.inputs[2] ?? null;
        this.cutecExtInScratch[3] = ctx.inputs[3] ?? null;
        const sysOut = sys.processBlock({
            extInputs: this.cutecExtInScratch,
            routingEngine: this.routingEngine,
        }, count);
        const hasLineOut = Boolean(ctx.lineOut);
        const hasTrackOut = Boolean(ctx.trackOutputs);
        for (let t = 0; t < 4; t++) {
            this.effectiveRecActive[t] = sysOut.activeRecTracks[t];
        }
        if (sys.wasIdleFastPath() &&
            !sys.isRecordInterlockFlashActive() &&
            !this.routingEngine.hasPendingActivity() &&
            !this.automationEvaluator.hasActiveLanes() &&
            this.monitoring.isSettled() &&
            this.master.isSettled() &&
            this.isMetersSettledForIdle()) {
            Tascam244DspKernel.zeroBlockOutputs(ctx, count);
            this.lastBlockIdleFastPath = true;
            return;
        }
        this.lastBlockIdleFastPath = false;
        for (let i = 0; i < count; i++) {
            const mixL = sysOut.mixdownOutL[i];
            const mixR = sysOut.mixdownOutR[i];
            const phL = sysOut.phonesOutL[i];
            const phR = sysOut.phonesOutR[i];
            if (hasLineOut) {
                ctx.lineOut[0][i] = mixL * internalToAudioScale;
                ctx.lineOut[1][i] = mixR * internalToAudioScale;
                outL[i] = phL * internalToAudioScale;
                outR[i] = phR * internalToAudioScale;
            }
            else {
                outL[i] = mixL * internalToAudioScale;
                outR[i] = mixR * internalToAudioScale;
            }
            for (let t = 0; t < 4; t++) {
                const inSig = sysOut.inputMeters[t][i];
                const lineSig = sysOut.lineOut[t][i];
                const recSig = sysOut.recordMeters[t][i];
                const pbSig = sysOut.tapePlaybackMeters[t][i];
                const recClip = Math.abs(recSig) >= ChannelMeter_1.METER_CALIBRATION.digital0DbfsInternal;
                const pbClip = Math.abs(pbSig) >= ChannelMeter_1.METER_CALIBRATION.digital0DbfsInternal;
                const inClip = Math.abs(inSig) >= ChannelMeter_1.METER_CALIBRATION.digital0DbfsInternal;
                this.inputMeters[t].processSample(inSig, inClip);
                this.recordMeters[t].processSample(recSig, recClip);
                this.tapePlaybackMeters[t].processSample(pbSig, pbClip);
                this.busMeterAccumulators[t].processSample(lineSig, Math.abs(lineSig) >= ChannelMeter_1.METER_CALIBRATION.digital0DbfsInternal);
                if (hasTrackOut) {
                    ctx.trackOutputs[t][i] = lineSig * internalToAudioScale;
                }
            }
            const preMasterL = sysOut.preMasterOutL[i];
            const preMasterR = sysOut.preMasterOutR[i];
            this.masterPreFaderMeterL.processSample(preMasterL, Math.abs(preMasterL) >= ChannelMeter_1.METER_CALIBRATION.digital0DbfsInternal);
            this.masterPreFaderMeterR.processSample(preMasterR, Math.abs(preMasterR) >= ChannelMeter_1.METER_CALIBRATION.digital0DbfsInternal);
            this.masterMeterL.processSample(mixL, Math.abs(mixL) >= ChannelMeter_1.METER_CALIBRATION.digital0DbfsInternal);
            this.masterMeterR.processSample(mixR, Math.abs(mixR) >= ChannelMeter_1.METER_CALIBRATION.digital0DbfsInternal);
        }
        this.hasCachedTelemetry = false;
    }
}
exports.Tascam244DspKernel = Tascam244DspKernel;
