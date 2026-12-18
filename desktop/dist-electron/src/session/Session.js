"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isExternalChannelInput = void 0;
exports.getNominalChannelFaderForMachine = getNominalChannelFaderForMachine;
exports.getNominalMasterFaderForMachine = getNominalMasterFaderForMachine;
exports.createInitialSessionForMachine = createInitialSessionForMachine;
exports.normalizeLoadedSession = normalizeLoadedSession;
exports.createInitialTascam244Session = createInitialTascam244Session;
const AudioStandard_1 = require("../audio/AudioStandard");
const Machine_1 = require("../machines/Machine");
Object.defineProperty(exports, "isExternalChannelInput", { enumerable: true, get: function () { return Machine_1.isExternalChannelInput; } });
const MachineRegistry_1 = require("../machines/MachineRegistry");
const UniversalRoutingEngine_1 = require("../routing/UniversalRoutingEngine");
const MachineSessionExtensions_1 = require("./MachineSessionExtensions");
const Track_1 = require("./Track");
function getNominalChannelFaderForMachine(machineId) {
    return machineId === 'yamaha-mt44' || machineId === 'clarion-5500' ? 0.75 : 0.7;
}
function getNominalMasterFaderForMachine(machineId) {
    if (machineId === 'yamaha-mt44' || machineId === 'cutec-mr402')
        return 0.75;
    if (machineId === 'clarion-5500')
        return 0.8;
    return 0.7;
}
function createInitialSessionForMachine(params) {
    const resolved = (0, MachineRegistry_1.resolveMachineHardwareConfig)(params.machineId);
    const hw = resolved.hardwareConfig;
    const isShelvingEq = hw.equalizer.topology === 'two-band-shelving';
    const isFostexEq = hw.equalizer.topology === 'two-band-shelf-peak';
    const isBassTrebleEq = hw.equalizer.topology === 'two-band-bass-treble';
    const isSingleBandHighShelf = hw.equalizer.topology === 'single-band-high-shelf';
    const defaultLowHz = isShelvingEq || isBassTrebleEq
        ? hw.equalizer.lowShelfCornerHz?.value ?? 100
        : isFostexEq
            ? hw.equalizer.lowShelfCornerHz?.value ?? 300
            : isSingleBandHighShelf
                ? hw.equalizer.highShelfCornerHz?.value ?? 10000
                : Math.round((hw.equalizer.lowMidMinHz.value + hw.equalizer.lowMidMaxHz.value) / 2);
    const defaultHighHz = isShelvingEq || isBassTrebleEq
        ? hw.equalizer.highShelfCornerHz?.value ?? 10000
        : isFostexEq
            ? hw.equalizer.highPeakCenterHz?.value ?? 4000
            : isSingleBandHighShelf
                ? hw.equalizer.highShelfCornerHz?.value ?? 10000
                : Math.round((hw.equalizer.midHighMinHz.value + hw.equalizer.midHighMaxHz.value) / 2);
    const now = new Date().toISOString();
    const effectiveMachineId = params.machineId
        ? resolved.resolvedMachineId
        : hw.identity.machineId;
    const channelCount = Math.max(2, Math.min(12, hw.controls.channelCount));
    const trackCount = Math.max(2, Math.min(12, hw.controls.trackCount));
    const hasAux2 = (hw.controls.auxSendCount ?? 1) >= 2;
    const assignCount = hw.controls.trackAssignButtonCount ?? 2;
    const hasTrackAssignMatrix = assignCount >= 4;
    const isFostex250 = Boolean(hw.controls.hasTrackRecStateMachine);
    const is246Controls = Boolean(hw.controls.hasDualTapeSpeed) ||
        Boolean(hw.controls.hasLineBInputs) ||
        Boolean(hw.controls.hasRearDbxSwitches);
    const makeChannel = (id) => ({
        id,
        preampModelId: effectiveMachineId,
        eqModelId: effectiveMachineId,
        audioInputDeviceId: 'default',
        audioInputChannel: id <= channelCount ? id : 1,
        inputSelect: effectiveMachineId === 'fostex-x15' || id > trackCount ? 'off' : 'tape',
        monitorEnabled: false,
        monitorSource: 'channel',
        monitorLevel: 0,
        trimDb: 0,
        ...(hw.controls.hasLineBInputs && id >= 5 ? { lineBGain: 0 } : {}),
        eqLowMidFreqHz: defaultLowHz,
        eqLowMidGainDb: 0,
        eqMidHighFreqHz: defaultHighHz,
        eqMidHighGainDb: 0,
        auxMode: isFostex250 ? 'post' : 'off',
        auxGain: 0,
        auxPan: 0,
        ...(hasAux2 ? { aux2Mode: 'off', aux2Gain: 0, aux2Pan: 0 } : {}),
        fader: getNominalChannelFaderForMachine(effectiveMachineId),
        pan: 0,
        busLAssign: 'off',
        busRAssign: 'off',
        ...(hw.controls.hasChannelBus12Off34Switch ? { busAssignGroup: 'off' } : {}),
        ...(hw.controls.hasDirectOutToRecordIn ? { directOutToRecordIn: false } : {}),
        ...(hw.controls.hasMonmixBus ? { monmixLevel: 0 } : {}),
        ...(hasTrackAssignMatrix ? { pgmAssign: new Array(assignCount).fill(false) } : {}),
        tapeCueGain: 0,
        tapeCuePan: 0,
        mute: false,
        solo: false,
    });
    const channels = [];
    for (let c = 1; c <= channelCount; c++) {
        channels.push(makeChannel(c));
    }
    const dbxDefault = (hw.noiseReduction.system === 'dbx-type-ii' || hw.noiseReduction.system === 'dbx-type-i') &&
        hw.noiseReduction.enabledByDefault;
    return {
        id: params.id,
        machineId: effectiveMachineId,
        cassetteId: params.cassetteId,
        sampleRate: (0, AudioStandard_1.resolveSessionSampleRate)(params.sampleRate, AudioStandard_1.PROJECT_SAMPLE_RATE),
        tracks: (0, Track_1.createInitialTrackStates)(trackCount),
        mixer: {
            channels,
            masterFader: getNominalMasterFaderForMachine(effectiveMachineId),
            dbxGlobalEnabled: dbxDefault,
            ...(hw.controls.hasDolbyCServiceBypassOnly ? { dolbyCServiceBypass: false } : {}),
            ...(hw.controls.hasDualAuxIn ? { auxIn1Level: 1, auxIn2Level: 1 } : {}),
            ...(hw.controls.hasRearDbxSwitches
                ? {
                    dbxTracks12Enabled: dbxDefault,
                    dbxTracks34Enabled: dbxDefault,
                    dbxTrack4SyncBypass: false,
                }
                : {}),
        },
        transport: {
            state: 'STOP',
            positionMeters: 0,
            linearVelocityMetersPerSec: 0,
            headEngagement: 0,
            pitchFraction: 0,
            zeroReferenceMeters: 0,
            ...(is246Controls
                ? {
                    tapeSpeedIps: hw.tapeSpeed.nominalSpeedIps === 7.5
                        ? 7.5
                        : hw.tapeSpeed.nominalSpeedIps === 1.875
                            ? 1.875
                            : 3.75,
                    pitchEnabled: true,
                    memoryMeters: null,
                    zeroReturnMode: 'stop',
                    rehearsalEnabled: false,
                }
                : {}),
        },
        loop: {
            enabled: false,
            inMeters: null,
            outMeters: null,
        },
        recordingMode: hw.recording.defaultMode,
        monitoringMode: 'remix',
        ...(isFostex250
            ? {
                trackRecStates: ['safe', 'safe', 'safe', 'safe'],
                fostexPhonesSource: 'monmix',
                fostexMeterMode: 'recorder',
            }
            : {}),
        auxReturnGain: 0,
        auxLoopback: false,
        phonesLevel: 0,
        universalRouting: (0, UniversalRoutingEngine_1.createDefaultUniversalRoutingConfig)(hw.capabilities),
        sourceAssets: {},
        ...(effectiveMachineId === 'yamaha-mt44'
            ? (() => {
                const yExt = (0, MachineSessionExtensions_1.createDefaultYamahaMt44SystemSessionExtension)();
                const rawMm30 = (yExt.mm30 ?? {});
                return {
                    machineExtensions: {
                        'yamaha-mt44': {
                            ...yExt,
                            mt44: {
                                ...yExt.mt44,
                                phonesLevel: 0,
                            },
                            mm30: {
                                ...rawMm30,
                                channels: Array.isArray(rawMm30.channels)
                                    ? rawMm30.channels.map((ch) => ({
                                        ...ch,
                                        fader: 0.75,
                                        eqLowMidFreqHz: defaultHighHz,
                                        eqMidHighFreqHz: defaultHighHz,
                                    }))
                                    : rawMm30.channels,
                                masterFader: 0.75,
                                phonesLevel: 0,
                            },
                        },
                    },
                };
            })()
            : effectiveMachineId === 'clarion-5500'
                ? {
                    machineExtensions: {
                        'clarion-5500': (0, MachineSessionExtensions_1.createDefaultClarion5500SystemSessionExtension)(),
                    },
                }
                : effectiveMachineId === 'fostex-x15'
                    ? {
                        machineExtensions: {
                            'fostex-x15': (0, MachineSessionExtensions_1.createDefaultFostexX15SystemSessionExtension)(),
                        },
                    }
                    : effectiveMachineId === 'cutec-mr402'
                        ? {
                            machineExtensions: {
                                'cutec-mr402': (0, MachineSessionExtensions_1.createDefaultCutecMr402SystemSessionExtension)(),
                            },
                        }
                        : {}),
        history: [],
        productionMetadata: {
            title: params.title ?? `Sesión ${hw.identity.shortName}`,
            notes: '',
            createdAtIso: now,
            updatedAtIso: now,
        },
    };
}
function normalizeLoadedSession(rawSession) {
    const cloned = JSON.parse(JSON.stringify(rawSession));
    const requestedId = typeof cloned.machineId === 'string' && cloned.machineId.trim().length > 0
        ? cloned.machineId.trim()
        : MachineRegistry_1.DEFAULT_MACHINE_ID;
    const resolved = (0, MachineRegistry_1.resolveMachineHardwareConfig)(requestedId);
    const hw = resolved.hardwareConfig;
    const validMode = hw.recording.supportedModes.includes(cloned.recordingMode)
        ? cloned.recordingMode
        : hw.recording.defaultMode;
    const validDbx = hw.noiseReduction.system === 'dbx-type-ii' || hw.noiseReduction.system === 'dbx-type-i'
        ? hw.noiseReduction.switchable
            ? Boolean(cloned.mixer?.dbxGlobalEnabled)
            : hw.noiseReduction.enabledByDefault
        : false;
    const targetChannelCount = Math.max(2, Math.min(12, hw.controls.channelCount));
    const targetTrackCount = Math.max(2, Math.min(12, hw.controls.trackCount));
    const hasAux2 = (hw.controls.auxSendCount ?? 1) >= 2;
    const assignCount = hw.controls.trackAssignButtonCount ?? 2;
    const hasTrackAssignMatrix = assignCount >= 4;
    const isFostex250 = Boolean(hw.controls.hasTrackRecStateMachine);
    const isShelvingEq = hw.equalizer.topology === 'two-band-shelving';
    const isBassTrebleEq = hw.equalizer.topology === 'two-band-bass-treble';
    const isFostexEq = hw.equalizer.topology === 'two-band-shelf-peak';
    const isSingleBandHighShelf = hw.equalizer.topology === 'single-band-high-shelf';
    const defaultLowHz = isShelvingEq || isBassTrebleEq
        ? hw.equalizer.lowShelfCornerHz?.value ?? 100
        : isFostexEq
            ? hw.equalizer.lowShelfCornerHz?.value ?? 300
            : isSingleBandHighShelf
                ? hw.equalizer.highShelfCornerHz?.value ?? 10000
                : Math.round((hw.equalizer.lowMidMinHz.value + hw.equalizer.lowMidMaxHz.value) / 2);
    const defaultHighHz = isShelvingEq || isBassTrebleEq
        ? hw.equalizer.highShelfCornerHz?.value ?? 10000
        : isFostexEq
            ? hw.equalizer.highPeakCenterHz?.value ?? 4000
            : isSingleBandHighShelf
                ? hw.equalizer.highShelfCornerHz?.value ?? 10000
                : Math.round((hw.equalizer.midHighMinHz.value + hw.equalizer.midHighMaxHz.value) / 2);
    const normalizeChannelEntry = (ch, idx) => {
        const chId = idx + 1;
        const rawSelect = ch.inputSelect;
        const validSelect = rawSelect === 'line-b'
            ? hw.controls.hasLineBInputs && idx >= 4
                ? 'line-b'
                : 'line'
            : rawSelect === 'mic-line' ||
                rawSelect === 'line' ||
                rawSelect === 'off' ||
                rawSelect === 'tape'
                ? rawSelect === 'tape' && chId > targetTrackCount
                    ? 'off'
                    : rawSelect
                : resolved.resolvedMachineId === 'fostex-x15' || chId > targetTrackCount
                    ? 'off'
                    : 'tape';
        const rawAudioIn = ch.audioInputChannel;
        const validAudioIn = typeof rawAudioIn === 'number' &&
            Number.isInteger(rawAudioIn) &&
            rawAudioIn >= 1 &&
            rawAudioIn <= AudioStandard_1.MAX_PHYSICAL_AUDIO_CHANNELS
            ? rawAudioIn
            : 1;
        const busLAssign = ch.busLAssign === 1 || ch.busLAssign === 3 ? ch.busLAssign : 'off';
        const busRAssign = ch.busRAssign === 2 || ch.busRAssign === 4 ? ch.busRAssign : 'off';
        const normalizedBusGroup = hw.controls.hasChannelBus12Off34Switch
            ? ch.busAssignGroup === '1-2' || ch.busAssignGroup === '3-4' || ch.busAssignGroup === 'off'
                ? ch.busAssignGroup
                : busLAssign === 1 || busRAssign === 2
                    ? '1-2'
                    : busLAssign === 3 || busRAssign === 4
                        ? '3-4'
                        : 'off'
            : undefined;
        const normalizedPgm = Array.isArray(ch.pgmAssign) && ch.pgmAssign.length >= 4
            ? Array.from({ length: assignCount }, (_, i) => Boolean(ch.pgmAssign?.[i]))
            : normalizedBusGroup
                ? normalizedBusGroup === '1-2'
                    ? [true, true, false, false]
                    : normalizedBusGroup === '3-4'
                        ? [false, false, true, true]
                        : [false, false, false, false]
                : hasTrackAssignMatrix
                    ? Array.from({ length: assignCount }, (_, i) => i === 0 ? busLAssign === 1 : i === 1 ? busRAssign === 2 : i === 2 ? busLAssign === 3 : i === 3 ? busRAssign === 4 : false)
                    : undefined;
        return {
            id: chId,
            preampModelId: typeof ch.preampModelId === 'string' && (0, MachineRegistry_1.isMachineDspImplemented)(ch.preampModelId)
                ? ch.preampModelId
                : resolved.resolvedMachineId,
            eqModelId: typeof ch.eqModelId === 'string' && (0, MachineRegistry_1.isMachineDspImplemented)(ch.eqModelId)
                ? ch.eqModelId
                : resolved.resolvedMachineId,
            audioInputDeviceId: typeof ch.audioInputDeviceId === 'string' && ch.audioInputDeviceId.trim().length > 0
                ? ch.audioInputDeviceId.trim()
                : 'default',
            audioInputChannel: validAudioIn,
            inputSelect: validSelect,
            ...(typeof ch.recArmed === 'boolean' ? { recArmed: ch.recArmed } : {}),
            monitorEnabled: Boolean(ch.monitorEnabled),
            monitorSource: ch.monitorSource === 'input' ? 'input' : 'channel',
            monitorLevel: typeof ch.monitorLevel === 'number' && Number.isFinite(ch.monitorLevel)
                ? Math.max(0, Math.min(1, ch.monitorLevel))
                : 0,
            trimDb: typeof ch.trimDb === 'number' && Number.isFinite(ch.trimDb) ? ch.trimDb : 0,
            ...(hw.controls.hasLineBInputs && chId >= 5
                ? {
                    lineBGain: typeof ch.lineBGain === 'number' && Number.isFinite(ch.lineBGain)
                        ? Math.max(0, Math.min(1, ch.lineBGain))
                        : 0,
                }
                : {}),
            eqLowMidFreqHz: typeof ch.eqLowMidFreqHz === 'number' && Number.isFinite(ch.eqLowMidFreqHz)
                ? ch.eqLowMidFreqHz
                : defaultLowHz,
            eqLowMidGainDb: typeof ch.eqLowMidGainDb === 'number' && Number.isFinite(ch.eqLowMidGainDb)
                ? ch.eqLowMidGainDb
                : 0,
            eqMidHighFreqHz: typeof ch.eqMidHighFreqHz === 'number' && Number.isFinite(ch.eqMidHighFreqHz)
                ? ch.eqMidHighFreqHz
                : defaultHighHz,
            eqMidHighGainDb: typeof ch.eqMidHighGainDb === 'number' && Number.isFinite(ch.eqMidHighGainDb)
                ? ch.eqMidHighGainDb
                : 0,
            auxMode: isFostex250
                ? 'post'
                : ch.auxMode === 'pre' || ch.auxMode === 'post'
                    ? ch.auxMode
                    : 'off',
            auxGain: typeof ch.auxGain === 'number' && Number.isFinite(ch.auxGain)
                ? Math.max(0, Math.min(1, ch.auxGain))
                : 0,
            auxPan: typeof ch.auxPan === 'number' && Number.isFinite(ch.auxPan)
                ? Math.max(-1, Math.min(1, ch.auxPan))
                : 0,
            ...(hasAux2
                ? {
                    aux2Mode: ch.aux2Mode === 'pre' || ch.aux2Mode === 'post' ? ch.aux2Mode : 'off',
                    aux2Gain: typeof ch.aux2Gain === 'number' && Number.isFinite(ch.aux2Gain)
                        ? Math.max(0, Math.min(1, ch.aux2Gain))
                        : 0,
                    aux2Pan: typeof ch.aux2Pan === 'number' && Number.isFinite(ch.aux2Pan)
                        ? Math.max(-1, Math.min(1, ch.aux2Pan))
                        : 0,
                }
                : {}),
            fader: typeof ch.fader === 'number' && Number.isFinite(ch.fader)
                ? Math.max(0, Math.min(1, ch.fader))
                : 0,
            pan: typeof ch.pan === 'number' && Number.isFinite(ch.pan)
                ? Math.max(-1, Math.min(1, ch.pan))
                : 0,
            busLAssign,
            busRAssign,
            ...(normalizedBusGroup ? { busAssignGroup: normalizedBusGroup } : {}),
            ...(hw.controls.hasDirectOutToRecordIn
                ? { directOutToRecordIn: Boolean(ch.directOutToRecordIn) }
                : {}),
            ...(hw.controls.hasMonmixBus
                ? {
                    monmixLevel: typeof ch.monmixLevel === 'number' && Number.isFinite(ch.monmixLevel)
                        ? Math.max(0, Math.min(1, ch.monmixLevel))
                        : typeof ch.tapeCueGain === 'number' && Number.isFinite(ch.tapeCueGain)
                            ? Math.max(0, Math.min(1, ch.tapeCueGain))
                            : 0,
                }
                : {}),
            ...(normalizedPgm ? { pgmAssign: normalizedPgm } : {}),
            tapeCueGain: typeof ch.tapeCueGain === 'number' && Number.isFinite(ch.tapeCueGain)
                ? Math.max(0, Math.min(1, ch.tapeCueGain))
                : 0,
            tapeCuePan: typeof ch.tapeCuePan === 'number' && Number.isFinite(ch.tapeCuePan)
                ? Math.max(-1, Math.min(1, ch.tapeCuePan))
                : 0,
            mute: Boolean(ch.mute),
            solo: Boolean(ch.solo),
        };
    };
    const rawChannels = Array.isArray(cloned.mixer?.channels) ? cloned.mixer.channels : [];
    const normalizedChannels = [];
    for (let i = 0; i < targetChannelCount; i++) {
        normalizedChannels.push(normalizeChannelEntry(rawChannels[i] ?? {}, i));
    }
    const rawLoop = cloned.loop;
    const normalizedIn = rawLoop && typeof rawLoop.inMeters === 'number' && Number.isFinite(rawLoop.inMeters) && rawLoop.inMeters >= 0
        ? rawLoop.inMeters
        : null;
    const normalizedOut = rawLoop && typeof rawLoop.outMeters === 'number' && Number.isFinite(rawLoop.outMeters) && rawLoop.outMeters >= 0
        ? rawLoop.outMeters
        : null;
    const loopValidOnLoad = normalizedIn !== null && normalizedOut !== null && normalizedOut > normalizedIn;
    const rawMasterFader = cloned.mixer?.masterFader;
    const normalizedMasterFader = typeof rawMasterFader === 'number' && Number.isFinite(rawMasterFader)
        ? Math.max(0, Math.min(1, rawMasterFader))
        : 0.7;
    const is246Controls = Boolean(hw.controls.hasDualTapeSpeed) ||
        Boolean(hw.controls.hasLineBInputs) ||
        Boolean(hw.controls.hasRearDbxSwitches);
    const defaultTracks = (0, Track_1.createInitialTrackStates)(targetTrackCount);
    const rawTracks = Array.isArray(cloned.tracks) ? cloned.tracks : [];
    const normalizedTracks = defaultTracks.map((def, idx) => {
        const existing = rawTracks[idx];
        if (!existing)
            return def;
        return {
            ...def,
            ...existing,
            id: idx + 1,
            recordings: Array.isArray(existing.recordings) ? existing.recordings : [],
        };
    });
    const normalizedTransport = {
        ...(cloned.transport ?? {
            state: 'STOP',
            positionMeters: 0,
            linearVelocityMetersPerSec: 0,
            headEngagement: 0,
            pitchFraction: 0,
            zeroReferenceMeters: 0,
        }),
        ...(is246Controls
            ? {
                tapeSpeedIps: cloned.transport?.tapeSpeedIps === 7.5 && hw.tapeSpeed.nominalSpeedIps === 7.5
                    ? 7.5
                    : cloned.transport?.tapeSpeedIps === 1.875
                        ? 1.875
                        : hw.tapeSpeed.nominalSpeedIps === 7.5 && cloned.transport?.tapeSpeedIps !== 3.75
                            ? 7.5
                            : 3.75,
                pitchEnabled: cloned.transport?.pitchEnabled !== undefined ? Boolean(cloned.transport.pitchEnabled) : true,
                memoryMeters: typeof cloned.transport?.memoryMeters === 'number' &&
                    Number.isFinite(cloned.transport.memoryMeters) &&
                    cloned.transport.memoryMeters >= 0
                    ? cloned.transport.memoryMeters
                    : null,
                zeroReturnMode: cloned.transport?.zeroReturnMode === 'play' ? 'play' : 'stop',
                rehearsalEnabled: Boolean(cloned.transport?.rehearsalEnabled),
            }
            : {}),
    };
    const normalizeTrackRecState = (v) => v === 'record-ready' || v === 'record' ? v : 'safe';
    const normalizedTrackRecStates = isFostex250
        ? [
            normalizeTrackRecState(cloned.trackRecStates?.[0]),
            normalizeTrackRecState(cloned.trackRecStates?.[1]),
            normalizeTrackRecState(cloned.trackRecStates?.[2]),
            normalizeTrackRecState(cloned.trackRecStates?.[3]),
        ]
        : undefined;
    const normalizedPhonesSource = isFostex250
        ? cloned.fostexPhonesSource === 'bus-1' ||
            cloned.fostexPhonesSource === 'bus-2' ||
            cloned.fostexPhonesSource === 'bus-3' ||
            cloned.fostexPhonesSource === 'bus-4' ||
            cloned.fostexPhonesSource === 'off'
            ? cloned.fostexPhonesSource
            : 'monmix'
        : undefined;
    const normalizedMeterMode = isFostex250
        ? cloned.fostexMeterMode === 'mixer'
            ? 'mixer'
            : 'recorder'
        : undefined;
    return {
        ...cloned,
        machineId: requestedId,
        sampleRate: (0, AudioStandard_1.resolveSessionSampleRate)(cloned.sampleRate, AudioStandard_1.PROJECT_SAMPLE_RATE),
        tracks: normalizedTracks,
        recordingMode: validMode,
        transport: normalizedTransport,
        ...(normalizedTrackRecStates ? { trackRecStates: normalizedTrackRecStates } : {}),
        ...(normalizedPhonesSource ? { fostexPhonesSource: normalizedPhonesSource } : {}),
        ...(normalizedMeterMode ? { fostexMeterMode: normalizedMeterMode } : {}),
        loop: {
            enabled: Boolean(rawLoop?.enabled) && loopValidOnLoad,
            inMeters: normalizedIn,
            outMeters: normalizedOut,
        },
        auxReturnGain: typeof cloned.auxReturnGain === 'number' && Number.isFinite(cloned.auxReturnGain)
            ? Math.max(0, Math.min(1, cloned.auxReturnGain))
            : 0,
        auxLoopback: Boolean(cloned.auxLoopback),
        phonesLevel: typeof cloned.phonesLevel === 'number' && Number.isFinite(cloned.phonesLevel)
            ? Math.max(0, Math.min(1, cloned.phonesLevel))
            : 0,
        mixer: {
            ...cloned.mixer,
            channels: normalizedChannels,
            masterFader: normalizedMasterFader,
            dbxGlobalEnabled: validDbx,
            ...(hw.controls.hasDolbyCServiceBypassOnly
                ? { dolbyCServiceBypass: Boolean(cloned.mixer?.dolbyCServiceBypass) }
                : {}),
            ...(hw.controls.hasDualAuxIn
                ? {
                    auxIn1Level: typeof cloned.mixer?.auxIn1Level === 'number' && Number.isFinite(cloned.mixer.auxIn1Level)
                        ? Math.max(0, Math.min(1, cloned.mixer.auxIn1Level))
                        : 1,
                    auxIn2Level: typeof cloned.mixer?.auxIn2Level === 'number' && Number.isFinite(cloned.mixer.auxIn2Level)
                        ? Math.max(0, Math.min(1, cloned.mixer.auxIn2Level))
                        : 1,
                }
                : {}),
            ...(hw.controls.hasRearDbxSwitches
                ? {
                    dbxTracks12Enabled: cloned.mixer?.dbxTracks12Enabled !== undefined
                        ? Boolean(cloned.mixer.dbxTracks12Enabled)
                        : validDbx,
                    dbxTracks34Enabled: cloned.mixer?.dbxTracks34Enabled !== undefined
                        ? Boolean(cloned.mixer.dbxTracks34Enabled)
                        : validDbx,
                    dbxTrack4SyncBypass: Boolean(cloned.mixer?.dbxTrack4SyncBypass),
                }
                : {}),
        },
        universalRouting: (0, UniversalRoutingEngine_1.ensureThreeChannelInsertSlots)(cloned.universalRouting ?? (0, UniversalRoutingEngine_1.createDefaultUniversalRoutingConfig)(hw.capabilities), hw.capabilities),
        ...(cloned.machineExtensions !== undefined ||
            requestedId === 'yamaha-mt44' ||
            requestedId === 'clarion-5500' ||
            requestedId === 'fostex-x15' ||
            requestedId === 'cutec-mr402'
            ? {
                machineExtensions: {
                    ...((0, MachineSessionExtensions_1.normalizeMachineSessionExtensions)(cloned.machineExtensions) ?? {}),
                    ...(requestedId === 'yamaha-mt44'
                        ? {
                            'yamaha-mt44': (0, MachineSessionExtensions_1.normalizeYamahaMt44SystemSessionExtension)(cloned.machineExtensions?.['yamaha-mt44']),
                        }
                        : {}),
                    ...(requestedId === 'clarion-5500'
                        ? {
                            'clarion-5500': (0, MachineSessionExtensions_1.normalizeClarion5500SystemSessionExtension)(cloned.machineExtensions?.['clarion-5500']),
                        }
                        : {}),
                    ...(requestedId === 'fostex-x15'
                        ? {
                            'fostex-x15': (0, MachineSessionExtensions_1.normalizeFostexX15SystemSessionExtension)(cloned.machineExtensions?.['fostex-x15'], Array.isArray(cloned.mixer?.channels) ? cloned.mixer.channels : undefined),
                        }
                        : {}),
                    ...(requestedId === 'cutec-mr402'
                        ? {
                            'cutec-mr402': (0, MachineSessionExtensions_1.normalizeCutecMr402SystemSessionExtension)(cloned.machineExtensions?.['cutec-mr402']),
                        }
                        : {}),
                },
            }
            : {}),
    };
}
function createInitialTascam244Session(params) {
    return createInitialSessionForMachine({
        ...params,
        machineId: MachineRegistry_1.DEFAULT_MACHINE_ID,
        title: params.title ?? 'Sesión CATSAM 244',
    });
}
