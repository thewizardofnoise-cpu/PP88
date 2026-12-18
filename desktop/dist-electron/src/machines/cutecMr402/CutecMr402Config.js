"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CutecMr402Machine = exports.CUTEC_MR402_HARDWARE_CONFIG = exports.CUTEC_MR402_CAPABILITIES = exports.CUTEC_MR402_INSERTION_POINTS = exports.CUTEC_MR402_BUSES = exports.CUTEC_MR402_CASSETTE_FORMAT = void 0;
const CassetteFormat_1 = require("../../cassette/CassetteFormat");
const CutecMr402HeadStage_1 = require("../../dsp/heads/CutecMr402HeadStage");
const PreampCutecMr402_1 = require("../../dsp/preamps/PreampCutecMr402");
const Machine_1 = require("../Machine");
const CutecMr402Routing_1 = require("./CutecMr402Routing");
/**
 * Formato de cinta del CUTEC MR402 (1983):
 * Compact Cassette Type II (CrO₂) estándar utilizado de forma unidireccional
 * con 4 pistas independientes a 3¾ ips (9,525 cm/s).
 * C-90 ofrece 22,5 minutos continuos (Ian Gilby, E&MM junio 1983, p. 74).
 */
exports.CUTEC_MR402_CASSETTE_FORMAT = {
    ...CassetteFormat_1.TASCAM_244_CASSETTE_FORMAT,
    formatId: 'tascam-244-special-4-track',
    nominalSpeedMetersPerSec: 0.09525, // 3-3/4 ips (VERIFIED)
};
exports.CUTEC_MR402_BUSES = [
    {
        id: 'track-1',
        label: 'Pista 1 (Canal 1)',
        channelFormat: 'mono',
        recordAssignableTracks: [1],
        physicalHardwareBus: true,
    },
    {
        id: 'track-2',
        label: 'Pista 2 (Canal 2)',
        channelFormat: 'mono',
        recordAssignableTracks: [2],
        physicalHardwareBus: true,
    },
    {
        id: 'track-3',
        label: 'Pista 3 (Canal 3)',
        channelFormat: 'mono',
        recordAssignableTracks: [3],
        physicalHardwareBus: true,
    },
    {
        id: 'track-4',
        label: 'Pista 4 (Canal 4)',
        channelFormat: 'mono',
        recordAssignableTracks: [4],
        physicalHardwareBus: true,
    },
    {
        id: 'send-bounce-bus',
        label: 'Bus SEND (Bounce c/ compensación HF)',
        channelFormat: 'mono',
        recordAssignableTracks: [1, 2, 3, 4],
        physicalHardwareBus: true,
    },
];
exports.CUTEC_MR402_INSERTION_POINTS = (() => {
    const points = [];
    for (let ch = 1; ch <= 4; ch++) {
        points.push({
            id: `ch-${ch}:post-preamp`,
            location: 'post-preamp',
            scope: 'channel',
            scopeIndex: ch,
            label: `CH ${ch} Preamp → Fader RECORD`,
            signalPositionDescription: 'Etapa de entrada MIC (-60 dBV) / LINE (-20 dBV) hacia fader RECORD LEVEL.',
            channelFormat: 'mono',
            availableInSignalPath: true,
            physicalHardwareJack: false,
            virtualExternal: true,
        });
        points.push({
            id: `ch-${ch}:post-eq`,
            location: 'post-eq',
            scope: 'channel',
            scopeIndex: ch,
            label: `CH ${ch} Post-EQ (1 & 2)`,
            signalPositionDescription: 'Dos ranuras de inserción mono en serie posteriores al módulo EQ intercambiable del canal.',
            channelFormat: 'mono',
            availableInSignalPath: true,
            physicalHardwareJack: false,
            virtualExternal: true,
        });
    }
    points.push({
        id: 'master:master-bus',
        location: 'master-bus',
        scope: 'master',
        label: 'Mixdown Out (-20 dBV)',
        signalPositionDescription: 'Bus estéreo MIXDOWN antes de las dos salidas RCA paralelas (-20 dBV).',
        channelFormat: 'stereo',
        availableInSignalPath: true,
        physicalHardwareJack: true,
        virtualExternal: true,
    });
    return points;
})();
exports.CUTEC_MR402_CAPABILITIES = {
    machineId: 'cutec-mr402',
    displayName: 'CUTEC MR402 (1983)',
    releaseYear: 1983,
    channelCount: 4,
    trackCount: 4,
    signalArchitecture: {
        mixerChannels: 4,
        recorderTracks: 4,
        playbackChannels: 4,
        masterOutputs: 2,
        auxSends: 0,
        auxReturns: 0,
        architectureSummary: '4 canales (MIC/LINE, RECORD LEVEL 45mm, OUTPUT LEVEL, PAN, REC/PLAY/SEND) -> 4 pistas 3¾ ips Type II sin NR/EQ -> Mixdown estéreo + Monitor mono T1–4',
    },
    supportedCassetteFormats: ['tascam-244-special-4-track'],
    maxSimultaneousRecordings: {
        sync: 4,
        'four-channel': 4,
    },
    machineBuses: exports.CUTEC_MR402_BUSES,
    insertionPoints: exports.CUTEC_MR402_INSERTION_POINTS,
};
/**
 * Contrato de especificaciones técnicas y niveles de certeza del CUTEC MR402 (1983).
 *
 * Fuentes documentadas:
 *  - Ian Gilby, "Cutec MR402", Electronics & Music Maker, junio de 1983, pp. 74–76.
 *  - Mike Beecher, "Fourplay", One Two Testing, junio de 1984.
 *  - Mix Magazine, julio de 1984 (tabla comparativa).
 */
exports.CUTEC_MR402_HARDWARE_CONFIG = {
    identity: {
        machineId: 'cutec-mr402',
        displayName: 'CUTEC MR402 (1983)',
        shortName: 'CUTEC MR402',
        manufacturer: 'CUTEC',
        releaseYear: 1983,
        implementationStatus: 'full-dsp',
    },
    tapeSpeed: {
        nominalSpeedIps: 3.75,
        nominalSpeedCmPerSec: 9.525,
        nominalSpeedMetersPerSec: 0.09525,
    },
    cassette: {
        supportedFormats: ['tascam-244-special-4-track'],
        defaultFormatSpec: exports.CUTEC_MR402_CASSETTE_FORMAT,
        supportedLengths: ['C-60', 'C-90'],
        defaultLengthCode: 'C-90',
        recommendedFormulations: ['tdk-sa', 'maxell-udxl-ii', 'ampex-grand-master-ii', 'scotch-master-ii'],
    },
    transport: {
        nominalSpeedIps: (0, Machine_1.param)(3.75, 'VERIFIED', 'Ian Gilby, E&MM junio 1983, p. 74 & p. 76: velocidad fija 3¾ ips (9,525 cm/s).'),
        nominalSpeedCmPerSec: (0, Machine_1.param)(9.525, 'VERIFIED', '3¾ ips = 9,525 cm/s (E&MM junio 1983; One Two Testing junio 1984).'),
        pitchRangeFraction: (0, Machine_1.param)(0.1, 'VERIFIED', 'E&MM junio 1983, p. 74–76: control de pitch variable ±10% con retén central.'),
        motorCount: (0, Machine_1.param)(1, 'APPROXIMATION', 'Transporte lógico de cassette con motor único inferido; despiece electromecánico exacto PENDING.'),
        wowFlutterPeakDinPercent: (0, Machine_1.param)(0.08, 'APPROXIMATION', 'Cifra de fluctuación típica reconstruida para mecánica 3¾ ips de 1983; medición oficial PENDING (no publicada en E&MM / OTT).'),
        wowFlutterRmsJisPercent: (0, Machine_1.param)(0.05, 'APPROXIMATION', 'Fluctuación RMS aproximada para 3¾ ips; especificación oficial W&F PENDING.'),
        standardSpeed1875Ips: (0, Machine_1.param)(null, 'NOT_APPLICABLE', 'CUTEC MR402 opera únicamente a velocidad fija de 3¾ ips.'),
        capstanRampSeconds: (0, Machine_1.param)(0.06, 'APPROXIMATION', 'Ligero retardo de actuación de botones lógicos documentado en E&MM junio 1983 ("slight delay between pressing button and mechanism acting").'),
        shuttleMaxSpeedMultiplier: (0, Machine_1.param)(14.5, 'APPROXIMATION', 'Velocidad de bobinado rápido aproximada (~105 s C-90).'),
        shuttleAccelMetersPerSec2: (0, Machine_1.param)(4.5, 'APPROXIMATION', 'Aceleración mecánica aproximada de bobinado.'),
        headActuationSeconds: (0, Machine_1.param)(0.065, 'APPROXIMATION', 'Tiempo de acoplamiento mecánico tras pulsación lógica (~65 ms, consistente con ligero retardo documentado en E&MM 1983).'),
    },
    heads: {
        recPlayMaterial: (0, Machine_1.param)('Permalloy combinado Record/Playback (2 cabezales)', 'VERIFIED', 'E&MM junio 1983: diseño de 2 cabezales (sin cabezal repro separado ni monitorización off-tape simultánea en pista grabando).'),
        eraseMaterial: (0, Machine_1.param)('Ferrita (cabezal de borrado independiente)', 'VERIFIED', 'Configuración estándar de 2 cabezales (Borrado + R/P).'),
        tapeEqMicroseconds: (0, Machine_1.param)(70, 'VERIFIED', 'E&MM junio 1983, p. 74: requiere cinta High Bias Type II CrO₂ (ecualización estándar 70 μs; p. ej. TDK SA).'),
        effectiveGapMeters: (0, Machine_1.param)(null, 'PENDING', 'Ancho físico del entrehierro del cabezal R/P no publicado en E&MM, OTT ni Mix (1983–1984).'),
        prototypeGapMeters: CutecMr402HeadStage_1.CUTEC_MR402_HEAD_PROFILE.prototypeEffectiveGapMeters,
        eraseToRecGapMeters: CutecMr402HeadStage_1.CUTEC_MR402_HEAD_PROFILE.eraseToRecGapMeters,
        crosstalkFloorDb: CutecMr402HeadStage_1.CUTEC_MR402_HEAD_PROFILE.crosstalkAttenuationDb,
        headBumpFreqHz: CutecMr402HeadStage_1.CUTEC_MR402_HEAD_PROFILE.headBumpFreqHz,
        headBumpGainDb: CutecMr402HeadStage_1.CUTEC_MR402_HEAD_PROFILE.headBumpGainDb,
        headBumpQ: CutecMr402HeadStage_1.CUTEC_MR402_HEAD_PROFILE.headBumpQ,
        nominalAzimuthLossDb: CutecMr402HeadStage_1.CUTEC_MR402_HEAD_PROFILE.nominalAzimuthLossDb,
        azimuthSensitivityScale: CutecMr402HeadStage_1.CUTEC_MR402_HEAD_PROFILE.azimuthSensitivityScale,
        recordCoreLossCornerHz: CutecMr402HeadStage_1.CUTEC_MR402_HEAD_PROFILE.recordCoreLossCornerHz,
        playbackCoreLossCornerHz: CutecMr402HeadStage_1.CUTEC_MR402_HEAD_PROFILE.playbackCoreLossCornerHz,
        headGeometry: {
            mediumFamily: 'compact-cassette',
            tapeWidthMm: 3.81,
            arrangementLabel: '2 cabezales (Borrado Ferrita + R/P Permalloy)',
            readingDirection: 'unidirectional-forward',
            supportedSpeedsIps: [3.75],
            nominalEqMicroseconds: 70,
            supportedNrSystems: ['none'],
            nominalAzimuthDeg: 0,
            azimuthToleranceDeg: 0.14,
            pickupTracks: CassetteFormat_1.COMPACT_CASSETTE_4TRACK_TRANSVERSE_LAYOUT.map((t) => ({
                trackIndex: t.logicalTrackIndex,
                centerMm: t.centerMm,
                pickupWidthMm: t.widthMm,
                direction: t.direction,
                role: t.role,
            })),
        },
    },
    tapeStage: {
        hfSplitterHz: (0, Machine_1.param)(13800, 'APPROXIMATION', 'Consistente con respuesta máxima publicada de 14 kHz (E&MM junio 1983).'),
        playbackEqCornerHz: (0, Machine_1.param)(2274, 'VERIFIED', 'Constante estándar IEC II 70 μs = 2273,6 Hz.'),
        playbackEqShelfDb: (0, Machine_1.param)(1.5, 'APPROXIMATION', 'Balance electroacústico neto IEC II 70 μs a 3¾ ips (sin pico artificial de +13 dB ni EQ de usuario).'),
        solDriveScale: (0, Machine_1.param)(1.08, 'APPROXIMATION', 'Compresión HF Type II a 3¾ ips ajustada para caída progresiva hacia 14 kHz.'),
        noiseScale: (0, Machine_1.param)(8.5, 'APPROXIMATION', 'Piso de ruido calibrado con S/N publicado de 54 dB sin Dolby/dbx (E&MM junio 1983, p. 76).'),
        hysteresisMemory: (0, Machine_1.param)(0.06, 'APPROXIMATION', 'Histéresis magnética aproximada.'),
        imModulationDepth: (0, Machine_1.param)(0.015, 'APPROXIMATION', 'Intermodulación magnética aproximada.'),
    },
    bias: {
        oscillatorFrequencyHz: (0, Machine_1.param)(null, 'PENDING', 'Frecuencia exacta del oscilador de borrado/bias no publicada en las reseñas de época.'),
        recommendedTapeType: (0, Machine_1.param)('Type II High Bias CrO₂ (TDK SA / C-60 o C-90; evitar C-120)', 'VERIFIED', 'E&MM junio 1983, p. 74: diseñado específicamente para cinta de cromo/CrO₂.'),
    },
    preamp: PreampCutecMr402_1.CUTEC_MR402_PREAMP_HARDWARE_CONFIG,
    equalizer: {
        topology: 'none',
        circuitModel: 'cutec-mr402',
        lowMidMinHz: (0, Machine_1.param)(0, 'NOT_APPLICABLE', 'Sin EQ de canal en CUTEC MR402.'),
        lowMidMaxHz: (0, Machine_1.param)(0, 'NOT_APPLICABLE', 'Sin EQ de canal en CUTEC MR402.'),
        midHighMinHz: (0, Machine_1.param)(0, 'NOT_APPLICABLE', 'Sin EQ de canal en CUTEC MR402.'),
        midHighMaxHz: (0, Machine_1.param)(0, 'NOT_APPLICABLE', 'Sin EQ de canal en CUTEC MR402.'),
        gainRangeDb: (0, Machine_1.param)(0, 'NOT_APPLICABLE', 'Sin controles tonales ni filtros por canal.'),
        defaultQ: (0, Machine_1.param)(0, 'NOT_APPLICABLE', 'Sin EQ integrado (NOT_APPLICABLE).'),
    },
    noiseReduction: {
        system: 'none',
        type: (0, Machine_1.param)('Sin reducción de ruido (sin Dolby B/C ni dbx)', 'VERIFIED', 'E&MM junio 1983, p. 74–76: ausencia deliberada de sistema NR integrado.'),
        enabledByDefault: false,
        switchable: false,
        encoderCount: (0, Machine_1.param)(0, 'NOT_APPLICABLE', 'Sin codificadores NR.'),
        decoderCount: (0, Machine_1.param)(0, 'NOT_APPLICABLE', 'Sin decodificadores NR.'),
        measuredCurveCalibration: (0, Machine_1.param)(null, 'NOT_APPLICABLE', 'Sin reducción de ruido.'),
    },
    busesAndInserts: {
        auxFormat: 'mono',
        machineBuses: exports.CUTEC_MR402_BUSES,
        insertionPoints: exports.CUTEC_MR402_INSERTION_POINTS,
    },
    recording: {
        supportedModes: ['sync', 'four-channel'],
        defaultMode: 'four-channel',
        maxSimultaneousRecordings: {
            sync: 4,
            'four-channel': 4,
        },
        maxBouncesPerSession: 4,
        requireFourChannelPreErase: false,
        resolveRouting: CutecMr402Routing_1.resolveCutecMr402RecordingRouting,
    },
    controls: {
        hasPitchControl: true,
        hasPitchEnableSwitch: false,
        hasDualTapeSpeed: false,
        hasZeroReturn: false,
        hasDirectAccessJacks: false,
        hasDedicatedTapeCueMixer: false,
        hasDbxSwitch: false,
        hasFourChannelRecMode: true,
        counterDigits: 3,
        hasRemotePunchPedal: true,
        meterType: 'vu-mechanical',
        channelCount: 4,
        trackCount: 4,
    },
    signalArchitecture: exports.CUTEC_MR402_CAPABILITIES.signalArchitecture,
    capabilities: exports.CUTEC_MR402_CAPABILITIES,
    validationTargets: {
        publishedFreqMinHz: (0, Machine_1.param)(40, 'APPROXIMATION', 'Límite inferior aproximado para cassette CrO₂ a 3¾ ips; límite superior documentado 14 kHz (E&MM junio 1983).'),
        publishedFreqMaxHz: (0, Machine_1.param)(14000, 'VERIFIED', 'Ian Gilby, E&MM junio 1983, p. 76: respuesta en frecuencia hasta 14 kHz.'),
        publishedFreqToleranceDb: (0, Machine_1.param)(3, 'APPROXIMATION', 'Tolerancia ±3 dB típica (tolerancia exacta no publicada: PENDING).'),
        publishedThdPercentAt315Hz0Vu: (0, Machine_1.param)(1.8, 'APPROXIMATION', 'THD aproximado para cinta Type II sin NR a 0 VU (dato de fábrica PENDING).'),
        publishedSnrDb: (0, Machine_1.param)(54, 'VERIFIED', 'Ian Gilby, E&MM junio 1983, p. 76: relación señal/ruido publicada de 54 dB (sin NR).'),
        publishedSnrDbxIhfADb: (0, Machine_1.param)(null, 'NOT_APPLICABLE', 'El MR402 no incluye dbx ni Dolby.'),
    },
};
class CutecMr402Machine {
    capabilities = exports.CUTEC_MR402_CAPABILITIES;
    hardwareConfig = exports.CUTEC_MR402_HARDWARE_CONFIG;
    getMaxSimultaneousRecordings(mode, availablePhysicalInputs) {
        const cap = this.capabilities.maxSimultaneousRecordings[mode] ?? 4;
        return Math.max(0, Math.min(cap, Math.floor(availablePhysicalInputs)));
    }
}
exports.CutecMr402Machine = CutecMr402Machine;
