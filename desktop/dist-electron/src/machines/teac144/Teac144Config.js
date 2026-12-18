"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TEAC_144_HARDWARE_CONFIG = exports.TEAC_144_CONFIG = void 0;
const CassetteFormat_1 = require("../../cassette/CassetteFormat");
const Teac144Head60574550_1 = require("../../dsp/heads/Teac144Head60574550");
const Machine_1 = require("../Machine");
const Teac144Profile_1 = require("./Teac144Profile");
const Teac144Routing_1 = require("./Teac144Routing");
/**
 * Independent hardware profile for the TEAC 144 Portastudio (1979).
 * Confirmed facts are marked VERIFIED; unconfirmed service-manual figures
 * are explicitly labeled APPROXIMATION or PENDING so historical limits stay honest.
 */
exports.TEAC_144_CONFIG = {
    transport: {
        nominalSpeedIps: (0, Machine_1.param)(3.75, 'VERIFIED', 'Manual TEAC 144 (producción): Velocidad nominal 3¾ ips (9,525 cm/s)'),
        nominalSpeedCmPerSec: (0, Machine_1.param)(9.525, 'VERIFIED', 'Manual TEAC 144: 9,525 cm/s (C-60 = 15 min, C-90 = 22,5 min a 3¾ ips)'),
        pitchRangeFraction: (0, Machine_1.param)(0.15, 'VERIFIED', 'Manual TEAC 144: Control de tono/velocidad Pitch ±15 % en panel frontal'),
        motorCount: (0, Machine_1.param)(1, 'APPROXIMATION', 'Transporte mecánico de teclas con servo DC (pendiente confirmar detalle de submotores)'),
        wowFlutterPeakDinPercent: (0, Machine_1.param)(0.10, 'APPROXIMATION', 'Estimación conservadora a 3¾ ips para transporte mecánico CATE 144 (pendiente medición/manual de servicio)'),
        wowFlutterRmsJisPercent: (0, Machine_1.param)(0.07, 'APPROXIMATION', 'Estimación conservadora WRMS a 3¾ ips (pendiente medición/manual de servicio CATE 144)'),
        standardSpeed1875Ips: (0, Machine_1.param)(null, 'NOT_APPLICABLE', 'El TEAC 144 opera a velocidad nominal de 3¾ ips (sin velocidad estándar 1⅞ ips)'),
        capstanRampSeconds: (0, Machine_1.param)(0.24, 'APPROXIMATION', 'Rampa provisional de estabilización de capstan/inercia a 3¾ ips en transporte mecánico de teclas (pendiente calibración)'),
        shuttleMaxSpeedMultiplier: (0, Machine_1.param)(12, 'APPROXIMATION', 'Bobinado rápido FF/REW mecánico (sin Zero Return automático; pendiente calibración)'),
        shuttleAccelMetersPerSec2: (0, Machine_1.param)(2.0, 'APPROXIMATION', 'Aceleración estimada de carretes del TEAC 144'),
        headActuationSeconds: (0, Machine_1.param)(0.16, 'APPROXIMATION', 'Accionamiento mecánico directo de puente de cabezales por teclas piano'),
    },
    heads: {
        partNumber: Teac144Head60574550_1.TEAC_144_HEAD_60574550_PROFILE.partNumber,
        recPlayMaterial: Teac144Head60574550_1.TEAC_144_HEAD_60574550_PROFILE.recPlayCoreMaterial,
        eraseMaterial: Teac144Head60574550_1.TEAC_144_HEAD_60574550_PROFILE.eraseHeadMaterial,
        tapeEqMicroseconds: Teac144Head60574550_1.TEAC_144_HEAD_60574550_PROFILE.tapeEqMicroseconds,
        effectiveGapMeters: Teac144Head60574550_1.TEAC_144_HEAD_60574550_PROFILE.effectiveGapMeters,
        documentedGapLengthMeters: Teac144Head60574550_1.TEAC_144_HEAD_60574550_PROFILE.documentedGapLengthMeters,
        coilInductanceHenries: Teac144Head60574550_1.TEAC_144_HEAD_60574550_PROFILE.coilInductanceHenries,
        dcResistanceOhms: Teac144Head60574550_1.TEAC_144_HEAD_60574550_PROFILE.dcResistanceOhms,
        parasiticSelfResonanceHz: Teac144Head60574550_1.TEAC_144_HEAD_60574550_PROFILE.parasiticSelfResonanceHz,
        corePermeabilityRelative: Teac144Head60574550_1.TEAC_144_HEAD_60574550_PROFILE.corePermeabilityRelative,
        eraseToRecGapMeters: Teac144Head60574550_1.TEAC_144_HEAD_60574550_PROFILE.eraseToRecGapMeters,
        crosstalkFloorDb: Teac144Head60574550_1.TEAC_144_HEAD_60574550_PROFILE.crosstalkFloorDb,
        headBumpFreqHz: Teac144Head60574550_1.TEAC_144_HEAD_60574550_PROFILE.headBumpFreqHz,
        headBumpGainDb: Teac144Head60574550_1.TEAC_144_HEAD_60574550_PROFILE.headBumpGainDb,
        headBumpQ: Teac144Head60574550_1.TEAC_144_HEAD_60574550_PROFILE.headBumpQ,
        recordCoreLossCornerHz: Teac144Head60574550_1.TEAC_144_HEAD_60574550_PROFILE.recordCoreLossCornerHz,
        playbackCoreLossCornerHz: Teac144Head60574550_1.TEAC_144_HEAD_60574550_PROFILE.playbackCoreLossCornerHz,
        wallaceFilterQ: Teac144Head60574550_1.TEAC_144_HEAD_60574550_PROFILE.wallaceFilterQ,
        nominalAzimuthLossDb: Teac144Head60574550_1.TEAC_144_HEAD_60574550_PROFILE.nominalAzimuthLossDb,
        azimuthSensitivityScale: Teac144Head60574550_1.TEAC_144_HEAD_60574550_PROFILE.azimuthSensitivityScale,
    },
    tapeStage: {
        hfSplitterHz: (0, Machine_1.param)(2200, 'APPROXIMATION', 'Punto de cruce provisional de compresión/pérdida por auto-borrado magnético a 3¾ ips en CATE 144 (pendiente calibración en banco)'),
        playbackEqCornerHz: (0, Machine_1.param)(2274, 'VERIFIED', 'Constante de tiempo estándar 70 μs Type II (1 / (2π × 70 μs) ≈ 2274 Hz); permanece explícita y separada de las pérdidas del cabezal 60574550'),
        playbackEqShelfDb: (0, Machine_1.param)(-1.8, 'APPROXIMATION', 'De-énfasis electroacústico de 70 μs de cinta/electrónica a 3¾ ips en CATE 144 (desacoplado de las pérdidas del cabezal 60574550)'),
        solDriveScale: (0, Machine_1.param)(1.85, 'APPROXIMATION', 'Factor provisional de compresión HF / saturación SOL a 3¾ ips en CATE 144 (pendiente calibración en banco)'),
        noiseScale: (0, Machine_1.param)(1.15, 'APPROXIMATION', 'Factor provisional de piso de ruido magnético crudo a 3¾ ips compensado luego por los 4 decoders Dolby B'),
        hysteresisMemory: (0, Machine_1.param)(0.16, 'APPROXIMATION', 'Retención provisional de histéresis magnética en cinta CrO2 a velocidad nominal 3¾ ips (pendiente calibración)'),
        imModulationDepth: (0, Machine_1.param)(0.22, 'APPROXIMATION', 'Intermodulación flujo-grave provisional sobre compresión HF a 3¾ ips (auto-borrado dinámico; pendiente medición)'),
    },
    bias: {
        oscillatorFrequencyHz: (0, Machine_1.param)(null, 'PENDING', 'Frecuencia exacta del oscilador de bias/borrado del CATE 144 pendiente de esquemático/manual de servicio'),
        recommendedTapeType: (0, Machine_1.param)('High Bias Type II (CrO2, 70 μs)', 'VERIFIED', 'Spec histórica CATE 144 (C-60 / C-90 CrO2)'),
    },
    preamp: {
        topology: 'discrete-jfet-class-a',
        hasOverloadLed: false,
        micNominalVolts: (0, Machine_1.param)(0.001, 'VERIFIED', 'Manual TEAC 144 Sec. 14: nivel nominal MIC -60 dBV (1 mV)'),
        lineNominalVolts: (0, Machine_1.param)(0.3, 'VERIFIED', 'Manual TEAC 144 Sec. 14: nivel nominal LINE -10 dBV (0,3 V)'),
        maxInputVolts: (0, Machine_1.param)(2.5, 'VERIFIED', 'Manual TEAC 144 Sec. 14: nivel máximo de entrada +8 dBV (2,5 V RMS)'),
        trimRangeDb: (0, Machine_1.param)(50, 'VERIFIED', 'Manual TEAC 144 Fig. 3 y Sec. 14 / Esquemático MIX AMP (R131=10kΩ, R111=30Ω): rango TRIM 50 dB'),
        overloadLedAboveNominalDb: (0, Machine_1.param)(18, 'VERIFIED', 'Sin LED OL por canal en TEAC 144; umbral de bus equivalente al techo +8 dBV (18 dB sobre -10 dBV)'),
        harmonicColor: (0, Machine_1.param)(0.04, 'APPROXIMATION', 'Asimetría discreta Clase A (Q101 2SK68A + Q103 2SA970) aislada del PRE (subconjunto de THD 0,3% global del mezclador)'),
        electronicNoiseInternal: (0, Machine_1.param)(0.00001776, 'APPROXIMATION', 'Estimación derivada de S/N global LINE (72 dB sin ponderar ref. 0 VU RMS = 0,1/√2), no medición aislada de etapa'),
        inputReferredNoiseInternal: (0, Machine_1.param)(0.0000002164, 'APPROXIMATION', 'Estimación de ruido referido a entrada JFET derivada de S/N global MIC (60 dB sin ponderar @ +50 dB ref. 0 VU RMS), no medición aislada'),
    },
    equalizer: {
        lowMidMinHz: (0, Machine_1.param)(100, 'VERIFIED', 'Manual TEAC 144 Fig. 3 / Sec. 14: referencia Bass 100 Hz'),
        lowMidMaxHz: (0, Machine_1.param)(100, 'VERIFIED', 'Banda fija LOW Baxandall acoplado del TEAC 144 (U101, sin barrido paramétrico)'),
        midHighMinHz: (0, Machine_1.param)(10000, 'VERIFIED', 'Manual TEAC 144 Fig. 3 / Sec. 14: referencia Treble 10 kHz'),
        midHighMaxHz: (0, Machine_1.param)(10000, 'VERIFIED', 'Banda fija HIGH Baxandall acoplado del TEAC 144 (U101, sin barrido paramétrico)'),
        lowShelfCornerHz: (0, Machine_1.param)(100, 'VERIFIED', 'Manual TEAC 144 Fig. 3: referencia Bass 100 Hz (±10,75 dB calculados en red RC acoplada U101)'),
        highShelfCornerHz: (0, Machine_1.param)(10000, 'VERIFIED', 'Manual TEAC 144 Fig. 3: referencia Treble 10 kHz (±10,02 dB calculados en red RC acoplada U101)'),
        gainRangeDb: (0, Machine_1.param)(10, 'VERIFIED', 'Manual TEAC 144 Fig. 3 y Sec. 14: rango Baxandall ±10 dB (Bass @ 100 Hz / Treble @ 10 kHz)'),
        defaultQ: (0, Machine_1.param)(0.55, 'VERIFIED', 'Esquemático MIX AMP U101 (R119..R126, C109..C112): función de transferencia nodal acoplada de 4.º orden'),
    },
    noiseReduction: {
        type: (0, Machine_1.param)('Dolby B NR (2 enc / 4 dec)', 'VERIFIED', 'Arquitectura histórica CATE 144: Dolby Type B permanente (2 encoders de grabación + 4 decoders de reproducción, sin bypass frontal)'),
        encoderCount: (0, Machine_1.param)(2, 'VERIFIED', '2 encoders Dolby B en buses de grabación L/R (máx. 2 pistas simultáneas)'),
        decoderCount: (0, Machine_1.param)(4, 'VERIFIED', '4 decoders Dolby B dedicados para reproducción simultánea de las 4 pistas'),
        measuredCurveCalibration: (0, Machine_1.param)(null, 'PENDING', 'Calibración fina de umbral/trazado Dolby B en hardware CATE 144 pendiente de medición física'),
    },
    dbx: {
        type: (0, Machine_1.param)('NONE (Usa Dolby B)', 'VERIFIED', 'El CATE 144 original no incorpora DBX Type II; utiliza Dolby B integrado'),
        encoderCount: (0, Machine_1.param)(0, 'VERIFIED', '0 encoders DBX integrados en CATE 144'),
        decoderCount: (0, Machine_1.param)(0, 'VERIFIED', '0 decoders DBX integrados en CATE 144'),
        measuredCurveCalibration: (0, Machine_1.param)(null, 'NOT_APPLICABLE', 'No aplica DBX al CATE 144 (sustituido por Dolby B integrado)'),
    },
    validationTargets: {
        publishedFreqMinHz: (0, Machine_1.param)(40, 'APPROXIMATION', 'Límite inferior estimado a 3¾ ips (valor aproximado heredado; pendiente hoja técnica/medición)'),
        publishedFreqMaxHz: (0, Machine_1.param)(10000, 'APPROXIMATION', 'Límite superior estimado en cinta Type II a 3¾ ips (~10 kHz aproximado; pendiente hoja técnica/medición)'),
        publishedFreqToleranceDb: (0, Machine_1.param)(3, 'APPROXIMATION', 'Tolerancia ±3 dB estándar de medición en cinta'),
        publishedThdPercentAt315Hz0Vu: (0, Machine_1.param)(1.8, 'APPROXIMATION', 'Distorsión armónica total estimada a 0 VU (pendiente hoja técnica)'),
        publishedSnrDb: (0, Machine_1.param)(61, 'APPROXIMATION', 'SNR aproximado en cinta Type II con Dolby B integrado (pendiente especificación oficial)'),
        publishedSnrDbxIhfADb: (0, Machine_1.param)(null, 'NOT_APPLICABLE', 'El CATE 144 no posee DBX Type II integrado'),
    },
};
exports.TEAC_144_HARDWARE_CONFIG = {
    identity: {
        machineId: 'teac-144',
        displayName: Teac144Profile_1.TEAC_144_CAPABILITIES.displayName,
        shortName: 'CATE 144',
        manufacturer: 'CATE',
        releaseYear: Teac144Profile_1.TEAC_144_CAPABILITIES.releaseYear,
        implementationStatus: 'full-dsp',
    },
    tapeSpeed: {
        nominalSpeedIps: exports.TEAC_144_CONFIG.transport.nominalSpeedIps.value,
        nominalSpeedCmPerSec: exports.TEAC_144_CONFIG.transport.nominalSpeedCmPerSec.value,
        nominalSpeedMetersPerSec: CassetteFormat_1.TEAC_144_CASSETTE_FORMAT.nominalSpeedMetersPerSec,
    },
    cassette: {
        supportedFormats: ['tascam-244-special-4-track'],
        defaultFormatSpec: CassetteFormat_1.TEAC_144_CASSETTE_FORMAT,
        supportedLengths: ['C-60', 'C-90'],
        defaultLengthCode: 'C-60',
        recommendedFormulations: ['tdk-sa', 'maxell-udxl-ii'],
    },
    transport: exports.TEAC_144_CONFIG.transport,
    heads: exports.TEAC_144_CONFIG.heads,
    tapeStage: exports.TEAC_144_CONFIG.tapeStage,
    bias: exports.TEAC_144_CONFIG.bias,
    preamp: exports.TEAC_144_CONFIG.preamp,
    equalizer: {
        topology: 'two-band-shelving',
        ...exports.TEAC_144_CONFIG.equalizer,
    },
    noiseReduction: {
        system: 'dolby-b',
        type: exports.TEAC_144_CONFIG.noiseReduction.type,
        enabledByDefault: true,
        switchable: false,
        encoderCount: exports.TEAC_144_CONFIG.noiseReduction.encoderCount,
        decoderCount: exports.TEAC_144_CONFIG.noiseReduction.decoderCount,
        measuredCurveCalibration: exports.TEAC_144_CONFIG.noiseReduction.measuredCurveCalibration,
    },
    busesAndInserts: {
        auxFormat: 'mono',
        machineBuses: Teac144Profile_1.TEAC_144_MACHINE_BUSES,
        insertionPoints: Teac144Profile_1.TEAC_144_CAPABILITIES.insertionPoints,
    },
    recording: {
        supportedModes: ['sync'],
        defaultMode: 'sync',
        maxSimultaneousRecordings: Teac144Profile_1.TEAC_144_CAPABILITIES.maxSimultaneousRecordings,
        maxBouncesPerSession: 3,
        requireFourChannelPreErase: false,
        resolveRouting: Teac144Routing_1.resolveTeac144RecordingRouting,
    },
    controls: {
        hasPitchControl: true,
        hasZeroReturn: false,
        hasDirectAccessJacks: false,
        hasDedicatedTapeCueMixer: false,
        hasDbxSwitch: false,
        hasFourChannelRecMode: false,
        meterType: 'vu-mechanical',
        channelCount: Teac144Profile_1.TEAC_144_CAPABILITIES.channelCount,
        trackCount: Teac144Profile_1.TEAC_144_CAPABILITIES.trackCount,
    },
    capabilities: Teac144Profile_1.TEAC_144_CAPABILITIES,
    validationTargets: exports.TEAC_144_CONFIG.validationTargets,
};
