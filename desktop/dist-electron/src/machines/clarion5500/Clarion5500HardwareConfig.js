"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Clarion5500Machine = exports.CLARION_5500_HARDWARE_CONFIG = exports.CLARION_5500_CAPABILITIES = exports.CLARION_5500_MACHINE_BUSES = exports.CLARION_5500_HARDWARE_CASSETTE_FORMAT = void 0;
exports.resolveClarion5500RecordingRouting = resolveClarion5500RecordingRouting;
exports.buildClarion5500InsertionPoints = buildClarion5500InsertionPoints;
const EqClarion5500_1 = require("../../dsp/equalizers/EqClarion5500");
const PreampClarion5500_1 = require("../../dsp/preamps/PreampClarion5500");
const Machine_1 = require("../Machine");
const Clarion5500Config_1 = require("./Clarion5500Config");
exports.CLARION_5500_HARDWARE_CASSETTE_FORMAT = {
    ...Clarion5500Config_1.CLARION_XD5500_CASSETTE_FORMAT,
};
function resolveClarion5500RecordingRouting(_mode, channels, availablePhysicalInputs) {
    const maxTracks = Math.max(0, Math.min(4, Math.floor(availablePhysicalInputs) || 4));
    const assignments = [];
    const armedTrackIndices = [];
    for (let i = 0; i < Math.min(4, channels.length); i++) {
        const idx = i;
        const ch = channels[idx];
        if (ch.recArmed === true && assignments.length < maxTracks) {
            assignments.push({
                trackIndex: idx,
                sourceType: 'direct',
                contributingChannels: [idx],
            });
            armedTrackIndices.push(idx);
        }
    }
    return {
        valid: true,
        assignments,
        armedTrackIndices,
    };
}
exports.CLARION_5500_MACHINE_BUSES = [
    {
        id: 'machine-bus-1',
        label: 'XD-5500 TRACK 1 OUT / RCA 1',
        channelFormat: 'mono',
        recordAssignableTracks: [1],
        physicalHardwareBus: true,
    },
    {
        id: 'machine-bus-2',
        label: 'XD-5500 TRACK 2 OUT / RCA 2',
        channelFormat: 'mono',
        recordAssignableTracks: [2],
        physicalHardwareBus: true,
    },
    {
        id: 'machine-bus-3',
        label: 'XD-5500 TRACK 3 OUT / RCA 3',
        channelFormat: 'mono',
        recordAssignableTracks: [3],
        physicalHardwareBus: true,
    },
    {
        id: 'machine-bus-4',
        label: 'XD-5500 TRACK 4 OUT / RCA 4',
        channelFormat: 'mono',
        recordAssignableTracks: [4],
        physicalHardwareBus: true,
    },
    {
        id: 'machine-bus-l',
        label: 'XA-5500 MIXER BUS L (Pre-Master)',
        channelFormat: 'mono',
        recordAssignableTracks: [1, 3],
        physicalHardwareBus: true,
    },
    {
        id: 'machine-bus-r',
        label: 'XA-5500 MIXER BUS R (Pre-Master)',
        channelFormat: 'mono',
        recordAssignableTracks: [2, 4],
        physicalHardwareBus: true,
    },
    {
        id: 'machine-aux-bus',
        label: 'XA-5500 ECHO / XD SEND / RHYTHM BUS',
        channelFormat: 'stereo',
        recordAssignableTracks: [],
        physicalHardwareBus: true,
    },
];
function buildClarion5500InsertionPoints() {
    const points = [];
    for (let ch = 1; ch <= 4; ch++) {
        points.push({
            id: `ch-${ch}:pre-preamp`,
            location: 'pre-preamp',
            scope: 'channel',
            scopeIndex: ch,
            label: `XA-5500 CH ${ch} · Entrada MIC/LINE/Hi-Z`,
            signalPositionDescription: 'Antes del preamplificador de canal del XA-5500',
            channelFormat: 'mono',
            availableInSignalPath: false,
            physicalHardwareJack: false,
            virtualExternal: true,
        }, {
            id: `ch-${ch}:post-preamp`,
            location: 'post-preamp',
            scope: 'channel',
            scopeIndex: ch,
            label: `XA-5500 CH ${ch} · Post-PRE`,
            signalPositionDescription: 'Tras el preamplificador del canal XA-5500',
            channelFormat: 'mono',
            availableInSignalPath: true,
            physicalHardwareJack: false,
            virtualExternal: true,
        }, {
            id: `ch-${ch}:pre-eq`,
            location: 'pre-eq',
            scope: 'channel',
            scopeIndex: ch,
            label: `XA-5500 CH ${ch} · Pre-EQ`,
            signalPositionDescription: 'Antes del ecualizador Bass/Treble del XA-5500',
            channelFormat: 'mono',
            availableInSignalPath: false,
            physicalHardwareJack: false,
            virtualExternal: true,
        }, {
            id: `ch-${ch}:post-eq`,
            location: 'post-eq',
            scope: 'channel',
            scopeIndex: ch,
            label: `XA-5500 CH ${ch} · Post-EQ`,
            signalPositionDescription: 'Tras el ecualizador del canal XA-5500',
            channelFormat: 'mono',
            availableInSignalPath: true,
            physicalHardwareJack: false,
            virtualExternal: true,
        }, {
            id: `ch-${ch}:pre-fader`,
            location: 'pre-fader',
            scope: 'channel',
            scopeIndex: ch,
            label: `XA-5500 CH ${ch} · Pre-Fader`,
            signalPositionDescription: 'Antes del fader de canal del XA-5500',
            channelFormat: 'mono',
            availableInSignalPath: false,
            physicalHardwareJack: false,
            virtualExternal: true,
        }, {
            id: `ch-${ch}:post-fader`,
            location: 'post-fader',
            scope: 'channel',
            scopeIndex: ch,
            label: `XA-5500 CH ${ch} · Post-Fader`,
            signalPositionDescription: 'Después del fader de canal del XA-5500',
            channelFormat: 'mono',
            availableInSignalPath: false,
            physicalHardwareJack: false,
            virtualExternal: true,
        }, {
            id: `tape-${ch}:tape-playback`,
            location: 'tape-playback',
            scope: 'tape-track',
            scopeIndex: ch,
            label: `XD-5500 TRK ${ch} · Playback / Send Loop`,
            signalPositionDescription: 'Retorno de cinta 2 cabezales del XD-5500 hacia canal RCA',
            channelFormat: 'mono',
            availableInSignalPath: false,
            physicalHardwareJack: true,
            virtualExternal: false,
        });
    }
    points.push({
        id: 'machine-aux-bus:aux-bus',
        location: 'aux-bus',
        scope: 'auxiliary-bus',
        label: 'XA-5500 Analog Echo / XD Send Loop',
        signalPositionDescription: 'Lazo de envío XD Send y unidad de eco analógica XA-5500',
        channelFormat: 'stereo',
        availableInSignalPath: false,
        physicalHardwareJack: true,
        virtualExternal: false,
    }, {
        id: 'master:master-bus',
        location: 'master-bus',
        scope: 'master',
        label: 'XA-5500 MASTER STEREO OUT L/R (Post-Graphic EQ 7 Bandas)',
        signalPositionDescription: 'Salida estéreo maestra del XA-5500 tras Graphic EQ 7 bandas y Master Level',
        channelFormat: 'stereo',
        availableInSignalPath: true,
        physicalHardwareJack: true,
        virtualExternal: true,
    });
    return points;
}
exports.CLARION_5500_CAPABILITIES = {
    machineId: 'clarion-5500',
    displayName: 'Clarion XD-5500 + XA-5500 (1983)',
    releaseYear: 1983,
    channelCount: 4,
    trackCount: 4,
    signalArchitecture: {
        mixerChannels: 4,
        recorderTracks: 4,
        playbackChannels: 4,
        masterOutputs: 2,
        auxSends: 1,
        auxReturns: 1,
        architectureSummary: 'Mezclador XA-5500 de 4 canales + grabador XD-5500 de 4 pistas físicas (3¾ ips Dolby B) + deck maestro estéreo secundario independiente y envío Echo/XD.',
    },
    supportedCassetteFormats: ['tascam-244-special-4-track', 'conventional-stereo-cassette'],
    maxSimultaneousRecordings: {
        sync: 4,
        'four-channel': 4,
    },
    machineBuses: exports.CLARION_5500_MACHINE_BUSES,
    insertionPoints: buildClarion5500InsertionPoints(),
};
exports.CLARION_5500_HARDWARE_CONFIG = {
    identity: {
        machineId: 'clarion-5500',
        displayName: exports.CLARION_5500_CAPABILITIES.displayName,
        shortName: 'CLARION XD/XA-5500',
        manufacturer: 'Clarion',
        releaseYear: 1983,
        implementationStatus: 'full-dsp',
    },
    tapeSpeed: Clarion5500Config_1.CLARION_5500_CONFIG.xd5500.tapeSpeed,
    cassette: {
        supportedFormats: ['tascam-244-special-4-track', 'conventional-stereo-cassette'],
        defaultFormatSpec: exports.CLARION_5500_HARDWARE_CASSETTE_FORMAT,
        supportedLengths: ['C-60', 'C-90'],
        defaultLengthCode: 'C-60',
        recommendedFormulations: ['tdk-sa', 'maxell-udxl-ii'],
    },
    transport: Clarion5500Config_1.CLARION_5500_CONFIG.xd5500.transport,
    heads: Clarion5500Config_1.CLARION_5500_CONFIG.xd5500.heads,
    tapeStage: Clarion5500Config_1.CLARION_5500_CONFIG.xd5500.tapeStage,
    bias: Clarion5500Config_1.CLARION_5500_CONFIG.xd5500.bias,
    preamp: PreampClarion5500_1.CLARION_5500_PREAMP_HARDWARE_CONFIG,
    equalizer: EqClarion5500_1.CLARION_5500_EQUALIZER_HARDWARE_CONFIG,
    noiseReduction: Clarion5500Config_1.CLARION_5500_CONFIG.xd5500.noiseReduction,
    busesAndInserts: {
        auxFormat: 'stereo',
        machineBuses: exports.CLARION_5500_MACHINE_BUSES,
        insertionPoints: exports.CLARION_5500_CAPABILITIES.insertionPoints,
    },
    recording: {
        supportedModes: ['sync', 'four-channel'],
        defaultMode: 'four-channel',
        maxSimultaneousRecordings: exports.CLARION_5500_CAPABILITIES.maxSimultaneousRecordings,
        maxBouncesPerSession: 4,
        requireFourChannelPreErase: false,
        resolveRouting: resolveClarion5500RecordingRouting,
    },
    controls: {
        hasPitchControl: true,
        hasZeroReturn: true,
        hasMemorySearch: true,
        hasDirectAccessJacks: false,
        hasDedicatedTapeCueMixer: false,
        auxSendCount: 1,
        trackAssignButtonCount: 4,
        hasDbxSwitch: false,
        hasFourChannelRecMode: true,
        hasSecondaryStereoDeck: true,
        counterDigits: 3,
        meterType: 'led-bar',
        channelCount: 4,
        trackCount: 4,
    },
    signalArchitecture: exports.CLARION_5500_CAPABILITIES.signalArchitecture,
    capabilities: exports.CLARION_5500_CAPABILITIES,
    validationTargets: {
        publishedFreqMinHz: (0, Machine_1.param)(35, 'APPROXIMATION', 'Rango útil a doble velocidad 3¾ ips'),
        publishedFreqMaxHz: (0, Machine_1.param)(16000, 'APPROXIMATION', 'Respuesta a 3¾ ips con cinta CrO2'),
        publishedFreqToleranceDb: (0, Machine_1.param)(3, 'APPROXIMATION', 'Tolerancia nominal ±3 dB'),
        publishedThdPercentAt315Hz0Vu: (0, Machine_1.param)(1.0, 'APPROXIMATION', 'Distorsión armónica típica a 0 VU'),
        publishedSnrDb: (0, Machine_1.param)(58, 'APPROXIMATION', 'Relación señal/ruido con Dolby B activo'),
        publishedSnrDbxIhfADb: (0, Machine_1.param)(null, 'NOT_APPLICABLE', 'Clarion XD-5500 usa Dolby B, no DBX'),
    },
};
class Clarion5500Machine {
    capabilities = exports.CLARION_5500_CAPABILITIES;
    config = Clarion5500Config_1.CLARION_5500_CONFIG;
    hardwareConfig = exports.CLARION_5500_HARDWARE_CONFIG;
    getMaxSimultaneousRecordings(mode, availablePhysicalInputs) {
        const machineCap = this.capabilities.maxSimultaneousRecordings[mode] ?? 4;
        return Math.max(0, Math.min(machineCap, Math.floor(availablePhysicalInputs)));
    }
}
exports.Clarion5500Machine = Clarion5500Machine;
