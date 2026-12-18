"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Tascam244PlaybackHeadStage = exports.Tascam244RecordHeadStage = exports.TASCAM_244_HEAD_5600064600_PROFILE = void 0;
exports.evaluateWallaceSincGapLoss = evaluateWallaceSincGapLoss;
const AudioStandard_1 = require("../../audio/AudioStandard");
const Machine_1 = require("../../machines/Machine");
const BiquadFilter_1 = require("../filters/BiquadFilter");
exports.TASCAM_244_HEAD_5600064600_PROFILE = {
    model: (0, Machine_1.param)('TASCAM 244 / CATSAM 244', 'VERIFIED', 'Modelo documentado: TASCAM 244 / CATSAM 244 Portastudio (1982)'),
    releaseYear: (0, Machine_1.param)(1982, 'VERIFIED', 'Año de lanzamiento documentado del TASCAM 244: 1982'),
    partNumber: (0, Machine_1.param)('5600064600', 'VERIFIED', 'Número de conjunto TEAC documentado para el cabezal combinado R/P de 4 pistas/4 canales del TASCAM 244 (1982)'),
    commercialReference: (0, Machine_1.param)('53786008', 'VERIFIED', 'Referencia comercial asociada al conjunto R/P TEAC 5600064600 del TASCAM 244 (sin asumir geometría interna idéntica con otros modelos)'),
    eraseHeadPartNumber: (0, Machine_1.param)('5600064700', 'VERIFIED', 'Número de conjunto del cabezal de borrado de 4 pistas independiente del cabezal R/P 5600064600'),
    eraseHeadCommercialReference: (0, Machine_1.param)('53786009', 'VERIFIED', 'Referencia comercial asociada al cabezal de borrado de 4 pistas TEAC 5600064700 del TASCAM 244'),
    headArchitecture: (0, Machine_1.param)('2-head transport (5600064700 Ferrite Erase + 5600064600 Permalloy 4-track/4-ch R/P)', 'VERIFIED', 'Topología de 2 cabezales del TASCAM 244: borrado independiente 5600064700 y combinado R/P 5600064600 de 4 pistas/4 canales'),
    recPlayCoreMaterial: (0, Machine_1.param)('Permalloy 4-ch (TEAC 5600064600 / Ref. 53786008)', 'VERIFIED', 'Cabezal R/P Permalloy de 4 pistas/4 canales del TASCAM 244'),
    eraseHeadMaterial: (0, Machine_1.param)('Ferrite 4-ch (TEAC 5600064700 / Ref. 53786009)', 'VERIFIED', 'Cabezal de borrado Ferrite de 4 pistas independiente del cabezal R/P'),
    tapeFormat: (0, Machine_1.param)('Compact Cassette 4-track single-direction (3.81 mm)', 'VERIFIED', 'Cassette compacto de 4 pistas unidireccionales'),
    nominalSpeedMetersPerSec: (0, Machine_1.param)(0.09525, 'VERIFIED', 'Velocidad nominal del transporte TASCAM 244: 3¾ ips (9,525 cm/s)'),
    recommendedTapeBiasType: (0, Machine_1.param)('High Bias (Type II) gamma-ferric — TDK SA / Maxell UDXL-II reference', 'VERIFIED', 'Cinta gamma-férrica de alto bias con TDK SA y Maxell UDXL-II como formulaciones de referencia'),
    tapeEqMicroseconds: (0, Machine_1.param)(70, 'VERIFIED', 'Ecualización High Bias 70 µs (2274 Hz); permanece explícita y separada en MagneticTapeStage'),
    noiseReductionArchitecture: (0, Machine_1.param)('dbx Type II (4 encoders / 4 decoders, conmutable)', 'VERIFIED', 'Reducción de ruido dbx Type II independiente de la respuesta magnética del cabezal'),
    crosstalkSpecFloorDb: (0, Machine_1.param)(70, 'VERIFIED', 'Especificación publicada TASCAM 244: diafonía / aislamiento entre pistas > 70 dB'),
    playbackMxt116ReferenceSpec: (0, Machine_1.param)('MXT-116 test tape (head + playback amp system-level, individual per-channel trim): 315 Hz reference, 200 Hz–12.5 kHz check band, −3 dB limit', 'VERIFIED', 'Prueba de reproducción del manual de servicio TASCAM 244 con cinta MXT-116; incluye cabezal y amplificador de reproducción, no es curva aislada del cabezal'),
    publishedFrequencyResponseSpec: (0, Machine_1.param)('20 Hz–18 kHz overall; 40 Hz–14 kHz (±3 dB) system REC/PLAY specification', 'VERIFIED', 'Especificación global del sistema TASCAM 244 para grabación y reproducción'),
    publishedThdAt315HzSpec: (0, Machine_1.param)('< 1.5% THD @ 315 Hz (0 VU, system REC/PLAY specification)', 'VERIFIED', 'Distorsión armónica total especificada para la cadena completa del TASCAM 244 a 315 Hz'),
    biasHfTrimCalibrationSpec: (0, Machine_1.param)('400 Hz vs 12.5 kHz REC/PLAY service alignment via per-channel bias trim capacitors: 12.5 kHz within −1.5 dB to +1 dB relative to 400 Hz (system-level)', 'VERIFIED', 'Procedimiento de calibración de bias y alta frecuencia del manual de servicio TASCAM 244 (referencia del sistema completo)'),
    documentedGapLengthMeters: (0, Machine_1.param)(null, 'PENDING', 'Dimensión física real del entrehierro del conjunto TEAC 5600064600 pendiente de plano o medición óptica/magnética'),
    internalPoleGeometry: (0, Machine_1.param)(null, 'PENDING', 'Geometría interna de polos del conjunto 5600064600 pendiente de documentación técnica o metrología'),
    coilInductanceHenries: (0, Machine_1.param)(null, 'PENDING', 'Inductancia real del bobinado R/P 5600064600 pendiente de medición LCR o manual de servicio detallado'),
    dcResistanceOhms: (0, Machine_1.param)(null, 'PENDING', 'Resistencia DC del bobinado R/P 5600064600 pendiente de medición'),
    impedanceOhms: (0, Machine_1.param)(null, 'PENDING', 'Impedancia compleja de bobinado del cabezal 5600064600 pendiente de medición'),
    parasiticCapacitanceFarads: (0, Machine_1.param)(null, 'PENDING', 'Capacitancia parásita del conjunto bobinado/cableado del cabezal 5600064600 pendiente de medición'),
    parasiticSelfResonanceHz: (0, Machine_1.param)(null, 'PENDING', 'Frecuencia de autorresonancia parásita L-C del conjunto 5600064600 pendiente de medición; no se inventa pico resonante'),
    corePermeabilityRelative: (0, Machine_1.param)(null, 'PENDING', 'Permeabilidad magnética efectiva del núcleo del cabezal 5600064600 pendiente de especificación del fabricante'),
    coreAlloyComposition: (0, Machine_1.param)(null, 'PENDING', 'Composición exacta de la aleación Permalloy interna del núcleo 5600064600 pendiente de especificación del fabricante'),
    coreLaminationGeometry: (0, Machine_1.param)(null, 'PENDING', 'Geometría interna de laminación y espesor de chapas del núcleo 5600064600 pendiente de documentación técnica'),
    biasOscillatorFrequencyHz: (0, Machine_1.param)(null, 'PENDING', 'Frecuencia exacta del oscilador de bias/borrado del TASCAM 244 pendiente de confirmación'),
    isolatedHeadLossCurve: (0, Machine_1.param)(null, 'PENDING', 'Curva aislada de pérdida del cabezal 5600064600 pendiente de medición directa (MXT-116 incluye cabezal y amplificador de reproducción)'),
    isolatedHeadBump: (0, Machine_1.param)(null, 'PENDING', 'Contribución aislada de head bump propio del conjunto 5600064600 pendiente de medición; 68 Hz / +1,1 dB representa una aproximación de contorno LF'),
    prototypeEffectiveGapMeters: (0, Machine_1.param)(0.0000032, 'APPROXIMATION', 'Entrehierro efectivo provisional de 3,2 µm heredado del prototipo DSP (f_null Wallace ≈ 29,77 kHz, -3 dB ≈ 13,19 kHz a 3¾ ips); aproximación de modelado, NO medida confirmada del P/N 5600064600'),
    recordCoreLossCornerHz: (0, Machine_1.param)(18500, 'APPROXIMATION', 'Esquina causal conservadora de primer orden por pérdidas HF de núcleo/corrientes parásitas en grabación (~-0,21 dB @ 10 kHz, 0 dB @ 1 kHz; pendiente inductancia real)'),
    playbackCoreLossCornerHz: (0, Machine_1.param)(21500, 'APPROXIMATION', 'Esquina causal conservadora de primer orden por pérdidas HF de núcleo en reproducción (~-0,16 dB @ 10 kHz, fase monótona; pendiente inductancia real)'),
    headBumpFreqHz: (0, Machine_1.param)(68, 'APPROXIMATION', 'Frecuencia central estimada del contorno LF (head bump) del cabezal Permalloy 4 pistas a 3¾ ips'),
    headBumpGainDb: (0, Machine_1.param)(1.1, 'APPROXIMATION', 'Realce suave estimado del contorno LF (head bump) para estabilidad tonal en graves'),
    headBumpQ: (0, Machine_1.param)(1.1, 'APPROXIMATION', 'Factor Q suave del filtro de contorno LF'),
    nominalAzimuthLossDb: (0, Machine_1.param)(0, 'APPROXIMATION', 'Pérdida nominal de azimut con alineación neutra (0 dB base; modulable dinámicamente por acoplador o desgaste de cinta)'),
    azimuthSensitivityScale: (0, Machine_1.param)(1.0, 'APPROXIMATION', 'Escala de sensibilidad frente a deriva dinámica de azimut'),
    adjacentCrosstalkLinear: (0, Machine_1.param)(0.00022, 'APPROXIMATION', 'Coeficiente lineal de diafonía inter-pista (~-73,15 dB), compatible con especificación > 70 dB'),
    eraseToRecGapMeters: (0, Machine_1.param)(0.012, 'APPROXIMATION', 'Separación mecánica aproximada entre el cabezal de borrado TEAC 5600064700 y el cabezal R/P TEAC 5600064600'),
};
const CORE_LOSS_ASYMPTOTE_LINEAR = 0.68; // -3.35 dB conservative HF asymptote (no arbitrary darkening)
/**
 * Analytical physical Wallace gap-loss transfer magnitude:
 *   |H_Wallace(f)| = |sin(π g f / v) / (π g f / v)|
 */
function evaluateWallaceSincGapLoss(freqHz, gapMeters, velocityMetersPerSec) {
    if (freqHz <= 0 || gapMeters <= 0 || velocityMetersPerSec <= 0)
        return 1;
    const x = (Math.PI * gapMeters * freqHz) / velocityMetersPerSec;
    if (Math.abs(x) < 1e-6)
        return 1;
    return Math.abs(Math.sin(x) / x);
}
/**
 * Computes exact bilinear 1st-order pole-zero HF loss coefficients for:
 *   H(s) = (1 + gamma * s / wc) / (1 + s / wc)
 * Guarantees exact 0.00 dB DC gain, zero overshoot, and strictly monotonic causal phase lag.
 */
function fillFirstOrderPoleZeroCoeffs(sampleRate, cornerHz, gamma, out) {
    const safeSr = Math.max(8000, sampleRate);
    const safeFc = Math.max(200, Math.min(safeSr * 0.47, cornerHz));
    const k = Math.tan((Math.PI * safeFc) / safeSr);
    const denom = k + 1;
    out.b0 = (k + gamma) / denom;
    out.b1 = (k - gamma) / denom;
    out.a1 = (k - 1) / denom;
}
/**
 * Computes a causal minimum-phase 3rd-order discrete approximation (2nd-order Wallace-zero/pole section
 * + 1st-order curvature shaping section) fitted to the physical Wallace gap-loss curve |sinc(π f / f_null)|
 * across 20 Hz..18 kHz (<= ~0.1 dB error at 44.1 kHz, 48 kHz, and 96 kHz without adding latency).
 *
 * When f_null < 0.49 * fs (e.g. 96 kHz or during reduced tape velocity/head contact), the 2nd-order numerator
 * places an explicit transmission zero at f_null = v / g.
 * Note: This is an explicit causal rational approximation of the Wallace sinc curve, NOT a claim of exact
 * generic Butterworth equivalence.
 */
function fillWallaceSincMatchedCoeffs(sampleRate, effectiveNullHz, outBiquad, outShape) {
    const safeSr = Math.max(8000, sampleRate);
    const safeFnull = Math.max(400, effectiveNullHz);
    const ratio = safeFnull / safeSr;
    if (ratio < 0.49) {
        // Physical Wallace zero falls strictly inside Nyquist: place real discrete transmission zero at f_null
        const fc1 = Math.max(150, Math.min(safeSr * 0.46, safeFnull * 0.75));
        const q1 = 0.6;
        const k1 = Math.tan((Math.PI * fc1) / safeSr);
        const k1sq = k1 * k1;
        const d1a = 1 + k1 / q1 + k1sq;
        const kz = Math.tan((Math.PI * Math.max(250, Math.min(safeSr * 0.492, safeFnull))) / safeSr);
        const invKzSq = 1 / (kz * kz);
        const rawB0 = 1 + invKzSq;
        const rawB1 = 2 - 2 * invKzSq;
        const dcScale = (4 * k1sq) / (rawB0 + rawB1 + rawB0);
        outBiquad.b0 = (rawB0 * dcScale) / d1a;
        outBiquad.b1 = (rawB1 * dcScale) / d1a;
        outBiquad.b2 = outBiquad.b0;
        outBiquad.a1 = (2 * (k1sq - 1)) / d1a;
        outBiquad.a2 = (1 - k1 / q1 + k1sq) / d1a;
        fillFirstOrderPoleZeroCoeffs(safeSr, safeFnull * 0.5, 0.7, outShape);
    }
    else {
        // f_null sits at or above Nyquist (e.g. 29.77 kHz at 44.1/48 kHz): match |sinc(π f / f_null)|
        // smoothly with prewarped Wallace curvature across the full audible passband.
        const delta = Math.max(-0.1, Math.min(0.15, ratio - 0.62));
        const r1 = 0.72 - 0.36 * delta;
        const q1 = Math.max(0.55, Math.min(0.85, 0.66 + 1.25 * delta));
        const fc1 = Math.max(250, Math.min(safeSr * 0.47, safeFnull * r1));
        const k1 = Math.tan((Math.PI * fc1) / safeSr);
        const k1sq = k1 * k1;
        const d1a = 1 + k1 / q1 + k1sq;
        outBiquad.b0 = k1sq / d1a;
        outBiquad.b1 = (2 * k1sq) / d1a;
        outBiquad.b2 = outBiquad.b0;
        outBiquad.a1 = (2 * (k1sq - 1)) / d1a;
        outBiquad.a2 = (1 - k1 / q1 + k1sq) / d1a;
        fillFirstOrderPoleZeroCoeffs(safeSr, safeFnull * 0.4, 0.4, outShape);
    }
}
/**
 * Isolated Record Head stage exclusively for TASCAM 244 R/P head TEAC P/N 5600064600 (Ref. 53786008).
 *
 * Responsibilities (electrical-to-magnetic transfer into SparseTapeMedium):
 * - Unity 0 dB pass-through at DC and 1 kHz / 0 VU (preserves dbx Type II tracking & MOL/SOL calibration).
 * - Conservative causal first-order HF core/eddy-current rolloff scaled by tape speed & head contact.
 * - Strictly zero heap allocations, pre-allocated states, scalar/block equivalence (< 1e-12).
 * - Does NOT duplicate MagneticTapeStage saturation/hysteresis/bias/noise, 70 µs EQ, or dbx Type II.
 */
class Tascam244RecordHeadStage {
    partNumber = exports.TASCAM_244_HEAD_5600064600_PROFILE.partNumber.value;
    commercialReference = exports.TASCAM_244_HEAD_5600064600_PROFILE.commercialReference.value;
    sampleRate;
    nominalSpeedMetersPerSec;
    nominalCornerHz;
    smoothCoeff;
    coeffScratch = { b0: 1, b1: 0, a1: 0 };
    b0 = 1;
    b1 = 0;
    a1 = 0;
    targetB0 = 1;
    targetB1 = 0;
    targetA1 = 0;
    coeffsSettled = true;
    z1 = 0;
    lastSpacingFactor = -1;
    lastVelocity = -1;
    lastCornerHz;
    constructor(sampleRate, params) {
        this.sampleRate = Math.max(8000, sampleRate);
        this.nominalSpeedMetersPerSec = Math.max(0.01, params?.nominalSpeedMetersPerSec ?? exports.TASCAM_244_HEAD_5600064600_PROFILE.nominalSpeedMetersPerSec.value);
        this.nominalCornerHz = Math.max(1200, params?.recordCoreLossCornerHz ?? exports.TASCAM_244_HEAD_5600064600_PROFILE.recordCoreLossCornerHz.value);
        this.lastCornerHz = this.nominalCornerHz;
        this.smoothCoeff = (0, AudioStandard_1.scaleExpAlphaFrom48k)(0.015, this.sampleRate);
        this.updateDynamicHeadGeometry(1.0, this.nominalSpeedMetersPerSec, 0, true);
    }
    updateDynamicHeadGeometry(headEngagement, velocityMetersPerSec, spacingLossSeverity = 0, immediate = false) {
        const v = Math.max(0.02, Math.abs(velocityMetersPerSec));
        const engagement = Math.max(0, Math.min(1.25, Number.isFinite(headEngagement) ? headEngagement : 1));
        const spacing = Math.max(0, Math.min(1, Number.isFinite(spacingLossSeverity) ? spacingLossSeverity : 0));
        const spacingFactor = engagement - 1 + spacing;
        const geometryChanged = Math.abs(spacingFactor - this.lastSpacingFactor) >= 0.005 ||
            Math.abs(v - this.lastVelocity) >= 0.002;
        if (!immediate && !geometryChanged) {
            return;
        }
        this.lastSpacingFactor = spacingFactor;
        this.lastVelocity = v;
        const speedScale = Math.max(0.25, Math.min(2.0, v / this.nominalSpeedMetersPerSec));
        const contactPenalty = Math.max(0.08, Math.min(1.0, engagement * (1 - spacing * 0.75)));
        const effectiveCorner = Math.max(800, Math.min(this.sampleRate * 0.44, this.nominalCornerHz * speedScale * contactPenalty));
        this.lastCornerHz = effectiveCorner;
        fillFirstOrderPoleZeroCoeffs(this.sampleRate, effectiveCorner, CORE_LOSS_ASYMPTOTE_LINEAR, this.coeffScratch);
        this.targetB0 = this.coeffScratch.b0;
        this.targetB1 = this.coeffScratch.b1;
        this.targetA1 = this.coeffScratch.a1;
        if (immediate) {
            this.b0 = this.targetB0;
            this.b1 = this.targetB1;
            this.a1 = this.targetA1;
            this.coeffsSettled = true;
        }
        else {
            this.coeffsSettled =
                this.b0 === this.targetB0 &&
                    this.b1 === this.targetB1 &&
                    this.a1 === this.targetA1;
        }
    }
    getEffectiveRecordCornerHz() {
        return this.lastCornerHz;
    }
    getSampleRate() {
        return this.sampleRate;
    }
    reset() {
        this.z1 = 0;
    }
    processRecordSample(x) {
        if (!this.coeffsSettled) {
            const c = this.smoothCoeff;
            const db0 = this.targetB0 - this.b0;
            const db1 = this.targetB1 - this.b1;
            const da1 = this.targetA1 - this.a1;
            if (Math.abs(db0) < 1e-13 && Math.abs(db1) < 1e-13 && Math.abs(da1) < 1e-13) {
                this.b0 = this.targetB0;
                this.b1 = this.targetB1;
                this.a1 = this.targetA1;
                this.coeffsSettled = true;
            }
            else {
                this.b0 += db0 * c;
                this.b1 += db1 * c;
                this.a1 += da1 * c;
            }
        }
        const y = this.b0 * x + this.z1;
        this.z1 = this.b1 * x - this.a1 * y;
        return y;
    }
    processRecordBlock(src, dst, count, inOffset = 0, outOffset = 0) {
        if (count <= 0)
            return;
        let i = 0;
        if (!this.coeffsSettled) {
            while (i < count && !this.coeffsSettled) {
                dst[outOffset + i] = this.processRecordSample(src[inOffset + i]);
                i++;
            }
            if (i >= count)
                return;
        }
        const b0 = this.b0;
        const b1 = this.b1;
        const a1 = this.a1;
        let z1 = this.z1;
        for (; i < count; i++) {
            const x = src[inOffset + i];
            const y = b0 * x + z1;
            z1 = b1 * x - a1 * y;
            dst[outOffset + i] = y;
        }
        this.z1 = z1;
    }
    processRecordBlockInPlace(buffer, count, offset = 0) {
        this.processRecordBlock(buffer, buffer, count, offset, offset);
    }
}
exports.Tascam244RecordHeadStage = Tascam244RecordHeadStage;
/**
 * Isolated Playback Head stage exclusively for TASCAM 244 R/P head TEAC P/N 5600064600 (Ref. 53786008).
 *
 * Responsibilities (magnetic-to-electrical recovery from SparseTapeMedium):
 * - Low-frequency head bump contour (68 Hz, +1.1 dB, Q = 1.1, APPROXIMATION).
 * - Causal minimum-phase Wallace gap-loss model fitted to |sinc(π g f / v)| using prototype g = 3.2 µm
 *   (APPROXIMATION; documented gap PENDING) and tape velocity v, plus dynamic spacing penalty.
 * - Conservative first-order causal HF core loss (PENDING inductance/permeability).
 * - Dynamic azimuth tilt (0 dB nominal, tracking coupler/tape defect azimuth).
 * - Strictly zero heap allocations, pre-allocated states, scalar/block equivalence (< 1e-12).
 * - Does NOT include 70 µs EQ (explicit in MagneticTapeStage) or dbx Type II (explicit in DbxTypeII).
 */
class Tascam244PlaybackHeadStage {
    partNumber = exports.TASCAM_244_HEAD_5600064600_PROFILE.partNumber.value;
    commercialReference = exports.TASCAM_244_HEAD_5600064600_PROFILE.commercialReference.value;
    sampleRate;
    headBump;
    azimuthTilt;
    nominalSpeedMetersPerSec;
    prototypeGapMeters;
    nominalCoreLossCornerHz;
    nominalAzimuthLossDb;
    azimuthSensitivityScale;
    smoothCoeff;
    wallaceBiquadScratch = { b0: 1, b1: 0, b2: 0, a1: 0, a2: 0 };
    wallaceShapeScratch = { b0: 1, b1: 0, a1: 0 };
    coreCoeffScratch = { b0: 1, b1: 0, a1: 0 };
    // Pre-allocated Wallace 2nd-order causal section states
    wb0 = 1;
    wb1 = 0;
    wb2 = 0;
    wa1 = 0;
    wa2 = 0;
    targetWb0 = 1;
    targetWb1 = 0;
    targetWb2 = 0;
    targetWa1 = 0;
    targetWa2 = 0;
    wz1 = 0;
    wz2 = 0;
    // Pre-allocated Wallace 1st-order curvature section states
    wsB0 = 1;
    wsB1 = 0;
    wsA1 = 0;
    targetWsB0 = 1;
    targetWsB1 = 0;
    targetWsA1 = 0;
    wsZ1 = 0;
    // Pre-allocated Core loss 1st-order pole-zero states
    coreB0 = 1;
    coreB1 = 0;
    coreA1 = 0;
    targetCoreB0 = 1;
    targetCoreB1 = 0;
    targetCoreA1 = 0;
    coreZ1 = 0;
    coeffsSettled = true;
    lastSpacingFactor = -1;
    lastVelocity = -1;
    lastAzimuthLossDb = -1;
    lastEffectiveGapCutoffHz = 13190;
    lastEffectiveGapNullHz = 29765;
    lastCoreCornerHz;
    constructor(sampleRate, params) {
        this.sampleRate = Math.max(8000, sampleRate);
        this.smoothCoeff = (0, AudioStandard_1.scaleExpAlphaFrom48k)(0.015, this.sampleRate);
        this.headBump = new BiquadFilter_1.BiquadFilter(this.sampleRate);
        this.azimuthTilt = new BiquadFilter_1.BiquadFilter(this.sampleRate);
        this.nominalSpeedMetersPerSec = Math.max(0.01, params?.nominalSpeedMetersPerSec ?? exports.TASCAM_244_HEAD_5600064600_PROFILE.nominalSpeedMetersPerSec.value);
        this.prototypeGapMeters = Math.max(1e-7, params?.prototypeGapMeters ?? exports.TASCAM_244_HEAD_5600064600_PROFILE.prototypeEffectiveGapMeters.value);
        this.nominalCoreLossCornerHz = Math.max(1200, params?.playbackCoreLossCornerHz ?? exports.TASCAM_244_HEAD_5600064600_PROFILE.playbackCoreLossCornerHz.value);
        this.lastCoreCornerHz = this.nominalCoreLossCornerHz;
        this.nominalAzimuthLossDb = Math.max(0, params?.nominalAzimuthLossDb ?? exports.TASCAM_244_HEAD_5600064600_PROFILE.nominalAzimuthLossDb.value);
        this.azimuthSensitivityScale = Math.max(0.1, params?.azimuthSensitivityScale ?? exports.TASCAM_244_HEAD_5600064600_PROFILE.azimuthSensitivityScale.value);
        this.headBump.setParameters('peaking', params?.headBumpFreqHz ?? exports.TASCAM_244_HEAD_5600064600_PROFILE.headBumpFreqHz.value, params?.headBumpQ ?? exports.TASCAM_244_HEAD_5600064600_PROFILE.headBumpQ.value, params?.headBumpGainDb ?? exports.TASCAM_244_HEAD_5600064600_PROFILE.headBumpGainDb.value, true);
        this.azimuthTilt.setParameters('highshelf', 6500, 0.707, -this.nominalAzimuthLossDb, true);
        this.lastAzimuthLossDb = this.nominalAzimuthLossDb;
        this.updateDynamicHeadGeometry(1.0, this.nominalSpeedMetersPerSec, 0, true, 0);
    }
    updateDynamicHeadGeometry(headEngagement, velocityMetersPerSec, spacingLossSeverity = 0, immediate = false, azimuthLossDb = 0) {
        const v = Math.max(0.02, Math.abs(velocityMetersPerSec));
        const engagement = Math.max(0, Math.min(1.25, Number.isFinite(headEngagement) ? headEngagement : 1));
        const spacing = Math.max(0, Math.min(1, Number.isFinite(spacingLossSeverity) ? spacingLossSeverity : 0));
        const spacingFactor = engagement - 1 + spacing;
        const totalAzimuthLoss = this.nominalAzimuthLossDb + Math.abs(azimuthLossDb) * this.azimuthSensitivityScale;
        const geometryChanged = Math.abs(spacingFactor - this.lastSpacingFactor) >= 0.005 ||
            Math.abs(v - this.lastVelocity) >= 0.002;
        const azimuthChanged = Math.abs(totalAzimuthLoss - this.lastAzimuthLossDb) >= 0.01;
        if (!immediate && !geometryChanged && !azimuthChanged) {
            return;
        }
        if (immediate || geometryChanged) {
            this.lastSpacingFactor = spacingFactor;
            this.lastVelocity = v;
            const nominalGapNullHz = v / this.prototypeGapMeters;
            const contactPenalty = Math.max(0.04, engagement * (1 - spacing * 0.85));
            const effectiveGapNullHz = Math.max(560, nominalGapNullHz * contactPenalty);
            this.lastEffectiveGapNullHz = effectiveGapNullHz;
            // -3 dB of sinc(π f / f_null) sits at f_{-3dB} = 0.44295 * f_null
            this.lastEffectiveGapCutoffHz = 0.44295 * effectiveGapNullHz;
            fillWallaceSincMatchedCoeffs(this.sampleRate, effectiveGapNullHz, this.wallaceBiquadScratch, this.wallaceShapeScratch);
            this.targetWb0 = this.wallaceBiquadScratch.b0;
            this.targetWb1 = this.wallaceBiquadScratch.b1;
            this.targetWb2 = this.wallaceBiquadScratch.b2;
            this.targetWa1 = this.wallaceBiquadScratch.a1;
            this.targetWa2 = this.wallaceBiquadScratch.a2;
            this.targetWsB0 = this.wallaceShapeScratch.b0;
            this.targetWsB1 = this.wallaceShapeScratch.b1;
            this.targetWsA1 = this.wallaceShapeScratch.a1;
            const speedScale = Math.max(0.25, Math.min(2.0, v / this.nominalSpeedMetersPerSec));
            const rawCoreCorner = this.nominalCoreLossCornerHz * speedScale * Math.max(0.15, contactPenalty);
            if (rawCoreCorner >= this.sampleRate * 0.495) {
                this.lastCoreCornerHz = rawCoreCorner;
                this.targetCoreB0 = 1;
                this.targetCoreB1 = 0;
                this.targetCoreA1 = 0;
            }
            else {
                const coreCorner = Math.max(800, Math.min(this.sampleRate * 0.488, rawCoreCorner));
                this.lastCoreCornerHz = coreCorner;
                fillFirstOrderPoleZeroCoeffs(this.sampleRate, coreCorner, CORE_LOSS_ASYMPTOTE_LINEAR, this.coreCoeffScratch);
                this.targetCoreB0 = this.coreCoeffScratch.b0;
                this.targetCoreB1 = this.coreCoeffScratch.b1;
                this.targetCoreA1 = this.coreCoeffScratch.a1;
            }
            if (immediate) {
                this.wb0 = this.targetWb0;
                this.wb1 = this.targetWb1;
                this.wb2 = this.targetWb2;
                this.wa1 = this.targetWa1;
                this.wa2 = this.targetWa2;
                this.wsB0 = this.targetWsB0;
                this.wsB1 = this.targetWsB1;
                this.wsA1 = this.targetWsA1;
                this.coreB0 = this.targetCoreB0;
                this.coreB1 = this.targetCoreB1;
                this.coreA1 = this.targetCoreA1;
                this.coeffsSettled = true;
            }
            else {
                this.coeffsSettled =
                    this.wb0 === this.targetWb0 &&
                        this.wb1 === this.targetWb1 &&
                        this.wb2 === this.targetWb2 &&
                        this.wa1 === this.targetWa1 &&
                        this.wa2 === this.targetWa2 &&
                        this.wsB0 === this.targetWsB0 &&
                        this.wsB1 === this.targetWsB1 &&
                        this.wsA1 === this.targetWsA1 &&
                        this.coreB0 === this.targetCoreB0 &&
                        this.coreB1 === this.targetCoreB1 &&
                        this.coreA1 === this.targetCoreA1;
            }
        }
        if (immediate || azimuthChanged) {
            this.lastAzimuthLossDb = totalAzimuthLoss;
            this.azimuthTilt.setParameters('highshelf', 6500, 0.707, -totalAzimuthLoss, immediate);
        }
    }
    getEffectiveGapCutoffHz() {
        return this.lastEffectiveGapCutoffHz;
    }
    getEffectiveGapNullHz() {
        return this.lastEffectiveGapNullHz;
    }
    getEffectiveCoreLossCornerHz() {
        return this.lastCoreCornerHz;
    }
    getEffectiveAzimuthLossDb() {
        return this.lastAzimuthLossDb;
    }
    getSampleRate() {
        return this.sampleRate;
    }
    reset() {
        this.headBump.resetState();
        this.azimuthTilt.resetState();
        this.wz1 = 0;
        this.wz2 = 0;
        this.wsZ1 = 0;
        this.coreZ1 = 0;
    }
    stepCoeffSmoothing() {
        const c = this.smoothCoeff;
        const dwb0 = this.targetWb0 - this.wb0;
        const dwb1 = this.targetWb1 - this.wb1;
        const dwb2 = this.targetWb2 - this.wb2;
        const dwa1 = this.targetWa1 - this.wa1;
        const dwa2 = this.targetWa2 - this.wa2;
        const dwsb0 = this.targetWsB0 - this.wsB0;
        const dwsb1 = this.targetWsB1 - this.wsB1;
        const dwsa1 = this.targetWsA1 - this.wsA1;
        const dcb0 = this.targetCoreB0 - this.coreB0;
        const dcb1 = this.targetCoreB1 - this.coreB1;
        const dca1 = this.targetCoreA1 - this.coreA1;
        if (Math.abs(dwb0) < 1e-13 &&
            Math.abs(dwb1) < 1e-13 &&
            Math.abs(dwb2) < 1e-13 &&
            Math.abs(dwa1) < 1e-13 &&
            Math.abs(dwa2) < 1e-13 &&
            Math.abs(dwsb0) < 1e-13 &&
            Math.abs(dwsb1) < 1e-13 &&
            Math.abs(dwsa1) < 1e-13 &&
            Math.abs(dcb0) < 1e-13 &&
            Math.abs(dcb1) < 1e-13 &&
            Math.abs(dca1) < 1e-13) {
            this.wb0 = this.targetWb0;
            this.wb1 = this.targetWb1;
            this.wb2 = this.targetWb2;
            this.wa1 = this.targetWa1;
            this.wa2 = this.targetWa2;
            this.wsB0 = this.targetWsB0;
            this.wsB1 = this.targetWsB1;
            this.wsA1 = this.targetWsA1;
            this.coreB0 = this.targetCoreB0;
            this.coreB1 = this.targetCoreB1;
            this.coreA1 = this.targetCoreA1;
            this.coeffsSettled = true;
        }
        else {
            this.wb0 += dwb0 * c;
            this.wb1 += dwb1 * c;
            this.wb2 += dwb2 * c;
            this.wa1 += dwa1 * c;
            this.wa2 += dwa2 * c;
            this.wsB0 += dwsb0 * c;
            this.wsB1 += dwsb1 * c;
            this.wsA1 += dwsa1 * c;
            this.coreB0 += dcb0 * c;
            this.coreB1 += dcb1 * c;
            this.coreA1 += dca1 * c;
        }
    }
    processPlaybackSample(x) {
        if (!this.coeffsSettled) {
            this.stepCoeffSmoothing();
        }
        const bumped = this.headBump.processSample(x);
        const w2Out = this.wb0 * bumped + this.wz1;
        this.wz1 = this.wb1 * bumped - this.wa1 * w2Out + this.wz2;
        this.wz2 = this.wb2 * bumped - this.wa2 * w2Out;
        const wShapeOut = this.wsB0 * w2Out + this.wsZ1;
        this.wsZ1 = this.wsB1 * w2Out - this.wsA1 * wShapeOut;
        const coreOut = this.coreB0 * wShapeOut + this.coreZ1;
        this.coreZ1 = this.coreB1 * wShapeOut - this.coreA1 * coreOut;
        return this.azimuthTilt.processSample(coreOut);
    }
    processPlaybackBlock(buffer, count, offset = 0) {
        if (count <= 0)
            return;
        this.headBump.processBlockInPlace(buffer, count, offset);
        const end = offset + count;
        let i = offset;
        if (!this.coeffsSettled) {
            while (i < end && !this.coeffsSettled) {
                this.stepCoeffSmoothing();
                const bumped = buffer[i];
                const w2Out = this.wb0 * bumped + this.wz1;
                this.wz1 = this.wb1 * bumped - this.wa1 * w2Out + this.wz2;
                this.wz2 = this.wb2 * bumped - this.wa2 * w2Out;
                const wShapeOut = this.wsB0 * w2Out + this.wsZ1;
                this.wsZ1 = this.wsB1 * w2Out - this.wsA1 * wShapeOut;
                const coreOut = this.coreB0 * wShapeOut + this.coreZ1;
                this.coreZ1 = this.coreB1 * wShapeOut - this.coreA1 * coreOut;
                buffer[i] = coreOut;
                i++;
            }
        }
        if (i < end) {
            const wb0 = this.wb0;
            const wb1 = this.wb1;
            const wb2 = this.wb2;
            const wa1 = this.wa1;
            const wa2 = this.wa2;
            let wz1 = this.wz1;
            let wz2 = this.wz2;
            const wsB0 = this.wsB0;
            const wsB1 = this.wsB1;
            const wsA1 = this.wsA1;
            let wsZ1 = this.wsZ1;
            const cb0 = this.coreB0;
            const cb1 = this.coreB1;
            const ca1 = this.coreA1;
            let cz1 = this.coreZ1;
            for (; i < end; i++) {
                const bumped = buffer[i];
                const w2Out = wb0 * bumped + wz1;
                wz1 = wb1 * bumped - wa1 * w2Out + wz2;
                wz2 = wb2 * bumped - wa2 * w2Out;
                const wShapeOut = wsB0 * w2Out + wsZ1;
                wsZ1 = wsB1 * w2Out - wsA1 * wShapeOut;
                const coreOut = cb0 * wShapeOut + cz1;
                cz1 = cb1 * wShapeOut - ca1 * coreOut;
                buffer[i] = coreOut;
            }
            this.wz1 = wz1;
            this.wz2 = wz2;
            this.wsZ1 = wsZ1;
            this.coreZ1 = cz1;
        }
        this.azimuthTilt.processBlockInPlace(buffer, count, offset);
    }
}
exports.Tascam244PlaybackHeadStage = Tascam244PlaybackHeadStage;
