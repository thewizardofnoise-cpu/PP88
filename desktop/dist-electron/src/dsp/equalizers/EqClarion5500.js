"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Clarion7BandGraphicEq = exports.EqClarion5500 = exports.CLARION_5500_EQUALIZER_HARDWARE_CONFIG = void 0;
const Machine_1 = require("../../machines/Machine");
const Clarion5500Config_1 = require("../../machines/clarion5500/Clarion5500Config");
const BiquadFilter_1 = require("../filters/BiquadFilter");
exports.CLARION_5500_EQUALIZER_HARDWARE_CONFIG = {
    topology: 'two-band-bass-treble',
    circuitModel: 'clarion-5500',
    lowMidMinHz: (0, Machine_1.param)(100, 'APPROXIMATION', 'Frecuencia de estantería Bass fija en 100 Hz'),
    lowMidMaxHz: (0, Machine_1.param)(100, 'APPROXIMATION', 'Frecuencia de estantería Bass fija en 100 Hz'),
    midHighMinHz: (0, Machine_1.param)(10000, 'APPROXIMATION', 'Frecuencia de estantería Treble fija en 10 kHz'),
    midHighMaxHz: (0, Machine_1.param)(10000, 'APPROXIMATION', 'Frecuencia de estantería Treble fija en 10 kHz'),
    lowShelfCornerHz: (0, Machine_1.param)(100, 'APPROXIMATION', 'Estantería Bass ~100 Hz del XA-5500'),
    highShelfCornerHz: (0, Machine_1.param)(10000, 'APPROXIMATION', 'Estantería Treble ~10 kHz del XA-5500'),
    gainRangeDb: (0, Machine_1.param)(12, 'APPROXIMATION', 'Margen ±12 dB de controles Bass y Treble'),
    defaultQ: (0, Machine_1.param)(0.707, 'APPROXIMATION', 'Pendiente shelving suave 6 dB/oct'),
};
/**
 * Ecualizador de canal de 2 bandas (Bass & Treble) del Clarion XA-5500 (1983).
 * Implementa `ChannelEqualizer` para ser intercambiable con todos los modelos en C.A.S.E.
 */
class EqClarion5500 {
    topology = 'two-band-bass-treble';
    sampleRate;
    lowShelf;
    highShelf;
    maxGainDb;
    defaultLowHz;
    defaultHighHz;
    lastLowGainDb = NaN;
    lastHighGainDb = NaN;
    lastLowHz = NaN;
    lastHighHz = NaN;
    constructor(sampleRate, eqConfig = exports.CLARION_5500_EQUALIZER_HARDWARE_CONFIG) {
        this.sampleRate = sampleRate;
        this.lowShelf = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.highShelf = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.maxGainDb = Math.max(1, eqConfig.gainRangeDb.value ?? 12);
        this.defaultLowHz = eqConfig.lowShelfCornerHz?.value ?? 100;
        this.defaultHighHz = eqConfig.highShelfCornerHz?.value ?? 10000;
        this.update(this.defaultLowHz, 0, this.defaultHighHz, 0, true);
    }
    update(lowFreqHz, lowGainDb, highFreqHz, highGainDb, immediate = false) {
        const lowDb = Math.max(-this.maxGainDb, Math.min(this.maxGainDb, Number.isFinite(lowGainDb) ? lowGainDb : 0));
        const highDb = Math.max(-this.maxGainDb, Math.min(this.maxGainDb, Number.isFinite(highGainDb) ? highGainDb : 0));
        const loHz = Math.max(40, Math.min(400, Number.isFinite(lowFreqHz) ? lowFreqHz : this.defaultLowHz));
        const hiHz = Math.max(2000, Math.min(this.sampleRate * 0.42, Number.isFinite(highFreqHz) ? highFreqHz : this.defaultHighHz));
        if (immediate || lowDb !== this.lastLowGainDb || loHz !== this.lastLowHz) {
            this.lastLowGainDb = lowDb;
            this.lastLowHz = loHz;
            if (Math.abs(lowDb) < 1e-6) {
                this.lowShelf.setCoefficients(1, 0, 0, 0, 0, immediate);
            }
            else {
                this.lowShelf.setParameters('lowshelf', loHz * 1.4, 0.707, lowDb, immediate);
            }
        }
        if (immediate || highDb !== this.lastHighGainDb || hiHz !== this.lastHighHz) {
            this.lastHighGainDb = highDb;
            this.lastHighHz = hiHz;
            if (Math.abs(highDb) < 1e-6) {
                this.highShelf.setCoefficients(1, 0, 0, 0, 0, immediate);
            }
            else {
                this.highShelf.setParameters('highshelf', hiHz * 0.48, 0.707, highDb, immediate);
            }
        }
    }
    reset() {
        this.lowShelf.resetState();
        this.highShelf.resetState();
    }
    processSample(x) {
        if (!Number.isFinite(x))
            return 0;
        return this.highShelf.processSample(this.lowShelf.processSample(x));
    }
}
exports.EqClarion5500 = EqClarion5500;
/**
 * Ecualizador gráfico estéreo de 7 bandas del Clarion XA-5500 (1983).
 * Frecuencias verificadas: 63 Hz, 160 Hz, 400 Hz, 1 kHz, 2.5 kHz, 6.3 kHz, 16 kHz.
 * Rango: ±10 dB según especificación primaria de E&MM (junio 1983).
 * Cero asignaciones dentro de `processStereoSample()`.
 */
class Clarion7BandGraphicEq {
    sampleRate;
    frequenciesHz = Clarion5500Config_1.CLARION_5500_CONFIG.xa5500.graphicEqCenterFreqsHz.value;
    maxGainDb = Clarion5500Config_1.CLARION_5500_CONFIG.xa5500.graphicEqRangeDb.value;
    filtersL;
    filtersR;
    gainsDb = [0, 0, 0, 0, 0, 0, 0];
    enabled = true;
    hasActiveBands = false;
    outPair = [0, 0];
    constructor(sampleRate) {
        this.sampleRate = sampleRate;
        this.filtersL = this.frequenciesHz.map(() => new BiquadFilter_1.BiquadFilter(sampleRate));
        this.filtersR = this.frequenciesHz.map(() => new BiquadFilter_1.BiquadFilter(sampleRate));
        this.setAllBands([0, 0, 0, 0, 0, 0, 0], true);
    }
    setEnabled(enabled) {
        this.enabled = Boolean(enabled);
    }
    isEnabled() {
        return this.enabled;
    }
    refreshHasActiveBands() {
        for (let i = 0; i < 7; i++) {
            if (!this.filtersL[i].isIdentityPassThrough() ||
                !this.filtersR[i].isIdentityPassThrough()) {
                this.hasActiveBands = true;
                return;
            }
        }
        this.hasActiveBands = false;
    }
    setBandGainDb(bandIndex, gainDb, immediate = false) {
        if (bandIndex < 0 || bandIndex >= 7)
            return;
        const clamped = Math.max(-this.maxGainDb, Math.min(this.maxGainDb, Number.isFinite(gainDb) ? gainDb : 0));
        this.gainsDb[bandIndex] = clamped;
        const fc = Math.min(this.sampleRate * 0.44, this.frequenciesHz[bandIndex]);
        if (Math.abs(clamped) < 1e-6) {
            this.filtersL[bandIndex].setCoefficients(1, 0, 0, 0, 0, immediate);
            this.filtersR[bandIndex].setCoefficients(1, 0, 0, 0, 0, immediate);
        }
        else {
            this.filtersL[bandIndex].setParameters('peaking', fc, 1.6, clamped, immediate);
            this.filtersR[bandIndex].setParameters('peaking', fc, 1.6, clamped, immediate);
        }
        this.refreshHasActiveBands();
    }
    setAllBands(gains, immediate = false) {
        for (let i = 0; i < 7; i++) {
            this.setBandGainDb(i, gains[i] ?? 0, immediate);
        }
    }
    getBandGainsDb() {
        return [...this.gainsDb];
    }
    reset() {
        for (let i = 0; i < 7; i++) {
            this.filtersL[i].resetState();
            this.filtersR[i].resetState();
        }
        this.refreshHasActiveBands();
    }
    processStereoSample(inL, inR) {
        const cleanL = Number.isFinite(inL) ? inL : 0;
        const cleanR = Number.isFinite(inR) ? inR : 0;
        if (!this.enabled || !this.hasActiveBands) {
            this.outPair[0] = cleanL;
            this.outPair[1] = cleanR;
            return this.outPair;
        }
        let yL = cleanL;
        let yR = cleanR;
        let anyActive = false;
        for (let i = 0; i < 7; i++) {
            const fL = this.filtersL[i];
            const fR = this.filtersR[i];
            if (!fL.isIdentityPassThrough() || !fR.isIdentityPassThrough()) {
                yL = fL.processSample(yL);
                yR = fR.processSample(yR);
                if (!fL.isIdentityPassThrough() || !fR.isIdentityPassThrough()) {
                    anyActive = true;
                }
            }
        }
        this.hasActiveBands = anyActive;
        this.outPair[0] = yL;
        this.outPair[1] = yR;
        return this.outPair;
    }
}
exports.Clarion7BandGraphicEq = Clarion7BandGraphicEq;
