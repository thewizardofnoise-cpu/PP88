"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ZvexWoollyMammothDsp = exports.DodFx69GrungeDsp = exports.MarshallShredMasterDsp = exports.ZvexFuzzFactoryDsp = exports.EhxRussianBigMuffDsp = exports.BossHm2Dsp = exports.BossDs2Dsp = exports.BossSd1Dsp = exports.ProCoRatDsp = void 0;
const AudioStandard_1 = require("../../audio/AudioStandard");
const BiquadFilter_1 = require("../filters/BiquadFilter");
const TascamPreamp_1 = require("../preamps/TascamPreamp");
function softClip(x, knee = 1.0) {
    const ax = Math.abs(x);
    if (ax < 1e-12)
        return 0;
    return Math.tanh(x * knee) / Math.tanh(knee);
}
function diodeAsymClip(x, posDrive, negDrive) {
    return x >= 0 ? Math.tanh(x * posDrive) : Math.tanh(x * negDrive);
}
class StereoDcBlocker {
    pole;
    x1L = 0;
    y1L = 0;
    x1R = 0;
    y1R = 0;
    constructor(sampleRate, cutoffHz = 8) {
        this.pole = Math.exp((-2 * Math.PI * cutoffHz) / Math.max(1000, sampleRate));
    }
    reset() {
        this.x1L = 0;
        this.y1L = 0;
        this.x1R = 0;
        this.y1R = 0;
    }
    processL(x) {
        const y = x - this.x1L + this.pole * this.y1L;
        this.x1L = x;
        this.y1L = y;
        return y;
    }
    processR(x) {
        const y = x - this.x1R + this.pole * this.y1R;
        this.x1R = x;
        this.y1R = y;
        return y;
    }
}
/**
 * 1. D.I.Y. PorCo Cat (ProCo RAT Multi-Mod)
 * Modelado de circuito:
 * - Selector de capacitor de entrada (10nF Tight / 22nF Stock / 100nF Fat)
 * - Doble red RC de ganancia (47Ω+2.2µF / 560Ω+4.7µF) con Ruetz Mod continuo (47Ω→1kΩ)
 * - Op-Amp LM308 (30pF / 100pF slew-rate limiter) u OP07 rápido con oversampling 4×
 * - Conmutador de 6 topologías de diodos (Si 1N914, Turbo LED, Ge 1N34A Dirty, MOSFET, Asimétrico y Lift)
 * - Filtro pasivo inverso (1.5kΩ + 100kΩ·x^2.2 con 3.3nF) + buffer JFET 2N5458 + bloqueo DC
 */
class ProCoRatDsp {
    sampleRate;
    hpPreL;
    hpPreR;
    fatBodyL;
    fatBodyR;
    ruetzShelfL;
    ruetzShelfR;
    postFilterL;
    postFilterR;
    dcBlocker;
    lastVersion = -1;
    lastCapMod = -1;
    lastOpAmp = -1;
    lastRuetz = -1;
    lastFilterTone = -1;
    currentVersion = 0;
    currentRuetz = 0;
    maxSlewPerSubSample = 0.04;
    dsAlpha;
    // 4x oversampling & slew state
    prevDriveInL = 0;
    prevDriveInR = 0;
    slewStateL = 0;
    slewStateR = 0;
    dsL1 = 0;
    dsL2 = 0;
    dsR1 = 0;
    dsR2 = 0;
    lastLevelDb = Number.NaN;
    cachedTrim = 1;
    constructor(sampleRate) {
        this.sampleRate = sampleRate;
        this.hpPreL = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.hpPreR = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.fatBodyL = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.fatBodyR = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.ruetzShelfL = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.ruetzShelfR = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.postFilterL = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.postFilterR = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.dcBlocker = new StereoDcBlocker(sampleRate, 15);
        // 2-pole anti-imaging LPF at 4x sample rate (~18 kHz @ 48kHz)
        const osRate = Math.max(4000, sampleRate) * 4;
        const lpCutoff = Math.min(18500, sampleRate * 0.42);
        const omega = (2 * Math.PI * lpCutoff) / osRate;
        this.dsAlpha = omega / (1 + omega);
        this.configure({
            version: 0,
            capMod: 1,
            opAmp: 0,
            ruetz: 0,
            filter: 0.38,
            immediate: true,
        }, true);
    }
    configure(filterOrConfig, immediateArg = false) {
        const cfg = typeof filterOrConfig === 'number'
            ? {
                version: this.lastVersion < 0 ? 0 : this.lastVersion,
                capMod: this.lastCapMod < 0 ? 1 : this.lastCapMod,
                opAmp: this.lastOpAmp < 0 ? 0 : this.lastOpAmp,
                ruetz: this.lastRuetz < 0 ? 0 : this.lastRuetz,
                filter: filterOrConfig,
                immediate: immediateArg,
            }
            : filterOrConfig;
        const immediate = Boolean(cfg.immediate ?? immediateArg);
        const version = Math.max(0, Math.min(5, Math.round(cfg.version)));
        const capMod = Math.max(0, Math.min(2, Math.round(cfg.capMod)));
        const opAmp = Math.max(0, Math.min(2, Math.round(cfg.opAmp)));
        const ruetz = Math.max(0, Math.min(1, cfg.ruetz));
        const fc = Math.max(0, Math.min(1, cfg.filter));
        this.currentVersion = version;
        this.lastVersion = version;
        this.currentRuetz = ruetz;
        // 1. Input coupling cap mod: 0=Tight (10nF), 1=Stock (22nF), 2=Fat (100nF)
        if (immediate || capMod !== this.lastCapMod) {
            this.lastCapMod = capMod;
            const hpHz = capMod === 0 ? 125 : capMod === 2 ? 32 : 68;
            this.hpPreL.setParameters('highpass', hpHz, 0.707, 0, immediate);
            this.hpPreR.setParameters('highpass', hpHz, 0.707, 0, immediate);
            if (capMod === 0) {
                this.fatBodyL.setParameters('peaking', 1450, 0.9, 1.8, immediate);
                this.fatBodyR.setParameters('peaking', 1450, 0.9, 1.8, immediate);
            }
            else if (capMod === 2) {
                this.fatBodyL.setParameters('peaking', 185, 0.78, 3.0, immediate);
                this.fatBodyR.setParameters('peaking', 185, 0.78, 3.0, immediate);
            }
            else {
                this.fatBodyL.setParameters('peaking', 900, 0.75, 0.4, immediate);
                this.fatBodyR.setParameters('peaking', 900, 0.75, 0.4, immediate);
            }
        }
        // 2. Op-Amp compensation & slew-rate profile at 4x oversampled rate
        if (immediate || opAmp !== this.lastOpAmp) {
            this.lastOpAmp = opAmp;
            const osRate = Math.max(4000, this.sampleRate) * 4;
            // Slew rate calibrated to real LM308 (~0.3 V/us relative to 0.65V Si diode Vf):
            // 0 = LM308 + 30pF (~110k/s), 1 = LM308 + 100pF Cream (~48k/s), 2 = OP07 Fast (~450k/s)
            const slewPerSec = opAmp === 1 ? 48000 : opAmp === 2 ? 450000 : 110000;
            this.maxSlewPerSubSample = slewPerSec / osRate;
        }
        // 3. Ruetz Mod (47Ω -> 1kΩ feedback leg): flattens high-mid RAT bark & opens low-mids
        if (immediate || Math.abs(ruetz - this.lastRuetz) >= 0.005) {
            this.lastRuetz = ruetz;
            // Stock (ruetz=0): +10.5 dB upper-mid shelf around 1250 Hz (47Ω + 2.2µF network)
            // Full Ruetz (ruetz=1): drops to +1.2 dB around 650 Hz (560Ω + 4.7µF dominance)
            const shelfFreq = 1250 - ruetz * 600;
            const shelfGainDb = 10.5 - ruetz * 9.3;
            this.ruetzShelfL.setParameters('highshelf', shelfFreq, 0.72, shelfGainDb, immediate);
            this.ruetzShelfR.setParameters('highshelf', shelfFreq, 0.72, shelfGainDb, immediate);
        }
        // 4. Reverse-acting passive Filter: fc = 1 / (2π * (1.5k + 100k*fc^2.2) * 3.3nF)
        if (immediate || Math.abs(fc - this.lastFilterTone) >= 0.004) {
            this.lastFilterTone = fc;
            const resistanceOhm = 1500 + 100000 * Math.pow(fc, 2.2);
            const rawCutoff = 1 / (2 * Math.PI * resistanceOhm * 3.3e-9);
            const cutoffHz = Math.max(475, Math.min(13500, rawCutoff));
            this.postFilterL.setParameters('lowpass', cutoffHz, 0.68, 0, immediate);
            this.postFilterR.setParameters('lowpass', cutoffHz, 0.68, 0, immediate);
        }
    }
    reset() {
        this.hpPreL.resetState();
        this.hpPreR.resetState();
        this.fatBodyL.resetState();
        this.fatBodyR.resetState();
        this.ruetzShelfL.resetState();
        this.ruetzShelfR.resetState();
        this.postFilterL.resetState();
        this.postFilterR.resetState();
        this.dcBlocker.reset();
        this.prevDriveInL = 0;
        this.prevDriveInR = 0;
        this.slewStateL = 0;
        this.slewStateR = 0;
        this.dsL1 = 0;
        this.dsL2 = 0;
        this.dsR1 = 0;
        this.dsR2 = 0;
    }
    clipDiodeStage(x, version) {
        // Op-amp rail limit (~±4.6 normalized) before/around passive diode clipping
        const rail = 4.6 * Math.tanh(x / 4.6);
        switch (version) {
            case 0: {
                // Si 1N914 (RAT 79): Vf ~0.65V symmetrical crisp hard wall + slight knee
                const thresh = 0.66;
                const clamped = Math.max(-thresh, Math.min(thresh, rail));
                const clipped = 0.72 * (thresh * Math.tanh(rail / thresh)) + 0.28 * clamped;
                return clipped * 1.18;
            }
            case 1: {
                // Red LEDs (Turbo RAT): Vf ~1.75V high headroom, punchy, louder output
                const thresh = 1.65;
                const clamped = Math.max(-thresh, Math.min(thresh, rail));
                const clipped = 0.76 * (thresh * Math.tanh(rail / thresh)) + 0.24 * clamped;
                return clipped * 0.72;
            }
            case 2: {
                // Germanium 1N34A (You Dirty RAT): Vf ~0.30V early soft fuzzy compression
                const thresh = 0.36;
                const clipped = thresh * Math.tanh((rail * 1.25) / thresh);
                return clipped * 1.48;
            }
            case 3: {
                // MOSFET 2N7000 (Fat RAT / Boutique): Vf ~1.15V quadratic amp-like knee
                const thresh = 1.15;
                const u = rail / thresh;
                const clipped = thresh * (u / (1 + Math.abs(u) * 0.85 + 0.15 * u * u));
                return clipped * 0.96;
            }
            case 4: {
                // Asymmetric DIY (Si 1N914 + Red LED): strong 2nd harmonic even-order saturation
                const posThresh = 0.62;
                const negThresh = 1.48;
                const clipped = rail >= 0
                    ? posThresh * Math.tanh((rail * 1.15) / posThresh)
                    : negThresh * Math.tanh((rail * 0.92) / negThresh);
                return clipped * 0.96;
            }
            case 5:
            default: {
                // Diode Lift: diodes disconnected, pure LM308/OP07 rail clipping + open dynamics
                const openRail = 3.2 * Math.tanh(rail / 3.2);
                return openRail * 0.56;
            }
        }
    }
    processChannelSample(sample, isLeft, dist, trim) {
        const hpPre = isLeft ? this.hpPreL : this.hpPreR;
        const fatBody = isLeft ? this.fatBodyL : this.fatBodyR;
        const ruetzShelf = isLeft ? this.ruetzShelfL : this.ruetzShelfR;
        const postFilter = isLeft ? this.postFilterL : this.postFilterR;
        const ref = TascamPreamp_1.NOMINAL_0VU_INTERNAL * 1.4;
        const pre = ruetzShelf.processSample(fatBody.processSample(hpPre.processSample(sample)));
        // Distortion pot + Ruetz attenuation factor
        const gain = (1.5 + dist * 32.0) * (1 - 0.54 * this.currentRuetz);
        const targetDrive = (pre / ref) * gain;
        const prevIn = isLeft ? this.prevDriveInL : this.prevDriveInR;
        let slew = isLeft ? this.slewStateL : this.slewStateR;
        let ds1 = isLeft ? this.dsL1 : this.dsR1;
        let ds2 = isLeft ? this.dsL2 : this.dsR2;
        const maxSlew = this.maxSlewPerSubSample;
        const alpha = this.dsAlpha;
        const version = this.currentVersion;
        // 4x oversampled slew-rate limiter + diode clipper + anti-imaging filter
        for (let k = 1; k <= 4; k++) {
            const interp = prevIn + (targetDrive - prevIn) * (k * 0.25);
            const delta = interp - slew;
            if (delta > maxSlew) {
                slew += maxSlew;
            }
            else if (delta < -maxSlew) {
                slew -= maxSlew;
            }
            else {
                slew = interp;
            }
            const shaped = this.clipDiodeStage(slew, version);
            ds1 += (shaped - ds1) * alpha;
            ds2 += (ds1 - ds2) * alpha;
        }
        if (isLeft) {
            this.prevDriveInL = targetDrive;
            this.slewStateL = slew;
            this.dsL1 = ds1;
            this.dsL2 = ds2;
        }
        else {
            this.prevDriveInR = targetDrive;
            this.slewStateR = slew;
            this.dsR1 = ds1;
            this.dsR2 = ds2;
        }
        // 2N5458 JFET source-follower subtle warmth + passive reverse filter + DC block
        const jfetWarm = ds2 + 0.035 * Math.tanh(ds2) * Math.abs(ds2);
        const filtered = postFilter.processSample(jfetWarm * ref * 0.88);
        const out = (isLeft ? this.dcBlocker.processL(filtered) : this.dcBlocker.processR(filtered)) * trim;
        return Number.isFinite(out) ? out : 0;
    }
    getTrim(levelDb) {
        if (levelDb !== this.lastLevelDb) {
            this.lastLevelDb = levelDb;
            this.cachedTrim = Math.pow(10, levelDb / 20);
        }
        return this.cachedTrim;
    }
    processMono(sample, dist, levelDb) {
        const trim = this.getTrim(levelDb);
        return this.processChannelSample(sample, true, dist, trim);
    }
    process(inL, inR, dist, levelDb, out) {
        const trim = this.getTrim(levelDb);
        out.left = this.processChannelSample(inL, true, dist, trim);
        out.right = this.processChannelSample(inR, false, dist, trim);
    }
}
exports.ProCoRatDsp = ProCoRatDsp;
/**
 * 2. BOSS SD-1 (1981) — Asymmetric diode overdrive with focused midrange.
 */
class BossSd1Dsp {
    preHpL;
    preHpR;
    midL;
    midR;
    toneL;
    toneR;
    dcBlocker;
    lastTone = -1;
    lastLevelDb = Number.NaN;
    cachedTrim = 1;
    constructor(sampleRate) {
        this.preHpL = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.preHpR = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.midL = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.midR = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.toneL = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.toneR = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.dcBlocker = new StereoDcBlocker(sampleRate);
        this.preHpL.setParameters('highpass', 110, 0.707, 0, true);
        this.preHpR.setParameters('highpass', 110, 0.707, 0, true);
        this.midL.setParameters('peaking', 780, 0.95, 5.5, true);
        this.midR.setParameters('peaking', 780, 0.95, 5.5, true);
        this.configure(0.55, true);
    }
    configure(tone, immediate = false) {
        const t = Math.max(0, Math.min(1, tone));
        if (!immediate && Math.abs(t - this.lastTone) < 0.005)
            return;
        this.lastTone = t;
        const hz = 1200 + t * 5600;
        this.toneL.setParameters('lowpass', hz, 0.707, 0, immediate);
        this.toneR.setParameters('lowpass', hz, 0.707, 0, immediate);
    }
    reset() {
        this.preHpL.resetState();
        this.preHpR.resetState();
        this.midL.resetState();
        this.midR.resetState();
        this.toneL.resetState();
        this.toneR.resetState();
        this.dcBlocker.reset();
    }
    shapeSample(s, isLeft, preHp, mid, tone, drive, trim) {
        const ref = TascamPreamp_1.NOMINAL_0VU_INTERNAL * 1.6;
        const pre = mid.processSample(preHp.processSample(s));
        const x = (pre / ref) * (1.3 + drive * 12.0);
        // Asymmetric 2:1 diode clipping + slight clean blend inside SD-1 feedback loop
        const asym = diodeAsymClip(x + 0.06, 1.35, 0.85) - 0.08082391589742388;
        const mixed = asym * 0.8 + Math.tanh(x * 0.3) * 0.2;
        const shaped = tone.processSample(mixed * ref) * trim;
        return isLeft ? this.dcBlocker.processL(shaped) : this.dcBlocker.processR(shaped);
    }
    getTrim(levelDb) {
        if (levelDb !== this.lastLevelDb) {
            this.lastLevelDb = levelDb;
            this.cachedTrim = Math.pow(10, levelDb / 20);
        }
        return this.cachedTrim;
    }
    processMono(sample, drive, levelDb) {
        return this.shapeSample(sample, true, this.preHpL, this.midL, this.toneL, drive, this.getTrim(levelDb));
    }
    process(inL, inR, drive, levelDb, out) {
        const trim = this.getTrim(levelDb);
        out.left = this.shapeSample(inL, true, this.preHpL, this.midL, this.toneL, drive, trim);
        out.right = this.shapeSample(inR, false, this.preHpR, this.midR, this.toneR, drive, trim);
    }
}
exports.BossSd1Dsp = BossSd1Dsp;
/**
 * 3. BOSS DS-2 Turbo Distortion (1987) — Turbo I (classic) & Turbo II (fierce mid boost).
 */
class BossDs2Dsp {
    turboMidL;
    turboMidR;
    toneL;
    toneR;
    lastMode = -1;
    lastTone = -1;
    lastLevelDb = Number.NaN;
    cachedTrim = 1;
    constructor(sampleRate) {
        this.turboMidL = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.turboMidR = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.toneL = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.toneR = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.configure(0, 0.55, true);
    }
    configure(turboMode, tone, immediate = false) {
        const mode = turboMode >= 0.5 ? 1 : 0;
        const t = Math.max(0, Math.min(1, tone));
        if (!immediate && mode === this.lastMode && Math.abs(t - this.lastTone) < 0.005)
            return;
        this.lastMode = mode;
        this.lastTone = t;
        const midGain = mode === 1 ? 8.5 : 1.5;
        const midFreq = mode === 1 ? 880 : 1200;
        this.turboMidL.setParameters('peaking', midFreq, mode === 1 ? 1.3 : 0.8, midGain, immediate);
        this.turboMidR.setParameters('peaking', midFreq, mode === 1 ? 1.3 : 0.8, midGain, immediate);
        this.toneL.setParameters('lowpass', 1300 + t * 5900, 0.75, 0, immediate);
        this.toneR.setParameters('lowpass', 1300 + t * 5900, 0.75, 0, immediate);
    }
    reset() {
        this.turboMidL.resetState();
        this.turboMidR.resetState();
        this.toneL.resetState();
        this.toneR.resetState();
    }
    shapeSample(s, mid, tone, dist, mode, trim) {
        const ref = TascamPreamp_1.NOMINAL_0VU_INTERNAL * 1.4;
        const pre = mid.processSample(s);
        const gain = (mode >= 0.5 ? 2.4 : 1.8) + dist * 24.0;
        const x = (pre / ref) * gain;
        const clipped = softClip(x, 1.8) * 0.7 + Math.tanh(x * 1.6) * 0.3;
        return tone.processSample(clipped * ref * 0.85) * trim;
    }
    getTrim(levelDb) {
        if (levelDb !== this.lastLevelDb) {
            this.lastLevelDb = levelDb;
            this.cachedTrim = Math.pow(10, levelDb / 20);
        }
        return this.cachedTrim;
    }
    processMono(sample, turboMode, dist, levelDb) {
        return this.shapeSample(sample, this.turboMidL, this.toneL, dist, turboMode, this.getTrim(levelDb));
    }
    process(inL, inR, turboMode, dist, levelDb, out) {
        const trim = this.getTrim(levelDb);
        out.left = this.shapeSample(inL, this.turboMidL, this.toneL, dist, turboMode, trim);
        out.right = this.shapeSample(inR, this.turboMidR, this.toneR, dist, turboMode, trim);
    }
}
exports.BossDs2Dsp = BossDs2Dsp;
/**
 * 4. BOSS HM-2 Heavy Metal (1983) — Extreme clipping + signature Low/High Chainsaw EQ.
 */
class BossHm2Dsp {
    lowEqL;
    lowEqR;
    midSawL;
    midSawR;
    highEqL;
    highEqR;
    dcBlocker;
    static TANH_004 = Math.tanh(0.04);
    lastLow = -1;
    lastHigh = -1;
    lastLevelDb = Number.NaN;
    cachedTrim = 1;
    constructor(sampleRate) {
        this.lowEqL = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.lowEqR = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.midSawL = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.midSawR = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.highEqL = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.highEqR = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.dcBlocker = new StereoDcBlocker(sampleRate);
        this.configure(0.85, 0.85, true);
    }
    configure(lowEq, highEq, immediate = false) {
        const l = Math.max(0, Math.min(1, lowEq));
        const h = Math.max(0, Math.min(1, highEq));
        if (!immediate && Math.abs(l - this.lastLow) < 0.005 && Math.abs(h - this.lastHigh) < 0.005)
            return;
        this.lastLow = l;
        this.lastHigh = h;
        const lowDb = -8 + l * 22; // -8 to +14 dB @ 92 Hz
        const sawDb = -4 + h * 18; // iconic 1.15 kHz HM-2 grind
        const highDb = -8 + h * 20; // high edge @ 3.1 kHz
        this.lowEqL.setParameters('peaking', 92, 0.9, lowDb, immediate);
        this.lowEqR.setParameters('peaking', 92, 0.9, lowDb, immediate);
        this.midSawL.setParameters('peaking', 1150, 1.4, sawDb, immediate);
        this.midSawR.setParameters('peaking', 1150, 1.4, sawDb, immediate);
        this.highEqL.setParameters('peaking', 3100, 1.1, highDb, immediate);
        this.highEqR.setParameters('peaking', 3100, 1.1, highDb, immediate);
    }
    reset() {
        this.lowEqL.resetState();
        this.lowEqR.resetState();
        this.midSawL.resetState();
        this.midSawR.resetState();
        this.highEqL.resetState();
        this.highEqR.resetState();
        this.dcBlocker.reset();
    }
    shapeSample(s, isLeft, lowF, sawF, highF, dist, trim) {
        const ref = TascamPreamp_1.NOMINAL_0VU_INTERNAL * 1.3;
        const x = (s / ref) * (3.0 + dist * 34.0);
        // Double cascaded hard op-amp clip
        const st1 = Math.tanh(x);
        const st2 = Math.tanh(st1 * 2.4 + 0.04) - BossHm2Dsp.TANH_004;
        const eq = highF.processSample(sawF.processSample(lowF.processSample(st2 * ref * 0.65)));
        const limited = Math.tanh(eq / (ref * 2.4)) * (ref * 2.4) * trim;
        return isLeft ? this.dcBlocker.processL(limited) : this.dcBlocker.processR(limited);
    }
    getTrim(levelDb) {
        if (levelDb !== this.lastLevelDb) {
            this.lastLevelDb = levelDb;
            this.cachedTrim = Math.pow(10, levelDb / 20);
        }
        return this.cachedTrim;
    }
    processMono(sample, dist, levelDb) {
        return this.shapeSample(sample, true, this.lowEqL, this.midSawL, this.highEqL, dist, this.getTrim(levelDb));
    }
    process(inL, inR, dist, levelDb, out) {
        const trim = this.getTrim(levelDb);
        out.left = this.shapeSample(inL, true, this.lowEqL, this.midSawL, this.highEqL, dist, trim);
        out.right = this.shapeSample(inR, false, this.lowEqR, this.midSawR, this.highEqR, dist, trim);
    }
}
exports.BossHm2Dsp = BossHm2Dsp;
/**
 * 5. EHX Russian Big Muff (1990) — Dense green-Russian fuzz, abundant bass, long sustain, scoop Tone.
 */
class EhxRussianBigMuffDsp {
    lowBoostL;
    lowBoostR;
    toneLpL;
    toneLpR;
    toneHpL;
    toneHpR;
    lastLevelDb = Number.NaN;
    cachedTrim = 1;
    constructor(sampleRate) {
        this.lowBoostL = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.lowBoostR = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.toneLpL = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.toneLpR = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.toneHpL = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.toneHpR = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.lowBoostL.setParameters('lowshelf', 140, 0.707, 4.5, true);
        this.lowBoostR.setParameters('lowshelf', 140, 0.707, 4.5, true);
        this.toneLpL.setParameters('lowpass', 480, 0.65, 0, true);
        this.toneLpR.setParameters('lowpass', 480, 0.65, 0, true);
        this.toneHpL.setParameters('highpass', 1250, 0.65, 0, true);
        this.toneHpR.setParameters('highpass', 1250, 0.65, 0, true);
    }
    reset() {
        this.lowBoostL.resetState();
        this.lowBoostR.resetState();
        this.toneLpL.resetState();
        this.toneLpR.resetState();
        this.toneHpL.resetState();
        this.toneHpR.resetState();
    }
    shapeSample(s, lowB, lp, hp, sustain, tone, trim) {
        const ref = TascamPreamp_1.NOMINAL_0VU_INTERNAL * 1.4;
        const bassHeavy = lowB.processSample(s);
        const x1 = (bassHeavy / ref) * (2.5 + sustain * 32.0);
        // Two cascaded Muff clipping gain stages
        const stage1 = Math.tanh(x1);
        const stage2 = Math.tanh(stage1 * (2.6 + sustain * 3.5));
        const lpSig = lp.processSample(stage2);
        const hpSig = hp.processSample(stage2);
        // Passive Muff tone stack crossfade (creates natural midrange scoop at 0.5)
        const t = Math.max(0, Math.min(1, tone));
        const voiced = lpSig * (1 - t) * 1.25 + hpSig * t * 1.15;
        return voiced * ref * 0.9 * trim;
    }
    getTrim(levelDb) {
        if (levelDb !== this.lastLevelDb) {
            this.lastLevelDb = levelDb;
            this.cachedTrim = Math.pow(10, levelDb / 20);
        }
        return this.cachedTrim;
    }
    processMono(sample, sustain, tone, levelDb) {
        return this.shapeSample(sample, this.lowBoostL, this.toneLpL, this.toneHpL, sustain, tone, this.getTrim(levelDb));
    }
    process(inL, inR, sustain, tone, levelDb, out) {
        const trim = this.getTrim(levelDb);
        out.left = this.shapeSample(inL, this.lowBoostL, this.toneLpL, this.toneHpL, sustain, tone, trim);
        out.right = this.shapeSample(inR, this.lowBoostR, this.toneLpR, this.toneHpR, sustain, tone, trim);
    }
}
exports.EhxRussianBigMuffDsp = EhxRussianBigMuffDsp;
/**
 * 6. Z.Vex Fuzz Factory (1995) — Experimental oscillating, gated & feedback fuzz.
 */
class ZvexFuzzFactoryDsp {
    sampleRate;
    oscPhase = 0;
    fbStateL = 0;
    fbStateR = 0;
    envL = 0;
    envR = 0;
    postToneL;
    postToneR;
    dcBlocker;
    envAlpha;
    lastLevelDb = Number.NaN;
    cachedTrim = 1;
    constructor(sampleRate) {
        this.sampleRate = sampleRate;
        this.envAlpha = (0, AudioStandard_1.scaleExpAlphaFrom48k)(0.015, sampleRate);
        this.postToneL = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.postToneR = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.dcBlocker = new StereoDcBlocker(sampleRate);
        this.postToneL.setParameters('lowpass', 4600, 0.75, 0, true);
        this.postToneR.setParameters('lowpass', 4600, 0.75, 0, true);
    }
    reset() {
        this.oscPhase = 0;
        this.fbStateL = 0;
        this.fbStateR = 0;
        this.envL = 0;
        this.envR = 0;
        this.postToneL.resetState();
        this.postToneR.resetState();
        this.dcBlocker.reset();
    }
    processChannel(s, isLeft, gate, comp, drive, stab, trim) {
        const ref = TascamPreamp_1.NOMINAL_0VU_INTERNAL * 1.4;
        const absIn = Math.abs(s) / ref;
        const env = isLeft
            ? (this.envL += (absIn - this.envL) * this.envAlpha)
            : (this.envR += (absIn - this.envR) * this.envAlpha);
        // Starved voltage instability: when stab < 0.75, controllable oscillation/pitch sag appears
        const instability = Math.max(0, 0.78 - stab) / 0.78;
        if (isLeft) {
            const oscHz = 180 + stab * 950 + env * 420;
            this.oscPhase += (2 * Math.PI * oscHz) / this.sampleRate;
            if (this.oscPhase > 2 * Math.PI)
                this.oscPhase -= 2 * Math.PI;
        }
        const gateThresh = gate * 0.45;
        const gateFactor = gate > 0.05 ? Math.max(0, Math.min(1, (env - gateThresh * 0.5) / Math.max(0.04, gateThresh * 0.6))) : 1;
        const fb = isLeft ? this.fbStateL : this.fbStateR;
        const sag = 1.0 - comp * 0.55 * Math.min(1, env);
        const oscInject = instability * 0.22 * Math.sin(this.oscPhase) * (1 - Math.min(0.85, env * 0.9));
        const gain = 2.0 + drive * 36.0;
        const x = ((s / ref) * sag + fb * (0.35 * instability + 0.12) + oscInject) * gain;
        const fuzzed = diodeAsymClip(x + comp * 0.25, 1.4, 0.9) - diodeAsymClip(comp * 0.25, 1.4, 0.9);
        const gated = fuzzed * (gate > 0.05 ? gateFactor : 1);
        if (isLeft) {
            this.fbStateL = gated * 0.45;
            return this.dcBlocker.processL(this.postToneL.processSample(gated * ref * 0.85) * trim);
        }
        else {
            this.fbStateR = gated * 0.45;
            return this.dcBlocker.processR(this.postToneR.processSample(gated * ref * 0.85) * trim);
        }
    }
    getTrim(levelDb) {
        if (levelDb !== this.lastLevelDb) {
            this.lastLevelDb = levelDb;
            this.cachedTrim = Math.pow(10, levelDb / 20);
        }
        return this.cachedTrim;
    }
    processMono(sample, gate, comp, drive, stab, levelDb) {
        return this.processChannel(sample, true, gate, comp, drive, stab, this.getTrim(levelDb));
    }
    process(inL, inR, gate, comp, drive, stab, levelDb, out) {
        const trim = this.getTrim(levelDb);
        out.left = this.processChannel(inL, true, gate, comp, drive, stab, trim);
        out.right = this.processChannel(inR, false, gate, comp, drive, stab, trim);
    }
}
exports.ZvexFuzzFactoryDsp = ZvexFuzzFactoryDsp;
/**
 * 7. Marshall ShredMaster (1991) — High-gain British distortion with Bass, Contour, Treble.
 */
class MarshallShredMasterDsp {
    bassL;
    bassR;
    contourL;
    contourR;
    trebleL;
    trebleR;
    dcBlocker;
    static TANH_005 = Math.tanh(0.05);
    lastBass = -1;
    lastContour = -1;
    lastTreble = -1;
    lastLevelDb = Number.NaN;
    cachedTrim = 1;
    constructor(sampleRate) {
        this.bassL = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.bassR = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.contourL = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.contourR = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.trebleL = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.trebleR = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.dcBlocker = new StereoDcBlocker(sampleRate);
        this.configure(0.6, 0.5, 0.6, true);
    }
    configure(bass, contour, treble, immediate = false) {
        const b = Math.max(0, Math.min(1, bass));
        const c = Math.max(0, Math.min(1, contour));
        const t = Math.max(0, Math.min(1, treble));
        if (!immediate &&
            Math.abs(b - this.lastBass) < 0.005 &&
            Math.abs(c - this.lastContour) < 0.005 &&
            Math.abs(t - this.lastTreble) < 0.005) {
            return;
        }
        this.lastBass = b;
        this.lastContour = c;
        this.lastTreble = t;
        this.bassL.setParameters('lowshelf', 140, 0.707, -6 + b * 14, immediate);
        this.bassR.setParameters('lowshelf', 140, 0.707, -6 + b * 14, immediate);
        // Contour sweeps midrange scoop vs punch
        const contourFreq = 350 + c * 1150;
        const contourGain = 4.5 - c * 14.5;
        this.contourL.setParameters('peaking', contourFreq, 1.1, contourGain, immediate);
        this.contourR.setParameters('peaking', contourFreq, 1.1, contourGain, immediate);
        this.trebleL.setParameters('highshelf', 2800, 0.707, -6 + t * 13, immediate);
        this.trebleR.setParameters('highshelf', 2800, 0.707, -6 + t * 13, immediate);
    }
    reset() {
        this.bassL.resetState();
        this.bassR.resetState();
        this.contourL.resetState();
        this.contourR.resetState();
        this.trebleL.resetState();
        this.trebleR.resetState();
        this.dcBlocker.reset();
    }
    shapeSample(s, isLeft, bassF, contF, trebF, gainCtrl, trim) {
        const ref = TascamPreamp_1.NOMINAL_0VU_INTERNAL * 1.4;
        const x = (s / ref) * (2.0 + gainCtrl * 28.0);
        const st1 = Math.tanh(x * 0.85);
        const st2 = Math.tanh(st1 * 2.2 + 0.05) - MarshallShredMasterDsp.TANH_005;
        const shaped = trebF.processSample(contF.processSample(bassF.processSample(st2 * ref * 0.85))) * trim;
        return isLeft ? this.dcBlocker.processL(shaped) : this.dcBlocker.processR(shaped);
    }
    getTrim(levelDb) {
        if (levelDb !== this.lastLevelDb) {
            this.lastLevelDb = levelDb;
            this.cachedTrim = Math.pow(10, levelDb / 20);
        }
        return this.cachedTrim;
    }
    processMono(sample, gain, levelDb) {
        return this.shapeSample(sample, true, this.bassL, this.contourL, this.trebleL, gain, this.getTrim(levelDb));
    }
    process(inL, inR, gain, levelDb, out) {
        const trim = this.getTrim(levelDb);
        out.left = this.shapeSample(inL, true, this.bassL, this.contourL, this.trebleL, gain, trim);
        out.right = this.shapeSample(inR, false, this.bassR, this.contourR, this.trebleR, gain, trim);
    }
}
exports.MarshallShredMasterDsp = MarshallShredMasterDsp;
/**
 * 8. DOD FX69 Grunge (1993) — Compressed, hyper-saturated distortion with Butt & Face EQ.
 */
class DodFx69GrungeDsp {
    buttL;
    buttR;
    faceL;
    faceR;
    compEnvL = 0;
    compEnvR = 0;
    envAlpha;
    lastButt = -1;
    lastFace = -1;
    lastLevelDb = Number.NaN;
    cachedTrim = 1;
    constructor(sampleRate) {
        this.envAlpha = (0, AudioStandard_1.scaleExpAlphaFrom48k)(0.02, sampleRate);
        this.buttL = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.buttR = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.faceL = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.faceR = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.configure(0.65, 0.7, true);
    }
    configure(butt, face, immediate = false) {
        const b = Math.max(0, Math.min(1, butt));
        const f = Math.max(0, Math.min(1, face));
        if (!immediate && Math.abs(b - this.lastButt) < 0.005 && Math.abs(f - this.lastFace) < 0.005)
            return;
        this.lastButt = b;
        this.lastFace = f;
        this.buttL.setParameters('lowshelf', 120, 0.707, -6 + b * 15, immediate);
        this.buttR.setParameters('lowshelf', 120, 0.707, -6 + b * 15, immediate);
        this.faceL.setParameters('peaking', 2600, 1.1, -6 + f * 15, immediate);
        this.faceR.setParameters('peaking', 2600, 1.1, -6 + f * 15, immediate);
    }
    reset() {
        this.buttL.resetState();
        this.buttR.resetState();
        this.faceL.resetState();
        this.faceR.resetState();
        this.compEnvL = 0;
        this.compEnvR = 0;
    }
    shapeSample(s, isLeft, grunge, trim) {
        const ref = TascamPreamp_1.NOMINAL_0VU_INTERNAL * 1.3;
        const ax = Math.abs(s) / ref;
        const env = isLeft
            ? (this.compEnvL += (ax - this.compEnvL) * this.envAlpha)
            : (this.compEnvR += (ax - this.compEnvR) * this.envAlpha);
        // Strong pre-compression + harsh dual stage distortion
        const compGain = 1.0 / (0.25 + env * 1.6);
        const x = (s / ref) * compGain * (3.5 + grunge * 30.0);
        const harsh = Math.tanh(x) * 0.55 + Math.max(-0.85, Math.min(0.85, x * 0.5)) * 0.45;
        const eq = isLeft
            ? this.faceL.processSample(this.buttL.processSample(harsh * ref * 0.75))
            : this.faceR.processSample(this.buttR.processSample(harsh * ref * 0.75));
        return eq * trim;
    }
    getTrim(levelDb) {
        if (levelDb !== this.lastLevelDb) {
            this.lastLevelDb = levelDb;
            this.cachedTrim = Math.pow(10, levelDb / 20);
        }
        return this.cachedTrim;
    }
    processMono(sample, grunge, levelDb) {
        return this.shapeSample(sample, true, grunge, this.getTrim(levelDb));
    }
    process(inL, inR, grunge, levelDb, out) {
        const trim = this.getTrim(levelDb);
        out.left = this.shapeSample(inL, true, grunge, trim);
        out.right = this.shapeSample(inR, false, grunge, trim);
    }
}
exports.DodFx69GrungeDsp = DodFx69GrungeDsp;
/**
 * 9. Z.Vex Woolly Mammoth — Sub-heavy bass fuzz with Pinch (PWM/gate) & Wool EQ.
 */
class ZvexWoollyMammothDsp {
    subKeepL;
    subKeepR;
    eqFilterL;
    eqFilterR;
    dcBlocker;
    envL = 0;
    envR = 0;
    envAlpha;
    lastEq = -1;
    lastLevelDb = Number.NaN;
    cachedTrim = 1;
    constructor(sampleRate) {
        this.envAlpha = (0, AudioStandard_1.scaleExpAlphaFrom48k)(0.012, sampleRate);
        this.subKeepL = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.subKeepR = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.eqFilterL = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.eqFilterR = new BiquadFilter_1.BiquadFilter(sampleRate);
        this.dcBlocker = new StereoDcBlocker(sampleRate);
        this.subKeepL.setParameters('lowshelf', 110, 0.707, 6.5, true);
        this.subKeepR.setParameters('lowshelf', 110, 0.707, 6.5, true);
        this.configure(0.55, true);
    }
    configure(eqControl, immediate = false) {
        const eq = Math.max(0, Math.min(1, eqControl));
        if (!immediate && Math.abs(eq - this.lastEq) < 0.005)
            return;
        this.lastEq = eq;
        const hz = 420 + eq * 4200;
        this.eqFilterL.setParameters('lowpass', hz, 0.8, 0, immediate);
        this.eqFilterR.setParameters('lowpass', hz, 0.8, 0, immediate);
    }
    reset() {
        this.subKeepL.resetState();
        this.subKeepR.resetState();
        this.eqFilterL.resetState();
        this.eqFilterR.resetState();
        this.dcBlocker.reset();
        this.envL = 0;
        this.envR = 0;
    }
    shapeSample(s, isLeft, pinch, wool, trim) {
        const ref = TascamPreamp_1.NOMINAL_0VU_INTERNAL * 1.4;
        const sub = isLeft ? this.subKeepL.processSample(s) : this.subKeepR.processSample(s);
        const absIn = Math.abs(sub) / ref;
        const env = isLeft
            ? (this.envL += (absIn - this.envL) * this.envAlpha)
            : (this.envR += (absIn - this.envR) * this.envAlpha);
        // Pinch adds pulse-width duty asymmetry + gated snap
        const gateScale = pinch > 0.15 ? Math.max(0, Math.min(1, (env - pinch * 0.06) / Math.max(0.03, pinch * 0.1))) : 1;
        const bias = pinch * 0.85;
        const x = (sub / ref) * (4.0 + wool * 38.0);
        const fuzzed = (Math.tanh(x + bias) - Math.tanh(bias)) * gateScale;
        const outSig = isLeft
            ? this.dcBlocker.processL(this.eqFilterL.processSample(fuzzed * ref * 0.9) * trim)
            : this.dcBlocker.processR(this.eqFilterR.processSample(fuzzed * ref * 0.9) * trim);
        return outSig;
    }
    getTrim(levelDb) {
        if (levelDb !== this.lastLevelDb) {
            this.lastLevelDb = levelDb;
            this.cachedTrim = Math.pow(10, levelDb / 20);
        }
        return this.cachedTrim;
    }
    processMono(sample, pinch, wool, levelDb) {
        return this.shapeSample(sample, true, pinch, wool, this.getTrim(levelDb));
    }
    process(inL, inR, pinch, wool, levelDb, out) {
        const trim = this.getTrim(levelDb);
        out.left = this.shapeSample(inL, true, pinch, wool, trim);
        out.right = this.shapeSample(inR, false, pinch, wool, trim);
    }
}
exports.ZvexWoollyMammothDsp = ZvexWoollyMammothDsp;
