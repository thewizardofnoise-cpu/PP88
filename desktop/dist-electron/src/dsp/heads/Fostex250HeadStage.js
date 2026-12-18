"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Fostex250PlaybackHeadStage = exports.Fostex250RecordHeadStage = exports.FOSTEX_250_HEAD_PROFILE = void 0;
exports.evaluateFostex250WallaceGapLoss = evaluateFostex250WallaceGapLoss;
const AudioStandard_1 = require("../../audio/AudioStandard");
const Machine_1 = require("../../machines/Machine");
const BiquadFilter_1 = require("../filters/BiquadFilter");
exports.FOSTEX_250_HEAD_PROFILE = {
    manufacturer: (0, Machine_1.param)('Fostex', 'VERIFIED', 'Fabricante documentado: Fostex (Fostex 250 Multitracker, 1981)'),
    model: (0, Machine_1.param)('Fostex 250', 'VERIFIED', 'Modelo documentado: Fostex 250 (4 pistas en casete, 1981)'),
    releaseYear: (0, Machine_1.param)(1981, 'VERIFIED', 'Año de lanzamiento documentado del Fostex 250: 1981'),
    headArchitecture: (0, Machine_1.param)('2-head transport (4-track Ferrite Erase + 4-track Permalloy combined REC/PLAY)', 'VERIFIED', 'Arquitectura de cabezal combinado REC/PLAY de 4 pistas con cabezal independiente de borrado de 4 pistas'),
    recPlayCoreMaterial: (0, Machine_1.param)('Permalloy 4-ch', 'VERIFIED', 'Material documentado del cabezal combinado REC/PLAY de 4 pistas del Fostex 250: Permalloy'),
    eraseHeadMaterial: (0, Machine_1.param)('Ferrite 4-ch', 'VERIFIED', 'Material documentado del cabezal de borrado de 4 pistas del Fostex 250: Ferrita'),
    tapeFormat: (0, Machine_1.param)('Compact Cassette 4-track single-direction (3.81 mm)', 'VERIFIED', 'Formato unidireccional de 4 pistas / 4 canales sobre cassette compacto'),
    nominalSpeedMetersPerSec: (0, Machine_1.param)(0.09525, 'VERIFIED', 'Velocidad nominal de transporte documentada del Fostex 250: 3¾ ips (0,09525 m/s)'),
    recommendedTapeBiasType: (0, Machine_1.param)('High Bias (Type II) gamma-ferric — TDK SA / Maxell UDXL-II reference', 'VERIFIED', 'Cinta de alto bias gamma-férrica con TDK SA / Maxell UDXL-II como formulaciones de referencia'),
    tapeEqMicroseconds: (0, Machine_1.param)(70, 'VERIFIED', 'Ecualización de cinta de 70 µs (2274 Hz); permanece explícita en MagneticTapeStage sin duplicarse en el cabezal'),
    noiseReductionArchitecture: (0, Machine_1.param)('Dolby C Type II (4 encoders / 4 decoders, service-bypass only)', 'VERIFIED', 'Reducción de ruido Dolby C incorporada (4 canales independientes, separada del cabezal)'),
    crosstalkSpecFloorDb: (0, Machine_1.param)(45, 'VERIFIED', 'Medición histórica Fostex 250 (One Two Testing, jun 1984): diafonía inter-pista ~−45 dB en bloque Permalloy 4-ch'),
    publishedFrequencyResponseSpec: (0, Machine_1.param)('20 Hz–18 kHz overall; 40 Hz–14 kHz (+2/−3 dB @ 0 VU) system specification', 'VERIFIED', 'Especificación global del fabricante para la cadena completa REC/PLAY del Fostex 250 (referencia de sistema)'),
    instrumentalTest1982Reference: (0, Machine_1.param)('1982 test (TDK SA-X, system-level): flat 80 Hz–13 kHz post-EQ; LF ~60 Hz dip & ~30 Hz rise (head bumps); ~−3 dB @ 18 Hz & 16 kHz; ~10° phase jitter @ 10 kHz playback', 'VERIFIED', 'Prueba instrumental publicada en 1982 (TDK SA-X) sobre el grabador completo; referencia global de calibración, no medición aislada del cabezal'),
    partNumber: (0, Machine_1.param)(null, 'PENDING', 'Número de parte específico OEM del cabezal Fostex 250 desconocido; no se inventa'),
    documentedGapLengthMeters: (0, Machine_1.param)(null, 'PENDING', 'Longitud física exacta del entrehierro del cabezal Fostex 250 pendiente de plano o medición directa'),
    coilInductanceHenries: (0, Machine_1.param)(null, 'PENDING', 'Inductancia real de bobinado del cabezal Fostex 250 pendiente de medición LCR o esquemático completo'),
    dcResistanceOhms: (0, Machine_1.param)(null, 'PENDING', 'Resistencia DC real de bobinado del cabezal Fostex 250 pendiente de medición'),
    parasiticCapacitanceFarads: (0, Machine_1.param)(null, 'PENDING', 'Capacitancia parásita del conjunto bobinado/cableado del cabezal Fostex 250 pendiente de medición'),
    parasiticSelfResonanceHz: (0, Machine_1.param)(null, 'PENDING', 'Frecuencia de autorresonancia parásita L-C del cabezal Fostex 250 pendiente de medición; no se introduce pico resonante artificial'),
    corePermeabilityAndComposition: (0, Machine_1.param)(null, 'PENDING', 'Permeabilidad y composición/laminación interna exacta del núcleo Permalloy del Fostex 250 pendientes de documentación'),
    biasOscillatorFrequencyHz: (0, Machine_1.param)(null, 'PENDING', 'Frecuencia exacta del oscilador de bias/borrado del Fostex 250 pendiente de esquemático verificado'),
    isolatedHeadLossCurve: (0, Machine_1.param)(null, 'PENDING', 'Curva de pérdida aislada del cabezal Fostex 250 pendiente de medición (la prueba de 1982 corresponde al sistema completo)'),
    isolatedHeadBumpGainDb: (0, Machine_1.param)(null, 'PENDING', 'Amplitud exacta de head bump atribuible únicamente al cabezal pendiente de separación respecto a cinta y electrónica'),
    isolatedHeadBumpQ: (0, Machine_1.param)(null, 'PENDING', 'Factor Q exacto del head bump propio del cabezal pendiente de medición aislada'),
    prototypeEffectiveGapMeters: (0, Machine_1.param)(0.0000011, 'APPROXIMATION', 'Entrehierro efectivo aproximado de 1,1 µm (f_null Wallace ≈ 86,59 kHz, -3 dB ≈ 38,35 kHz a 0,09525 m/s) para modelar pérdida de Wallace coherente con banda 20 Hz–18 kHz y +2/−3 dB hasta 14 kHz; no es dimensión medida de fábrica'),
    recordCoreLossCornerHz: (0, Machine_1.param)(16500, 'APPROXIMATION', 'Esquina causal conservadora de primer orden por pérdidas HF de núcleo/corrientes parásitas en grabación (~-0,16 dB @ 10 kHz, 0 dB @ 1 kHz; aproximación de modelado hasta medir inductancia real)'),
    playbackCoreLossCornerHz: (0, Machine_1.param)(21000, 'APPROXIMATION', 'Esquina causal conservadora de primer orden por pérdidas HF de núcleo en reproducción (~-0,12 dB @ 10 kHz, fase monótona; aproximación de modelado)'),
    headBumpFreqHz: (0, Machine_1.param)(30, 'APPROXIMATION', 'Frecuencia estructural opcional alineada a referencia LF ~30 Hz (desactivada por defecto con 0 dB mientras isolatedHeadBumpGainDb sea PENDING)'),
    headBumpGainDb: (0, Machine_1.param)(0, 'APPROXIMATION', 'Realce nominal neutro (0 dB) por defecto: no se impone resonancia artificial mientras la contribución aislada del cabezal permanezca PENDING'),
    headBumpQ: (0, Machine_1.param)(0.9, 'APPROXIMATION', 'Factor Q estructural neutro para etapa opcional de contorno LF (inactivo en 0 dB por defecto)'),
    headBumpDipFreqHz: (0, Machine_1.param)(60, 'APPROXIMATION', 'Frecuencia estructural opcional alineada a referencia LF ~60 Hz (inactiva en 0 dB por defecto)'),
    headBumpDipGainDb: (0, Machine_1.param)(0, 'APPROXIMATION', 'Atenuación nominal neutra (0 dB) por defecto: no se impone caída artificial mientras la curva aislada del cabezal permanezca PENDING'),
    headBumpDipQ: (0, Machine_1.param)(1.0, 'APPROXIMATION', 'Factor Q estructural neutro para etapa opcional de caída LF (inactivo en 0 dB por defecto)'),
    nominalAzimuthLossDb: (0, Machine_1.param)(0, 'APPROXIMATION', 'Alineación nominal neutra de azimut (0 dB base; modulable dinámicamente por acoplador o desgaste de cinta)'),
    azimuthSensitivityScale: (0, Machine_1.param)(1.0, 'APPROXIMATION', 'Escala de sensibilidad frente a deriva dinámica de azimut'),
    eraseToRecGapMeters: (0, Machine_1.param)(0.012, 'APPROXIMATION', 'Separación mecánica aproximada entre el cabezal de borrado de ferrita y el cabezal combinado R/P Permalloy'),
};
const FOSTEX_CORE_LOSS_ASYMPTOTE_LINEAR = 0.93; // Conservative -0.63 dB HF asymptote (strictly <= 0 dB, monotonic causal phase)
/**
 * Analytical physical Wallace gap-loss transfer magnitude:
 *   |H_Wallace(f)| = |sin(π g f / v) / (π g f / v)|
 */
function evaluateFostex250WallaceGapLoss(freqHz, gapMeters, velocityMetersPerSec) {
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
 * Computes a causal minimum-phase discrete approximation fitted to the physical Wallace
 * gap-loss curve |sinc(π f / f_null)| across the audible passband without adding latency
 * or substituting a generic Butterworth response.
 *
 * - When f_null < 0.42 * fs (e.g. reduced tape velocity, spacing loss, or high sample rate),
 *   places an explicit discrete transmission zero at f_null = v / g via the 2nd-order section.
 * - When f_null >= 0.42 * fs (e.g. nominal 52.92 kHz at 44.1 / 48 / 96 kHz), solves exact
 *   bilinear prewarped 2-point pole-zero matching against |sinc(π f / f_null)| (< 0.1 dB error
 *   across 20 Hz..18 kHz across 44.1 / 48 / 96 kHz).
 */
function fillFostex250WallaceCoeffs(sampleRate, effectiveNullHz, outBiquad, outShape) {
    const safeSr = Math.max(8000, sampleRate);
    const safeFnull = Math.max(400, effectiveNullHz);
    const ratio = safeFnull / safeSr;
    if (ratio < 0.42) {
        const kz = Math.tan((Math.PI * Math.max(250, safeFnull)) / safeSr);
        const k1 = Math.tan((Math.PI * Math.max(150, safeFnull * 0.65)) / safeSr);
        const q1 = 0.66;
        const k1sq = k1 * k1;
        const d1a = 1 + k1 / q1 + k1sq;
        const invKzSq = 1 / (kz * kz);
        const rawB0 = 1 + invKzSq;
        const rawB1 = 2 - 2 * invKzSq;
        const dcScale = (4 * k1sq) / (rawB0 + rawB1 + rawB0);
        outBiquad.b0 = (rawB0 * dcScale) / d1a;
        outBiquad.b1 = (rawB1 * dcScale) / d1a;
        outBiquad.b2 = outBiquad.b0;
        outBiquad.a1 = (2 * (k1sq - 1)) / d1a;
        outBiquad.a2 = (1 - k1 / q1 + k1sq) / d1a;
        outShape.b0 = 1;
        outShape.b1 = 0;
        outShape.a1 = 0;
        return;
    }
    const fA = Math.min(safeSr * 0.16, safeFnull * 0.22);
    const fB = Math.min(safeSr * 0.36, safeFnull * 0.55);
    const uA = Math.tan((Math.PI * fA) / safeSr);
    const uB = Math.tan((Math.PI * fB) / safeSr);
    const uA2 = uA * uA;
    const uB2 = uB * uB;
    const sA = evaluateFostex250WallaceGapLoss(fA, 1, safeFnull);
    const sB = evaluateFostex250WallaceGapLoss(fB, 1, safeFnull);
    const dA = 1 - sA * sA;
    const dB = 1 - sB * sB;
    const denom = dB * uA2 - dA * uB2;
    const k2 = Math.abs(denom) > 1e-12 ? (uA2 * uB2 * (dA - dB)) / denom : 0;
    if (k2 > 1e-8) {
        const k = Math.sqrt(k2);
        const gamma = Math.sqrt(Math.max(0, 1 - (dB * (uB2 + k2)) / uB2));
        const pzDenom = k + 1;
        outBiquad.b0 = 1;
        outBiquad.b1 = 0;
        outBiquad.b2 = 0;
        outBiquad.a1 = 0;
        outBiquad.a2 = 0;
        outShape.b0 = (k + gamma) / pzDenom;
        outShape.b1 = (k - gamma) / pzDenom;
        outShape.a1 = (k - 1) / pzDenom;
        return;
    }
    // Smooth transitional fallback when f_null sits right around 0.42..0.48 * fs
    const k1 = Math.tan((Math.PI * Math.min(safeSr * 0.44, safeFnull * 0.64)) / safeSr);
    const k1sq = k1 * k1;
    const q1 = 0.65;
    const d1a = 1 + k1 / q1 + k1sq;
    outBiquad.b0 = k1sq / d1a;
    outBiquad.b1 = (2 * k1sq) / d1a;
    outBiquad.b2 = outBiquad.b0;
    outBiquad.a1 = (2 * (k1sq - 1)) / d1a;
    outBiquad.a2 = (1 - k1 / q1 + k1sq) / d1a;
    outShape.b0 = 1;
    outShape.b1 = 0;
    outShape.a1 = 0;
}
/**
 * Isolated Record Head stage exclusively for Fostex 250 (1981) combined 4-track Permalloy R/P head.
 *
 * Responsibilities (electrical-to-magnetic transfer into SparseTapeMedium):
 * - Unity 0 dB pass-through at DC and ~1 kHz / 0 VU (preserves Dolby C tracking & MOL/SOL headroom).
 * - Conservative causal first-order HF core/eddy-current transfer loss scaled by real tape velocity & head contact.
 * - Independent from playback gap/azimuth/bump losses.
 * - Strictly zero heap allocations, pre-allocated filter states, scalar/block equivalence (< 1e-12).
 * - Does NOT duplicate MagneticTapeStage (saturation/hysteresis/bias/noise/MOL/SOL), 70 µs EQ, channel EQ, or Dolby C.
 */
class Fostex250RecordHeadStage {
    partNumber = exports.FOSTEX_250_HEAD_PROFILE.partNumber.value;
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
        this.nominalSpeedMetersPerSec = Math.max(0.01, params?.nominalSpeedMetersPerSec ?? exports.FOSTEX_250_HEAD_PROFILE.nominalSpeedMetersPerSec.value);
        this.nominalCornerHz = Math.max(1200, params?.recordCoreLossCornerHz ?? exports.FOSTEX_250_HEAD_PROFILE.recordCoreLossCornerHz.value);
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
        fillFirstOrderPoleZeroCoeffs(this.sampleRate, effectiveCorner, FOSTEX_CORE_LOSS_ASYMPTOTE_LINEAR, this.coeffScratch);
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
exports.Fostex250RecordHeadStage = Fostex250RecordHeadStage;
/**
 * Isolated Playback Head stage exclusively for Fostex 250 (1981) combined 4-track Permalloy R/P head.
 *
 * Responsibilities (magnetic-to-electrical recovery from SparseTapeMedium):
 * - Optional pre-allocated LF contour stages capable of representing documented LF head-bump behavior
 *   (defaulting strictly to 0 dB / neutral while isolated head bump amplitude & Q remain PENDING — no
 *   artificial resonance is imposed).
 * - Causal minimum-phase Wallace gap-loss model fitted to |sinc(π g f / v)| using prototype gap
 *   1.8 µm (APPROXIMATION; documented gap PENDING) and real tape velocity v, plus dynamic spacing loss.
 * - Conservative first-order causal HF core/winding loss (independent from record stage; PENDING inductance).
 * - Dynamic azimuth tilt (0 dB nominal, tracking coupler/tape defect azimuth).
 * - Strictly zero heap allocations, pre-allocated filter states, scalar/block equivalence (< 1e-12).
 * - Does NOT include 70 µs EQ (MagneticTapeStage), 300 Hz / 4 kHz EQ (EqFostex250), or Dolby C.
 */
class Fostex250PlaybackHeadStage {
    partNumber = exports.FOSTEX_250_HEAD_PROFILE.partNumber.value;
    sampleRate;
    headBumpRise;
    headBumpDip;
    azimuthTilt;
    headBumpRiseActive;
    headBumpDipActive;
    nominalSpeedMetersPerSec;
    prototypeGapMeters;
    nominalCoreLossCornerHz;
    nominalAzimuthLossDb;
    azimuthSensitivityScale;
    smoothCoeff;
    wallaceBiquadScratch = { b0: 1, b1: 0, b2: 0, a1: 0, a2: 0 };
    wallaceShapeScratch = { b0: 1, b1: 0, a1: 0 };
    coreCoeffScratch = { b0: 1, b1: 0, a1: 0 };
    // Pre-allocated Wallace 2nd-order section states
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
    // Pre-allocated Wallace 1st-order pole-zero shaping states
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
    lastEffectiveGapCutoffHz = 38355;
    lastEffectiveGapNullHz = 86591;
    lastCoreCornerHz;
    constructor(sampleRate, params) {
        this.sampleRate = Math.max(8000, sampleRate);
        this.smoothCoeff = (0, AudioStandard_1.scaleExpAlphaFrom48k)(0.015, this.sampleRate);
        this.headBumpRise = new BiquadFilter_1.BiquadFilter(this.sampleRate);
        this.headBumpDip = new BiquadFilter_1.BiquadFilter(this.sampleRate);
        this.azimuthTilt = new BiquadFilter_1.BiquadFilter(this.sampleRate);
        this.nominalSpeedMetersPerSec = Math.max(0.01, params?.nominalSpeedMetersPerSec ?? exports.FOSTEX_250_HEAD_PROFILE.nominalSpeedMetersPerSec.value);
        this.prototypeGapMeters = Math.max(1e-7, params?.prototypeGapMeters ?? exports.FOSTEX_250_HEAD_PROFILE.prototypeEffectiveGapMeters.value);
        this.nominalCoreLossCornerHz = Math.max(1200, params?.playbackCoreLossCornerHz ?? exports.FOSTEX_250_HEAD_PROFILE.playbackCoreLossCornerHz.value);
        this.lastCoreCornerHz = this.nominalCoreLossCornerHz;
        this.nominalAzimuthLossDb = Math.max(0, params?.nominalAzimuthLossDb ?? exports.FOSTEX_250_HEAD_PROFILE.nominalAzimuthLossDb.value);
        this.azimuthSensitivityScale = Math.max(0.1, params?.azimuthSensitivityScale ?? exports.FOSTEX_250_HEAD_PROFILE.azimuthSensitivityScale.value);
        const riseGain = params?.headBumpGainDb ?? exports.FOSTEX_250_HEAD_PROFILE.headBumpGainDb.value;
        const dipGain = params?.headBumpDipGainDb ?? exports.FOSTEX_250_HEAD_PROFILE.headBumpDipGainDb.value;
        this.headBumpRiseActive = Math.abs(riseGain) > 1e-6;
        this.headBumpDipActive = Math.abs(dipGain) > 1e-6;
        this.headBumpRise.setParameters('peaking', params?.headBumpFreqHz ?? exports.FOSTEX_250_HEAD_PROFILE.headBumpFreqHz.value, params?.headBumpQ ?? exports.FOSTEX_250_HEAD_PROFILE.headBumpQ.value, riseGain, true);
        this.headBumpDip.setParameters('peaking', params?.headBumpDipFreqHz ?? exports.FOSTEX_250_HEAD_PROFILE.headBumpDipFreqHz.value, params?.headBumpDipQ ?? exports.FOSTEX_250_HEAD_PROFILE.headBumpDipQ.value, dipGain, true);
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
            fillFostex250WallaceCoeffs(this.sampleRate, effectiveGapNullHz, this.wallaceBiquadScratch, this.wallaceShapeScratch);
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
                fillFirstOrderPoleZeroCoeffs(this.sampleRate, coreCorner, FOSTEX_CORE_LOSS_ASYMPTOTE_LINEAR, this.coreCoeffScratch);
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
        this.headBumpRise.resetState();
        this.headBumpDip.resetState();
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
        let bumped = x;
        if (this.headBumpRiseActive) {
            bumped = this.headBumpRise.processSample(bumped);
        }
        if (this.headBumpDipActive) {
            bumped = this.headBumpDip.processSample(bumped);
        }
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
        if (this.headBumpRiseActive) {
            this.headBumpRise.processBlockInPlace(buffer, count, offset);
        }
        if (this.headBumpDipActive) {
            this.headBumpDip.processBlockInPlace(buffer, count, offset);
        }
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
exports.Fostex250PlaybackHeadStage = Fostex250PlaybackHeadStage;
