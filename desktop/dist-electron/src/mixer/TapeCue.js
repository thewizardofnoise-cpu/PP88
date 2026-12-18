"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TapeCueMixer = exports.MAX_CUE_TRACKS = void 0;
/**
 * Independent N-track TAPE CUE sub-mixer (up to 12 tracks for Akai MG1212):
 * Each tape track has its own TAPE CUE GAIN and TAPE CUE PAN,
 * completely separate from the main REMIX L/R bus.
 */
const AudioStandard_1 = require("../audio/AudioStandard");
const SQRT1_2 = Math.SQRT1_2;
exports.MAX_CUE_TRACKS = 12;
class TapeCueMixer {
    smoothCoeff;
    gains = new Float64Array(exports.MAX_CUE_TRACKS).fill(0.7);
    pans = new Float64Array(exports.MAX_CUE_TRACKS).fill(0);
    smoothedGains = new Float64Array(exports.MAX_CUE_TRACKS).fill(0.7);
    smoothedPans = new Float64Array(exports.MAX_CUE_TRACKS).fill(0);
    gainCos = new Float64Array(exports.MAX_CUE_TRACKS).fill(SQRT1_2);
    gainSin = new Float64Array(exports.MAX_CUE_TRACKS).fill(SQRT1_2);
    outScratch = { cueL: 0, cueR: 0 };
    constructor(sampleRate = 48000) {
        this.smoothCoeff = (0, AudioStandard_1.scaleExpAlphaFrom48k)(0.015, sampleRate);
    }
    setTrackCue(trackIndex, gain, pan, immediate = false) {
        if (trackIndex < 0 || trackIndex >= exports.MAX_CUE_TRACKS)
            return;
        this.gains[trackIndex] = Math.max(0, Math.min(1, gain));
        this.pans[trackIndex] = Math.max(-1, Math.min(1, pan));
        if (immediate) {
            this.smoothedGains[trackIndex] = this.gains[trackIndex];
            this.smoothedPans[trackIndex] = this.pans[trackIndex];
            this.recomputeTrack(trackIndex);
        }
    }
    recomputeTrack(i) {
        const sg = this.smoothedGains[i];
        const g = sg <= 0.005 ? 0 : Math.pow(sg / 0.7, 1.7);
        const angle = ((this.smoothedPans[i] + 1) * Math.PI) / 4;
        this.gainCos[i] = g * Math.cos(angle);
        this.gainSin[i] = g * Math.sin(angle);
    }
    stepSmoothing(trackCount) {
        for (let i = 0; i < trackCount; i++) {
            let dirty = false;
            if (this.smoothedGains[i] !== this.gains[i]) {
                const diff = this.gains[i] - this.smoothedGains[i];
                if (Math.abs(diff) < 1e-13) {
                    this.smoothedGains[i] = this.gains[i];
                }
                else {
                    this.smoothedGains[i] += diff * this.smoothCoeff;
                }
                dirty = true;
            }
            if (this.smoothedPans[i] !== this.pans[i]) {
                const diff = this.pans[i] - this.smoothedPans[i];
                if (Math.abs(diff) < 1e-13) {
                    this.smoothedPans[i] = this.pans[i];
                }
                else {
                    this.smoothedPans[i] += diff * 0.015;
                }
                dirty = true;
            }
            if (dirty) {
                this.recomputeTrack(i);
            }
        }
    }
    isSettled(trackCount = 4) {
        const n = Math.min(exports.MAX_CUE_TRACKS, Math.max(0, trackCount));
        for (let i = 0; i < n; i++) {
            if (this.smoothedGains[i] !== this.gains[i] || this.smoothedPans[i] !== this.pans[i]) {
                return false;
            }
        }
        return true;
    }
    processTracks(t0, t1, t2, t3) {
        this.stepSmoothing(4);
        const out = this.outScratch;
        out.cueL =
            t0 * this.gainCos[0] + t1 * this.gainCos[1] + t2 * this.gainCos[2] + t3 * this.gainCos[3];
        out.cueR =
            t0 * this.gainSin[0] + t1 * this.gainSin[1] + t2 * this.gainSin[2] + t3 * this.gainSin[3];
        return out;
    }
    processTrackArray(samples, count) {
        const n = Math.min(exports.MAX_CUE_TRACKS, Math.max(0, count));
        this.stepSmoothing(n);
        let cueL = 0;
        let cueR = 0;
        for (let i = 0; i < n; i++) {
            const s = samples[i];
            cueL += s * this.gainCos[i];
            cueR += s * this.gainSin[i];
        }
        const out = this.outScratch;
        out.cueL = cueL;
        out.cueR = cueR;
        return out;
    }
}
exports.TapeCueMixer = TapeCueMixer;
