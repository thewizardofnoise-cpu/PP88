"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.EqFostex250 = void 0;
const BiquadFilter_1 = require("../filters/BiquadFilter");
const DEFAULT_FOSTEX_250_LOW_SHELF_HZ = 300;
const DEFAULT_FOSTEX_250_HIGH_PEAK_HZ = 4000;
const DEFAULT_FOSTEX_250_HIGH_PEAK_Q = 0.9;
const DEFAULT_FOSTEX_250_LOW_SHELF_Q = 0.68;
const DEFAULT_FOSTEX_250_GAIN_RANGE_DB = 12;
/**
 * Ecualizador original de dos bandas del Fostex 250 Multitracker (1981):
 *  - LOW: shelving @ 300 Hz, rango ±12 dB.
 *  - HIGH: peaking (campana) @ 4 kHz, rango ±12 dB.
 *  - Posición central de ambos controles: respuesta estrictamente plana (0 dB).
 *  - Aproximación musical (`defaultQ.certainty === 'PENDING'` en ausencia de esquemático RC):
 *    Q proporcional suave en la campana de 4 kHz (más ancho en ajustes moderados ±3/±6 dB,
 *    alcanzando Q = 0.9 en ±12 dB) e interacción continua con el shelving de 300 Hz,
 *    preservando la identidad propia del Fostex 250 sin sustituirlo por Baxandall ni paramétrico.
 */
class EqFostex250 {
    topology = 'two-band-shelf-peak';
    sampleRate;
    lowShelf;
    highPeak;
    eqConfig;
    lastLowGainDb = NaN;
    lastHighGainDb = NaN;
    currentLowGainDb = 0;
    currentHighGainDb = 0;
    constructor(sampleRate, eqConfig) {
        this.sampleRate = sampleRate;
        this.eqConfig = eqConfig;
        this.lowShelf = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.highPeak = new BiquadFilter_1.BiquadFilter(sampleRate);
        const lowHz = eqConfig?.lowShelfCornerHz?.value ?? DEFAULT_FOSTEX_250_LOW_SHELF_HZ;
        const highHz = eqConfig?.highPeakCenterHz?.value ?? DEFAULT_FOSTEX_250_HIGH_PEAK_HZ;
        this.update(lowHz, 0, highHz, 0, true);
    }
    update(_lowFreqHz, lowGainDb, _highFreqHz, highGainDb, immediate = false) {
        const maxGain = Math.max(1, this.eqConfig?.gainRangeDb.value ?? DEFAULT_FOSTEX_250_GAIN_RANGE_DB);
        const gLow = Math.max(-maxGain, Math.min(maxGain, Number.isFinite(lowGainDb) ? lowGainDb : 0));
        const gHigh = Math.max(-maxGain, Math.min(maxGain, Number.isFinite(highGainDb) ? highGainDb : 0));
        this.currentLowGainDb = gLow;
        this.currentHighGainDb = gHigh;
        const lowHz = this.eqConfig?.lowShelfCornerHz?.value ?? DEFAULT_FOSTEX_250_LOW_SHELF_HZ;
        const highHz = Math.min(this.sampleRate * 0.45, this.eqConfig?.highPeakCenterHz?.value ?? DEFAULT_FOSTEX_250_HIGH_PEAK_HZ);
        const baseHighQ = Math.max(0.4, this.eqConfig?.defaultQ.value ?? DEFAULT_FOSTEX_250_HIGH_PEAK_Q);
        const highRatio = Math.min(1, Math.abs(gHigh) / maxGain);
        const effectiveHighQ = Math.max(0.4, baseHighQ * (0.74 + 0.26 * highRatio));
        if (gLow !== this.lastLowGainDb || immediate) {
            this.lastLowGainDb = gLow;
            if (Math.abs(gLow) < 1e-6) {
                this.lowShelf.setCoefficients(1, 0, 0, 0, 0, immediate);
            }
            else {
                this.lowShelf.setParameters('lowshelf', lowHz, DEFAULT_FOSTEX_250_LOW_SHELF_Q, gLow, immediate);
            }
        }
        if (gHigh !== this.lastHighGainDb || immediate) {
            this.lastHighGainDb = gHigh;
            if (Math.abs(gHigh) < 1e-6) {
                this.highPeak.setCoefficients(1, 0, 0, 0, 0, immediate);
            }
            else {
                this.highPeak.setParameters('peaking', highHz, effectiveHighQ, gHigh, immediate);
            }
        }
    }
    getCurrentGainsDb() {
        return { lowDb: this.currentLowGainDb, highDb: this.currentHighGainDb };
    }
    reset() {
        this.lowShelf.resetState();
        this.highPeak.resetState();
    }
    processSample(x) {
        if (!Number.isFinite(x))
            return 0;
        const y = this.highPeak.processSample(this.lowShelf.processSample(x));
        // Techo de etapa de operacional típica del Fostex 250 (~+15 dBV pico amplio sobre 0 VU)
        const opCeiling = 2.4;
        if (y > opCeiling * 0.9 || y < -opCeiling * 0.9) {
            const absY = Math.abs(y);
            const knee = opCeiling * 0.9;
            const span = opCeiling - knee;
            return Math.sign(y) * (knee + span * Math.tanh((absY - knee) / span));
        }
        return y;
    }
}
exports.EqFostex250 = EqFostex250;
