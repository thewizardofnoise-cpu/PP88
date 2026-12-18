"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MonitoringEngine = void 0;
const AudioStandard_1 = require("../audio/AudioStandard");
/**
 * Implements Spec 9 (Monitorización):
 * - REMIX: listens to main L/R stereo buses (+ Aux Return)
 * - CUE: listens to independent 4-track TAPE CUE sub-mix
 * - AUX: listens to stereo AUX system
 * Explicitly separates the 5 signal domains (Spec 9.4).
 */
class MonitoringEngine {
    smoothCoeff;
    mode = 'remix';
    phonesLevel = 0.85;
    smoothedPhones = 0.85;
    cachedPhonesGain = 1.0;
    outScratch = { outL: 0, outR: 0 };
    constructor(sampleRate = 48000) {
        this.smoothCoeff = (0, AudioStandard_1.scaleExpAlphaFrom48k)(0.015, sampleRate);
    }
    setMode(mode) {
        this.mode = mode;
    }
    getMode() {
        return this.mode;
    }
    setPhonesLevel(level, immediate = false) {
        this.phonesLevel = Math.max(0, Math.min(1, level));
        if (immediate) {
            this.smoothedPhones = this.phonesLevel;
            this.cachedPhonesGain =
                this.smoothedPhones <= 0.005 ? 0 : Math.pow(this.smoothedPhones / 0.85, 1.4);
        }
    }
    getLastPhonesGain() {
        return this.cachedPhonesGain;
    }
    getTargetPhonesLevel() {
        return this.phonesLevel;
    }
    isSettled() {
        return this.smoothedPhones === this.phonesLevel;
    }
    selectMonitorOutputValues(remixL, remixR, cueL, cueR, auxL, auxR) {
        if (this.smoothedPhones !== this.phonesLevel) {
            const diff = this.phonesLevel - this.smoothedPhones;
            if (Math.abs(diff) < 1e-13) {
                this.smoothedPhones = this.phonesLevel;
            }
            else {
                this.smoothedPhones += diff * this.smoothCoeff;
            }
            this.cachedPhonesGain =
                this.smoothedPhones <= 0.005 ? 0 : Math.pow(this.smoothedPhones / 0.85, 1.4);
        }
        const level = this.cachedPhonesGain;
        const out = this.outScratch;
        switch (this.mode) {
            case 'remix':
                out.outL = remixL * level;
                out.outR = remixR * level;
                break;
            case 'cue':
                out.outL = cueL * level;
                out.outR = cueR * level;
                break;
            case 'aux':
                out.outL = auxL * level;
                out.outR = auxR * level;
                break;
        }
        return out;
    }
    selectMonitorOutput(params) {
        return this.selectMonitorOutputValues(params.remixL, params.remixR, params.cueL, params.cueR, params.auxL, params.auxR);
    }
}
exports.MonitoringEngine = MonitoringEngine;
