"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.StereoBusPair = void 0;
const TascamPreamp_1 = require("../dsp/preamps/TascamPreamp");
const Tascam244Config_1 = require("../machines/tascam244/Tascam244Config");
/**
 * Models analog L/R summing buses with headroom and bus overload detection (Spec 8.6).
 */
class StereoBusPair {
    overloadThresh;
    railKnee;
    railSpan;
    overloadL = false;
    overloadR = false;
    holdL = 0;
    holdR = 0;
    holdSamples = 6600; // ~150ms LED hold @ 44.1kHz
    sumScratch = { left: 0, right: 0 };
    constructor(preampConfig = Tascam244Config_1.TASCAM_244_CONFIG.preamp) {
        this.overloadThresh =
            TascamPreamp_1.NOMINAL_0VU_INTERNAL * Math.pow(10, preampConfig.overloadLedAboveNominalDb.value / 20);
        const railLimit = TascamPreamp_1.NOMINAL_0VU_INTERNAL * (preampConfig.maxInputVolts.value / preampConfig.lineNominalVolts.value);
        this.railKnee = railLimit * 0.8;
        this.railSpan = railLimit - this.railKnee;
    }
    shapeSample(v) {
        const absV = Math.abs(v);
        if (absV <= this.railKnee)
            return v;
        return (v < 0 ? -1 : 1) * (this.railKnee + this.railSpan * Math.tanh((absV - this.railKnee) / this.railSpan));
    }
    shapeSumSample(v) {
        return this.shapeSample(v);
    }
    sumAndLimit(lSum, rSum) {
        if (Math.abs(lSum) >= this.overloadThresh) {
            this.holdL = this.holdSamples;
            this.overloadL = true;
        }
        else if (this.holdL > 0) {
            this.holdL--;
            if (this.holdL === 0)
                this.overloadL = false;
        }
        if (Math.abs(rSum) >= this.overloadThresh) {
            this.holdR = this.holdSamples;
            this.overloadR = true;
        }
        else if (this.holdR > 0) {
            this.holdR--;
            if (this.holdR === 0)
                this.overloadR = false;
        }
        const out = this.sumScratch;
        out.left = this.shapeSample(lSum);
        out.right = this.shapeSample(rSum);
        return out;
    }
    isLeftOverloaded() {
        return this.overloadL;
    }
    isRightOverloaded() {
        return this.overloadR;
    }
    isOverloaded() {
        return { left: this.overloadL, right: this.overloadR };
    }
}
exports.StereoBusPair = StereoBusPair;
