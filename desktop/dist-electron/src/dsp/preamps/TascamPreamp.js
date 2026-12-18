"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TascamPreamp = exports.NOMINAL_0VU_INTERNAL = void 0;
exports.createChannelPreamp = createChannelPreamp;
const Tascam244Config_1 = require("../../machines/tascam244/Tascam244Config");
const ChannelPreamp_1 = require("./ChannelPreamp");
Object.defineProperty(exports, "NOMINAL_0VU_INTERNAL", { enumerable: true, get: function () { return ChannelPreamp_1.NOMINAL_0VU_INTERNAL; } });
const Preamp144_1 = require("./Preamp144");
const Preamp244_1 = require("./Preamp244");
const Preamp246_1 = require("./Preamp246");
const PreampFostex250_1 = require("./PreampFostex250");
const PreampFostexX15_1 = require("./PreampFostexX15");
const PreampYamahaMm30_1 = require("./PreampYamahaMm30");
const PreampClarion5500_1 = require("./PreampClarion5500");
const PreampCutecMr402_1 = require("./PreampCutecMr402");
/**
 * Crea el preamplificador específico según la topología analógica declarada en la configuración.
 */
function createChannelPreamp(sampleRate, preampConfig = Tascam244Config_1.TASCAM_244_CONFIG.preamp) {
    if (preampConfig.topology === 'discrete-jfet-class-a') {
        return new Preamp144_1.Preamp144(sampleRate, preampConfig);
    }
    if (preampConfig.topology === 'discrete-fet-njm4560') {
        return new Preamp246_1.Preamp246(sampleRate, preampConfig);
    }
    if (preampConfig.topology === 'fostex-250-mic-line') {
        return new PreampFostex250_1.PreampFostex250(sampleRate, preampConfig);
    }
    if (preampConfig.topology === 'fostex-x15-mic-line') {
        return new PreampFostexX15_1.PreampFostexX15(sampleRate, preampConfig);
    }
    if (preampConfig.topology === 'yamaha-mm30-mic-line') {
        return new PreampYamahaMm30_1.PreampYamahaMm30(sampleRate, preampConfig);
    }
    if (preampConfig.topology === 'clarion-5500-low-normal') {
        return new PreampClarion5500_1.PreampClarion5500(sampleRate, preampConfig);
    }
    if (preampConfig.topology === 'cutec-mr402-mic-line') {
        return new PreampCutecMr402_1.PreampCutecMr402(sampleRate, preampConfig);
    }
    return new Preamp244_1.Preamp244(sampleRate, preampConfig);
}
/**
 * Fachada retrocompatible para llamadas existentes a `new TascamPreamp(sr, cfg)`:
 * delega íntegramente al modelo físico correspondiente (`Preamp144`, `Preamp244` o `Preamp246`)
 * sin compartir una implementación genérica de saturación ni de filtrado.
 */
class TascamPreamp {
    topology;
    impl;
    constructor(sampleRate, preampConfig = Tascam244Config_1.TASCAM_244_CONFIG.preamp) {
        this.impl = createChannelPreamp(sampleRate, preampConfig);
        this.topology = this.impl.topology;
    }
    setTrimDb(trimDb, immediate = false) {
        this.impl.setTrimDb(trimDb, immediate);
    }
    getTrimDb() {
        return this.impl.getTrimDb();
    }
    hasHardwareOverloadLed() {
        return this.impl.hasHardwareOverloadLed();
    }
    isOverloadLedLit() {
        return this.impl.isOverloadLedLit();
    }
    reset() {
        this.impl.reset();
    }
    processSample(inputSample, applyTrim = true) {
        return this.impl.processSample(inputSample, applyTrim);
    }
}
exports.TascamPreamp = TascamPreamp;
