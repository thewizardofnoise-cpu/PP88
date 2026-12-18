"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.YAMAHA_MT44_CONFIG = exports.YAMAHA_MT44_STEREO_CASSETTE_FORMAT = exports.YAMAHA_MT44_FOUR_TRACK_CASSETTE_FORMAT = void 0;
const YamahaMt44HeadStage_1 = require("../../dsp/heads/YamahaMt44HeadStage");
const Machine_1 = require("../Machine");
/**
 * Especificaciones de formato de cassette soportadas por el Yamaha MT44 (1983).
 * Ambos operan a velocidad estándar de Compact Cassette: 4.75 cm/s (0.0475 m/s, 1-7/8 ips).
 * Un cassette C-60 ofrece 30 minutos por cara (1800 s × 0.0475 m/s = 85.5 m);
 * un C-90 ofrece 45 minutos por cara (2700 s × 0.0475 m/s = 128.25 m).
 */
exports.YAMAHA_MT44_FOUR_TRACK_CASSETTE_FORMAT = {
    formatId: 'compact-cassette-4track-1875',
    mediumFamily: 'compact-cassette',
    tapeWidthMm: 3.81,
    trackCount: 4,
    unidirectional: true,
    nominalSpeedMetersPerSec: 0.0475, // 4.75 cm/s (VERIFIED)
    tapeThicknessMeters: 0.000015, // APPROXIMATION: ~15 µm cinta CrO2 Type II
    hubRadiusMeters: 0.011, // APPROXIMATION: radio de núcleo estándar Compact Cassette (~11 mm)
    physicalLengthMeters: {
        'C-60': 85.5, // 30 min × 60 s × 0.0475 m/s
        'C-90': 128.25, // 45 min × 60 s × 0.0475 m/s
    },
    nominalDurationMinutes: {
        'C-60': 30,
        'C-90': 45,
    },
};
exports.YAMAHA_MT44_STEREO_CASSETTE_FORMAT = {
    formatId: 'conventional-stereo-cassette',
    mediumFamily: 'compact-cassette',
    tapeWidthMm: 3.81,
    trackCount: 2,
    unidirectional: false,
    nominalSpeedMetersPerSec: 0.0475, // 4.75 cm/s (VERIFIED)
    tapeThicknessMeters: 0.000015, // APPROXIMATION: ~15 µm cinta CrO2 Type II
    hubRadiusMeters: 0.011, // APPROXIMATION
    physicalLengthMeters: {
        'C-60': 85.5,
        'C-90': 128.25,
    },
    nominalDurationMinutes: {
        'C-60': 30,
        'C-90': 45,
    },
};
/**
 * Especificación técnica y matriz de calibración del Yamaha MT44 (1983).
 * Separa estrictamente especificaciones verificadas (VERIFIED) de aproximaciones
 * (APPROXIMATION) y datos pendientes de medición física (PENDING).
 */
exports.YAMAHA_MT44_CONFIG = {
    modelId: 'yamaha-mt44',
    displayName: 'Yamaha MT44 Multitrack Cassette Recorder',
    manufacturer: 'Yamaha',
    releaseYear: (0, Machine_1.param)(1983, 'VERIFIED', 'Documentación histórica, publicidad y reseñas contemporáneas de la Yamaha Producer Series (1983)'),
    transportMechanism: (0, Machine_1.param)('CM270A', 'VERIFIED', 'Manual técnico Yamaha MT44: mecanismo de transporte CM270A con motor DC servo, volante, correa y solenoides'),
    dolbyIcFamily: (0, Machine_1.param)('NE652 / NE654', 'VERIFIED', 'Esquemático / documentación Yamaha MT44: circuitos integrados Dolby B/C NE652 / NE654'),
    tapeSpeed: {
        nominalSpeedIps: 1.875,
        nominalSpeedCmPerSec: 4.75,
        nominalSpeedMetersPerSec: 0.0475,
    },
    transport: {
        nominalSpeedIps: (0, Machine_1.param)(1.875, 'VERIFIED', 'Yamaha MT44: velocidad estándar Compact Cassette (1-7/8 ips / 4.75 cm/s)'),
        nominalSpeedCmPerSec: (0, Machine_1.param)(4.75, 'VERIFIED', 'Yamaha MT44 spec: 4.75 cm/s'),
        pitchRangeFraction: (0, Machine_1.param)(0.10, 'VERIFIED', 'Yamaha MT44 spec: control de PITCH ±10 %'),
        motorCount: (0, Machine_1.param)(1, 'APPROXIMATION', 'Transporte CM270A con motor DC servo principal + solenoides de control'),
        wowFlutterPeakDinPercent: (0, Machine_1.param)(0.11, 'APPROXIMATION', 'Conversión aproximada DIN pico a partir de especificación WRMS 0.06 %'),
        wowFlutterRmsJisPercent: (0, Machine_1.param)(0.06, 'VERIFIED', 'Yamaha MT44 spec: Wow & Flutter 0.06 % WRMS'),
        standardSpeed1875Ips: (0, Machine_1.param)(1.875, 'VERIFIED', 'Velocidad única nominal 4.75 cm/s (1-7/8 ips)'),
        capstanRampSeconds: (0, Machine_1.param)(0.09, 'APPROXIMATION', 'Rampa de arranque del servo capstan + volante CM270A'),
        // 85.5 m / 90 s = 0.95 m/s -> 0.95 / 0.0475 = 20.0x; compensando rampas de aceleración/frenado ≈ 20.4x
        shuttleMaxSpeedMultiplier: (0, Machine_1.param)(20.4, 'APPROXIMATION', 'Calibrado para rebobinado C-60 (85.5 m) en ~90 segundos (especificación VERIFIED: 90 s)'),
        shuttleAccelMetersPerSec2: (0, Machine_1.param)(0.85, 'APPROXIMATION', 'Aceleración y frenado de carrete del transporte CM270A'),
        headActuationSeconds: (0, Machine_1.param)(0.065, 'APPROXIMATION', 'Tiempo de acoplamiento del puente de cabezales accionado por solenoides CM270A'),
    },
    heads: {
        recPlayMaterial: YamahaMt44HeadStage_1.YAMAHA_MT44_HEAD_PROFILE.recPlayCoreMaterial,
        eraseMaterial: YamahaMt44HeadStage_1.YAMAHA_MT44_HEAD_PROFILE.eraseHeadMaterial,
        tapeEqMicroseconds: YamahaMt44HeadStage_1.YAMAHA_MT44_HEAD_PROFILE.tapeEqMicroseconds,
        effectiveGapMeters: YamahaMt44HeadStage_1.YAMAHA_MT44_HEAD_PROFILE.documentedGapLengthMeters,
        documentedGapLengthMeters: YamahaMt44HeadStage_1.YAMAHA_MT44_HEAD_PROFILE.documentedGapLengthMeters,
        prototypeGapMeters: YamahaMt44HeadStage_1.YAMAHA_MT44_HEAD_PROFILE.prototypeEffectiveGapMeters,
        eraseToRecGapMeters: YamahaMt44HeadStage_1.YAMAHA_MT44_HEAD_PROFILE.eraseToRecGapMeters,
        crosstalkFloorDb: (0, Machine_1.param)(-54, 'APPROXIMATION', 'Calibrado por debajo de -50 dB para cumplir separación entre pistas > 50 dB (VERIFIED); variación por frecuencia APPROXIMATION'),
        headBumpFreqHz: YamahaMt44HeadStage_1.YAMAHA_MT44_HEAD_PROFILE.headBumpFreqHz,
        headBumpGainDb: YamahaMt44HeadStage_1.YAMAHA_MT44_HEAD_PROFILE.headBumpGainDb,
        headBumpQ: YamahaMt44HeadStage_1.YAMAHA_MT44_HEAD_PROFILE.headBumpQ,
        nominalAzimuthLossDb: YamahaMt44HeadStage_1.YAMAHA_MT44_HEAD_PROFILE.nominalAzimuthLossDb,
        azimuthSensitivityScale: YamahaMt44HeadStage_1.YAMAHA_MT44_HEAD_PROFILE.azimuthSensitivityScale,
        coilInductanceHenries: YamahaMt44HeadStage_1.YAMAHA_MT44_HEAD_PROFILE.coilInductanceHenries,
        dcResistanceOhms: YamahaMt44HeadStage_1.YAMAHA_MT44_HEAD_PROFILE.dcResistanceOhms,
        parasiticSelfResonanceHz: YamahaMt44HeadStage_1.YAMAHA_MT44_HEAD_PROFILE.parasiticSelfResonanceHz,
        recordCoreLossCornerHz: YamahaMt44HeadStage_1.YAMAHA_MT44_HEAD_PROFILE.recordCoreLossCornerHz,
        playbackCoreLossCornerHz: YamahaMt44HeadStage_1.YAMAHA_MT44_HEAD_PROFILE.playbackCoreLossCornerHz,
    },
    tapeStage: {
        hfSplitterHz: (0, Machine_1.param)(3400, 'APPROXIMATION', 'Cruce MOL/SOL para cinta CrO2 70 µs a 4.75 cm/s'),
        playbackEqCornerHz: (0, Machine_1.param)(2274, 'VERIFIED', 'Constante de tiempo de reproducción 70 µs (f = 1 / (2π · 70 µs) ≈ 2274 Hz)'),
        playbackEqShelfDb: (0, Machine_1.param)(4.2, 'APPROXIMATION', 'Compensación de pérdidas de entrehierro y espaciado a 4.75 cm/s'),
        solDriveScale: (0, Machine_1.param)(1.38, 'APPROXIMATION', 'Compresión SOL en agudos a 4.75 cm/s en cinta CrO2'),
        noiseScale: (0, Machine_1.param)(1.0, 'APPROXIMATION', 'Factor nominal de ruido magnético CrO2 del MT44'),
        hysteresisMemory: (0, Machine_1.param)(0.11, 'APPROXIMATION', 'Memoria de histéresis magnética (curvas exactas PENDING)'),
        imModulationDepth: (0, Machine_1.param)(0.06, 'APPROXIMATION', 'Modulación HF por flujo LF y ruido de modulación'),
    },
    bias: {
        oscillatorFrequencyHz: (0, Machine_1.param)(85000, 'VERIFIED', 'Yamaha MT44 spec: oscilador de bias AC a 85 kHz'),
        recommendedTapeType: (0, Machine_1.param)('CrO2 / Type II (70 µs)', 'VERIFIED', 'Yamaha MT44 spec: cinta CrO2 Type II, 70 µs'),
    },
    noiseReduction: {
        system: 'dolby-b-c',
        type: (0, Machine_1.param)('Dolby B / Dolby C (switchable OFF / B / C)', 'VERIFIED', 'Yamaha MT44 spec: Dolby B y Dolby C mediante NE652 / NE654'),
        enabledByDefault: false,
        switchable: true,
        encoderCount: (0, Machine_1.param)(4, 'VERIFIED', '4 canales independientes de grabación en MT44'),
        decoderCount: (0, Machine_1.param)(4, 'VERIFIED', '4 canales independientes de reproducción en MT44'),
        measuredCurveCalibration: (0, Machine_1.param)(null, 'PENDING', 'Curvas medidas exactas del circuito NE652/NE654 en chasis MT44 pendientes de medición'),
    },
    io: {
        lineInCount: (0, Machine_1.param)(4, 'VERIFIED', 'Yamaha MT44 spec: 4 entradas LINE IN independientes'),
        lineInImpedanceOhms: (0, Machine_1.param)(50000, 'VERIFIED', 'Yamaha MT44 spec: impedancia LINE IN 50 kΩ'),
        lineInNominalDb: (0, Machine_1.param)(-10, 'VERIFIED', 'Yamaha MT44 spec: nivel nominal LINE IN ≈ -10 dB'),
        lineOutCount: (0, Machine_1.param)(4, 'VERIFIED', 'Yamaha MT44 spec: 4 salidas LINE OUT independientes'),
        lineOutImpedanceOhms: (0, Machine_1.param)(2500, 'VERIFIED', 'Yamaha MT44 spec: impedancia LINE OUT 2.5 kΩ'),
        lineOutNominalDb: (0, Machine_1.param)(-10, 'VERIFIED', 'Yamaha MT44 spec: nivel nominal LINE OUT ≈ -10 dB'),
    },
    performance: {
        freqMinHz: (0, Machine_1.param)(40, 'VERIFIED', 'Yamaha MT44 spec: respuesta REC/PB 40 Hz–14 kHz ±3 dB'),
        freqMaxHz: (0, Machine_1.param)(14000, 'VERIFIED', 'Yamaha MT44 spec: respuesta REC/PB 40 Hz–14 kHz ±3 dB'),
        freqToleranceDb: (0, Machine_1.param)(3.0, 'VERIFIED', 'Yamaha MT44 spec: tolerancia ±3 dB'),
        thdMaxPercentAtNominal: (0, Machine_1.param)(1.0, 'VERIFIED', 'Yamaha MT44 spec: THD < 1 % a nivel nominal'),
        channelSeparationMinDb: (0, Machine_1.param)(50, 'VERIFIED', 'Yamaha MT44 spec: separación entre canales > 50 dB'),
        erasureMinDb: (0, Machine_1.param)(70, 'VERIFIED', 'Yamaha MT44 spec: relación de borrado > 70 dB'),
        snrNoDolbyDb: (0, Machine_1.param)(55, 'VERIFIED', 'Yamaha MT44 spec: SNR 55 dB sin Dolby'),
        snrDolbyBDb: (0, Machine_1.param)(63, 'VERIFIED', 'Yamaha MT44 spec: SNR 63 dB con Dolby B'),
        snrDolbyCDb: (0, Machine_1.param)(67, 'VERIFIED', 'Yamaha MT44 spec: SNR 67 dB con Dolby C'),
        rewindTimeC60Seconds: (0, Machine_1.param)(90, 'VERIFIED', 'Yamaha MT44 spec: tiempo de rebobinado C-60 = 90 segundos'),
    },
    metering: {
        type: (0, Machine_1.param)('fast-led-bar', 'VERIFIED', 'Yamaha MT44 spec: 4 medidores rápidos tipo LED por pista'),
        greenMinDb: (0, Machine_1.param)(-20, 'VERIFIED', 'Yamaha MT44 spec: zona verde de -20 dB a -3 dB'),
        greenMaxDb: (0, Machine_1.param)(-3, 'VERIFIED', 'Yamaha MT44 spec: zona verde de -20 dB a -3 dB'),
        redMinDb: (0, Machine_1.param)(0, 'VERIFIED', 'Yamaha MT44 spec: zona roja de 0 dB a +6 dB'),
        redMaxDb: (0, Machine_1.param)(6, 'VERIFIED', 'Yamaha MT44 spec: zona roja de 0 dB a +6 dB'),
        segmentThresholdsDb: (0, Machine_1.param)([-20, -15, -10, -7, -5, -3, 0, 3, 6], 'APPROXIMATION', 'Escalado de segmentos internos entre extremos verificados (-20..-3 dB verde, 0..+6 dB rojo)'),
        attackMs: (0, Machine_1.param)(0.8, 'APPROXIMATION', 'Ataque rápido de detector pico LED (~0.8 ms, mucho más rápido que VU)'),
        releaseMs: (0, Machine_1.param)(140, 'APPROXIMATION', 'Caída controlada de visualización LED (~140 ms)'),
    },
    dspCalibration: {
        biasLinearizationGain: (0, Machine_1.param)(1.0, 'APPROXIMATION', 'Factor de linealización por corriente de bias AC 85 kHz sobre la curva magnética CrO2'),
        biasHfSelfErasureScale: (0, Machine_1.param)(1.0, 'APPROXIMATION', 'Sensibilidad de auto-borrado HF inducido por sobre-excitación de bias/flujo a 4.75 cm/s'),
        ferriteEraseResidualDb: (0, Machine_1.param)(-76, 'APPROXIMATION', 'Borrado del cabezal de ferrita calibrado en -76 dB (cumple especificación VERIFIED > 70 dB)'),
        // Nivel nominal de referencia interno: 0 VU = NOMINAL_0VU_INTERNAL (0.1 pico -> 0.07071 RMS).
        // Para SNR = 55 dB respecto a 0.07071 RMS: noiseRms = 0.07071 * 10^(-55/20) ≈ 0.0001257.
        baseMagneticNoiseRmsInternal: (0, Machine_1.param)(0.000126, 'APPROXIMATION', 'Piso de ruido magnético + cabezal calibrado para ~55 dB SNR sin Dolby respecto a nominal -10 dB'),
        recMuteCircuitNoiseRmsInternal: (0, Machine_1.param)(0.000038, 'APPROXIMATION', 'Ruido residual de amplificador de grabación y bias AC 85 kHz durante REC MUTE (silencio físico sobre cinta)'),
        molSaturationThresholdInternal: (0, Machine_1.param)(0.38, 'APPROXIMATION', 'Umbral MOL CrO2 calibrado para THD < 1 % a 0 dB nominal y saturación progresiva sobre +3/+6 dB'),
        solSaturationThresholdInternal: (0, Machine_1.param)(0.125, 'APPROXIMATION', 'Umbral SOL HF CrO2 a 4.75 cm/s (~9.6 dB bajo MOL; compresión realista de agudos con el nivel)'),
        magneticAsymmetry: (0, Machine_1.param)(0.045, 'APPROXIMATION', 'Asimetría magnética moderada que aporta armónicos pares e impares realistas (< 1 % THD a nivel nominal)'),
        hysteresisMemory: (0, Machine_1.param)(0.11, 'APPROXIMATION', 'Memoria de histéresis magnética aproximada (curva real PENDING)'),
        modulationNoiseDepth: (0, Machine_1.param)(0.0032, 'APPROXIMATION', 'Ruido de modulación inducido por señal sobre óxido CrO2'),
        tapeAgingRetentionFactor: (0, Machine_1.param)(1.0, 'APPROXIMATION', 'Factor de retención HF/coercitividad para envejecimiento de cinta (1.0 = cinta nueva)'),
        measuredMagneticHysteresisCurves: (0, Machine_1.param)(null, 'PENDING', 'Curvas exactas de histéresis magnética B-H del cabezal/cinta MT44 pendientes de medición'),
        measuredRecPbCurves: (0, Machine_1.param)(null, 'PENDING', 'Curvas REC/PB completas a -20 / -10 / 0 dB medidas en banco pendientes'),
        measuredHissSpectrum: (0, Machine_1.param)(null, 'PENDING', 'Espectro exacto de ruido de fondo (hiss) en cinta CrO2 del MT44 pendiente de medición'),
    },
};
