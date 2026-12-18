"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.YamahaMm30GraphicEq = exports.EqYamahaMm30 = void 0;
const YamahaMm30Config_1 = require("../../machines/yamahaMt44/YamahaMm30Config");
const BiquadFilter_1 = require("../filters/BiquadFilter");
const DEFAULT_MM30_TONE_HZ = 10000;
const DEFAULT_MM30_TONE_GAIN_DB = 12;
/**
 * Control TONE de canal del Yamaha MM30 (1983):
 * - Ecualizador shelving de alta frecuencia centrado en 10 kHz (±12 dB).
 * - En posición central (0 dB), la respuesta es estrictamente plana.
 * - Implementa `ChannelEqualizer` para ser utilizable también dentro de la arquitectura
 *   modular de EQ de C.A.S.E. (usa `highGainDb` como control TONE).
 */
class EqYamahaMm30 {
    topology = 'single-band-high-shelf';
    sampleRate;
    highShelf;
    maxGainDb;
    cornerHz;
    currentToneDb = 0;
    lastToneDb = NaN;
    constructor(sampleRate, eqConfig = YamahaMm30Config_1.YAMAHA_MM30_CONFIG.channelTone) {
        this.sampleRate = sampleRate;
        this.highShelf = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.maxGainDb = Math.max(1, eqConfig.gainRangeDb.value ?? DEFAULT_MM30_TONE_GAIN_DB);
        this.cornerHz = Math.min(sampleRate * 0.42, eqConfig.highShelfCornerHz?.value ?? DEFAULT_MM30_TONE_HZ);
        this.setToneDb(0, true);
    }
    setToneDb(toneDb, immediate = false) {
        const clamped = Math.max(-this.maxGainDb, Math.min(this.maxGainDb, Number.isFinite(toneDb) ? toneDb : 0));
        this.currentToneDb = clamped;
        if (clamped !== this.lastToneDb || immediate) {
            this.lastToneDb = clamped;
            if (Math.abs(clamped) < 1e-6) {
                this.highShelf.setCoefficients(1, 0, 0, 0, 0, immediate);
            }
            else {
                // Shelving suave centrado hacia 10 kHz (frecuencia de inflexión ~4.2 kHz para alcanzar
                // el realce/atenuación nominal en 10 kHz igual que un control TONE pasivo/activo analógico)
                const pivotHz = Math.min(this.sampleRate * 0.4, this.cornerHz * 0.42);
                this.highShelf.setParameters('highshelf', pivotHz, 0.707, clamped, immediate);
            }
        }
    }
    getToneDb() {
        return this.currentToneDb;
    }
    /** Compatibilidad con la interfaz universal ChannelEqualizer de C.A.S.E. */
    update(_lowFreqHz, _lowGainDb, _highFreqHz, highGainDb, immediate = false) {
        this.setToneDb(highGainDb, immediate);
    }
    reset() {
        this.highShelf.resetState();
    }
    processSample(x) {
        if (!Number.isFinite(x))
            return 0;
        return this.highShelf.processSample(x);
    }
}
exports.EqYamahaMm30 = EqYamahaMm30;
/**
 * Ecualizador gráfico estéreo de 7 bandas del mezclador Yamaha MM30 (1983).
 * Bandas: 60 Hz, 150 Hz, 400 Hz, 1 kHz, 2.4 kHz, 6 kHz, 15 kHz (±12 dB),
 * con procesamiento L/R independiente y bypass limpio.
 */
class YamahaMm30GraphicEq {
    sampleRate;
    frequenciesHz = YamahaMm30Config_1.MM30_GRAPHIC_EQ_FREQUENCIES_HZ;
    maxGainDb;
    bandQ;
    filtersL;
    filtersR;
    gainsDb = [0, 0, 0, 0, 0, 0, 0];
    enabled = true;
    hasActiveBands = false;
    constructor(sampleRate) {
        this.sampleRate = sampleRate;
        this.maxGainDb = YamahaMm30Config_1.YAMAHA_MM30_CONFIG.graphicEq.gainRangeDb.value;
        this.bandQ = YamahaMm30Config_1.YAMAHA_MM30_CONFIG.graphicEq.bandQ.value;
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
            this.filtersL[bandIndex].setParameters('peaking', fc, this.bandQ, clamped, immediate);
            this.filtersR[bandIndex].setParameters('peaking', fc, this.bandQ, clamped, immediate);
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
    processStereoOut(inL, inR, out) {
        const cleanL = Number.isFinite(inL) ? inL : 0;
        const cleanR = Number.isFinite(inR) ? inR : 0;
        if (!this.enabled || !this.hasActiveBands) {
            out.left = cleanL;
            out.right = cleanR;
            return;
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
        out.left = yL;
        out.right = yR;
    }
    processStereoSample(inL, inR) {
        const cleanL = Number.isFinite(inL) ? inL : 0;
        const cleanR = Number.isFinite(inR) ? inR : 0;
        if (!this.enabled || !this.hasActiveBands)
            return [cleanL, cleanR];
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
        return [yL, yR];
    }
}
exports.YamahaMm30GraphicEq = YamahaMm30GraphicEq;
