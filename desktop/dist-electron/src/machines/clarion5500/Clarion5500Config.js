"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CLARION_5500_CONFIG = exports.CLARION_XA5500_STEREO_CASSETTE_FORMAT = exports.CLARION_XD5500_CASSETTE_FORMAT = void 0;
const ClarionXd5500HeadStage_1 = require("../../dsp/heads/ClarionXd5500HeadStage");
const Machine_1 = require("../Machine");
/**
 * Formato de cassette multipista del Clarion XD-5500 (1983):
 * Compact Cassette de 4 pistas unidireccional a doble velocidad fija 3¾ ips (9,525 cm/s).
 * C-60 = 15 minutos, C-90 = 22,5 minutos (85,725 m / 128,5875 m).
 */
exports.CLARION_XD5500_CASSETTE_FORMAT = {
    formatId: 'tascam-244-special-4-track',
    mediumFamily: 'compact-cassette',
    tapeWidthMm: 3.81,
    trackCount: 4,
    unidirectional: true,
    nominalSpeedMetersPerSec: 0.09525, // 3-3/4 ips = 9.525 cm/s (VERIFIED E&MM June 1983)
    tapeThicknessMeters: 0.000015, // APPROXIMATION: ~15 µm cinta Type II
    hubRadiusMeters: 0.011, // APPROXIMATION: radio de núcleo Compact Cassette (~11 mm)
    physicalLengthMeters: {
        'C-60': 85.725,
        'C-90': 128.5875,
    },
    nominalDurationMinutes: {
        'C-60': 15,
        'C-90': 22.5,
    },
};
/**
 * Formato de cassette estéreo convencional del deck maestro integrado en Clarion XA-5500 (1983):
 * Velocidad conmutable 1⅞ ips (4,7625 cm/s) / 3¾ ips (9,525 cm/s), 2 canales estéreo.
 */
exports.CLARION_XA5500_STEREO_CASSETTE_FORMAT = {
    formatId: 'conventional-stereo-cassette',
    mediumFamily: 'compact-cassette',
    tapeWidthMm: 3.81,
    trackCount: 2,
    unidirectional: false,
    nominalSpeedMetersPerSec: 0.047625, // 1-7/8 ips nominal
    tapeThicknessMeters: 0.000015,
    hubRadiusMeters: 0.011,
    physicalLengthMeters: {
        'C-60': 85.725, // 30 min por cara a 1-7/8 ips / 15 min a 3-3/4 ips
        'C-90': 128.5875, // 45 min por cara a 1-7/8 ips / 22,5 min a 3-3/4 ips
    },
    nominalDurationMinutes: {
        'C-60': 30,
        'C-90': 45,
    },
};
/**
 * Especificación técnica y matriz de calibración histórica del sistema
 * Clarion XD-5500 + XA-5500 (1983).
 * Fuentes primarias: E&MM Junio 1983, Music UK Mayo 1983, folletos Clarion 1983.
 * No importa prestaciones de la revisión posterior XA-5600 / XA-5600A de 1984.
 */
exports.CLARION_5500_CONFIG = {
    modelId: 'clarion-5500',
    displayName: 'Clarion XD-5500 + XA-5500 (1983)',
    manufacturer: 'Clarion',
    releaseYear: (0, Machine_1.param)(1983, 'VERIFIED', 'Presentación comercial documentada en reseñas E&MM (junio 1983) y Music UK (mayo 1983)'),
    ukDistributor: (0, Machine_1.param)('Rose-Morris', 'VERIFIED', 'Distribución británica documentada en prensa musical de 1983'),
    xd5500: {
        marketingTitle: (0, Machine_1.param)('4-Channel Sound Create Machine', 'VERIFIED', 'Denominación original del panel del Clarion XD-5500'),
        headArchitecture: (0, Machine_1.param)('2-Head System (Combined 4-Track REC/PB + Independent Erase)', 'VERIFIED', 'Reseña E&MM junio 1983: arquitectura de 2 cabezales con cabezal combinado REC/PLAY y cabezal de borrado independiente (sin simul-sync)'),
        powerConsumptionWatts: (0, Machine_1.param)(30, 'VERIFIED', 'Consumo eléctrico declarado del XD-5500: 30 W'),
        tapeSpeed: {
            nominalSpeedIps: 3.75,
            nominalSpeedCmPerSec: 9.525,
            nominalSpeedMetersPerSec: 0.09525,
        },
        transport: {
            nominalSpeedIps: (0, Machine_1.param)(3.75, 'VERIFIED', 'XD-5500: doble velocidad nominal fija 3¾ ips'),
            nominalSpeedCmPerSec: (0, Machine_1.param)(9.525, 'VERIFIED', 'XD-5500: 9,525 cm/s'),
            pitchRangeFraction: (0, Machine_1.param)(0.10, 'VERIFIED', 'Deslizador Pitch/Speed con punto central nominal y ±10 %'),
            motorCount: (0, Machine_1.param)(2, 'APPROXIMATION', 'Transporte lógico controlado electrónicamente'),
            wowFlutterPeakDinPercent: (0, Machine_1.param)(0.08, 'APPROXIMATION', 'Estimado a 3¾ ips para transporte lógico de 1983'),
            wowFlutterRmsJisPercent: (0, Machine_1.param)(0.05, 'APPROXIMATION', 'WRMS estimado a 3¾ ips'),
            standardSpeed1875Ips: (0, Machine_1.param)(null, 'NOT_APPLICABLE', 'El XD-5500 opera únicamente a doble velocidad 3¾ ips'),
            capstanRampSeconds: (0, Machine_1.param)(0.085, 'APPROXIMATION', 'Arranque lógico del volante capstan'),
            shuttleMaxSpeedMultiplier: (0, Machine_1.param)(19.5, 'APPROXIMATION', 'Velocidad de bobinado lógico FF/REW'),
            shuttleAccelMetersPerSec2: (0, Machine_1.param)(1.05, 'APPROXIMATION', 'Rampa de aceleración/frenado lógico'),
            headActuationSeconds: (0, Machine_1.param)(0.055, 'APPROXIMATION', 'Acoplamiento lógico de puente de 2 cabezales'),
        },
        heads: {
            recPlayMaterial: (0, Machine_1.param)('No confirmado (cabezal combinado REC/PLAY de 4 pistas)', 'PENDING', 'Fabricante original, material del núcleo y piezas polares pendientes de manual de servicio primario del Clarion XD-5500 (no asumidos)'),
            eraseMaterial: (0, Machine_1.param)('No confirmado (cabezal independiente de borrado)', 'PENDING', 'Material y composición del cabezal independiente de borrado pendientes de manual de servicio primario'),
            tapeEqMicroseconds: (0, Machine_1.param)(70, 'VERIFIED', 'Ecualización 70 µs estándar en multipista de doble velocidad (implementada en MagneticTapeStage, no duplicada en el cabezal)'),
            effectiveGapMeters: (0, Machine_1.param)(null, 'PENDING', 'Ancho físico exacto del entrehierro del cabezal REC/PLAY no confirmado en fuentes primarias'),
            prototypeGapMeters: ClarionXd5500HeadStage_1.CLARION_XD5500_HEAD_PROFILE.prototypeEffectiveGapMeters,
            eraseToRecGapMeters: ClarionXd5500HeadStage_1.CLARION_XD5500_HEAD_PROFILE.eraseToRecGapMeters,
            crosstalkFloorDb: (0, Machine_1.param)(-68, 'APPROXIMATION', 'Nivel operativo DSP entre pistas adyacentes (−68 dB); la medición publicada de equipo completo para el Clarion XD5 en One Two Testing (junio 1984) es ~−60 dB (no es medición aislada del cabezal)'),
            headBumpFreqHz: ClarionXd5500HeadStage_1.CLARION_XD5500_HEAD_PROFILE.headBumpFreqHz,
            headBumpGainDb: ClarionXd5500HeadStage_1.CLARION_XD5500_HEAD_PROFILE.headBumpGainDb,
            headBumpQ: ClarionXd5500HeadStage_1.CLARION_XD5500_HEAD_PROFILE.headBumpQ,
            nominalAzimuthLossDb: ClarionXd5500HeadStage_1.CLARION_XD5500_HEAD_PROFILE.nominalAzimuthLossDb,
            azimuthSensitivityScale: ClarionXd5500HeadStage_1.CLARION_XD5500_HEAD_PROFILE.azimuthSensitivityScale,
            documentedGapLengthMeters: ClarionXd5500HeadStage_1.CLARION_XD5500_HEAD_PROFILE.documentedGapLengthMeters,
            coilInductanceHenries: ClarionXd5500HeadStage_1.CLARION_XD5500_HEAD_PROFILE.coilInductanceHenries,
            dcResistanceOhms: ClarionXd5500HeadStage_1.CLARION_XD5500_HEAD_PROFILE.dcResistanceOhms,
            parasiticSelfResonanceHz: ClarionXd5500HeadStage_1.CLARION_XD5500_HEAD_PROFILE.parasiticSelfResonanceHz,
            corePermeabilityRelative: (0, Machine_1.param)(null, 'PENDING', 'Permeabilidad relativa del núcleo pendiente de documentación primaria'),
            coreLaminationGeometry: (0, Machine_1.param)(null, 'PENDING', 'Geometría de laminación y dimensiones exactas de las 4 pistas pendientes de documentación primaria'),
            recordCoreLossCornerHz: ClarionXd5500HeadStage_1.CLARION_XD5500_HEAD_PROFILE.recordCoreLossCornerHz,
            playbackCoreLossCornerHz: ClarionXd5500HeadStage_1.CLARION_XD5500_HEAD_PROFILE.playbackCoreLossCornerHz,
        },
        tapeStage: {
            hfSplitterHz: (0, Machine_1.param)(4200, 'APPROXIMATION', 'División MOL/SOL a doble velocidad 3¾ ips'),
            playbackEqCornerHz: (0, Machine_1.param)(2274, 'VERIFIED', 'Constante 70 µs = 2274 Hz'),
            playbackEqShelfDb: (0, Machine_1.param)(3.4, 'APPROXIMATION', 'Compensación de pérdidas a 3¾ ips'),
            solDriveScale: (0, Machine_1.param)(1.08, 'APPROXIMATION', 'Compresión SOL moderada a doble velocidad'),
            noiseScale: (0, Machine_1.param)(0.92, 'APPROXIMATION', 'Factor nominal de ruido magnético a 3¾ ips'),
            hysteresisMemory: (0, Machine_1.param)(0.10, 'APPROXIMATION', 'Memoria magnética de histéresis'),
            imModulationDepth: (0, Machine_1.param)(0.05, 'APPROXIMATION', 'Modulación HF por flujo LF'),
        },
        bias: {
            oscillatorFrequencyHz: (0, Machine_1.param)(null, 'PENDING', 'Frecuencia exacta del oscilador de bias no publicada en reseñas'),
            recommendedTapeType: (0, Machine_1.param)('High Bias CrO2 / Type II (70 µs)', 'APPROXIMATION', 'Cinta Type II recomendada'),
        },
        noiseReduction: {
            system: 'dolby-b',
            type: (0, Machine_1.param)('Dolby B NR (conmutable)', 'VERIFIED', 'XD-5500 incorpora reducción de ruido Dolby B conmutable'),
            enabledByDefault: true,
            switchable: true,
            encoderCount: (0, Machine_1.param)(4, 'VERIFIED', 'Codificación simultánea hasta en 4 pistas'),
            decoderCount: (0, Machine_1.param)(4, 'VERIFIED', 'Decodificación independiente en las 4 pistas'),
            measuredCurveCalibration: (0, Machine_1.param)(null, 'PENDING', 'Circuito integrado exacto Dolby B no identificado'),
        },
        lowGainAttenuationDb: (0, Machine_1.param)(-18, 'APPROXIMATION', 'Conmutador Low/Normal Gain por canal para adaptar micrófonos o fuentes de línea en jack ¼"'),
        ffRewAudibleMonitorGain: (0, Machine_1.param)(0.16, 'APPROXIMATION', 'Señal residual audible de cinta durante FF y REW documentada en reseña E&MM 1983 (no es Cue/Review)'),
        ferriteEraseResidualDb: (0, Machine_1.param)(-76, 'APPROXIMATION', 'Atenuación operativa residual del cabezal independiente de borrado antes de imprimir nueva señal (material del cabezal PENDING)'),
        dolbyIcFamily: (0, Machine_1.param)(null, 'PENDING', 'Circuito integrado específico de Dolby B en XD-5500 sin identificar en fuentes primarias'),
        ledMeterSegments: (0, Machine_1.param)(12, 'VERIFIED', 'Medidor LED de 12 segmentos por canal en XD-5500'),
        ledSegmentThresholdsDb: (0, Machine_1.param)([-24, -20, -16, -12, -9, -6, -3, -1, 0, 2, 4, 6], 'APPROXIMATION', 'Escala aproximada de 12 segmentos cubriendo rango dinámico de cinta multipista'),
    },
    xa5500: {
        marketingTitle: (0, Machine_1.param)('Hybrid Multi Mixing Machine', 'VERIFIED', 'Denominación original del Clarion XA-5500 (1983)'),
        graphicEqCenterFreqsHz: (0, Machine_1.param)([63, 160, 400, 1000, 2500, 6300, 16000], 'VERIFIED', 'Ecualizador gráfico estéreo de 7 bandas documentado en XA-5500'),
        graphicEqRangeDb: (0, Machine_1.param)(10, 'VERIFIED', 'Margen ±10 dB según especificación primaria E&MM junio 1983'),
        bassShelfCornerHz: (0, Machine_1.param)(100, 'APPROXIMATION', 'Frecuencia aproximada de estantería Bass por canal'),
        trebleShelfCornerHz: (0, Machine_1.param)(10000, 'APPROXIMATION', 'Frecuencia aproximada de estantería Treble por canal'),
        channelEqRangeDb: (0, Machine_1.param)(12, 'APPROXIMATION', 'Recorrido nominal ±12 dB de Bass y Treble'),
        echo2FixedDelayMs: (0, Machine_1.param)(115, 'APPROXIMATION', 'Tiempo fijo calibrado de Echo 2 (slapback analógico no ajustable)'),
        echo2FixedRepeat: (0, Machine_1.param)(0.34, 'APPROXIMATION', 'Realimentación fija de Echo 2'),
        echoLowPassHz: (0, Machine_1.param)(3400, 'APPROXIMATION', 'Coloración pasa-bajos analógica BBD de la unidad de eco del XA-5500'),
        rhythmPresetCount: (0, Machine_1.param)(8, 'VERIFIED', 'XA-5500 (1983): 8 ritmos analógicos fijos (no programables; sin secuenciador del XA-5600 de 1984)'),
        stereoDeckPitchRangeFraction: (0, Machine_1.param)(0.15, 'VERIFIED', 'Control de Pitch ±15 % del deck estéreo integrado en XA-5500'),
        mpxFilterNotchHz: (0, Machine_1.param)(19000, 'VERIFIED', 'Filtro MPX conmutable para supresión de tono piloto FM estéreo de 19 kHz antes de Dolby B'),
        apcMaxPrograms: (0, Machine_1.param)(12, 'VERIFIED', 'Selector APC (Auto Program Control) de 12 posiciones para búsqueda por silencios'),
        apcSilenceThresholdDb: (0, Machine_1.param)(-38, 'APPROXIMATION', 'Umbral de detección de silencio entre canciones para APC'),
        apcMinGapSeconds: (0, Machine_1.param)(2.4, 'APPROXIMATION', 'Duración mínima de pausa entre temas detectada por APC (~2,4 s)'),
        recMuteCircuitNoiseRmsInternal: (0, Machine_1.param)(0.000035, 'APPROXIMATION', 'Ruido residual de bias y amplificador de grabación durante Record Mute (nunca ceros digitales)'),
        amplifierTotalWatts: (0, Machine_1.param)(30, 'VERIFIED', 'Amplificador de potencia estéreo integrado de 30 W totales'),
        xs5500SpeakerImpedanceOhms: (0, Machine_1.param)(8, 'VERIFIED', 'Cajas acústicas opcionales Clarion XS-5500 de 3 vías y 8 Ω'),
        xs5500LowCornerHz: (0, Machine_1.param)(78, 'APPROXIMATION', 'Caída en graves de gabinete compacto de 3 vías XS-5500 (solo salida de monitor/altavoces)'),
        xs5500HighRolloffHz: (0, Machine_1.param)(16500, 'APPROXIMATION', 'Atenuación superior y presencia media de monitores pasivos XS-5500'),
    },
};
