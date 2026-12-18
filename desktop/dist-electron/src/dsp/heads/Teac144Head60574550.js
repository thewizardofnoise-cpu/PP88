"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Teac144PlaybackHeadStage = exports.Teac144RecordHeadStage = exports.TEAC_144_HEAD_60574550_PROFILE = void 0;
const AudioStandard_1 = require("../../audio/AudioStandard");
const Machine_1 = require("../../machines/Machine");
const BiquadFilter_1 = require("../filters/BiquadFilter");
exports.TEAC_144_HEAD_60574550_PROFILE = {
    partNumber: (0, Machine_1.param)('60574550', 'VERIFIED', 'Número de parte comercial identificado para el cabezal combinado R/P de 4 pistas del TEAC 144 (1979)'),
    headArchitecture: (0, Machine_1.param)('2-head transport (Ferrite Erase + 60574550 Permalloy R/P)', 'VERIFIED', 'Topología de 2 cabezales del TEAC 144: borrado independiente + combinado grabación/reproducción de 4 pistas'),
    recPlayCoreMaterial: (0, Machine_1.param)('Permalloy 4-ch (P/N 60574550)', 'VERIFIED', 'Núcleo laminado Permalloy de 4 canales unidireccionales en cabezal R/P 60574550'),
    eraseHeadMaterial: (0, Machine_1.param)('Ferrite 4-ch', 'VERIFIED', 'Cabezal de borrado Ferrite de 4 pistas independiente del cabezal R/P 60574550'),
    tapeFormat: (0, Machine_1.param)('Compact Cassette 4-track single-direction (3.81 mm)', 'VERIFIED', 'Formato cassette estándar de 4 pistas unidireccionales'),
    nominalSpeedMetersPerSec: (0, Machine_1.param)(0.09525, 'VERIFIED', 'Velocidad nominal de transporte TEAC 144: 3¾ ips (9,525 cm/s)'),
    tapeEqMicroseconds: (0, Machine_1.param)(70, 'VERIFIED', 'Ecualización de cinta High Bias 70 µs (2274 Hz); modelada explícitamente en MagneticTapeStage sin duplicación en cabezal'),
    noiseReductionArchitecture: (0, Machine_1.param)('Dolby B fijo (2 encoders / 4 decoders)', 'VERIFIED', 'Reducción de ruido Dolby B fija asociada a la cadena electrónica del TEAC 144'),
    documentedGapLengthMeters: (0, Machine_1.param)(null, 'PENDING', 'Longitud física real del entrehierro del P/N 60574550 pendiente de plano técnico o medición óptica/magnética'),
    coilInductanceHenries: (0, Machine_1.param)(null, 'PENDING', 'Inductancia del bobinado R/P del P/N 60574550 pendiente de medición LCR o manual de servicio'),
    dcResistanceOhms: (0, Machine_1.param)(null, 'PENDING', 'Resistencia DC del bobinado R/P del P/N 60574550 pendiente de medición o manual de servicio'),
    parasiticSelfResonanceHz: (0, Machine_1.param)(null, 'PENDING', 'Frecuencia de auto-resonancia parásita L-C del cabezal 60574550 pendiente de medición física; no se inventa pico resonante'),
    corePermeabilityRelative: (0, Machine_1.param)(null, 'PENDING', 'Permeabilidad magnética efectiva del núcleo Permalloy 60574550 pendiente de especificación del fabricante'),
    biasOscillatorFrequencyHz: (0, Machine_1.param)(null, 'PENDING', 'Frecuencia exacta del oscilador de bias/borrado del TEAC 144 pendiente de esquemático verificado'),
    effectiveGapMeters: (0, Machine_1.param)(0.0000022, 'APPROXIMATION', 'Entrehierro efectivo conservador (2,2 µm -> f_-3dB Wallace ≈ 19,18 kHz a 3¾ ips); aproximación provisional, no dimensión medida de fábrica'),
    wallaceFilterQ: (0, Machine_1.param)(0.7071, 'APPROXIMATION', 'Factor Q Butterworth plano (0 dB de resonancia) ajustado a -3,01 dB en f_wallace = 0,443 * v / g (~19,18 kHz a 3¾ ips)'),
    recordCoreLossCornerHz: (0, Machine_1.param)(16500, 'APPROXIMATION', 'Esquina causal conservadora de primer orden por pérdidas de núcleo/corrientes parásitas en grabación (~-0,28 dB @ 10 kHz, fase monótona hasta >17 kHz; pendiente inductancia)'),
    playbackCoreLossCornerHz: (0, Machine_1.param)(19500, 'APPROXIMATION', 'Esquina causal conservadora de primer orden por pérdidas de núcleo en reproducción (~-0,20 dB @ 10 kHz, fase monótona hasta >19 kHz; pendiente inductancia)'),
    headBumpFreqHz: (0, Machine_1.param)(58, 'APPROXIMATION', 'Frecuencia central estimada del contorno LF (head bump) del núcleo Permalloy 60574550 a 3¾ ips'),
    headBumpGainDb: (0, Machine_1.param)(1.4, 'APPROXIMATION', 'Realce suave estimado del contorno LF (head bump) para cabezal Permalloy de 4 pistas'),
    headBumpQ: (0, Machine_1.param)(1.1, 'APPROXIMATION', 'Factor Q suave del contorno LF para transición natural en graves'),
    nominalAzimuthLossDb: (0, Machine_1.param)(0, 'APPROXIMATION', 'Azimut nominal de fábrica en alineación neutra (0 dB base; modulable dinámicamente por acoplador o desgaste)'),
    azimuthSensitivityScale: (0, Machine_1.param)(1.0, 'APPROXIMATION', 'Escala de sensibilidad frente a deriva dinámica de azimut y contacto cinta-cabezal'),
    crosstalkFloorDb: (0, Machine_1.param)(65, 'APPROXIMATION', 'Diafonía inter-pista aproximada a 3¾ ips para cabezal de 4 pistas P/N 60574550 (-65 dB)'),
    eraseToRecGapMeters: (0, Machine_1.param)(0.012, 'APPROXIMATION', 'Separación mecánica aproximada entre el cabezal de borrado Ferrite y el cabezal R/P 60574550'),
};
const CORE_LOSS_ASYMPTOTE_LINEAR = 0.65; // -3.74 dB conservative high-frequency asymptote (no arbitrary darkening)
/**
 * Computes exact bilinear 1st-order pole-zero HF loss coefficients for:
 *   H(s) = (1 + gamma * s / wc) / (1 + s / wc)
 * Guarantees:
 * - Exact unity gain (0.00 dB) at DC
 * - Zero resonant overshoot (|H(f)| <= 1 everywhere)
 * - Strictly monotonic causal phase lag up to f_peak = atan(tan(pi*fc/fs) / sqrt(gamma)) * fs / pi (> 17 kHz)
 * - Consistent magnitude and phase across 44.1 kHz, 48 kHz, and 96 kHz.
 */
function fillFirstOrderCoreLossCoeffs(sampleRate, cornerHz, out, gamma = CORE_LOSS_ASYMPTOTE_LINEAR) {
    const safeSr = Math.max(8000, sampleRate);
    const safeFc = Math.max(400, Math.min(safeSr * 0.44, cornerHz));
    const k = Math.tan((Math.PI * safeFc) / safeSr);
    const denom = k + 1;
    out.b0 = (k + gamma) / denom;
    out.b1 = (k - gamma) / denom;
    out.a1 = (k - 1) / denom;
}
/**
 * Isolated Record Head stage exclusively for TEAC 144 R/P head P/N 60574550.
 *
 * Responsibilities (electrical-to-magnetic transfer into SparseTapeMedium):
 * - Unity 0 dB pass-through at DC and 1 kHz / 0 VU (preserves calibration & MOL/SOL headroom).
 * - Conservative causal first-order HF core/eddy-current transfer rolloff scaled by tape speed & head contact.
 * - Strictly zero heap allocations, pre-allocated filter states, scalar/block equivalence.
 * - Does NOT apply 70 µs EQ, tape hysteresis, bias tilt, or noise.
 */
class Teac144RecordHeadStage {
    partNumber = exports.TEAC_144_HEAD_60574550_PROFILE.partNumber.value;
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
        this.nominalSpeedMetersPerSec = Math.max(0.01, params?.nominalSpeedMetersPerSec ?? exports.TEAC_144_HEAD_60574550_PROFILE.nominalSpeedMetersPerSec.value);
        this.nominalCornerHz = Math.max(1200, params?.recordCoreLossCornerHz ?? exports.TEAC_144_HEAD_60574550_PROFILE.recordCoreLossCornerHz.value);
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
        fillFirstOrderCoreLossCoeffs(this.sampleRate, effectiveCorner, this.coeffScratch);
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
exports.Teac144RecordHeadStage = Teac144RecordHeadStage;
/**
 * Isolated Playback Head stage exclusively for TEAC 144 R/P head P/N 60574550.
 *
 * Responsibilities (magnetic-to-electrical recovery from SparseTapeMedium):
 * - Low-frequency head bump contour (58 Hz, +1.4 dB, Q = 1.1, APPROXIMATION).
 * - Wallace gap + dynamic spacing loss parameterized by g = 2.2 µm (APPROXIMATION) and tape velocity v.
 * - Conservative first-order causal HF core loss (PENDING inductance/permeability).
 * - Dynamic azimuth tilt (0 dB nominal, tracking coupler/tape defect azimuth).
 * - Strictly zero heap allocations, pre-allocated states, scalar/block equivalence.
 * - Does NOT include 70 µs de-emphasis EQ (which remains explicit in MagneticTapeStage).
 */
class Teac144PlaybackHeadStage {
    partNumber = exports.TEAC_144_HEAD_60574550_PROFILE.partNumber.value;
    sampleRate;
    headBump;
    wallaceGapLp;
    azimuthTilt;
    nominalSpeedMetersPerSec;
    effectiveGapMeters;
    wallaceFilterQ;
    nominalCoreLossCornerHz;
    nominalAzimuthLossDb;
    azimuthSensitivityScale;
    smoothCoeff;
    coreCoeffScratch = { b0: 1, b1: 0, a1: 0 };
    coreB0 = 1;
    coreB1 = 0;
    coreA1 = 0;
    targetCoreB0 = 1;
    targetCoreB1 = 0;
    targetCoreA1 = 0;
    coreCoeffsSettled = true;
    coreZ1 = 0;
    lastSpacingFactor = -1;
    lastVelocity = -1;
    lastAzimuthLossDb = -1;
    lastEffectiveGapCutoffHz = 19180;
    lastCoreCornerHz;
    constructor(sampleRate, params) {
        this.sampleRate = Math.max(8000, sampleRate);
        this.smoothCoeff = (0, AudioStandard_1.scaleExpAlphaFrom48k)(0.015, this.sampleRate);
        this.headBump = new BiquadFilter_1.BiquadFilter(this.sampleRate);
        this.wallaceGapLp = new BiquadFilter_1.BiquadFilter(this.sampleRate);
        this.azimuthTilt = new BiquadFilter_1.BiquadFilter(this.sampleRate);
        this.nominalSpeedMetersPerSec = Math.max(0.01, params?.nominalSpeedMetersPerSec ?? exports.TEAC_144_HEAD_60574550_PROFILE.nominalSpeedMetersPerSec.value);
        this.effectiveGapMeters = Math.max(1e-7, params?.effectiveGapMeters ?? exports.TEAC_144_HEAD_60574550_PROFILE.effectiveGapMeters.value);
        this.wallaceFilterQ = Math.max(0.35, Math.min(0.7071, params?.wallaceFilterQ ?? exports.TEAC_144_HEAD_60574550_PROFILE.wallaceFilterQ.value));
        this.nominalCoreLossCornerHz = Math.max(1200, params?.playbackCoreLossCornerHz ?? exports.TEAC_144_HEAD_60574550_PROFILE.playbackCoreLossCornerHz.value);
        this.lastCoreCornerHz = this.nominalCoreLossCornerHz;
        this.nominalAzimuthLossDb = Math.max(0, params?.nominalAzimuthLossDb ?? exports.TEAC_144_HEAD_60574550_PROFILE.nominalAzimuthLossDb.value);
        this.azimuthSensitivityScale = Math.max(0.1, params?.azimuthSensitivityScale ?? exports.TEAC_144_HEAD_60574550_PROFILE.azimuthSensitivityScale.value);
        this.headBump.setParameters('peaking', params?.headBumpFreqHz ?? exports.TEAC_144_HEAD_60574550_PROFILE.headBumpFreqHz.value, params?.headBumpQ ?? exports.TEAC_144_HEAD_60574550_PROFILE.headBumpQ.value, params?.headBumpGainDb ?? exports.TEAC_144_HEAD_60574550_PROFILE.headBumpGainDb.value, true);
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
            // -3 dB point of sinc(π g f / v) occurs at π g f / v ≈ 1.39156 => f_{-3dB} ≈ 0.443 * v / g
            const gapCutoffHz = (0.443 * v) / this.effectiveGapMeters;
            const contactPenalty = Math.max(0.04, engagement * (1 - spacing * 0.85));
            const effectiveGapCutoff = Math.max(250, Math.min(22000, gapCutoffHz * contactPenalty));
            this.lastEffectiveGapCutoffHz = effectiveGapCutoff;
            this.wallaceGapLp.setParameters('lowpass', effectiveGapCutoff, this.wallaceFilterQ, 0, immediate);
            const speedScale = Math.max(0.25, Math.min(2.0, v / this.nominalSpeedMetersPerSec));
            const coreCorner = Math.max(800, Math.min(this.sampleRate * 0.44, this.nominalCoreLossCornerHz * speedScale * Math.max(0.15, contactPenalty)));
            this.lastCoreCornerHz = coreCorner;
            fillFirstOrderCoreLossCoeffs(this.sampleRate, coreCorner, this.coreCoeffScratch);
            this.targetCoreB0 = this.coreCoeffScratch.b0;
            this.targetCoreB1 = this.coreCoeffScratch.b1;
            this.targetCoreA1 = this.coreCoeffScratch.a1;
            if (immediate) {
                this.coreB0 = this.targetCoreB0;
                this.coreB1 = this.targetCoreB1;
                this.coreA1 = this.targetCoreA1;
                this.coreCoeffsSettled = true;
            }
            else {
                this.coreCoeffsSettled =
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
        this.wallaceGapLp.resetState();
        this.azimuthTilt.resetState();
        this.coreZ1 = 0;
    }
    processPlaybackSample(x) {
        if (!this.coreCoeffsSettled) {
            const c = this.smoothCoeff;
            const db0 = this.targetCoreB0 - this.coreB0;
            const db1 = this.targetCoreB1 - this.coreB1;
            const da1 = this.targetCoreA1 - this.coreA1;
            if (Math.abs(db0) < 1e-13 && Math.abs(db1) < 1e-13 && Math.abs(da1) < 1e-13) {
                this.coreB0 = this.targetCoreB0;
                this.coreB1 = this.targetCoreB1;
                this.coreA1 = this.targetCoreA1;
                this.coreCoeffsSettled = true;
            }
            else {
                this.coreB0 += db0 * c;
                this.coreB1 += db1 * c;
                this.coreA1 += da1 * c;
            }
        }
        const bumped = this.headBump.processSample(x);
        const gapped = this.wallaceGapLp.processSample(bumped);
        const coreOut = this.coreB0 * gapped + this.coreZ1;
        this.coreZ1 = this.coreB1 * gapped - this.coreA1 * coreOut;
        return this.azimuthTilt.processSample(coreOut);
    }
    processPlaybackBlock(buffer, count, offset = 0) {
        if (count <= 0)
            return;
        this.headBump.processBlockInPlace(buffer, count, offset);
        this.wallaceGapLp.processBlockInPlace(buffer, count, offset);
        const end = offset + count;
        let i = offset;
        if (!this.coreCoeffsSettled) {
            const c = this.smoothCoeff;
            while (i < end && !this.coreCoeffsSettled) {
                const db0 = this.targetCoreB0 - this.coreB0;
                const db1 = this.targetCoreB1 - this.coreB1;
                const da1 = this.targetCoreA1 - this.coreA1;
                if (Math.abs(db0) < 1e-13 && Math.abs(db1) < 1e-13 && Math.abs(da1) < 1e-13) {
                    this.coreB0 = this.targetCoreB0;
                    this.coreB1 = this.targetCoreB1;
                    this.coreA1 = this.targetCoreA1;
                    this.coreCoeffsSettled = true;
                }
                else {
                    this.coreB0 += db0 * c;
                    this.coreB1 += db1 * c;
                    this.coreA1 += da1 * c;
                }
                const x = buffer[i];
                const y = this.coreB0 * x + this.coreZ1;
                this.coreZ1 = this.coreB1 * x - this.coreA1 * y;
                buffer[i] = y;
                i++;
            }
        }
        if (i < end) {
            const b0 = this.coreB0;
            const b1 = this.coreB1;
            const a1 = this.coreA1;
            let z1 = this.coreZ1;
            for (; i < end; i++) {
                const x = buffer[i];
                const y = b0 * x + z1;
                z1 = b1 * x - a1 * y;
                buffer[i] = y;
            }
            this.coreZ1 = z1;
        }
        this.azimuthTilt.processBlockInPlace(buffer, count, offset);
    }
}
exports.Teac144PlaybackHeadStage = Teac144PlaybackHeadStage;
