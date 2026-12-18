"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Fostex250Machine = exports.FOSTEX_250_HARDWARE_CONFIG = exports.FOSTEX_250_CAPABILITIES = exports.FOSTEX_250_MACHINE_BUSES = exports.FOSTEX_250_CONFIG = exports.FOSTEX_250_CASSETTE_FORMAT = void 0;
exports.buildFostex250InsertionPoints = buildFostex250InsertionPoints;
const CassetteFormat_1 = require("../../cassette/CassetteFormat");
const Fostex250HeadStage_1 = require("../../dsp/heads/Fostex250HeadStage");
const DolbyC_1 = require("../../dsp/noise-reduction/DolbyC");
const Machine_1 = require("../Machine");
const Fostex250Routing_1 = require("./Fostex250Routing");
/**
 * Especificación física del cassette del Fostex 250 Multitracker (1981):
 * Cassette compacto especial de 4 pistas unidireccionales a 3¾ ips (9,5 cm/s nominal).
 */
exports.FOSTEX_250_CASSETTE_FORMAT = {
    ...CassetteFormat_1.TASCAM_244_CASSETTE_FORMAT,
    formatId: 'tascam-244-special-4-track',
    trackCount: 4,
    unidirectional: true,
    nominalSpeedMetersPerSec: 0.09525, // 3¾ ips (~9.5 cm/s)
};
/**
 * Perfil independiente del Fostex 250 Multitracker (1981).
 * Mantiene clasificación documental estricta (VERIFIED / APPROXIMATION / PENDING / NOT_APPLICABLE)
 * sin atribuir mediciones no confirmadas.
 */
exports.FOSTEX_250_CONFIG = {
    transport: {
        nominalSpeedIps: (0, Machine_1.param)(3.75, 'VERIFIED', 'Documentación Fostex 250 (1981): velocidad nominal 3¾ ips'),
        nominalSpeedCmPerSec: (0, Machine_1.param)(9.5, 'VERIFIED', 'Documentación Fostex 250: 9,5 cm/s (cassette 4 pistas unidireccional)'),
        pitchRangeFraction: (0, Machine_1.param)(0.10, 'VERIFIED', 'Documentación Fostex 250: Pitch variable ±10 %'),
        motorCount: (0, Machine_1.param)(2, 'VERIFIED', 'Capstan servo-controlado + motor de carrete'),
        wowFlutterPeakDinPercent: (0, Machine_1.param)(0.07, 'PENDING', 'Medición exacta de wow & flutter del transporte Fostex 250 pendiente de verificación física en banco'),
        wowFlutterRmsJisPercent: (0, Machine_1.param)(0.045, 'PENDING', 'Medición exacta WRMS de wow & flutter del transporte Fostex 250 pendiente de verificación física'),
        standardSpeed1875Ips: (0, Machine_1.param)(null, 'NOT_APPLICABLE', 'El Fostex 250 opera exclusivamente a velocidad nominal de 3¾ ips (9,5 cm/s)'),
        capstanRampSeconds: (0, Machine_1.param)(0.20, 'APPROXIMATION', 'Rampa de estabilización de capstan servo-controlado en arranque/frenado'),
        shuttleMaxSpeedMultiplier: (0, Machine_1.param)(13, 'APPROXIMATION', 'Velocidad rápida de bobinado motor de carrete FF/REW'),
        shuttleAccelMetersPerSec2: (0, Machine_1.param)(2.4, 'APPROXIMATION', 'Aceleración del motor de carretes del Fostex 250'),
        headActuationSeconds: (0, Machine_1.param)(0.15, 'APPROXIMATION', 'Tiempo de acoplamiento mecánico del bloque de cabezales'),
    },
    heads: {
        recPlayMaterial: Fostex250HeadStage_1.FOSTEX_250_HEAD_PROFILE.recPlayCoreMaterial,
        eraseMaterial: Fostex250HeadStage_1.FOSTEX_250_HEAD_PROFILE.eraseHeadMaterial,
        tapeEqMicroseconds: Fostex250HeadStage_1.FOSTEX_250_HEAD_PROFILE.tapeEqMicroseconds,
        effectiveGapMeters: (0, Machine_1.param)(null, 'PENDING', 'Geometría exacta de cabezales (longitud efectiva de gap y contorno) pendiente de medición física del Fostex 250', 'El modelo usa prototypeEffectiveGapMeters (1,1 µm) clasificado explícitamente como APPROXIMATION en Fostex250PlaybackHeadStage.'),
        prototypeGapMeters: Fostex250HeadStage_1.FOSTEX_250_HEAD_PROFILE.prototypeEffectiveGapMeters,
        documentedGapLengthMeters: Fostex250HeadStage_1.FOSTEX_250_HEAD_PROFILE.documentedGapLengthMeters,
        coilInductanceHenries: Fostex250HeadStage_1.FOSTEX_250_HEAD_PROFILE.coilInductanceHenries,
        dcResistanceOhms: Fostex250HeadStage_1.FOSTEX_250_HEAD_PROFILE.dcResistanceOhms,
        parasiticSelfResonanceHz: Fostex250HeadStage_1.FOSTEX_250_HEAD_PROFILE.parasiticSelfResonanceHz,
        eraseToRecGapMeters: Fostex250HeadStage_1.FOSTEX_250_HEAD_PROFILE.eraseToRecGapMeters,
        crosstalkFloorDb: Fostex250HeadStage_1.FOSTEX_250_HEAD_PROFILE.crosstalkSpecFloorDb,
        headBumpFreqHz: Fostex250HeadStage_1.FOSTEX_250_HEAD_PROFILE.headBumpFreqHz,
        headBumpGainDb: Fostex250HeadStage_1.FOSTEX_250_HEAD_PROFILE.headBumpGainDb,
        headBumpQ: Fostex250HeadStage_1.FOSTEX_250_HEAD_PROFILE.headBumpQ,
        recordCoreLossCornerHz: Fostex250HeadStage_1.FOSTEX_250_HEAD_PROFILE.recordCoreLossCornerHz,
        playbackCoreLossCornerHz: Fostex250HeadStage_1.FOSTEX_250_HEAD_PROFILE.playbackCoreLossCornerHz,
        nominalAzimuthLossDb: Fostex250HeadStage_1.FOSTEX_250_HEAD_PROFILE.nominalAzimuthLossDb,
        azimuthSensitivityScale: Fostex250HeadStage_1.FOSTEX_250_HEAD_PROFILE.azimuthSensitivityScale,
    },
    tapeStage: {
        hfSplitterHz: (0, Machine_1.param)(3400, 'APPROXIMATION', 'Curvas magnéticas exactas de cinta (MOL/SOL/histéresis) PENDING — calibrado provisionalmente para +2/−3 dB entre 40 Hz y 14 kHz a 0 VU'),
        playbackEqCornerHz: (0, Machine_1.param)(2274, 'VERIFIED', 'Constante de tiempo estándar 70 μs Type II (1 / (2π × 70 μs) ≈ 2274 Hz)'),
        playbackEqShelfDb: (0, Machine_1.param)(3.2, 'APPROXIMATION', 'Balance HF de lectura 70 μs calibrado dentro de +2/−3 dB hasta 14 kHz (20 Hz–18 kHz publicado)'),
        solDriveScale: (0, Machine_1.param)(0.16, 'APPROXIMATION', 'Compresión HF / saturación dependiente de nivel y frecuencia a 3¾ ips (curva exacta de cinta PENDING)'),
        noiseScale: (0, Machine_1.param)(1.0, 'APPROXIMATION', 'Ruido magnético base Type II gamma-férrico compensado por 4 decoders Dolby C'),
        hysteresisMemory: (0, Machine_1.param)(0.14, 'APPROXIMATION', 'Memoria de histéresis magnética no lineal (pendiente medición física en Fostex 250)'),
        imModulationDepth: (0, Machine_1.param)(0.10, 'APPROXIMATION', 'Modulación dinámica de alta frecuencia por flujo grave (auto-borrado; pendiente medición)'),
    },
    bias: {
        oscillatorFrequencyHz: (0, Machine_1.param)(null, 'PENDING', 'Parámetros eléctricos exactos del oscilador de bias y borrado del Fostex 250 pendientes de esquemático/medición'),
        recommendedTapeType: (0, Machine_1.param)('Gamma-ferric High Bias (Type II, 70 μs)', 'VERIFIED', 'Documentación Fostex 250: cinta gamma-férrica de alta polarización (70 μs)'),
    },
    preamp: {
        topology: 'fostex-250-mic-line',
        circuitModel: 'fostex-250',
        hasOverloadLed: false,
        inputImpedanceOhms: (0, Machine_1.param)(50000, 'VERIFIED', 'Documentación Fostex 250: impedancia de entrada MIC/LINE 50 kΩ'),
        micNominalVolts: (0, Machine_1.param)(0.001, 'VERIFIED', 'Nivel nominal MIC -60 dBV (1 mV RMS)'),
        lineNominalVolts: (0, Machine_1.param)(0.316, 'VERIFIED', 'Nivel nominal LINE / TAPE / RECORD IN -10 dBV (0,316 V RMS)'),
        maxInputVolts: (0, Machine_1.param)(3.98, 'VERIFIED', 'Nivel máximo de entrada MIC/LINE y RECORD IN +12 dBV (~3,98 V RMS)'),
        trimRangeDb: (0, Machine_1.param)(50, 'VERIFIED', 'Ganancia unitaria en LINE y hasta +50 dB continuos hacia MIC (inactivo en TAPE)'),
        overloadLedAboveNominalDb: (0, Machine_1.param)(22, 'VERIFIED', 'Techo +12 dBV equivale a +22 dB sobre -10 dBV nominal'),
        harmonicColor: (0, Machine_1.param)(0.012, 'PENDING', 'Topología completa del PRE y componentes exactos pendientes de esquemático Fostex 250; comportamiento de nivel/TRIM verificado'),
        electronicNoiseInternal: (0, Machine_1.param)(0.000014, 'APPROXIMATION', 'Piso de ruido electrónico estimado de etapa de entrada 50 kΩ (pendiente medición aislada de placa)'),
        inputReferredNoiseInternal: (0, Machine_1.param)(0.00000015, 'APPROXIMATION', 'Ruido referido a entrada de micrófono con TRIM +50 dB (pendiente esquemático completo)'),
    },
    equalizer: {
        topology: 'two-band-shelf-peak',
        circuitModel: 'fostex-250',
        lowMidMinHz: (0, Machine_1.param)(300, 'VERIFIED', 'LOW shelving fijo a 300 Hz (sin barrido)'),
        lowMidMaxHz: (0, Machine_1.param)(300, 'VERIFIED', 'LOW shelving fijo a 300 Hz'),
        midHighMinHz: (0, Machine_1.param)(4000, 'VERIFIED', 'HIGH peaking fijo a 4 kHz (sin barrido)'),
        midHighMaxHz: (0, Machine_1.param)(4000, 'VERIFIED', 'HIGH peaking fijo a 4 kHz'),
        lowShelfCornerHz: (0, Machine_1.param)(300, 'VERIFIED', 'Banda LOW original Fostex 250: shelving @ 300 Hz, ±12 dB'),
        highPeakCenterHz: (0, Machine_1.param)(4000, 'VERIFIED', 'Banda HIGH original Fostex 250: peaking @ 4 kHz, ±12 dB'),
        gainRangeDb: (0, Machine_1.param)(12, 'VERIFIED', 'Documentación Fostex 250: ±12 dB en LOW y HIGH; centro plano'),
        defaultQ: (0, Machine_1.param)(0.9, 'PENDING', 'Topología eléctrica detallada y valores exactos de red RC del EQ pendientes de esquemático Fostex 250'),
    },
    noiseReduction: {
        type: (0, Machine_1.param)('Dolby C Type II (4 enc / 4 dec)', 'VERIFIED', 'Fostex 250: 4 encoders y 4 decoders Dolby C Type II independientes sin bypass frontal'),
        encoderCount: (0, Machine_1.param)(4, 'VERIFIED', '4 encoders Dolby C independientes en grabación'),
        decoderCount: (0, Machine_1.param)(4, 'VERIFIED', '4 decoders Dolby C independientes en reproducción'),
        measuredCurveCalibration: DolbyC_1.DOLBY_C_CONFIG.measured250Curve,
    },
    dbx: {
        type: (0, Machine_1.param)('NONE (Usa Dolby C Type II)', 'VERIFIED', 'El Fostex 250 utiliza Dolby C Type II, no DBX'),
        encoderCount: (0, Machine_1.param)(0, 'VERIFIED', '0 encoders DBX en Fostex 250'),
        decoderCount: (0, Machine_1.param)(0, 'VERIFIED', '0 decoders DBX en Fostex 250'),
        measuredCurveCalibration: (0, Machine_1.param)(null, 'NOT_APPLICABLE', 'El Fostex 250 no integra DBX Type II'),
    },
    levels: {
        micNominalDbv: (0, Machine_1.param)(-60, 'VERIFIED', 'Nominal MIC -60 dBV'),
        lineNominalDbv: (0, Machine_1.param)(-10, 'VERIFIED', 'Nominal LINE / RECORD IN / AUX / MONMIX / DIRECT OUT / TAPE OUT / LINE OUT -10 dBV'),
        maxMicLineInputDbv: (0, Machine_1.param)(12, 'VERIFIED', 'Nivel máximo MIC/LINE +12 dBV'),
        maxRecordInDbv: (0, Machine_1.param)(12, 'VERIFIED', 'Nivel máximo RECORD IN +12 dBV'),
        maxAuxInDbv: (0, Machine_1.param)(20, 'VERIFIED', 'Nivel máximo AUX IN +20 dBV'),
        maxOutputDbv: (0, Machine_1.param)(15, 'VERIFIED', 'Nivel máximo de salida +15 dBV'),
    },
    validationTargets: {
        publishedFreqMinHz: (0, Machine_1.param)(20, 'VERIFIED', 'Respuesta publicada Fostex 250: 20 Hz – 18 kHz (40 Hz–14 kHz dentro de +2/−3 dB @ 0 VU)'),
        publishedFreqMaxHz: (0, Machine_1.param)(18000, 'VERIFIED', 'Respuesta publicada Fostex 250: 20 Hz – 18 kHz'),
        publishedFreqToleranceDb: (0, Machine_1.param)(3, 'VERIFIED', '40 Hz – 14 kHz dentro de +2/−3 dB a 0 VU'),
        publishedThdPercentAt315Hz0Vu: (0, Machine_1.param)(1.5, 'APPROXIMATION', 'THD objetivo de referencia Type II a 0 VU (pendiente medición exacta)'),
        publishedSnrDb: (0, Machine_1.param)(72, 'APPROXIMATION', 'SNR objetivo con Dolby C Type II (~72+ dB; medición exacta pendiente)'),
        publishedSnrDbxIhfADb: (0, Machine_1.param)(null, 'NOT_APPLICABLE', 'No aplica DBX al Fostex 250 (usa Dolby C Type II)'),
    },
};
exports.FOSTEX_250_MACHINE_BUSES = [
    {
        id: 'machine-bus-1',
        label: 'BUS 1 (Impar 1-2 · Grabación Pista 1)',
        channelFormat: 'mono',
        recordAssignableTracks: [1],
        physicalHardwareBus: true,
    },
    {
        id: 'machine-bus-2',
        label: 'BUS 2 (Par 1-2 · Grabación Pista 2)',
        channelFormat: 'mono',
        recordAssignableTracks: [2],
        physicalHardwareBus: true,
    },
    {
        id: 'machine-bus-3',
        label: 'BUS 3 (Impar 3-4 · Grabación Pista 3)',
        channelFormat: 'mono',
        recordAssignableTracks: [3],
        physicalHardwareBus: true,
    },
    {
        id: 'machine-bus-4',
        label: 'BUS 4 (Par 3-4 · Grabación Pista 4)',
        channelFormat: 'mono',
        recordAssignableTracks: [4],
        physicalHardwareBus: true,
    },
    {
        id: 'machine-aux-bus',
        label: 'AUX MONO SEND + AUX IN 1/2 (RCV 1–2)',
        channelFormat: 'stereo',
        recordAssignableTracks: [],
        physicalHardwareBus: true,
    },
    {
        id: 'machine-monmix-bus',
        label: 'MONMIX MONO (Monitor Independiente)',
        channelFormat: 'mono',
        recordAssignableTracks: [],
        physicalHardwareBus: true,
    },
];
function buildFostex250InsertionPoints() {
    const points = [];
    for (let ch = 1; ch <= 4; ch++) {
        points.push({
            id: `ch-${ch}:pre-preamp`,
            location: 'pre-preamp',
            scope: 'channel',
            scopeIndex: ch,
            label: `CH ${ch} · Entrada MIC/LINE (50 kΩ)`,
            signalPositionDescription: 'Antes del PRE Fostex 250 (virtual)',
            channelFormat: 'mono',
            availableInSignalPath: true,
            physicalHardwareJack: false,
            virtualExternal: true,
        }, {
            id: `ch-${ch}:post-preamp`,
            location: 'post-preamp',
            scope: 'channel',
            scopeIndex: ch,
            label: `CH ${ch} · Post-PRE`,
            signalPositionDescription: 'Tras el PRE Fostex 250 / selector LINE/MIC-OFF-TAPE (virtual)',
            channelFormat: 'mono',
            availableInSignalPath: true,
            physicalHardwareJack: false,
            virtualExternal: true,
        }, {
            id: `ch-${ch}:pre-eq`,
            location: 'pre-eq',
            scope: 'channel',
            scopeIndex: ch,
            label: `CH ${ch} · Pre-EQ (300 Hz / 4 kHz)`,
            signalPositionDescription: 'Antes del EQ 2 bandas del Fostex 250 (virtual)',
            channelFormat: 'mono',
            availableInSignalPath: true,
            physicalHardwareJack: false,
            virtualExternal: true,
        }, {
            id: `ch-${ch}:post-eq`,
            location: 'post-eq',
            scope: 'channel',
            scopeIndex: ch,
            label: `CH ${ch} · Post-EQ`,
            signalPositionDescription: 'Tras EQ 300 Hz shelf / 4 kHz peak (virtual)',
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
            label: `CH ${ch} · DIRECT OUT (Post-Fader/EQ)`,
            signalPositionDescription: 'Salida DIRECT OUT física (-10 dBV), post-fader y post-EQ, pre-PAN/bus',
            channelFormat: 'mono',
            availableInSignalPath: true,
            physicalHardwareJack: true,
            virtualExternal: false,
        }, {
            id: `ch-${ch}:pre-record-bus`,
            location: 'pre-record-bus',
            scope: 'channel',
            scopeIndex: ch,
            label: `CH ${ch} · Pre-RECORD IN`,
            signalPositionDescription: 'Entrada directa hacia RECORD IN / Dolby C Encoder de la pista',
            channelFormat: 'mono',
            availableInSignalPath: true,
            physicalHardwareJack: true,
            virtualExternal: false,
        }, {
            id: `tape-${ch}:tape-playback`,
            location: 'tape-playback',
            scope: 'tape-track',
            scopeIndex: ch,
            label: `PISTA ${ch} · TAPE OUT (-10 dBV)`,
            signalPositionDescription: 'Salida TAPE OUT post-Dolby C Decoder de pista física',
            channelFormat: 'mono',
            availableInSignalPath: true,
            physicalHardwareJack: true,
            virtualExternal: false,
        });
    }
    points.push({
        id: 'machine-bus-1:pre-record-bus',
        location: 'pre-record-bus',
        scope: 'machine-bus',
        scopeIndex: 1,
        label: 'BUS 1 · Grabación / Mezcla L',
        signalPositionDescription: 'Bus 1 antes de Dolby C Encoder / LINE OUT L',
        channelFormat: 'mono',
        availableInSignalPath: true,
        physicalHardwareJack: false,
        virtualExternal: true,
    }, {
        id: 'machine-bus-2:pre-record-bus',
        location: 'pre-record-bus',
        scope: 'machine-bus',
        scopeIndex: 2,
        label: 'BUS 2 · Grabación / Mezcla R',
        signalPositionDescription: 'Bus 2 antes de Dolby C Encoder / LINE OUT R',
        channelFormat: 'mono',
        availableInSignalPath: true,
        physicalHardwareJack: false,
        virtualExternal: true,
    }, {
        id: 'machine-aux-bus:aux-bus',
        location: 'aux-bus',
        scope: 'auxiliary-bus',
        label: 'AUX SEND MONO → AUX IN 1/2 (RCV 1–2)',
        signalPositionDescription: 'Envío AUX mono post-fader/post-EQ y retorno estéreo AUX IN 1–2 hacia buses 1 y 2',
        channelFormat: 'stereo',
        availableInSignalPath: true,
        physicalHardwareJack: true,
        virtualExternal: false,
    }, {
        id: 'master:master-bus',
        location: 'master-bus',
        scope: 'master',
        label: 'LINE OUT L/R (-10 dBV / Máx +15 dBV)',
        signalPositionDescription: 'Salida principal estéreo sobre buses 1 y 2',
        channelFormat: 'stereo',
        availableInSignalPath: true,
        physicalHardwareJack: true,
        virtualExternal: true,
    });
    return points;
}
exports.FOSTEX_250_CAPABILITIES = {
    machineId: 'fostex-250',
    displayName: 'FOXTEC 250 Multitracker (1981)',
    releaseYear: 1981,
    channelCount: 4,
    trackCount: 4,
    signalArchitecture: {
        mixerChannels: 4,
        recorderTracks: 4,
        playbackChannels: 4,
        masterOutputs: 2,
        auxSends: 1,
        auxReturns: 2,
        architectureSummary: '4 canales de consola con subgrupos BUS 1-2/3-4 y MONMIX independiente sobre 4 pistas físicas Dolby C, salida Master L/R, 1 envío AUX y 2 retornos AUX IN.',
    },
    supportedCassetteFormats: ['tascam-244-special-4-track'],
    maxSimultaneousRecordings: {
        sync: 4,
        'four-channel': 4,
    },
    machineBuses: exports.FOSTEX_250_MACHINE_BUSES,
    insertionPoints: buildFostex250InsertionPoints(),
};
exports.FOSTEX_250_HARDWARE_CONFIG = {
    identity: {
        machineId: 'fostex-250',
        displayName: exports.FOSTEX_250_CAPABILITIES.displayName,
        shortName: 'FOXTEC 250',
        manufacturer: 'FOXTEC',
        releaseYear: exports.FOSTEX_250_CAPABILITIES.releaseYear,
        implementationStatus: 'full-dsp',
    },
    tapeSpeed: {
        nominalSpeedIps: exports.FOSTEX_250_CONFIG.transport.nominalSpeedIps.value,
        nominalSpeedCmPerSec: exports.FOSTEX_250_CONFIG.transport.nominalSpeedCmPerSec.value,
        nominalSpeedMetersPerSec: exports.FOSTEX_250_CASSETTE_FORMAT.nominalSpeedMetersPerSec,
    },
    cassette: {
        supportedFormats: ['tascam-244-special-4-track'],
        defaultFormatSpec: exports.FOSTEX_250_CASSETTE_FORMAT,
        supportedLengths: ['C-60', 'C-90'],
        defaultLengthCode: 'C-60',
        recommendedFormulations: ['tdk-sa', 'maxell-udxl-ii'],
    },
    transport: exports.FOSTEX_250_CONFIG.transport,
    heads: exports.FOSTEX_250_CONFIG.heads,
    tapeStage: exports.FOSTEX_250_CONFIG.tapeStage,
    bias: exports.FOSTEX_250_CONFIG.bias,
    preamp: exports.FOSTEX_250_CONFIG.preamp,
    equalizer: exports.FOSTEX_250_CONFIG.equalizer,
    noiseReduction: {
        system: 'dolby-c',
        type: exports.FOSTEX_250_CONFIG.noiseReduction.type,
        enabledByDefault: true,
        switchable: false,
        encoderCount: exports.FOSTEX_250_CONFIG.noiseReduction.encoderCount,
        decoderCount: exports.FOSTEX_250_CONFIG.noiseReduction.decoderCount,
        measuredCurveCalibration: exports.FOSTEX_250_CONFIG.noiseReduction.measuredCurveCalibration,
    },
    busesAndInserts: {
        auxFormat: 'mono',
        machineBuses: exports.FOSTEX_250_MACHINE_BUSES,
        insertionPoints: exports.FOSTEX_250_CAPABILITIES.insertionPoints,
    },
    recording: {
        supportedModes: ['sync'],
        defaultMode: 'sync',
        maxSimultaneousRecordings: exports.FOSTEX_250_CAPABILITIES.maxSimultaneousRecordings,
        maxBouncesPerSession: 3,
        requireFourChannelPreErase: false,
        resolveRouting: Fostex250Routing_1.resolveFostex250RecordingRouting,
    },
    controls: {
        hasPitchControl: true,
        hasZeroReturn: true,
        hasDirectAccessJacks: false,
        hasDedicatedTapeCueMixer: true,
        auxSendCount: 1,
        trackAssignButtonCount: 4,
        hasDbxSwitch: false,
        hasFourChannelRecMode: false,
        counterDigits: 4,
        hasChannelBus12Off34Switch: true,
        hasDirectOutToRecordIn: true,
        hasMonmixBus: true,
        hasDualAuxIn: true,
        hasRecorderMixerMeterSwitch: true,
        hasTrackRecStateMachine: true,
        hasRemotePunchPedal: true,
        hasDolbyCServiceBypassOnly: true,
        meterType: 'vu-mechanical',
        channelCount: exports.FOSTEX_250_CAPABILITIES.channelCount,
        trackCount: exports.FOSTEX_250_CAPABILITIES.trackCount,
    },
    signalArchitecture: exports.FOSTEX_250_CAPABILITIES.signalArchitecture,
    capabilities: exports.FOSTEX_250_CAPABILITIES,
    validationTargets: exports.FOSTEX_250_CONFIG.validationTargets,
};
class Fostex250Machine {
    capabilities = exports.FOSTEX_250_CAPABILITIES;
    config = exports.FOSTEX_250_CONFIG;
    hardwareConfig = exports.FOSTEX_250_HARDWARE_CONFIG;
    getMaxSimultaneousRecordings(mode, availablePhysicalInputs) {
        const machineCap = this.capabilities.maxSimultaneousRecordings[mode] ?? 4;
        return Math.max(0, Math.min(machineCap, Math.floor(availablePhysicalInputs)));
    }
}
exports.Fostex250Machine = Fostex250Machine;
