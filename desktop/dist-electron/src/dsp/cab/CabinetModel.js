"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CabinetDspComponent = exports.CABINET_PRESETS = void 0;
const BiquadFilter_1 = require("../filters/BiquadFilter");
exports.CABINET_PRESETS = {
    'geloso-g257-plastic-chassis': {
        id: 'geloso-g257-plastic-chassis',
        name: 'Recinto Plástico Original G-257 (~5")',
        enclosureType: 'small-plastic-enclosure',
        dimensionsCm: { width: 24.5, height: 18.0, depth: 12.0 },
        internalVolumeLiters: 2.6,
        wallMaterial: 'Poliestireno / plástico rígido con ranuras acústicas',
        speakerFsShiftHz: 42, // Small 2.6 L box shifts ~155 Hz oval resonance up near ~197 Hz
        speakerQDelta: 0.45,
        efficiencyMult: 0.94,
        dipoleLowDipFreqHz: 115,
        dipoleLowDipGainDb: -3.2,
        boxMode1FreqHz: 520, // Small plastic chassis boxy nasal resonance
        boxMode1GainDb: 3.1,
        boxMode1Q: 1.75,
        boxMode2FreqHz: 1380,
        boxMode2GainDb: 1.8,
        boxMode2Q: 1.9,
        baffleTiltFreqHz: 2600,
        baffleTiltGainDb: -1.4,
        internalReflectionDelayMs: 0.72,
        internalReflectionMix: 0.14,
        evidenceBasis: 'Modelo propuesto de C.A.S.E. reconstruido sobre las dimensiones compactas del gabinete plástico del Geloso G-257 (aproximación calibrable).',
    },
    'case-1x8-open-back': {
        id: 'case-1x8-open-back',
        name: 'Gabinete Propuesto 1×8 Open-Back (Pine)',
        enclosureType: 'open-back',
        dimensionsCm: { width: 34.0, height: 32.0, depth: 19.5 },
        internalVolumeLiters: 14.0,
        wallMaterial: 'Pino macizo ligero 15 mm (espalda semiabierta ~45%)',
        speakerFsShiftHz: 8, // Open-back yields minimal air-spring stiffness increase over free-air fs
        speakerQDelta: -0.1,
        efficiencyMult: 1.0,
        dipoleLowDipFreqHz: 215, // Open baffle dipole rear-wave partial cancellation region
        dipoleLowDipGainDb: -2.1,
        boxMode1FreqHz: 410,
        boxMode1GainDb: 1.5,
        boxMode1Q: 1.35,
        boxMode2FreqHz: 940,
        boxMode2GainDb: -1.2,
        boxMode2Q: 1.45,
        baffleTiltFreqHz: 1850,
        baffleTiltGainDb: 0.8,
        internalReflectionDelayMs: 1.15,
        internalReflectionMix: 0.09,
        evidenceBasis: 'Configuración propuesta para C.A.S.E. (no especificación oficial de fabricante) dimensionada para Vas=10,3 L del Jensen P8R 4 Ω.',
    },
    'case-1x12-open-back': {
        id: 'case-1x12-open-back',
        name: 'Gabinete Propuesto 1×12 Open-Back',
        enclosureType: 'open-back',
        dimensionsCm: { width: 50.0, height: 44.0, depth: 24.5 },
        internalVolumeLiters: 38.0,
        wallMaterial: 'Multilaminado abedul/pino 18 mm (espalda abierta ~40%)',
        speakerFsShiftHz: 6, // Free-breathing 1x12 open-back stays close to 75 Hz fs
        speakerQDelta: -0.08,
        efficiencyMult: 1.02,
        dipoleLowDipFreqHz: 155, // Open-back rear dipole air cancellation notch
        dipoleLowDipGainDb: -2.3,
        boxMode1FreqHz: 285,
        boxMode1GainDb: 1.4,
        boxMode1Q: 1.25,
        boxMode2FreqHz: 780,
        boxMode2GainDb: -1.1,
        boxMode2Q: 1.3,
        baffleTiltFreqHz: 1500,
        baffleTiltGainDb: 0.7,
        internalReflectionDelayMs: 1.55,
        internalReflectionMix: 0.10,
        evidenceBasis: 'Configuración propuesta para C.A.S.E. (no especificación oficial de fabricante) coherente con un 12" Alnico (Celestion Blue 8 Ω, fs=75 Hz).',
    },
    'case-1x12-closed-back': {
        id: 'case-1x12-closed-back',
        name: 'Gabinete Propuesto 1×12 Closed-Back',
        enclosureType: 'closed-back',
        dimensionsCm: { width: 54.0, height: 46.0, depth: 27.5 },
        internalVolumeLiters: 42.0,
        wallMaterial: 'Multilaminado abedul 18 mm sellado con refuerzo interno',
        speakerFsShiftHz: 24, // Acoustic suspension air spring raises fc from 75 Hz -> ~99 Hz with tight punch
        speakerQDelta: 0.36, // Controlled sealed Qtc thump around ~100 Hz
        efficiencyMult: 1.04,
        dipoleLowDipFreqHz: 165,
        dipoleLowDipGainDb: 0.6, // No rear-wave dipole cancellation in closed-back!
        boxMode1FreqHz: 235,
        boxMode1GainDb: 1.9,
        boxMode1Q: 1.4,
        boxMode2FreqHz: 640,
        boxMode2GainDb: -1.6,
        boxMode2Q: 1.35,
        baffleTiltFreqHz: 1400,
        baffleTiltGainDb: 0.4,
        internalReflectionDelayMs: 1.72,
        internalReflectionMix: 0.13,
        evidenceBasis: 'Configuración propuesta para C.A.S.E. (no especificación oficial de fabricante) sellada de ~42 L coherente con Celestion G12M Greenback 8 Ω.',
    },
};
const CAB_RING_SIZE = 512;
const CAB_RING_MASK = CAB_RING_SIZE - 1;
function createCabinetChannelState(sampleRate) {
    return {
        dipoleFilter: new BiquadFilter_1.BiquadFilter(sampleRate),
        mode1Filter: new BiquadFilter_1.BiquadFilter(sampleRate),
        mode2Filter: new BiquadFilter_1.BiquadFilter(sampleRate),
        baffleTiltFilter: new BiquadFilter_1.BiquadFilter(sampleRate),
        reflectionBuf: new Float32Array(CAB_RING_SIZE),
        reflectionWriteIdx: 0,
        reflectionLp: 0,
    };
}
class CabinetDspComponent {
    sampleRate;
    spec;
    chL;
    chR;
    reflectionDelaySamples = 64;
    reflectionLpAlpha = 0.25;
    constructor(sampleRate, initialId = 'case-1x12-open-back') {
        this.sampleRate = Math.max(8000, sampleRate);
        this.spec = exports.CABINET_PRESETS[initialId];
        this.chL = createCabinetChannelState(this.sampleRate);
        this.chR = createCabinetChannelState(this.sampleRate);
        this.reflectionLpAlpha = 1.0 - Math.exp((-2 * Math.PI * 1900) / this.sampleRate);
        this.configure(initialId, true);
    }
    getSpec() {
        return this.spec;
    }
    configure(cabinetId, immediate = false) {
        const next = exports.CABINET_PRESETS[cabinetId];
        const changed = next.id !== this.spec.id;
        this.spec = next;
        this.reflectionDelaySamples = Math.max(4, Math.min(CAB_RING_SIZE - 4, Math.round((next.internalReflectionDelayMs * 0.001) * this.sampleRate)));
        const nyq = this.sampleRate * 0.45;
        const apply = (ch) => {
            const snap = immediate || changed;
            ch.dipoleFilter.setParameters('peaking', Math.min(nyq, next.dipoleLowDipFreqHz), 1.05, next.dipoleLowDipGainDb, snap);
            ch.mode1Filter.setParameters('peaking', Math.min(nyq, next.boxMode1FreqHz), next.boxMode1Q, next.boxMode1GainDb, snap);
            ch.mode2Filter.setParameters('peaking', Math.min(nyq, next.boxMode2FreqHz), next.boxMode2Q, next.boxMode2GainDb, snap);
            ch.baffleTiltFilter.setParameters('highshelf', Math.min(nyq, next.baffleTiltFreqHz), 0.70, next.baffleTiltGainDb, snap);
        };
        apply(this.chL);
        apply(this.chR);
    }
    reset() {
        const resetCh = (ch) => {
            ch.dipoleFilter.resetState();
            ch.mode1Filter.resetState();
            ch.mode2Filter.resetState();
            ch.baffleTiltFilter.resetState();
            ch.reflectionBuf.fill(0);
            ch.reflectionWriteIdx = 0;
            ch.reflectionLp = 0;
        };
        resetCh(this.chL);
        resetCh(this.chR);
    }
    processChannel(ch, xIn) {
        let y = ch.dipoleFilter.processSample(xIn);
        y = ch.mode1Filter.processSample(y);
        y = ch.mode2Filter.processSample(y);
        y = ch.baffleTiltFilter.processSample(y);
        // Subtle damped internal back-wall / baffle standing-wave acoustic reflection
        const w = ch.reflectionWriteIdx;
        ch.reflectionBuf[w] = y;
        const r = (w - this.reflectionDelaySamples) & CAB_RING_MASK;
        const reflRaw = ch.reflectionBuf[r];
        ch.reflectionWriteIdx = (w + 1) & CAB_RING_MASK;
        ch.reflectionLp += this.reflectionLpAlpha * (reflRaw - ch.reflectionLp);
        const mix = this.spec.internalReflectionMix;
        const sign = this.spec.enclosureType === 'open-back' ? -1.0 : 1.0;
        return y * (1.0 - mix * 0.35) + ch.reflectionLp * mix * sign;
    }
    processMono(sample) {
        return this.processChannel(this.chL, sample);
    }
    processStereo(inL, inR, out) {
        out.left = this.processChannel(this.chL, inL);
        out.right = this.processChannel(this.chR, inR);
    }
}
exports.CabinetDspComponent = CabinetDspComponent;
