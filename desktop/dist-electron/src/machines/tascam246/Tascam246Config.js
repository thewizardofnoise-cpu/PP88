"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Tascam246Machine = exports.TASCAM_246_HARDWARE_CONFIG = exports.TASCAM_246_CAPABILITIES = exports.TASCAM_246_MACHINE_BUSES = exports.TASCAM_246_CONFIG = void 0;
exports.buildTascam246InsertionPoints = buildTascam246InsertionPoints;
const CassetteFormat_1 = require("../../cassette/CassetteFormat");
const Machine_1 = require("../Machine");
const Tascam246Routing_1 = require("./Tascam246Routing");
/**
 * Hardware profile for the TASCAM 246 Portastudio (1985).
 * Verified facts from User/Service Manuals are marked VERIFIED;
 * internal component values or approximations are explicitly labeled APPROXIMATION / PENDING.
 */
exports.TASCAM_246_CONFIG = {
    transport: {
        nominalSpeedIps: (0, Machine_1.param)(3.75, 'VERIFIED', 'Manual TASCAM 246: Velocidad alta 3¾ ips (9,5 cm/s)'),
        nominalSpeedCmPerSec: (0, Machine_1.param)(9.525, 'VERIFIED', 'Manual TASCAM 246: 9,5 cm/s (conmutable a 1⅞ ips / 4,8 cm/s)'),
        pitchRangeFraction: (0, Machine_1.param)(0.12, 'VERIFIED', 'Manual TASCAM 246: Control de Pitch ±12 % con interruptor ON/OFF'),
        motorCount: (0, Machine_1.param)(3, 'VERIFIED', 'Manual TASCAM 246: 3 motores (Capstan servo DC, Carretes DC, Motor auxiliar/cabezales DC)'),
        wowFlutterPeakDinPercent: (0, Machine_1.param)(0.06, 'VERIFIED', 'Manual TASCAM 246: Fluttuación ≤ 0,06 % (3¾ ips)'),
        wowFlutterRmsJisPercent: (0, Machine_1.param)(0.04, 'APPROXIMATION', 'Estimación WRMS JIS equivalente a 3¾ ips (manual publica ≤ 0,06 %)'),
        standardSpeed1875Ips: (0, Machine_1.param)(1.875, 'VERIFIED', 'Manual TASCAM 246: Selector mecánico de doble velocidad 1⅞ ips (4,8 cm/s) y 3¾ ips (9,5 cm/s)'),
        capstanRampSeconds: (0, Machine_1.param)(0.16, 'APPROXIMATION', 'Rampa servo de capstan DC'),
        shuttleMaxSpeedMultiplier: (0, Machine_1.param)(14, 'APPROXIMATION', 'Velocidad máxima de bobinado rápido FF/REW / SEARCH'),
        shuttleAccelMetersPerSec2: (0, Machine_1.param)(2.6, 'APPROXIMATION', 'Aceleración del motor DC de carretes'),
        headActuationSeconds: (0, Machine_1.param)(0.13, 'APPROXIMATION', 'Actuación del puente de cabezales por motor DC auxiliar'),
    },
    heads: {
        recPlayMaterial: (0, Machine_1.param)('Hard Permalloy Laminated 4-ch', 'VERIFIED', 'Manual TASCAM 246: Cabezal combinado R/P Hard Permalloy de núcleo laminado 4 canales'),
        eraseMaterial: (0, Machine_1.param)('Ferrite 4-ch', 'VERIFIED', 'Manual TASCAM 246: Cabezal de borrado Ferrite 4 pistas'),
        tapeEqMicroseconds: (0, Machine_1.param)(70, 'VERIFIED', 'Manual TASCAM 246: Cinta High Bias Type II CrO2 (70 μs)'),
        effectiveGapMeters: (0, Machine_1.param)(0.00000235, 'APPROXIMATION', 'Gap efectivo calibrado del cabezal Hard Permalloy laminado (2,35 µm vs 3,2 µm en 244 -> corte Wallace -3 dB ≈ 18,0 kHz a 3¾ ips)'),
        eraseToRecGapMeters: (0, Machine_1.param)(0.012, 'APPROXIMATION', 'Separación física estimada entre cabezal de borrado Ferrite y cabezal R/P Hard Permalloy'),
        crosstalkFloorDb: (0, Machine_1.param)(78, 'APPROXIMATION', 'Mayor aislamiento entre pistas adyacentes (~78 dB vs ~73 dB en 244) por apantallamiento laminado Hard Permalloy'),
        headBumpFreqHz: (0, Machine_1.param)(74, 'APPROXIMATION', 'Frecuencia de contorno de graves del bloque laminado Hard Permalloy 246'),
        headBumpGainDb: (0, Machine_1.param)(0.55, 'APPROXIMATION', 'Menor ondulación head-bump (+0,55 dB vs +1,1 dB en 244) gracias al núcleo laminado de baja reluctancia'),
        nominalAzimuthLossDb: (0, Machine_1.param)(0, 'APPROXIMATION', 'Alineación de fábrica precisa Hard Permalloy 246 (0 dB de error de azimut nominal)'),
        azimuthSensitivityScale: (0, Machine_1.param)(0.65, 'APPROXIMATION', 'Mayor estabilidad mecánica de guiado/azimut del puente de cabezales 246 (35% menor pérdida HF ante desviación de azimut)'),
    },
    tapeStage: {
        hfSplitterHz: (0, Machine_1.param)(3800, 'APPROXIMATION', 'Punto de cruce LP/HP de saturación SOL extendido en cinta Type II a 3¾ ips para CATSAM 246'),
        playbackEqCornerHz: (0, Machine_1.param)(2274, 'VERIFIED', 'Constante de tiempo estándar 70 μs Type II (1 / (2π × 70 μs) ≈ 2274 Hz)'),
        playbackEqShelfDb: (0, Machine_1.param)(-0.5, 'APPROXIMATION', 'Contorno HF extendido hacia 18 kHz a 3¾ ips respecto al 244 (-1,5 dB), escalado dinámicamente al pasar a 1⅞ ips'),
        solDriveScale: (0, Machine_1.param)(1.22, 'APPROXIMATION', 'Menor compresión SOL en agudos gracias a la eficiencia HF del cabezal Hard Permalloy y etapa revisada 246'),
        noiseScale: (0, Machine_1.param)(0.92, 'APPROXIMATION', 'Escala base de ruido magnético crudo antes de decodificación dbx Type II'),
        hysteresisMemory: (0, Machine_1.param)(0, 'APPROXIMATION', 'Histéresis remanente estándar'),
        imModulationDepth: (0, Machine_1.param)(0, 'APPROXIMATION', 'Intermodulación flujo-grave nominal'),
    },
    bias: {
        oscillatorFrequencyHz: (0, Machine_1.param)(null, 'PENDING', 'Frecuencia exacta del oscilador de bias/borrado del TASCAM 246 pendiente de verificación de plano'),
        recommendedTapeType: (0, Machine_1.param)('High Bias Type II (CrO2, 70 μs)', 'VERIFIED', 'Manual TASCAM 246'),
    },
    preamp: {
        topology: 'discrete-fet-njm4560',
        circuitModel: 'tascam-246',
        hasOverloadLed: true,
        micNominalVolts: (0, Machine_1.param)(0.001, 'VERIFIED', 'Manual TASCAM 246: MIC nominal -60 dBV (1 mV)'),
        lineNominalVolts: (0, Machine_1.param)(0.3, 'VERIFIED', 'Manual TASCAM 246: LINE nominal -10 dBV (0,3 V)'),
        maxInputVolts: (0, Machine_1.param)(5.6, 'VERIFIED', 'Manual TASCAM 246: Máx. LINE / LINE B +15 dBV (5,6 V RMS)'),
        trimRangeDb: (0, Machine_1.param)(50, 'VERIFIED', 'Manual TASCAM 246: Rango TRIM 50 dB (MIC -60 a LINE -10 dBV)'),
        overloadLedAboveNominalDb: (0, Machine_1.param)(22, 'APPROXIMATION', 'Umbral de indicador OVERLOAD por canal antes del recorte de etapa (+22 dB ref. nominal)'),
        lineBNominalVolts: (0, Machine_1.param)(0.3, 'VERIFIED', 'Manual TASCAM 246: LINE B (Ch 5–6) nominal -10 dBV (0,3 V), máx +15 dBV'),
        lineBInputImpedanceOhms: (0, Machine_1.param)(28000, 'VERIFIED', 'Manual TASCAM 246: Impedancia LINE B = 28 kΩ (MIC/LINE Z_in = 100 kΩ)'),
        harmonicColor: (0, Machine_1.param)(0.011, 'APPROXIMATION', 'Asimetría de etapa discreta FET + NJM4560D (pendiente medición directa de componentes PCB)'),
        electronicNoiseInternal: (0, Machine_1.param)(0.0000105, 'APPROXIMATION', 'Piso de ruido electrónico estimado de la etapa NJM4560D en rango de mezclador'),
        inputReferredNoiseInternal: (0, Machine_1.param)(0.000000108, 'APPROXIMATION', 'Ruido referido a entrada de etapa FET + NJM4560D estimado desde especificación global del 246'),
    },
    equalizer: {
        circuitModel: 'tascam-246',
        lowMidMinHz: (0, Machine_1.param)(62, 'VERIFIED', 'Manual TASCAM 246: Banda LOW/MID 62 Hz – 1,5 kHz'),
        lowMidMaxHz: (0, Machine_1.param)(1500, 'VERIFIED', 'Manual TASCAM 246: Banda LOW/MID 62 Hz – 1,5 kHz'),
        midHighMinHz: (0, Machine_1.param)(1000, 'VERIFIED', 'Manual TASCAM 246: Banda MID/HIGH 1 kHz – 8 kHz'),
        midHighMaxHz: (0, Machine_1.param)(8000, 'VERIFIED', 'Manual TASCAM 246: Banda MID/HIGH 1 kHz – 8 kHz'),
        gainRangeDb: (0, Machine_1.param)(12, 'VERIFIED', 'Manual TASCAM 246: Margen de ganancia EQ ±12 dB (operacional NJM4560DX)'),
        defaultQ: (0, Machine_1.param)(0.64, 'APPROXIMATION', 'Q proporcional de red paramétrica NJM4560DX calibrada para ±12 dB'),
    },
    dbx: {
        type: (0, Machine_1.param)('DBX Type II (conmutación trasera 1-2 / 3-4 / Sync T4)', 'VERIFIED', 'Manual TASCAM 246: Sistema dbx II con bypass trasero por pares y bypass Sync en Pista 4'),
        encoderCount: (0, Machine_1.param)(4, 'VERIFIED', 'Manual TASCAM 246: 4 encoders dbx Type II'),
        decoderCount: (0, Machine_1.param)(4, 'VERIFIED', 'Manual TASCAM 246: 4 decoders dbx Type II'),
        measuredCurveCalibration: (0, Machine_1.param)(null, 'PENDING', 'Parámetros de curva exacta del circuito dbx II del 246 pendientes de medición'),
    },
    validationTargets: {
        publishedFreqMinHz: (0, Machine_1.param)(40, 'VERIFIED', 'Manual TASCAM 246: 40 Hz – 14 kHz ±3 dB típica en cinta (20 Hz – 18 kHz general)'),
        publishedFreqMaxHz: (0, Machine_1.param)(18000, 'VERIFIED', 'Manual TASCAM 246: Extensión operativa hasta 18 kHz a 3¾ ips (40 Hz – 14 kHz ±3 dB ref. CrO2)'),
        publishedFreqToleranceDb: (0, Machine_1.param)(3, 'VERIFIED', 'Manual TASCAM 246: ±3 dB'),
        publishedThdPercentAt315Hz0Vu: (0, Machine_1.param)(1.0, 'VERIFIED', 'Manual TASCAM 246: ~1,0 % THD general'),
        publishedSnrDb: (0, Machine_1.param)(58, 'APPROXIMATION', 'Relación señal/ruido aproximada con dbx desactivado'),
        publishedSnrDbxIhfADb: (0, Machine_1.param)(95, 'VERIFIED', 'Manual TASCAM 246: Hasta 95 dB IHF-A con dbx II activo'),
    },
};
exports.TASCAM_246_MACHINE_BUSES = [
    {
        id: 'machine-bus-l',
        label: 'PGM ODD BUS (Pistas 1 / 3)',
        channelFormat: 'mono',
        recordAssignableTracks: [1, 3],
        physicalHardwareBus: true,
    },
    {
        id: 'machine-bus-r',
        label: 'PGM EVEN BUS (Pistas 2 / 4)',
        channelFormat: 'mono',
        recordAssignableTracks: [2, 4],
        physicalHardwareBus: true,
    },
    {
        id: 'machine-aux-bus',
        label: 'EFF 1 / AUX 1 ESTÉREO',
        channelFormat: 'stereo',
        recordAssignableTracks: [],
        physicalHardwareBus: true,
    },
    {
        id: 'machine-aux-bus-2',
        label: 'EFF 2 / AUX 2-MON',
        channelFormat: 'stereo',
        recordAssignableTracks: [],
        physicalHardwareBus: true,
    },
    {
        id: 'machine-cue-bus',
        label: 'MONITOR / CUE ESTÉREO (Pistas 1-4)',
        channelFormat: 'stereo',
        recordAssignableTracks: [],
        physicalHardwareBus: true,
    },
];
function buildTascam246InsertionPoints() {
    const points = [];
    for (let ch = 1; ch <= 6; ch++) {
        points.push({
            id: `ch-${ch}:pre-preamp`,
            location: 'pre-preamp',
            scope: 'channel',
            scopeIndex: ch,
            label: `CH ${ch} · Pre-Preamplificador`,
            signalPositionDescription: 'Antes del módulo Input Amplifier (FET + NJM4560D)',
            channelFormat: 'mono',
            availableInSignalPath: true,
            physicalHardwareJack: false,
            virtualExternal: true,
        }, {
            id: `ch-${ch}:post-preamp`,
            location: 'post-preamp',
            scope: 'channel',
            scopeIndex: ch,
            label: `CH ${ch} · ACCESS SEND/RCV`,
            signalPositionDescription: ch >= 5
                ? 'Insert físico Access Send/Receive (post-Input Amp / entrada LINE B)'
                : 'Insert físico Access Send/Receive tras el preamp FET + NJM4560D',
            channelFormat: 'mono',
            availableInSignalPath: true,
            physicalHardwareJack: true,
            virtualExternal: false,
        }, {
            id: `ch-${ch}:pre-eq`,
            location: 'pre-eq',
            scope: 'channel',
            scopeIndex: ch,
            label: `CH ${ch} · Pre-EQ (±12 dB)`,
            signalPositionDescription: 'Antes del EQ paramétrico de 2 bandas NJM4560DX (virtual)',
            channelFormat: 'mono',
            availableInSignalPath: true,
            physicalHardwareJack: false,
            virtualExternal: true,
        }, {
            id: `ch-${ch}:post-eq`,
            location: 'post-eq',
            scope: 'channel',
            scopeIndex: ch,
            label: `CH ${ch} · Post-EQ (±12 dB)`,
            signalPositionDescription: 'Después del EQ paramétrico de 2 bandas NJM4560DX (virtual)',
            channelFormat: 'mono',
            availableInSignalPath: true,
            physicalHardwareJack: false,
            virtualExternal: true,
        }, {
            id: `ch-${ch}:pre-fader`,
            location: 'pre-fader',
            scope: 'channel',
            scopeIndex: ch,
            label: `CH ${ch} · Pre-Fader`,
            signalPositionDescription: 'Antes del fader de canal (virtual)',
            channelFormat: 'mono',
            availableInSignalPath: true,
            physicalHardwareJack: false,
            virtualExternal: true,
        }, {
            id: `ch-${ch}:post-fader`,
            location: 'post-fader',
            scope: 'channel',
            scopeIndex: ch,
            label: `CH ${ch} · Post-Fader`,
            signalPositionDescription: 'Después del fader de canal y antes de PAN / asignación PGM 1-4 (virtual)',
            channelFormat: 'mono',
            availableInSignalPath: true,
            physicalHardwareJack: false,
            virtualExternal: true,
        }, {
            id: `ch-${ch}:pre-record-bus`,
            location: 'pre-record-bus',
            scope: 'channel',
            scopeIndex: ch,
            label: `CH ${ch} · Pre-Bus PGM`,
            signalPositionDescription: 'Antes de la matriz de grabación PGM 1-4 (virtual)',
            channelFormat: 'mono',
            availableInSignalPath: true,
            physicalHardwareJack: false,
            virtualExternal: true,
        });
    }
    for (let t = 1; t <= 4; t++) {
        points.push({
            id: `tape-${t}:tape-playback`,
            location: 'tape-playback',
            scope: 'tape-track',
            scopeIndex: t,
            label: `PISTA ${t} · TAPE OUT`,
            signalPositionDescription: 'Salida física TAPE OUT post-dbx II Decoder antes de canales 1-4',
            channelFormat: 'mono',
            availableInSignalPath: true,
            physicalHardwareJack: true,
            virtualExternal: false,
        });
    }
    points.push({
        id: 'machine-bus-l:pre-record-bus',
        location: 'pre-record-bus',
        scope: 'machine-bus',
        scopeIndex: 1,
        label: 'PGM L / ODD · Post-Suma Analógica',
        signalPositionDescription: 'Bus impar PGM 1/3 antes de dbx II / Master (virtual)',
        channelFormat: 'mono',
        availableInSignalPath: true,
        physicalHardwareJack: false,
        virtualExternal: true,
    }, {
        id: 'machine-bus-r:pre-record-bus',
        location: 'pre-record-bus',
        scope: 'machine-bus',
        scopeIndex: 2,
        label: 'PGM R / EVEN · Post-Suma Analógica',
        signalPositionDescription: 'Bus par PGM 2/4 antes de dbx II / Master (virtual)',
        channelFormat: 'mono',
        availableInSignalPath: true,
        physicalHardwareJack: false,
        virtualExternal: true,
    }, {
        id: 'machine-aux-bus:aux-bus',
        location: 'aux-bus',
        scope: 'auxiliary-bus',
        label: 'AUX 1 (EFF 1) · Send/Return Hardware',
        signalPositionDescription: 'Bucle físico AUX 1 OUT → Rack/FX → RCV',
        channelFormat: 'stereo',
        availableInSignalPath: true,
        physicalHardwareJack: true,
        virtualExternal: false,
    }, {
        id: 'master:master-bus',
        location: 'master-bus',
        scope: 'master',
        label: 'MASTER · LINE OUT L/R',
        signalPositionDescription: 'Inserción estéreo sobre bus Master / Line Out L/R',
        channelFormat: 'stereo',
        availableInSignalPath: true,
        physicalHardwareJack: true,
        virtualExternal: true,
    });
    return points;
}
exports.TASCAM_246_CAPABILITIES = {
    machineId: 'tascam-246',
    displayName: 'CATSAM 246 Portastudio',
    releaseYear: 1985,
    channelCount: 6,
    trackCount: 4,
    signalArchitecture: {
        mixerChannels: 6,
        recorderTracks: 4,
        playbackChannels: 4,
        masterOutputs: 2,
        auxSends: 2,
        auxReturns: 2,
        architectureSummary: '6 canales de mezcla simultáneos (CH 1-4 TAPE/MIC/LINE + CH 5-6 LINE B/MIC-LINE) sobre 4 pistas físicas de grabación/reproducción y 2 envíos AUX.',
    },
    supportedCassetteFormats: ['tascam-244-special-4-track', 'compact-cassette-4track-1875'],
    maxSimultaneousRecordings: {
        sync: 4,
        'four-channel': 4,
    },
    machineBuses: exports.TASCAM_246_MACHINE_BUSES,
    insertionPoints: buildTascam246InsertionPoints(),
};
exports.TASCAM_246_HARDWARE_CONFIG = {
    identity: {
        machineId: 'tascam-246',
        displayName: exports.TASCAM_246_CAPABILITIES.displayName,
        shortName: 'CATSAM 246',
        manufacturer: 'CATE / CATSAM',
        releaseYear: exports.TASCAM_246_CAPABILITIES.releaseYear,
        implementationStatus: 'full-dsp',
    },
    tapeSpeed: {
        nominalSpeedIps: exports.TASCAM_246_CONFIG.transport.nominalSpeedIps.value,
        nominalSpeedCmPerSec: exports.TASCAM_246_CONFIG.transport.nominalSpeedCmPerSec.value,
        nominalSpeedMetersPerSec: CassetteFormat_1.TASCAM_244_CASSETTE_FORMAT.nominalSpeedMetersPerSec,
    },
    cassette: {
        supportedFormats: ['tascam-244-special-4-track', 'compact-cassette-4track-1875'],
        defaultFormatSpec: CassetteFormat_1.TASCAM_244_CASSETTE_FORMAT,
        supportedLengths: ['C-60', 'C-90'],
        defaultLengthCode: 'C-60',
        recommendedFormulations: ['tdk-sa', 'maxell-udxl-ii'],
    },
    transport: exports.TASCAM_246_CONFIG.transport,
    heads: exports.TASCAM_246_CONFIG.heads,
    tapeStage: exports.TASCAM_246_CONFIG.tapeStage,
    bias: exports.TASCAM_246_CONFIG.bias,
    preamp: exports.TASCAM_246_CONFIG.preamp,
    equalizer: {
        topology: 'two-band-parametric',
        ...exports.TASCAM_246_CONFIG.equalizer,
    },
    noiseReduction: {
        system: 'dbx-type-ii',
        type: exports.TASCAM_246_CONFIG.dbx.type,
        enabledByDefault: true,
        switchable: true,
        encoderCount: exports.TASCAM_246_CONFIG.dbx.encoderCount,
        decoderCount: exports.TASCAM_246_CONFIG.dbx.decoderCount,
        measuredCurveCalibration: exports.TASCAM_246_CONFIG.dbx.measuredCurveCalibration,
    },
    busesAndInserts: {
        auxFormat: 'stereo',
        machineBuses: exports.TASCAM_246_MACHINE_BUSES,
        insertionPoints: exports.TASCAM_246_CAPABILITIES.insertionPoints,
    },
    recording: {
        supportedModes: ['sync', 'four-channel'],
        defaultMode: 'sync',
        maxSimultaneousRecordings: exports.TASCAM_246_CAPABILITIES.maxSimultaneousRecordings,
        maxBouncesPerSession: 3,
        requireFourChannelPreErase: true,
        resolveRouting: Tascam246Routing_1.resolveTascam246RecordingRouting,
    },
    controls: {
        hasPitchControl: true,
        hasPitchEnableSwitch: true,
        hasDualTapeSpeed: true,
        hasZeroReturn: true,
        hasZeroReturnPlayMode: true,
        hasMemorySearch: true,
        hasRehearsalRepeat: true,
        hasDirectAccessJacks: true,
        hasDedicatedTapeCueMixer: true,
        hasLineBInputs: true,
        lineBChannelNumbers: [5, 6],
        auxSendCount: 2,
        trackAssignButtonCount: 4,
        hasDbxSwitch: true,
        hasRearDbxSwitches: true,
        hasRearTrack4DbxSyncBypass: true,
        hasFourChannelRecMode: true,
        meterType: 'vu-mechanical',
        channelCount: exports.TASCAM_246_CAPABILITIES.channelCount,
        trackCount: exports.TASCAM_246_CAPABILITIES.trackCount,
    },
    capabilities: exports.TASCAM_246_CAPABILITIES,
    validationTargets: exports.TASCAM_246_CONFIG.validationTargets,
};
class Tascam246Machine {
    capabilities = exports.TASCAM_246_CAPABILITIES;
    config = exports.TASCAM_246_CONFIG;
    hardwareConfig = exports.TASCAM_246_HARDWARE_CONFIG;
    getMaxSimultaneousRecordings(mode, availablePhysicalInputs) {
        const machineCap = this.capabilities.maxSimultaneousRecordings[mode];
        return Math.max(0, Math.min(machineCap, Math.floor(availablePhysicalInputs)));
    }
}
exports.Tascam246Machine = Tascam246Machine;
