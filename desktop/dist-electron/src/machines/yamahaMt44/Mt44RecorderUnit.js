"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Mt44RecorderUnit = exports.Mt44FastLedMeter = void 0;
exports.computeMt44RecLevelGain = computeMt44RecLevelGain;
const AudioStandard_1 = require("../../audio/AudioStandard");
const Cassette_1 = require("../../cassette/Cassette");
const YamahaMt44HeadStage_1 = require("../../dsp/heads/YamahaMt44HeadStage");
const Mt44DolbyNe652_1 = require("../../dsp/noise-reduction/Mt44DolbyNe652");
const TapeDefectProcessor_1 = require("../../dsp/noise/TapeDefectProcessor");
const ChannelPreamp_1 = require("../../dsp/preamps/ChannelPreamp");
const Mt44MagneticTapeProcessor_1 = require("../../dsp/tape/Mt44MagneticTapeProcessor");
const Recording_1 = require("../../session/Recording");
const Mt44TransportController_1 = require("./Mt44TransportController");
const YamahaMt44Config_1 = require("./YamahaMt44Config");
/**
 * Medidor rápido tipo LED de una pista del Yamaha MT44 (1983).
 * Escala verificada: Verde (-20 a -3 dB), Rojo (0 a +6 dB) referida a 0 dB = -10 dB nominal.
 */
class Mt44FastLedMeter {
    trackNumber;
    attackCoeff;
    releaseCoeff;
    thresholdsDb;
    peakEnvelope = 0;
    constructor(sampleRate, trackNumber) {
        this.trackNumber = trackNumber;
        this.thresholdsDb = YamahaMt44Config_1.YAMAHA_MT44_CONFIG.metering.segmentThresholdsDb.value;
        const attackSec = YamahaMt44Config_1.YAMAHA_MT44_CONFIG.metering.attackMs.value / 1000;
        const releaseSec = YamahaMt44Config_1.YAMAHA_MT44_CONFIG.metering.releaseMs.value / 1000;
        this.attackCoeff = 1 - Math.exp(-1 / Math.max(1, sampleRate * attackSec));
        this.releaseCoeff = 1 - Math.exp(-1 / Math.max(1, sampleRate * releaseSec));
    }
    reset() {
        this.peakEnvelope = 0;
    }
    processSample(sample) {
        const abs = Math.abs(Number.isFinite(sample) ? sample : 0);
        if (abs === 0 && this.peakEnvelope < 1e-12) {
            this.peakEnvelope = 0;
            return;
        }
        const coeff = abs > this.peakEnvelope ? this.attackCoeff : this.releaseCoeff;
        this.peakEnvelope += (abs - this.peakEnvelope) * coeff;
    }
    isSettled() {
        return this.peakEnvelope === 0;
    }
    getTelemetry() {
        const peakDb = this.peakEnvelope > 1e-7
            ? 20 * Math.log10(this.peakEnvelope / ChannelPreamp_1.NOMINAL_0VU_INTERNAL)
            : -96;
        const segments = this.thresholdsDb.map((db) => ({
            db,
            color: db >= 0 ? 'red' : 'green',
            lit: peakDb >= db - 0.15,
        }));
        return {
            trackNumber: this.trackNumber,
            peakLinear: this.peakEnvelope,
            peakDb,
            inRedZone: peakDb >= -0.15,
            overloadPeak: peakDb >= 5.85,
            segments,
        };
    }
}
exports.Mt44FastLedMeter = Mt44FastLedMeter;
/**
 * Curva de ganancia del control físico REC LEVEL del MT44 (0..1).
 * 0.0 = silencio total, 0.75 = ganancia nominal unidad (0 dB), 1.0 ≈ +6 dB (APPROXIMATION).
 */
function computeMt44RecLevelGain(recLevel) {
    const clamped = Math.max(0, Math.min(1, Number.isFinite(recLevel) ? recLevel : 0));
    if (clamped <= 0.001)
        return 0;
    // Potenciómetro logarítmico suave: 0.75 -> 1.0x (0 dB), 1.0 -> ~2.0x (+6 dB)
    return Math.pow(clamped / 0.75, 2.4);
}
function cubicHermiteRead(medium, trackIndex, samplePos) {
    const i1 = Math.floor(samplePos);
    const t = samplePos - i1;
    const y0 = medium.readSample(trackIndex, i1 - 1);
    const y1 = medium.readSample(trackIndex, i1);
    const y2 = medium.readSample(trackIndex, i1 + 1);
    const y3 = medium.readSample(trackIndex, i1 + 2);
    const c0 = y1;
    const c1 = 0.5 * (y2 - y0);
    const c2 = y0 - 2.5 * y1 + 2.0 * y2 - 0.5 * y3;
    const c3 = 0.5 * (y3 - y0) + 1.5 * (y1 - y2);
    return ((c3 * t + c2) * t + c1) * t + c0;
}
/**
 * Módulo completo e independiente del grabador multipista de cassette
 * **Yamaha MT44 (1983)** — Etapa 2.
 *
 * Arquitectura fiel al hardware original:
 * - Transporte CM270A (4.75 cm/s, PITCH ±10 %, Wow & Flutter 0.06 % WRMS, C-60 REW ~90 s).
 * - Sensor óptico de lámina reflectante: STEREO CASSETTE (2 pistas, PITCH bloqueado en REC)
 *   vs 4-TRACK MULTITRACK (4 pistas independientes, PITCH libre en REC y PB).
 * - 4 entradas LINE IN (50 kΩ, -10 dB) y 4 salidas LINE OUT (2.5 kΩ, -10 dB).
 * - Selectores independientes PLAY (verde) / REC (rojo) por pista con punch-in / punch-out
 *   en caliente durante la reproducción.
 * - Cabezal combinado Hard Permalloy de 4 pistas (arquitectura de 2 cabezales: una pista en
 *   grabación no reproduce cinta simultáneamente) + cabezal de borrado de ferrita (> 70 dB).
 * - Cinta CrO2 Type II (70 µs) + modelo físico de bias AC 85 kHz + REC MUTE físico real.
 * - Reducción de ruido Dolby OFF / B / C por pista (NE652 / NE654) con metadatos de grabación
 *   y soporte tanto para reproducción emparejada como desemparejada.
 * - 4 medidores LED rápidos (-20..-3 dB verde, 0..+6 dB rojo) y salida PHONES del MT44.
 */
class Mt44RecorderUnit {
    sampleRate;
    tapeMedium;
    transport;
    hasReflectiveFoil = true;
    phonesLevel = 0.7;
    trackModes = [
        'play',
        'play',
        'play',
        'play',
    ];
    recLevels = [0.75, 0.75, 0.75, 0.75];
    cachedRecLevelGains = new Float64Array([1, 1, 1, 1]);
    dolbyChannels;
    tapeChannels;
    recordHeads;
    playbackHeads;
    ledMeters;
    recordedRegions = [[], [], [], []];
    activeSpans = [null, null, null, null];
    // Estado continuo de escritura variable-speed (interpolación entre muestras físicas)
    lastWrittenTapeSampleIdx = [-1, -1, -1, -1];
    lastWrittenFlux = [0, 0, 0, 0];
    recordCompensationSamples = 0;
    trackExternalRecMask = 0b1111;
    recordMinWriteSampleIdx = [-1, -1, -1, -1];
    // Buffers scratch sin asignación por muestra
    rawReadScratch = [0, 0, 0, 0];
    crosstalkScratch = [0, 0, 0, 0];
    tSnapScratch = {
        state: 'STOP',
        positionMeters: 0,
        linearVelocityMetersPerSec: 0,
        headEngagement: 0,
        pitchFraction: 0,
        zeroReferenceMeters: 0,
    };
    dtSample;
    nominalSpeedMetersPerSec;
    samplesPerMeter;
    // Buffers preasignados para processBlock
    blockCap = 0;
    lineOutBacking = [
        new Float32Array(0),
        new Float32Array(0),
        new Float32Array(0),
        new Float32Array(0),
    ];
    phonesLBacking = new Float32Array(0);
    phonesRBacking = new Float32Array(0);
    lineOutViews = [
        this.lineOutBacking[0],
        this.lineOutBacking[1],
        this.lineOutBacking[2],
        this.lineOutBacking[3],
    ];
    sampleFrameOutScratch = {
        line0: 0,
        line1: 0,
        line2: 0,
        line3: 0,
        phonesL: 0,
        phonesR: 0,
    };
    defects = [];
    defectScratch = {
        amplitudeGain: 1,
        spacingLossSeverity: 0,
        azimuthLossDb: 0,
        transientThump: 0,
    };
    regionIdCounter = 1;
    headCoupler = null;
    primaryWriteProtected = false;
    lastSpeedRatio = -1;
    setHeadCoupler(coupler) {
        this.headCoupler = coupler;
    }
    setPrimaryWriteProtected(protectedFlag) {
        this.primaryWriteProtected = Boolean(protectedFlag);
        if (this.primaryWriteProtected) {
            const st = this.transport.getState();
            if (st === 'RECORD') {
                this.finalizeAllActiveSpans(this.transport.getPositionMeters());
                this.transport.punchOutToPlay();
            }
            else if (st === 'RECORD_PAUSE' || st === 'RECORD_READY') {
                this.finalizeAllActiveSpans(this.transport.getPositionMeters());
                this.transport.pressStop();
            }
        }
    }
    constructor(options) {
        this.sampleRate = options?.sampleRate ?? AudioStandard_1.PROJECT_SAMPLE_RATE;
        this.dtSample = 1 / this.sampleRate;
        const lengthCode = options?.lengthCode ?? 'C-60';
        this.transport = new Mt44TransportController_1.Mt44TransportController(lengthCode);
        this.nominalSpeedMetersPerSec = this.transport.getNominalSpeedMetersPerSec();
        this.samplesPerMeter = this.sampleRate / this.nominalSpeedMetersPerSec;
        this.tapeMedium =
            options?.tapeMedium ??
                new Cassette_1.SparseTapeMedium(this.transport.getTotalLengthMeters(), this.nominalSpeedMetersPerSec, this.sampleRate);
        const headParams = {
            nominalSpeedMetersPerSec: YamahaMt44HeadStage_1.YAMAHA_MT44_HEAD_PROFILE.nominalSpeedMetersPerSec.value,
            prototypeGapMeters: YamahaMt44Config_1.YAMAHA_MT44_CONFIG.heads.prototypeGapMeters?.value,
            headBumpFreqHz: YamahaMt44Config_1.YAMAHA_MT44_CONFIG.heads.headBumpFreqHz?.value,
            headBumpGainDb: YamahaMt44Config_1.YAMAHA_MT44_CONFIG.heads.headBumpGainDb?.value,
            headBumpQ: YamahaMt44Config_1.YAMAHA_MT44_CONFIG.heads.headBumpQ?.value,
            nominalAzimuthLossDb: YamahaMt44Config_1.YAMAHA_MT44_CONFIG.heads.nominalAzimuthLossDb?.value,
            azimuthSensitivityScale: YamahaMt44Config_1.YAMAHA_MT44_CONFIG.heads.azimuthSensitivityScale?.value,
            recordCoreLossCornerHz: YamahaMt44Config_1.YAMAHA_MT44_CONFIG.heads.recordCoreLossCornerHz?.value,
            playbackCoreLossCornerHz: YamahaMt44Config_1.YAMAHA_MT44_CONFIG.heads.playbackCoreLossCornerHz?.value,
        };
        this.dolbyChannels = [
            new Mt44DolbyNe652_1.Mt44DolbyNe652Channel(this.sampleRate),
            new Mt44DolbyNe652_1.Mt44DolbyNe652Channel(this.sampleRate),
            new Mt44DolbyNe652_1.Mt44DolbyNe652Channel(this.sampleRate),
            new Mt44DolbyNe652_1.Mt44DolbyNe652Channel(this.sampleRate),
        ];
        this.tapeChannels = [
            new Mt44MagneticTapeProcessor_1.Mt44MagneticTapeChannel(this.sampleRate, 0),
            new Mt44MagneticTapeProcessor_1.Mt44MagneticTapeChannel(this.sampleRate, 1),
            new Mt44MagneticTapeProcessor_1.Mt44MagneticTapeChannel(this.sampleRate, 2),
            new Mt44MagneticTapeProcessor_1.Mt44MagneticTapeChannel(this.sampleRate, 3),
        ];
        this.recordHeads = [
            new YamahaMt44HeadStage_1.YamahaMt44RecordHeadStage(this.sampleRate, headParams),
            new YamahaMt44HeadStage_1.YamahaMt44RecordHeadStage(this.sampleRate, headParams),
            new YamahaMt44HeadStage_1.YamahaMt44RecordHeadStage(this.sampleRate, headParams),
            new YamahaMt44HeadStage_1.YamahaMt44RecordHeadStage(this.sampleRate, headParams),
        ];
        this.playbackHeads = [
            new YamahaMt44HeadStage_1.YamahaMt44PlaybackHeadStage(this.sampleRate, headParams),
            new YamahaMt44HeadStage_1.YamahaMt44PlaybackHeadStage(this.sampleRate, headParams),
            new YamahaMt44HeadStage_1.YamahaMt44PlaybackHeadStage(this.sampleRate, headParams),
            new YamahaMt44HeadStage_1.YamahaMt44PlaybackHeadStage(this.sampleRate, headParams),
        ];
        this.ledMeters = [
            new Mt44FastLedMeter(this.sampleRate, 1),
            new Mt44FastLedMeter(this.sampleRate, 2),
            new Mt44FastLedMeter(this.sampleRate, 3),
            new Mt44FastLedMeter(this.sampleRate, 4),
        ];
        this.ensureBlockCapacity(1024);
        this.setCassetteReflectiveFoil(options?.hasReflectiveFoil ?? true);
    }
    getRecordHeadStage(trackIndex) {
        return this.recordHeads[trackIndex] ?? null;
    }
    getPlaybackHeadStage(trackIndex) {
        return this.playbackHeads[trackIndex] ?? null;
    }
    ensureBlockCapacity(frameCount) {
        if (frameCount <= this.blockCap)
            return;
        this.blockCap = Math.max(frameCount, this.blockCap > 0 ? this.blockCap * 2 : 1024);
        for (let t = 0; t < 4; t++) {
            this.lineOutBacking[t] = new Float32Array(this.blockCap);
        }
        this.phonesLBacking = new Float32Array(this.blockCap);
        this.phonesRBacking = new Float32Array(this.blockCap);
    }
    getOpticalSensorState() {
        const detectedFormat = this.hasReflectiveFoil
            ? 'four-track'
            : 'stereo-cassette';
        return {
            hasReflectiveFoil: this.hasReflectiveFoil,
            detectedFormat,
            activeTrackCount: this.hasReflectiveFoil ? 4 : 2,
            pitchAllowedInRecord: this.hasReflectiveFoil,
            pitchAllowedInPlayback: true,
        };
    }
    isTrackActiveInCurrentFormat(trackIndex) {
        return this.hasReflectiveFoil ? true : trackIndex < 2;
    }
    /**
     * Simula el sensor óptico de detección de lámina reflectante del cassette.
     * Al cambiar a STEREO CASSETTE (sin lámina), las pistas 3–4 quedan inactivas y
     * pasan automáticamente a modo seguro 'play'.
     */
    setCassetteReflectiveFoil(hasReflectiveFoil) {
        this.hasReflectiveFoil = Boolean(hasReflectiveFoil);
        const detectedFormat = this.hasReflectiveFoil
            ? 'four-track'
            : 'stereo-cassette';
        this.transport.setFormatMode(detectedFormat);
        if (!this.hasReflectiveFoil) {
            for (const idx of [2, 3]) {
                this.finalizeActiveSpan(idx, this.transport.getPositionMeters());
                this.trackModes[idx] = 'play';
                this.lastWrittenTapeSampleIdx[idx] = -1;
            }
            if (this.transport.getState() === 'RECORD' && !this.hasAnyArmedActiveTrack()) {
                this.transport.punchOutToPlay();
            }
        }
    }
    hasAnyArmedActiveTrack() {
        for (let i = 0; i < 4; i++) {
            const idx = i;
            if (this.isTrackActiveInCurrentFormat(idx) && this.trackModes[idx] === 'rec') {
                return true;
            }
        }
        return false;
    }
    /**
     * Selector PLAY (verde) / REC (rojo) individual por pista.
     * Soporta punch-in y punch-out en caliente durante reproducción sin afectar otras pistas.
     */
    setTrackMode(trackNumber, mode) {
        const idx = (trackNumber - 1);
        if (mode === 'rec' && !this.isTrackActiveInCurrentFormat(idx)) {
            return false;
        }
        const prevMode = this.trackModes[idx];
        if (prevMode === mode)
            return true;
        const currentState = this.transport.getState();
        const posMeters = this.transport.getPositionMeters();
        this.trackModes[idx] = mode;
        if (mode === 'rec') {
            // Punch-in directo en caliente durante PLAY o mientras ya se graba otra pista
            if (currentState === 'PLAY') {
                this.transport.pressRecord(true);
                this.beginActiveSpan(idx, posMeters);
            }
            else if (currentState === 'RECORD') {
                this.beginActiveSpan(idx, posMeters);
            }
        }
        else {
            // Punch-out individual de esta pista durante RECORD
            if (currentState === 'RECORD') {
                this.finalizeActiveSpan(idx, posMeters);
                this.lastWrittenTapeSampleIdx[idx] = -1;
                if (!this.hasAnyArmedActiveTrack()) {
                    this.transport.punchOutToPlay();
                }
            }
        }
        return true;
    }
    getTrackMode(trackNumber) {
        return this.trackModes[trackNumber - 1];
    }
    setTrackRecLevel(trackNumber, recLevel) {
        const idx = (trackNumber - 1);
        const clamped = Math.max(0, Math.min(1, Number.isFinite(recLevel) ? recLevel : 0));
        this.recLevels[idx] = clamped;
        this.cachedRecLevelGains[idx] = computeMt44RecLevelGain(clamped);
    }
    setTrackDolbyMode(trackNumber, mode) {
        const idx = (trackNumber - 1);
        this.dolbyChannels[idx].setMode(mode);
    }
    setAllTracksDolbyMode(mode) {
        for (let i = 0; i < 4; i++) {
            this.dolbyChannels[i].setMode(mode);
        }
    }
    getTrackDolbyMode(trackNumber) {
        return this.dolbyChannels[trackNumber - 1].getMode();
    }
    setPhonesLevel(level) {
        this.phonesLevel = Math.max(0, Math.min(1, Number.isFinite(level) ? level : 0));
    }
    setTapeAgingRetentionFactor(factor) {
        for (let i = 0; i < 4; i++) {
            this.tapeChannels[i].setTapeAgingRetentionFactor(factor);
        }
    }
    setCassetteProfile(formulationId, machineBias = 0.5, coercivityRetention = 1.0, defects = [], calibrationTrimDb = 0) {
        this.defects = defects;
        for (let i = 0; i < 4; i++) {
            this.tapeChannels[i].configureCassetteProfile(formulationId, machineBias, coercivityRetention, calibrationTrimDb);
        }
    }
    pressPlay() {
        const wasRecReady = this.transport.getState() === 'RECORD_PAUSE' ||
            this.transport.getState() === 'RECORD_READY';
        this.transport.pressPlay(!this.primaryWriteProtected && this.hasAnyArmedActiveTrack());
        if (wasRecReady && this.transport.getState() === 'RECORD') {
            this.beginSpansForArmedTracks(this.transport.getPositionMeters());
        }
    }
    pressRecordPause() {
        if (this.primaryWriteProtected)
            return false;
        const ok = this.transport.pressRecordPause(this.hasAnyArmedActiveTrack());
        if (ok) {
            this.finalizeAllActiveSpans(this.transport.getPositionMeters());
        }
        return ok;
    }
    pressRecord() {
        if (this.primaryWriteProtected)
            return false;
        const ok = this.transport.pressRecord(this.hasAnyArmedActiveTrack());
        if (ok) {
            this.beginSpansForArmedTracks(this.transport.getPositionMeters());
        }
        return ok;
    }
    punchOutAll() {
        this.finalizeAllActiveSpans(this.transport.getPositionMeters());
        this.transport.punchOutToPlay();
    }
    pressStop() {
        this.finalizeAllActiveSpans(this.transport.getPositionMeters());
        this.transport.pressStop();
        this.resetAudioFiltersOnly();
    }
    pressRewind() {
        this.finalizeAllActiveSpans(this.transport.getPositionMeters());
        this.transport.pressRewind();
    }
    pressFastForward() {
        this.finalizeAllActiveSpans(this.transport.getPositionMeters());
        this.transport.pressFastForward();
    }
    pressPause() {
        this.finalizeAllActiveSpans(this.transport.getPositionMeters());
        this.transport.pressPause();
    }
    pressZeroStop() {
        this.finalizeAllActiveSpans(this.transport.getPositionMeters());
        this.transport.pressZeroStop();
    }
    pressZeroPlay() {
        this.finalizeAllActiveSpans(this.transport.getPositionMeters());
        this.transport.pressZeroPlay();
    }
    pressZeroReturn() {
        if (this.transport.getZeroReturnMode() === 'play') {
            this.pressZeroPlay();
        }
        else {
            this.pressZeroStop();
        }
    }
    resetMechanicalCounter() {
        this.transport.resetMechanicalCounter();
    }
    setPitchFraction(fraction) {
        this.transport.setPitchFraction(fraction);
    }
    setRecMute(active) {
        const prev = this.transport.isRecMuteActive();
        const next = this.transport.setRecMute(active);
        if (prev !== next && this.transport.getState() === 'RECORD') {
            const pos = this.transport.getPositionMeters();
            for (let i = 0; i < 4; i++) {
                const idx = i;
                if (this.activeSpans[idx]) {
                    this.finalizeActiveSpan(idx, pos);
                    this.beginActiveSpan(idx, pos);
                }
            }
        }
        return next;
    }
    seekToMeters(positionMeters) {
        this.finalizeAllActiveSpans(this.transport.getPositionMeters());
        this.transport.seekToMeters(positionMeters);
        this.resetAudioFiltersOnly();
    }
    resetAudioFiltersOnly() {
        for (let i = 0; i < 4; i++) {
            this.dolbyChannels[i].reset();
            this.tapeChannels[i].reset();
            this.recordHeads[i].reset();
            this.playbackHeads[i].reset();
            this.lastWrittenTapeSampleIdx[i] = -1;
            this.lastWrittenFlux[i] = 0;
        }
    }
    beginSpansForArmedTracks(posMeters) {
        for (let i = 0; i < 4; i++) {
            const idx = i;
            if (this.isTrackActiveInCurrentFormat(idx) && this.trackModes[idx] === 'rec') {
                if (!this.activeSpans[idx]) {
                    this.beginActiveSpan(idx, posMeters);
                }
            }
        }
    }
    beginActiveSpan(idx, startPosMeters) {
        // Determinar generación máxima previa en la zona de inicio
        let prevMaxGen = 0;
        for (const r of this.recordedRegions[idx]) {
            if (r.endPosition >= startPosMeters && r.startPosition <= startPosMeters + 0.05) {
                prevMaxGen = Math.max(prevMaxGen, r.generation);
            }
        }
        this.activeSpans[idx] = {
            startPositionMeters: startPosMeters,
            dolbyMode: this.dolbyChannels[idx].getMode(),
            recMute: this.transport.isRecMuteActive(),
            generation: prevMaxGen + 1,
            startedAtIso: new Date().toISOString(),
        };
        this.lastWrittenTapeSampleIdx[idx] = -1;
    }
    finalizeActiveSpan(idx, endPosMeters) {
        const span = this.activeSpans[idx];
        this.activeSpans[idx] = null;
        if (!span || endPosMeters <= span.startPositionMeters + 1e-6) {
            return;
        }
        const region = {
            id: `mt44-t${idx + 1}-reg-${this.regionIdCounter++}`,
            startPosition: span.startPositionMeters,
            endPosition: endPosMeters,
            audioAssetId: span.recMute ? `mt44-rec-mute-${idx + 1}` : `mt44-tape-t${idx + 1}`,
            generation: span.generation,
            sourceMachineId: 'yamaha-mt44',
            tapeProfileId: 'cro2-type-ii-70us',
            recordingLevel: this.recLevels[idx],
            speed: YamahaMt44Config_1.YAMAHA_MT44_CONFIG.tapeSpeed.nominalSpeedIps,
            dbxEnabled: false,
            nrMode: span.dolbyMode,
            eraseState: span.recMute ? 'erased' : 'clean',
            recordedAtIso: span.startedAtIso,
        };
        const { nextRegions } = (0, Recording_1.applyDestructiveRegionOverwrite)(this.recordedRegions[idx], region);
        this.recordedRegions[idx] = nextRegions;
    }
    finalizeAllActiveSpans(endPosMeters) {
        for (let i = 0; i < 4; i++) {
            this.finalizeActiveSpan(i, endPosMeters);
            this.lastWrittenTapeSampleIdx[i] = -1;
        }
    }
    /**
     * Consulta con qué modo Dolby (OFF / B / C) fue grabada la región en una posición dada.
     */
    getRecordedDolbyModeAtPosition(trackNumber, positionMeters) {
        const idx = (trackNumber - 1);
        for (const r of this.recordedRegions[idx]) {
            if (positionMeters >= r.startPosition && positionMeters <= r.endPosition) {
                if (r.nrMode === 'dolby-b' || r.nrMode === 'dolby-c' || r.nrMode === 'off') {
                    return r.nrMode;
                }
                return 'off';
            }
        }
        return null;
    }
    getTrackRecordedRegions(trackNumber) {
        return this.recordedRegions[trackNumber - 1];
    }
    isTrackModeRecFast(idx) {
        return this.trackModes[idx] === 'rec';
    }
    isTrackRecordingNowFast(idx) {
        return (this.transport.getState() === 'RECORD' &&
            this.isTrackActiveInCurrentFormat(idx) &&
            this.trackModes[idx] === 'rec');
    }
    setRecordCompensationSamples(samples) {
        const clean = typeof samples === 'number' && Number.isFinite(samples) && samples > 0
            ? Math.round(samples)
            : 0;
        if (clean !== this.recordCompensationSamples) {
            for (let t = 0; t < 4; t++) {
                if (this.lastWrittenTapeSampleIdx[t] >= 0) {
                    const nextMinGuard = this.lastWrittenTapeSampleIdx[t] + 1;
                    if (this.recordMinWriteSampleIdx[t] < nextMinGuard) {
                        this.recordMinWriteSampleIdx[t] = nextMinGuard;
                    }
                }
            }
        }
        this.recordCompensationSamples = clean;
    }
    setTrackExternalRecMask(mask) {
        this.trackExternalRecMask = mask & 0b1111;
    }
    getRecordCompensationSamples() {
        return this.recordCompensationSamples;
    }
    /**
     * Procesa 1 muestra completa del grabador MT44 sin asignar objetos, arrays ni snapshots.
     */
    processSampleFrame(in0, in1, in2, in3, out) {
        const tSnap = this.tSnapScratch;
        const reachedTapeLimit = this.transport.stepMotionSample(this.dtSample, tSnap);
        const state = tSnap.state;
        const isPlayingOrRecording = state === 'PLAY' || state === 'RECORD';
        const isRecordingState = state === 'RECORD';
        const headEngaged = tSnap.headEngagement >= 0.9;
        if (reachedTapeLimit !== null) {
            this.finalizeAllActiveSpans(tSnap.positionMeters);
        }
        const nominalSpeed = this.nominalSpeedMetersPerSec;
        const speedRatio = isPlayingOrRecording && nominalSpeed > 0
            ? Math.max(0.5, Math.min(2.0, Math.abs(tSnap.linearVelocityMetersPerSec) / nominalSpeed))
            : 1.0;
        const tapeSamplePos = tSnap.positionMeters * this.samplesPerMeter;
        const foil = this.hasReflectiveFoil;
        const canReadTape = isPlayingOrRecording && headEngaged;
        const coupler = this.headCoupler;
        const useCoupler = Boolean(coupler && coupler.isActive());
        // 1. Leer señal cruda de la cinta para todas las pistas (necesario para diafonía de cabezal)
        if (canReadTape) {
            for (let t = 0; t < 4; t++) {
                const activeInFmt = foil || t < 2;
                const trackRecNow = isRecordingState && activeInFmt && this.trackModes[t] === 'rec';
                if (activeInFmt && !trackRecNow) {
                    this.rawReadScratch[t] = useCoupler
                        ? coupler.readCoupledTrackSample(this.tapeMedium, t, tSnap.positionMeters, true)
                        : cubicHermiteRead(this.tapeMedium, t, tapeSamplePos);
                }
                else {
                    this.rawReadScratch[t] = 0;
                }
            }
            // 2. Aplicar diafonía física del cabezal combinado Hard Permalloy (> 50 dB separación)
            (0, Mt44MagneticTapeProcessor_1.applyMt44TrackCrosstalk)(this.rawReadScratch, this.crosstalkScratch);
        }
        const recMute = isRecordingState && this.transport.isRecMuteActive();
        const hasDefects = this.defects.length > 0;
        let sumPhonesL = 0;
        let sumPhonesR = 0;
        const writePermitted = !this.primaryWriteProtected && (!coupler || coupler.isCompatibleOrLabEnabled());
        const speedChanged = speedRatio !== this.lastSpeedRatio;
        if (speedChanged) {
            this.lastSpeedRatio = speedRatio;
        }
        const headNominalSpeed = YamahaMt44HeadStage_1.YAMAHA_MT44_HEAD_PROFILE.nominalSpeedMetersPerSec.value;
        const headVelocity = headNominalSpeed * speedRatio;
        // 3. Procesar cada una de las 4 pistas de forma completamente independiente
        for (let t = 0; t < 4; t++) {
            const activeInFmt = foil || t < 2;
            const recArmed = activeInFmt && this.trackModes[t] === 'rec';
            const trackRecNow = isRecordingState && recArmed && headEngaged && writePermitted;
            if (speedChanged) {
                this.tapeChannels[t].setTapeSpeedRatio(speedRatio);
            }
            const rawIn = t === 0 ? in0 : t === 1 ? in1 : t === 2 ? in2 : in3;
            const levelAdjustedIn = rawIn * this.cachedRecLevelGains[t];
            let lineOutSample = 0;
            if (!activeInFmt) {
                lineOutSample = 0;
            }
            else if (trackRecNow) {
                // Arquitectura de 2 cabezales (Hard Permalloy combinado):
                // La pista en grabación escribe sobre cinta y monitorea su señal de entrada/grabación
                // (no puede reproducir simultáneamente desde la cinta).
                this.recordHeads[t].updateDynamicHeadGeometry(tSnap.headEngagement, headVelocity, 0, false);
                const encodedForTape = recMute
                    ? 0
                    : this.dolbyChannels[t].processEncodeSample(levelAdjustedIn);
                const tapeMagnetized = this.tapeChannels[t].processRecordSample(encodedForTape, recMute);
                const newFlux = this.recordHeads[t].processRecordSample(tapeMagnetized);
                // Escritura sobre el medio magnético físico con borrado previo por cabezal de ferrita (> 70 dB)
                const rawIdx = Math.floor(tapeSamplePos);
                if (this.recordMinWriteSampleIdx[t] < 0) {
                    this.recordMinWriteSampleIdx[t] = Math.max(0, rawIdx);
                }
                const minGuardIdx = this.recordMinWriteSampleIdx[t];
                const compSamples = (this.trackExternalRecMask & (1 << t)) !== 0 ? this.recordCompensationSamples : 0;
                const targetIdx = rawIdx - compSamples;
                const prevIdx = this.lastWrittenTapeSampleIdx[t];
                if (targetIdx >= minGuardIdx && targetIdx < this.tapeMedium.totalSamplesPerTrack) {
                    if (prevIdx < 0 || targetIdx <= prevIdx || targetIdx - prevIdx > 16) {
                        const existing = this.tapeMedium.readSample(t, targetIdx);
                        const combined = this.tapeChannels[t].applyFerriteEraseAndWrite(existing, newFlux);
                        this.tapeMedium.writeSample(t, targetIdx, combined);
                    }
                    else {
                        const span = targetIdx - prevIdx;
                        const prevFlux = this.lastWrittenFlux[t];
                        for (let s = 1; s <= span; s++) {
                            const frac = s / span;
                            const interpFlux = prevFlux + (newFlux - prevFlux) * frac;
                            const writeIdx = prevIdx + s;
                            if (writeIdx >= minGuardIdx && writeIdx < this.tapeMedium.totalSamplesPerTrack) {
                                const existing = this.tapeMedium.readSample(t, writeIdx);
                                const combined = this.tapeChannels[t].applyFerriteEraseAndWrite(existing, interpFlux);
                                this.tapeMedium.writeSample(t, writeIdx, combined);
                            }
                        }
                    }
                    this.lastWrittenTapeSampleIdx[t] = targetIdx;
                    this.lastWrittenFlux[t] = newFlux;
                }
                else {
                    this.lastWrittenTapeSampleIdx[t] = -1;
                    this.lastWrittenFlux[t] = newFlux;
                }
                // Monitoreo de entrada durante grabación (en REC MUTE, el bus de entrada queda silenciado)
                lineOutSample = recMute ? 0 : levelAdjustedIn;
            }
            else if (canReadTape) {
                this.recordMinWriteSampleIdx[t] = -1;
                // Reproducción desde cinta: cabezal Hard Permalloy (Wallace @ 0.047625 m/s + espaciado + azimut) -> 70 µs PB -> Dolby Decoder -> LINE OUT
                let tapeFluxIn = this.crosstalkScratch[t];
                let totalSpacing = useCoupler ? coupler.getSpacingLossSeverity(t) : 0;
                let totalAzimuth = useCoupler ? coupler.getAzimuthLossDb(t) : 0;
                if (hasDefects) {
                    const dEval = (0, TapeDefectProcessor_1.evaluateTapeDefectsAtPosition)(this.defects, tSnap.positionMeters, (t + 1), this.defectScratch);
                    totalSpacing = Math.max(dEval.spacingLossSeverity, totalSpacing);
                    totalAzimuth = dEval.azimuthLossDb + totalAzimuth;
                    tapeFluxIn = tapeFluxIn * dEval.amplitudeGain + dEval.transientThump;
                }
                this.playbackHeads[t].updateDynamicHeadGeometry(tSnap.headEngagement, headVelocity, totalSpacing, false, totalAzimuth);
                const headRecoveredFlux = this.playbackHeads[t].processPlaybackSample(tapeFluxIn);
                const headPbSample = this.tapeChannels[t].processPlaybackSample(headRecoveredFlux);
                lineOutSample = this.dolbyChannels[t].processDecodeSample(headPbSample);
            }
            else if (recArmed &&
                (state === 'STOP' || state === 'RECORD_PAUSE' || state === 'RECORD_READY')) {
                this.recordMinWriteSampleIdx[t] = -1;
                // En STOP / REC-PAUSE con pista armada (rojo), el MT44 permite ajustar niveles viendo
                // la señal de entrada en el medidor LED y monitoreo de entrada.
                lineOutSample = levelAdjustedIn;
            }
            else {
                this.recordMinWriteSampleIdx[t] = -1;
                lineOutSample = 0;
            }
            if (t === 0)
                out.line0 = lineOutSample;
            else if (t === 1)
                out.line1 = lineOutSample;
            else if (t === 2)
                out.line2 = lineOutSample;
            else
                out.line3 = lineOutSample;
            this.ledMeters[t].processSample(lineOutSample);
            // Mezcla directa a salida PHONES del MT44
            if (foil) {
                // En 4-track, pistas 1 y 3 a L/centro, 2 y 4 a R/centro (monitoreo mono/estéreo balanceado)
                if (t === 0 || t === 2) {
                    sumPhonesL += lineOutSample * 0.5;
                    sumPhonesR += lineOutSample * 0.25;
                }
                else {
                    sumPhonesL += lineOutSample * 0.25;
                    sumPhonesR += lineOutSample * 0.5;
                }
            }
            else {
                // En STEREO CASSETTE, pista 1 = L, pista 2 = R
                if (t === 0)
                    sumPhonesL += lineOutSample;
                else if (t === 1)
                    sumPhonesR += lineOutSample;
            }
        }
        out.phonesL = sumPhonesL * this.phonesLevel;
        out.phonesR = sumPhonesR * this.phonesLevel;
    }
    isSettled() {
        this.transport.fillBaseSnapshot(this.tSnapScratch);
        if (this.tSnapScratch.state !== 'STOP' ||
            this.tSnapScratch.headEngagement > 1e-4 ||
            Math.abs(this.tSnapScratch.linearVelocityMetersPerSec) > 1e-7) {
            return false;
        }
        return (this.ledMeters[0].isSettled() &&
            this.ledMeters[1].isSettled() &&
            this.ledMeters[2].isSettled() &&
            this.ledMeters[3].isSettled());
    }
    /**
     * Procesa un bloque de audio de N muestras por las 4 entradas LINE IN del MT44,
     * avanzando el transporte CM270A muestra a muestra y devolviendo las 4 salidas
     * independientes LINE OUT (1–4) y la salida estéreo PHONES del grabador.
     */
    processBlock(lineInputs, frameCount) {
        this.ensureBlockCapacity(frameCount);
        const out0 = this.lineOutBacking[0];
        const out1 = this.lineOutBacking[1];
        const out2 = this.lineOutBacking[2];
        const out3 = this.lineOutBacking[3];
        const phonesL = this.phonesLBacking;
        const phonesR = this.phonesRBacking;
        const inBuf0 = lineInputs[0];
        const inBuf1 = lineInputs[1];
        const inBuf2 = lineInputs[2];
        const inBuf3 = lineInputs[3];
        const len0 = inBuf0 ? inBuf0.length : 0;
        const len1 = inBuf1 ? inBuf1.length : 0;
        const len2 = inBuf2 ? inBuf2.length : 0;
        const len3 = inBuf3 ? inBuf3.length : 0;
        const frameOut = this.sampleFrameOutScratch;
        for (let n = 0; n < frameCount; n++) {
            this.processSampleFrame(inBuf0 && n < len0 ? inBuf0[n] : 0, inBuf1 && n < len1 ? inBuf1[n] : 0, inBuf2 && n < len2 ? inBuf2[n] : 0, inBuf3 && n < len3 ? inBuf3[n] : 0, frameOut);
            out0[n] = frameOut.line0;
            out1[n] = frameOut.line1;
            out2[n] = frameOut.line2;
            out3[n] = frameOut.line3;
            phonesL[n] = frameOut.phonesL;
            phonesR[n] = frameOut.phonesR;
        }
        this.lineOutViews[0] = out0.subarray(0, frameCount);
        this.lineOutViews[1] = out1.subarray(0, frameCount);
        this.lineOutViews[2] = out2.subarray(0, frameCount);
        this.lineOutViews[3] = out3.subarray(0, frameCount);
        return {
            lineOut: this.lineOutViews,
            phonesL: phonesL.subarray(0, frameCount),
            phonesR: phonesR.subarray(0, frameCount),
            snapshot: this.getSnapshot(),
        };
    }
    getSnapshot() {
        const tSnap = this.transport.getSnapshot();
        const isRecState = tSnap.state === 'RECORD';
        const makeTrack = (idx) => {
            const mode = this.trackModes[idx];
            const activeInFmt = this.isTrackActiveInCurrentFormat(idx);
            return {
                trackNumber: (idx + 1),
                mode,
                indicatorColor: mode === 'rec' ? 'red' : 'green',
                recLevel: this.recLevels[idx],
                dolbyMode: this.dolbyChannels[idx].getMode(),
                isRecordingNow: isRecState && activeInFmt && mode === 'rec',
                isActiveInFormat: activeInFmt,
                recordedRegions: [...this.recordedRegions[idx]],
            };
        };
        return {
            sensor: this.getOpticalSensorState(),
            transport: tSnap,
            tracks: [makeTrack(0), makeTrack(1), makeTrack(2), makeTrack(3)],
            phonesLevel: this.phonesLevel,
            meters: [
                this.ledMeters[0].getTelemetry(),
                this.ledMeters[1].getTelemetry(),
                this.ledMeters[2].getTelemetry(),
                this.ledMeters[3].getTelemetry(),
            ],
        };
    }
    exportSessionState() {
        const tSnap = this.transport.getSnapshot();
        const makePersistedTrack = (idx) => ({
            trackNumber: (idx + 1),
            mode: this.trackModes[idx],
            recLevel: this.recLevels[idx],
            dolbyMode: this.dolbyChannels[idx].getMode(),
            recordedRegions: this.recordedRegions[idx].map((r) => ({ ...r })),
        });
        return {
            hasReflectiveFoil: this.hasReflectiveFoil,
            zeroReturnMode: tSnap.zeroReturnMode,
            requestedPitchFraction: tSnap.requestedPitchFraction,
            recMuteActive: tSnap.recMuteActive,
            phonesLevel: this.phonesLevel,
            tracks: [
                makePersistedTrack(0),
                makePersistedTrack(1),
                makePersistedTrack(2),
                makePersistedTrack(3),
            ],
        };
    }
    restoreSessionState(state) {
        this.pressStop();
        this.setCassetteReflectiveFoil(state.hasReflectiveFoil);
        this.transport.setZeroReturnMode(state.zeroReturnMode);
        this.transport.setPitchFraction(state.requestedPitchFraction);
        this.setPhonesLevel(state.phonesLevel);
        for (let i = 0; i < 4; i++) {
            const idx = i;
            const trackNum = (i + 1);
            const src = state.tracks[idx];
            if (!src)
                continue;
            this.setTrackRecLevel(trackNum, src.recLevel);
            this.setTrackDolbyMode(trackNum, src.dolbyMode);
            this.recordedRegions[idx] = src.recordedRegions.map((r) => ({ ...r }));
            if (src.mode === 'rec' && this.isTrackActiveInCurrentFormat(idx)) {
                this.trackModes[idx] = 'rec';
            }
            else {
                this.trackModes[idx] = 'play';
            }
        }
    }
    /**
     * Actualiza controles del MT44 en tiempo real sin detener el transporte ni borrar regiones grabadas,
     * permitiendo punch-in / punch-out en caliente, cambios de Dolby, REC LEVEL, PITCH y REC MUTE.
     */
    applyLiveSessionState(state) {
        if (state.hasReflectiveFoil !== this.hasReflectiveFoil) {
            this.setCassetteReflectiveFoil(state.hasReflectiveFoil);
        }
        this.transport.setZeroReturnMode(state.zeroReturnMode);
        this.transport.setPitchFraction(state.requestedPitchFraction);
        this.setPhonesLevel(state.phonesLevel);
        for (let i = 0; i < 4; i++) {
            const idx = i;
            const trackNum = (i + 1);
            const src = state.tracks[idx];
            if (!src)
                continue;
            this.setTrackRecLevel(trackNum, src.recLevel);
            this.setTrackDolbyMode(trackNum, src.dolbyMode);
            const targetMode = src.mode === 'rec' && this.isTrackActiveInCurrentFormat(idx) ? 'rec' : 'play';
            if (this.trackModes[idx] !== targetMode) {
                this.setTrackMode(trackNum, targetMode);
            }
        }
        this.setRecMute(state.recMuteActive);
    }
}
exports.Mt44RecorderUnit = Mt44RecorderUnit;
