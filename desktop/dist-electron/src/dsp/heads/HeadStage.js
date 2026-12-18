"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PermalloyHeadStage = exports.HEAD_CALIBRATION = void 0;
exports.evaluateWallaceGapLoss = evaluateWallaceGapLoss;
exports.applyTrackCrosstalk = applyTrackCrosstalk;
exports.applyNTrackCrosstalk = applyNTrackCrosstalk;
const Machine_1 = require("../../machines/Machine");
const Tascam244Config_1 = require("../../machines/tascam244/Tascam244Config");
const BiquadFilter_1 = require("../filters/BiquadFilter");
exports.HEAD_CALIBRATION = {
    prototypeEffectiveGapMeters: (0, Machine_1.param)(0.0000032, // 3.2 µm calibrated prototype -> first gap null ~29.7 kHz @ 9.525 cm/s, -3dB near ~14 kHz
    'APPROXIMATION', 'Spec 11.5: Valor g calibrable hasta medición de laboratorio (TASCAM_244_CONFIG.heads.effectiveGapMeters es PENDING)'),
    headBumpFreqHz: (0, Machine_1.param)(68, 'APPROXIMATION', 'Spec 11.5: Contorno de graves de cabezal Permalloy'),
    headBumpGainDb: (0, Machine_1.param)(1.1, 'APPROXIMATION', 'Spec 11.5: Realce suave head-bump'),
    adjacentCrosstalkLinear: (0, Machine_1.param)(0.00022, 'APPROXIMATION', 'Spec 3: Aislamiento > 70 dB (~ -73 dB) entre pistas adyacentes'),
};
/**
 * Evaluates Wallace gap-loss transfer function H(f) = sin(π g f / v) / (π g f / v)
 * from Spec 11.5.
 */
function evaluateWallaceGapLoss(freqHz, gapMeters, velocityMetersPerSec) {
    if (freqHz <= 0 || gapMeters <= 0 || velocityMetersPerSec <= 0)
        return 1;
    const x = (Math.PI * gapMeters * freqHz) / velocityMetersPerSec;
    if (Math.abs(x) < 1e-6)
        return 1;
    return Math.abs(Math.sin(x) / x);
}
/**
 * Per-track Permalloy playback/record head stage implementing:
 * - Gap loss matching H(f) = sinc(π g f / v)
 * - Dynamic spacing loss (from headEngagement & physical tape contact/wear)
 * - Azimuth HF tilt
 * - Head bump contour
 */
class PermalloyHeadStage {
    gapAndSpacingLp;
    headBump;
    azimuthTilt;
    effectiveGapMeters;
    nominalAzimuthLossDb;
    azimuthSensitivityScale;
    lastSpacingFactor = -1;
    lastVelocity = -1;
    lastAzimuthLossDb = -1;
    lastEffectiveCutoffHz = 14000;
    constructor(sampleRate, headParams) {
        this.gapAndSpacingLp = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.headBump = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.azimuthTilt = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.effectiveGapMeters =
            headParams?.effectiveGapMeters ??
                Tascam244Config_1.TASCAM_244_CONFIG.heads.effectiveGapMeters.value ??
                exports.HEAD_CALIBRATION.prototypeEffectiveGapMeters.value;
        this.nominalAzimuthLossDb = Math.max(0, headParams?.nominalAzimuthLossDb ?? 0);
        this.azimuthSensitivityScale = Math.max(0.1, headParams?.azimuthSensitivityScale ?? 1.0);
        this.headBump.setParameters('peaking', headParams?.headBumpFreqHz ?? exports.HEAD_CALIBRATION.headBumpFreqHz.value, 1.1, headParams?.headBumpGainDb ?? exports.HEAD_CALIBRATION.headBumpGainDb.value, true);
        this.azimuthTilt.setParameters('highshelf', 8000, 0.707, -this.nominalAzimuthLossDb, true);
        this.lastAzimuthLossDb = this.nominalAzimuthLossDb;
        const initialSpeed = headParams?.nominalSpeedMetersPerSec ?? Tascam244Config_1.TASCAM_244_CONFIG.transport.nominalSpeedCmPerSec.value / 100;
        this.updateDynamicHeadGeometry(1.0, initialSpeed, 0, true);
    }
    updateDynamicHeadGeometry(headEngagement, velocityMetersPerSec, spacingLossSeverity, // 0 = pristine contact, 1 = severe separation
    immediate = false, azimuthLossDb = 0) {
        const v = Math.max(0.02, Math.abs(velocityMetersPerSec));
        const totalAzimuthLoss = this.nominalAzimuthLossDb + Math.abs(azimuthLossDb) * this.azimuthSensitivityScale;
        const geometryChanged = Math.abs(headEngagement - 1 + spacingLossSeverity - this.lastSpacingFactor) >= 0.005 ||
            Math.abs(v - this.lastVelocity) >= 0.002;
        const azimuthChanged = Math.abs(totalAzimuthLoss - this.lastAzimuthLossDb) >= 0.01;
        if (!immediate && !geometryChanged && !azimuthChanged) {
            return;
        }
        if (immediate || geometryChanged) {
            this.lastSpacingFactor = headEngagement - 1 + spacingLossSeverity;
            this.lastVelocity = v;
            // -3 dB point of sinc(π g f / v) occurs at π g f / v ≈ 1.39156 => f_{-3dB} ≈ 0.443 * v / g
            const g = this.effectiveGapMeters;
            const gapCutoffHz = (0.443 * v) / g;
            // Spacing loss drastically drops HF cutoff when head isn't fully engaged or tape lifts off head
            const contactPenalty = Math.max(0.04, headEngagement * (1 - spacingLossSeverity * 0.85));
            const effectiveCutoff = Math.max(250, Math.min(22000, gapCutoffHz * contactPenalty));
            this.lastEffectiveCutoffHz = effectiveCutoff;
            this.gapAndSpacingLp.setParameters('lowpass', effectiveCutoff, 0.707, 0, immediate);
        }
        if (immediate || azimuthChanged) {
            this.lastAzimuthLossDb = totalAzimuthLoss;
            this.azimuthTilt.setParameters('highshelf', 6500, 0.707, -totalAzimuthLoss, immediate);
        }
    }
    getEffectiveGapCutoffHz() {
        return this.lastEffectiveCutoffHz;
    }
    getEffectiveAzimuthLossDb() {
        return this.lastAzimuthLossDb;
    }
    reset() {
        this.gapAndSpacingLp.resetState();
        this.headBump.resetState();
        this.azimuthTilt.resetState();
    }
    processPlaybackSample(x) {
        return this.azimuthTilt.processSample(this.gapAndSpacingLp.processSample(this.headBump.processSample(x)));
    }
    processPlaybackBlock(buffer, count, offset = 0) {
        if (count <= 0)
            return;
        this.headBump.processBlockInPlace(buffer, count, offset);
        this.gapAndSpacingLp.processBlockInPlace(buffer, count, offset);
        this.azimuthTilt.processBlockInPlace(buffer, count, offset);
    }
}
exports.PermalloyHeadStage = PermalloyHeadStage;
/**
 * Applies adjacent-band magnetic crosstalk (1<->2<->3<->4) strictly meeting >70 dB target.
 */
function applyTrackCrosstalk(s0, s1, s2, s3, out, crosstalkLinear = exports.HEAD_CALIBRATION.adjacentCrosstalkLinear.value) {
    const k = crosstalkLinear;
    out[0] = s0 + k * s1;
    out[1] = s1 + k * (s0 + s2);
    out[2] = s2 + k * (s1 + s3);
    out[3] = s3 + k * s2;
}
/**
 * Zero-allocation N-track adjacent magnetic crosstalk (supports 4 to 12 tracks, e.g. Akai MG1212).
 */
function applyNTrackCrosstalk(rawBuf, outBuf, trackCount, crosstalkLinear = exports.HEAD_CALIBRATION.adjacentCrosstalkLinear.value) {
    const k = crosstalkLinear;
    for (let i = 0; i < trackCount; i++) {
        const leftNeighbor = i > 0 ? rawBuf[i - 1] : 0;
        const rightNeighbor = i + 1 < trackCount ? rawBuf[i + 1] : 0;
        outBuf[i] = rawBuf[i] + k * (leftNeighbor + rightNeighbor);
    }
}
