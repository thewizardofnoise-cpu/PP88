"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MasterSection = void 0;
/**
 * TASCAM 244 Master Section (Spec 8.6):
 * Controls main L/R level affecting Line Out, REMIX monitoring,
 * and main-bus recording level.
 */
const AudioStandard_1 = require("../audio/AudioStandard");
class MasterSection {
    smoothCoeff;
    masterFader = 0.7;
    smoothedMasterFader = 0.7;
    cachedMasterGain = 1.0;
    outScratch = { masterL: 0, masterR: 0, masterGain: 1.0 };
    constructor(sampleRate = 48000) {
        this.smoothCoeff = (0, AudioStandard_1.scaleExpAlphaFrom48k)(0.015, sampleRate);
    }
    setMasterFader(value, immediate = false) {
        this.masterFader = Math.max(0, Math.min(1, value));
        if (immediate) {
            this.smoothedMasterFader = this.masterFader;
            this.cachedMasterGain =
                this.smoothedMasterFader <= 0.005 ? 0 : Math.pow(this.smoothedMasterFader / 0.7, 1.8);
        }
    }
    getMasterFader() {
        return this.masterFader;
    }
    isSettled() {
        return this.smoothedMasterFader === this.masterFader;
    }
    processSample(busL, busR) {
        if (this.smoothedMasterFader !== this.masterFader) {
            const diff = this.masterFader - this.smoothedMasterFader;
            if (Math.abs(diff) < 1e-13) {
                this.smoothedMasterFader = this.masterFader;
            }
            else {
                this.smoothedMasterFader += diff * this.smoothCoeff;
            }
            this.cachedMasterGain =
                this.smoothedMasterFader <= 0.005 ? 0 : Math.pow(this.smoothedMasterFader / 0.7, 1.8);
        }
        const g = this.cachedMasterGain;
        const out = this.outScratch;
        out.masterL = busL * g;
        out.masterR = busR * g;
        out.masterGain = g;
        return out;
    }
}
exports.MasterSection = MasterSection;
