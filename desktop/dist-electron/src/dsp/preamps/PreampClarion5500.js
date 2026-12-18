"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PreampClarion5500 = exports.CLARION_5500_PREAMP_HARDWARE_CONFIG = void 0;
const AudioStandard_1 = require("../../audio/AudioStandard");
const Machine_1 = require("../../machines/Machine");
const ChannelPreamp_1 = require("./ChannelPreamp");
exports.CLARION_5500_PREAMP_HARDWARE_CONFIG = {
    topology: 'clarion-5500-low-normal',
    circuitModel: 'clarion-5500',
    hasOverloadLed: true,
    inputImpedanceOhms: (0, Machine_1.param)(47000, 'APPROXIMATION', 'Impedancia de entrada MIC/LINE/HI-Z aproximada del Clarion XA-5500 (1983)'),
    micNominalVolts: (0, Machine_1.param)(0.0025, 'APPROXIMATION', 'Sensibilidad nominal micrófono XA-5500'),
    lineNominalVolts: (0, Machine_1.param)(0.316, 'APPROXIMATION', 'Nivel nominal de línea -10 dBV'),
    maxInputVolts: (0, Machine_1.param)(3.6, 'APPROXIMATION', 'Techo analógico antes de saturación de rieles (~+21 dB sobre nominal)'),
    trimRangeDb: (0, Machine_1.param)(45, 'APPROXIMATION', 'Rango de ganancia de entrada Mic/Line/Hi-Z (0..45 dB)'),
    overloadLedAboveNominalDb: (0, Machine_1.param)(14, 'APPROXIMATION', 'Umbral de saturación suave / pico de canal'),
    harmonicColor: (0, Machine_1.param)(0.013, 'APPROXIMATION', 'Carácter armónico discreto FET/op-amp Clarion 1983'),
    electronicNoiseInternal: (0, Machine_1.param)(0.000011, 'APPROXIMATION', 'Piso de ruido electrónico del mezclador XA-5500'),
    inputReferredNoiseInternal: (0, Machine_1.param)(0.00000016, 'APPROXIMATION', 'Ruido térmico referido a la entrada'),
};
/**
 * Preamplificador analógico de canal del Clarion XA-5500 / XD-5500 (1983).
 * Implementa `ChannelPreamp` para ser intercambiable con los demás Portastudios en C.A.S.E.
 */
class PreampClarion5500 {
    topology = 'clarion-5500-low-normal';
    sampleRate;
    trimSmoothCoeff;
    trimRangeDb;
    hasOlLed;
    overloadThreshold;
    railLimit;
    harmonicColor;
    postStageNoiseRms;
    inputReferredNoiseRms;
    trimDb = 0;
    trimLinear = 1.0;
    targetTrimLinear = 1.0;
    overloadHoldSamples = 0;
    overloadActive = false;
    noiseSeed = 19835500;
    inHpfB0;
    inHpfB1;
    inHpfA1;
    inHpfX1 = 0;
    inHpfY1 = 0;
    constructor(sampleRate, preampConfig = exports.CLARION_5500_PREAMP_HARDWARE_CONFIG) {
        this.sampleRate = sampleRate;
        this.trimSmoothCoeff = (0, AudioStandard_1.scaleExpAlphaFrom48k)(0.02, sampleRate);
        this.trimRangeDb = preampConfig.trimRangeDb.value;
        this.hasOlLed = preampConfig.hasOverloadLed !== false;
        this.overloadThreshold =
            ChannelPreamp_1.NOMINAL_0VU_INTERNAL * Math.pow(10, preampConfig.overloadLedAboveNominalDb.value / 20);
        this.railLimit =
            ChannelPreamp_1.NOMINAL_0VU_INTERNAL *
                (preampConfig.maxInputVolts.value / Math.max(1e-6, preampConfig.lineNominalVolts.value));
        this.harmonicColor = preampConfig.harmonicColor?.value ?? 0.013;
        this.postStageNoiseRms = preampConfig.electronicNoiseInternal?.value ?? 0.000011;
        this.inputReferredNoiseRms = preampConfig.inputReferredNoiseInternal?.value ?? 0.00000016;
        const safeFc = Math.max(0.2, Math.min(sampleRate * 0.45, 2.0));
        const k = Math.tan((Math.PI * safeFc) / sampleRate);
        const norm = 1 / (1 + k);
        this.inHpfB0 = norm;
        this.inHpfB1 = -norm;
        this.inHpfA1 = (k - 1) * norm;
    }
    setTrimDb(trimDb, immediate = false) {
        const clampedDb = Math.max(0, Math.min(this.trimRangeDb, Number.isFinite(trimDb) ? trimDb : 0));
        if (clampedDb === this.trimDb && (!immediate || this.trimLinear === this.targetTrimLinear)) {
            return;
        }
        this.trimDb = clampedDb;
        this.targetTrimLinear = Math.pow(10, clampedDb / 20);
        if (immediate) {
            this.trimLinear = this.targetTrimLinear;
        }
    }
    getTrimDb() {
        return this.trimDb;
    }
    hasHardwareOverloadLed() {
        return this.hasOlLed;
    }
    isOverloadLedLit() {
        return this.hasOlLed && this.overloadActive;
    }
    reset() {
        this.overloadHoldSamples = 0;
        this.overloadActive = false;
        this.inHpfX1 = 0;
        this.inHpfY1 = 0;
    }
    nextNoise() {
        this.noiseSeed = (Math.imul(1664525, this.noiseSeed) + 1013904223) >>> 0;
        const u1 = (this.noiseSeed / 4294967296) * 2 - 1;
        this.noiseSeed = (Math.imul(1664525, this.noiseSeed) + 1013904223) >>> 0;
        const u2 = (this.noiseSeed / 4294967296) * 2 - 1;
        return (u1 + u2) * 0.866;
    }
    shapeStage(v) {
        const absV = Math.abs(v);
        const knee = this.railLimit * 0.78;
        if (absV <= knee) {
            if (this.harmonicColor <= 0 || absV === 0)
                return v;
            const n = v / this.railLimit;
            return v - this.harmonicColor * (n * n * v * 0.14 - 0.035 * n * absV * 0.1);
        }
        const span = Math.max(1e-6, this.railLimit - knee);
        const compressed = knee + span * Math.tanh((absV - knee) / span);
        return v < 0 ? -compressed : compressed;
    }
    processSample(inputSample, applyTrim = true) {
        if (!Number.isFinite(inputSample))
            return 0;
        if (!applyTrim)
            return inputSample;
        if (this.trimLinear !== this.targetTrimLinear) {
            const diff = this.targetTrimLinear - this.trimLinear;
            if (Math.abs(diff) < 1e-12) {
                this.trimLinear = this.targetTrimLinear;
            }
            else {
                this.trimLinear += diff * this.trimSmoothCoeff;
            }
        }
        const coupled = this.inHpfB0 * inputSample + this.inHpfB1 * this.inHpfX1 - this.inHpfA1 * this.inHpfY1;
        this.inHpfX1 = inputSample;
        this.inHpfY1 = coupled;
        const inputNoise = this.nextNoise() * this.inputReferredNoiseRms;
        const postNoise = this.nextNoise() * this.postStageNoiseRms;
        const gained = (coupled + inputNoise) * this.trimLinear + postNoise;
        if (this.hasOlLed) {
            if (Math.abs(gained) >= this.overloadThreshold) {
                this.overloadHoldSamples = Math.floor(this.sampleRate * 0.22);
                this.overloadActive = true;
            }
            else if (this.overloadHoldSamples > 0) {
                this.overloadHoldSamples--;
                if (this.overloadHoldSamples === 0) {
                    this.overloadActive = false;
                }
            }
        }
        return this.shapeStage(gained);
    }
}
exports.PreampClarion5500 = PreampClarion5500;
