"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.YAMAHA_MM30_CONFIG = exports.MM30_GRAPHIC_EQ_FREQUENCIES_HZ = void 0;
const Machine_1 = require("../Machine");
exports.MM30_GRAPHIC_EQ_FREQUENCIES_HZ = [60, 150, 400, 1000, 2400, 6000, 15000];
/**
 * Especificaciones técnicas del mezclador analógico Yamaha MM30 (1983),
 * parte integral del Yamaha Producer Series MT44 System.
 */
exports.YAMAHA_MM30_CONFIG = {
    modelId: 'yamaha-mm30',
    displayName: 'Yamaha MM30 4-Channel Analog Mixer',
    releaseYear: (0, Machine_1.param)(1983, 'VERIFIED', 'Yamaha Producer Series (1983): mezclador compañero del MT44'),
    channelCount: (0, Machine_1.param)(4, 'VERIFIED', 'Yamaha MM30: 4 canales de entrada independientes'),
    stereoBusCount: (0, Machine_1.param)(2, 'VERIFIED', 'Yamaha MM30: 2 buses estéreo (L / R) más salidas TAPE OUT por canal'),
    preamp: {
        topology: 'yamaha-mm30-mic-line',
        circuitModel: 'yamaha-mm30',
        hasOverloadLed: true,
        inputImpedanceOhms: (0, Machine_1.param)(50000, 'APPROXIMATION', 'Entrada desbalanceada MIC/LINE de alta impedancia'),
        micNominalVolts: (0, Machine_1.param)(0.001, 'APPROXIMATION', 'Sensibilidad nominal MIC ≈ -60 dBV (1 mV RMS)'),
        lineNominalVolts: (0, Machine_1.param)(0.316, 'VERIFIED', 'Nivel nominal LINE ≈ -10 dB (0.316 V RMS)'),
        maxInputVolts: (0, Machine_1.param)(3.16, 'APPROXIMATION', 'Techo de entrada ~+10 dBV (+20 dB sobre nominal -10 dB)'),
        trimRangeDb: (0, Machine_1.param)(50, 'APPROXIMATION', 'Rango continuo GAIN/TRIM 0 a +50 dB de LINE a MIC'),
        overloadLedAboveNominalDb: (0, Machine_1.param)(12, 'APPROXIMATION', 'Umbral de indicador de sobrecarga (+12 dB sobre 0 dB)'),
        harmonicColor: (0, Machine_1.param)(0.011, 'APPROXIMATION', 'Coloración armónica discreta de etapa operacional Yamaha de 1983'),
        electronicNoiseInternal: (0, Machine_1.param)(0.000012, 'APPROXIMATION', 'Piso electrónico residual del canal MM30'),
        inputReferredNoiseInternal: (0, Machine_1.param)(0.00000014, 'APPROXIMATION', 'Ruido equivalente de entrada en ganancia MIC'),
    },
    channelTone: {
        topology: 'single-band-high-shelf',
        circuitModel: 'yamaha-mm30',
        lowMidMinHz: (0, Machine_1.param)(10000, 'VERIFIED', 'Control TONE de 1 banda centrado en agudos (10 kHz)'),
        lowMidMaxHz: (0, Machine_1.param)(10000, 'VERIFIED', 'Control TONE fijo en 10 kHz'),
        midHighMinHz: (0, Machine_1.param)(10000, 'VERIFIED', 'Control TONE fijo en 10 kHz'),
        midHighMaxHz: (0, Machine_1.param)(10000, 'VERIFIED', 'Control TONE fijo en 10 kHz'),
        highShelfCornerHz: (0, Machine_1.param)(10000, 'VERIFIED', 'Yamaha MM30: control TONE en 10 kHz por canal'),
        gainRangeDb: (0, Machine_1.param)(12, 'APPROXIMATION', 'Rango típico ±12 dB del control TONE 10 kHz'),
        defaultQ: (0, Machine_1.param)(0.707, 'APPROXIMATION', 'Pendiente shelving de primer/segundo orden suave'),
    },
    graphicEq: {
        bandCount: (0, Machine_1.param)(7, 'VERIFIED', 'Yamaha MM30: ecualizador gráfico estéreo de 7 bandas en salida maestra'),
        centerFrequenciesHz: (0, Machine_1.param)(exports.MM30_GRAPHIC_EQ_FREQUENCIES_HZ, 'VERIFIED', 'Frecuencias Yamaha MM30 7 bandas: 60, 150, 400, 1.000, 2.400, 6.000 y 15.000 Hz'),
        gainRangeDb: (0, Machine_1.param)(12, 'APPROXIMATION', 'Rango ±12 dB por banda del ecualizador gráfico'),
        bandQ: (0, Machine_1.param)(1.45, 'APPROXIMATION', 'Factor Q constante típico de giradores analógicos de 7 bandas'),
        stereoLinked: (0, Machine_1.param)(true, 'VERIFIED', 'Deslizadores estéreo emparejados actuando sobre L y R'),
    },
    bbdEcho: {
        bbdIc: (0, Machine_1.param)('MN3008', 'VERIFIED', 'Yamaha MM30: línea de retardo analógica BBD Panasonic MN3008 (2048 etapas)'),
        clockIc: (0, Machine_1.param)('MN3101', 'VERIFIED', 'Yamaha MM30: generador/driver de reloj bifásico MN3101'),
        companderIc: (0, Machine_1.param)('NE571N', 'VERIFIED', 'Yamaha MM30: compansor analógico dual NE571N (2:1 / 1:2)'),
        stageCount: (0, Machine_1.param)(2048, 'VERIFIED', 'Datasheet MN3008: 2048 etapas BBD (T = 2048 / (2 * f_clk) = 1024 / f_clk)'),
        minDelayMs: (0, Machine_1.param)(18, 'APPROXIMATION', 'Retardo mínimo operativo del MM30 (~18 ms, f_clk ≈ 56.9 kHz)'),
        maxDelayMs: (0, Machine_1.param)(102, 'APPROXIMATION', 'Retardo máximo operativo MN3008 (~102 ms, f_clk ≈ 10.04 kHz)'),
        antiAliasCutoffHz: (0, Machine_1.param)(3800, 'APPROXIMATION', 'Filtro pasa-bajos anti-aliasing previo al MN3008'),
        reconstructionCutoffHz: (0, Machine_1.param)(3600, 'APPROXIMATION', 'Filtro pasa-bajos de reconstrucción post-MN3008'),
        companderAttackMs: (0, Machine_1.param)(5.5, 'APPROXIMATION', 'Ataque del rectificador del compansor NE571N'),
        companderReleaseMs: (0, Machine_1.param)(68, 'APPROXIMATION', 'Recuperación del rectificador del compansor NE571N'),
        bucketChargeCeilingInternal: (0, Machine_1.param)(0.28, 'APPROXIMATION', 'Límite físico de carga de los condensadores del MN3008 (saturación cálida en auto-oscilación)'),
        chargeTransferLossPerStage: (0, Machine_1.param)(0.000045, 'APPROXIMATION', 'Ineficiencia acumulada de transferencia de carga (CTI) en 2048 etapas MN3008'),
        bbdNoiseFloorRmsInternal: (0, Machine_1.param)(0.00028, 'APPROXIMATION', 'Ruido térmico/reloj intrínseco del BBD antes de la expansión 1:2 del NE571N'),
        maxFeedbackGain: (0, Machine_1.param)(1.18, 'APPROXIMATION', 'Realimentación máxima permitiendo auto-oscilación analógica controlada al máximo de REPEAT'),
        measuredBbdBenchResponse: (0, Machine_1.param)(null, 'PENDING', 'Curva exacta medida en banco de MN3008 + MN3101 + NE571N en chasis MM30 original'),
    },
    io: {
        micLineNominalLineDb: (0, Machine_1.param)(-10, 'VERIFIED', 'Entradas LINE nominales a -10 dB'),
        micNominalDb: (0, Machine_1.param)(-60, 'APPROXIMATION', 'Sensibilidad MIC nominal aproximada'),
        auxInNominalDb: (0, Machine_1.param)(-10, 'VERIFIED', 'Entrada estéreo AUX IN nominal a -10 dB'),
        tapeOutNominalDb: (0, Machine_1.param)(-10, 'VERIFIED', 'Salidas independientes TAPE OUT 1–4 nominales a -10 dB'),
        lineOutNominalDb: (0, Machine_1.param)(-10, 'VERIFIED', 'Salidas LINE OUT L/R nominales a -10 dB'),
        stereoOutNominalDb: (0, Machine_1.param)(-10, 'VERIFIED', 'Salidas STEREO OUT L/R nominales a -10 dB'),
    },
};
