"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MicrophoneDspComponent = exports.MICROPHONE_PRESETS = void 0;
const BiquadFilter_1 = require("../filters/BiquadFilter");
const TascamPreamp_1 = require("../preamps/TascamPreamp");
exports.MICROPHONE_PRESETS = {
    'dynamic-57-close': {
        id: 'dynamic-57-close',
        name: 'Dinámico Cardioide Cercano (Ref. SM57)',
        transducerType: 'moving-coil',
        proximityFreqHz: 145,
        proximityGainDb: 1.6,
        presenceFreqHz: 3300,
        presenceGainDb: 2.1,
        presenceQ: 0.95,
        airLpfHz: 9500,
        capsuleHeadroomNorm: 3.8,
    },
    'ribbon-vintage-room': {
        id: 'ribbon-vintage-room',
        name: 'Cinta Bidireccional Clásica (Ref. R121/Vintage)',
        transducerType: 'ribbon',
        proximityFreqHz: 115,
        proximityGainDb: 2.2,
        presenceFreqHz: 2400,
        presenceGainDb: -1.0,
        presenceQ: 0.75,
        airLpfHz: 7200,
        capsuleHeadroomNorm: 3.1,
    },
    'condenser-neutral': {
        id: 'condenser-neutral',
        name: 'Condensador Estudio Cercano (Ref. U47/87)',
        transducerType: 'condenser',
        proximityFreqHz: 120,
        proximityGainDb: 0.9,
        presenceFreqHz: 4200,
        presenceGainDb: 0.8,
        presenceQ: 0.8,
        airLpfHz: 13500,
        capsuleHeadroomNorm: 4.5,
    },
};
class MicrophoneDspComponent {
    sampleRate;
    spec;
    chL;
    chR;
    constructor(sampleRate, initialId = 'dynamic-57-close') {
        this.sampleRate = Math.max(8000, sampleRate);
        this.spec = exports.MICROPHONE_PRESETS[initialId];
        this.chL = {
            proximityShelf: new BiquadFilter_1.BiquadFilter(this.sampleRate),
            presencePeak: new BiquadFilter_1.BiquadFilter(this.sampleRate),
            airLpf: new BiquadFilter_1.BiquadFilter(this.sampleRate),
        };
        this.chR = {
            proximityShelf: new BiquadFilter_1.BiquadFilter(this.sampleRate),
            presencePeak: new BiquadFilter_1.BiquadFilter(this.sampleRate),
            airLpf: new BiquadFilter_1.BiquadFilter(this.sampleRate),
        };
        this.configure(initialId, 0.25, true);
    }
    getSpec() {
        return this.spec;
    }
    /**
     * @param offAxis 0 = on-axis cap/cone center, 1 = off-axis edge (smoother HF & less bite)
     */
    configure(micId, offAxis = 0.25, immediate = false) {
        const next = exports.MICROPHONE_PRESETS[micId];
        const changed = next.id !== this.spec.id;
        this.spec = next;
        const axis = Math.max(0, Math.min(1, offAxis));
        const nyq = this.sampleRate * 0.45;
        const effPresenceGain = next.presenceGainDb * (1.0 - axis * 0.65);
        const effAirLpf = Math.min(nyq, next.airLpfHz * (1.0 - axis * 0.26));
        const apply = (ch) => {
            const snap = immediate || changed;
            ch.proximityShelf.setParameters('lowshelf', Math.min(nyq, next.proximityFreqHz), 0.72, next.proximityGainDb, snap);
            ch.presencePeak.setParameters('peaking', Math.min(nyq, next.presenceFreqHz), next.presenceQ, effPresenceGain, snap);
            ch.airLpf.setParameters('lowpass', effAirLpf, 0.707, 0, snap);
        };
        apply(this.chL);
        apply(this.chR);
    }
    reset() {
        const resetCh = (ch) => {
            ch.proximityShelf.resetState();
            ch.presencePeak.resetState();
            ch.airLpf.resetState();
        };
        resetCh(this.chL);
        resetCh(this.chR);
    }
    processChannel(ch, xIn) {
        let s = ch.proximityShelf.processSample(xIn);
        s = ch.presencePeak.processSample(s);
        // Gentle capsule/mic-transformer headroom knee
        const capRef = TascamPreamp_1.NOMINAL_0VU_INTERNAL * 2.5 * this.spec.capsuleHeadroomNorm;
        s = Math.tanh(s / capRef) * capRef;
        return ch.airLpf.processSample(s);
    }
    processMono(sample) {
        return this.processChannel(this.chL, sample);
    }
    processStereo(inL, inR, out) {
        out.left = this.processChannel(this.chL, inL);
        out.right = this.processChannel(this.chR, inR);
    }
}
exports.MicrophoneDspComponent = MicrophoneDspComponent;
