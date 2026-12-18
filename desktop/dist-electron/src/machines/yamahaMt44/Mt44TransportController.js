"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Mt44TransportController = void 0;
const CassetteFormat_1 = require("../../cassette/CassetteFormat");
const TransportEngine_1 = require("../../engine/TransportEngine");
const YamahaMt44Config_1 = require("./YamahaMt44Config");
/**
 * Controlador del mecanismo de transporte CM270A del Yamaha MT44 (1983).
 *
 * Encapsula el `TransportEngine` compartido de C.A.S.E. añadiendo la lógica específica
 * del hardware Yamaha MT44 sin alterar los cuatro modelos previos:
 * - Controles: PLAY, STOP, REW, FF, REC/PAUSE, REC MUTE, ZERO STOP, ZERO PLAY, RESET y PITCH ±10 %.
 * - Bloqueo físico de PITCH durante la grabación en modo STEREO CASSETTE (VERIFIED),
 *   manteniéndolo activo en reproducción estéreo y en grabación/reproducción 4-TRACK.
 * - Contador mecánico relativo de 3 dígitos (000–999) derivado del giro de carretes
 *   respecto a `zeroReferenceMeters` (no un reloj digital absoluto).
 * - Coherencia de estados (impide transiciones físicamente imposibles y desactiva REC MUTE
 *   al salir de grabación).
 */
class Mt44TransportController {
    engine;
    formatMode = 'four-track';
    requestedPitchFraction = 0;
    recMuteActive = false;
    zeroReturnMode = 'stop';
    totalLengthMeters;
    lastPitchEnabledState = null;
    constructor(lengthCode = 'C-60') {
        this.totalLengthMeters = (0, CassetteFormat_1.getCassettePhysicalLengthMetersForFormat)(lengthCode, YamahaMt44Config_1.YAMAHA_MT44_FOUR_TRACK_CASSETTE_FORMAT);
        this.engine = new TransportEngine_1.TransportEngine(this.totalLengthMeters, YamahaMt44Config_1.YAMAHA_MT44_CONFIG.transport, YamahaMt44Config_1.YAMAHA_MT44_FOUR_TRACK_CASSETTE_FORMAT, {
            hasZeroReturn: true,
            hasZeroReturnPlayMode: true,
            hasPitchEnableSwitch: true,
            hasDualTapeSpeed: false,
            hasMemorySearch: false,
            hasRehearsalRepeat: false,
        });
        this.engine.setZeroReturnMode('stop');
        this.engine.setPitchEnabled(true);
        this.lastPitchEnabledState = true;
    }
    getTotalLengthMeters() {
        return this.totalLengthMeters;
    }
    getNominalSpeedMetersPerSec() {
        return YamahaMt44Config_1.YAMAHA_MT44_CONFIG.tapeSpeed.nominalSpeedMetersPerSec;
    }
    setCassetteLength(lengthCode) {
        const spec = this.formatMode === 'four-track'
            ? YamahaMt44Config_1.YAMAHA_MT44_FOUR_TRACK_CASSETTE_FORMAT
            : YamahaMt44Config_1.YAMAHA_MT44_STEREO_CASSETTE_FORMAT;
        this.totalLengthMeters = (0, CassetteFormat_1.getCassettePhysicalLengthMetersForFormat)(lengthCode, spec);
        this.engine.setCassetteLength(this.totalLengthMeters);
    }
    setFormatMode(mode) {
        this.formatMode = mode;
        this.syncPitchLock();
    }
    getFormatMode() {
        return this.formatMode;
    }
    isPitchLockedByStereoRecord(forState) {
        const st = forState ?? this.engine.getState();
        return (this.formatMode === 'stereo-cassette' &&
            (st === 'RECORD' || st === 'RECORD_PAUSE' || st === 'RECORD_READY'));
    }
    syncPitchLock(targetState) {
        const enabled = !this.isPitchLockedByStereoRecord(targetState);
        if (enabled !== this.lastPitchEnabledState) {
            this.lastPitchEnabledState = enabled;
            this.engine.setPitchEnabled(enabled);
        }
    }
    setPitchFraction(fraction) {
        const limit = YamahaMt44Config_1.YAMAHA_MT44_CONFIG.transport.pitchRangeFraction.value; // ±0.10
        const clamped = Number.isFinite(fraction)
            ? Math.max(-limit, Math.min(limit, fraction))
            : 0;
        this.requestedPitchFraction = clamped;
        this.engine.setPitch(clamped);
        this.syncPitchLock();
    }
    getRequestedPitchFraction() {
        return this.requestedPitchFraction;
    }
    getEffectivePitchFraction() {
        return this.isPitchLockedByStereoRecord() ? 0 : this.requestedPitchFraction;
    }
    isRecMuteActive() {
        return this.recMuteActive && this.engine.getState() === 'RECORD';
    }
    /**
     * Activa o desactiva REC MUTE (silencio magnético físico durante grabación).
     * Solo puede activarse cuando el transporte está grabando activamente.
     */
    setRecMute(active) {
        if (!active) {
            this.recMuteActive = false;
            return false;
        }
        if (this.engine.getState() !== 'RECORD') {
            this.recMuteActive = false;
            return false;
        }
        this.recMuteActive = true;
        return true;
    }
    setZeroReturnMode(mode) {
        this.zeroReturnMode = mode === 'play' ? 'play' : 'stop';
        this.engine.setZeroReturnMode(this.zeroReturnMode);
    }
    getZeroReturnMode() {
        return this.zeroReturnMode;
    }
    resetMechanicalCounter() {
        this.engine.resetZeroCounter();
    }
    /**
     * Calcula el contador mecánico relativo (000–999) del transporte CM270A
     * a partir del ángulo acumulado de carrete respecto a `zeroReferenceMeters`.
     */
    computeMechanicalCounter(positionMeters, zeroReferenceMeters) {
        const hubR = YamahaMt44Config_1.YAMAHA_MT44_FOUR_TRACK_CASSETTE_FORMAT.hubRadiusMeters;
        const thickness = YamahaMt44Config_1.YAMAHA_MT44_FOUR_TRACK_CASSETTE_FORMAT.tapeThicknessMeters;
        const turnsFromStart = (meters) => {
            const m = Math.max(0, meters);
            // Radio del carrete receptor: R(x) = sqrt(R0^2 + x * d / pi)
            // Número de vueltas aproximado: (R(x) - R0) / d
            const radius = Math.sqrt(hubR * hubR + (m * thickness) / Math.PI);
            return (radius - hubR) / thickness;
        };
        // Relación de engranaje mecánica típica de contador de 3 dígitos (~1.12 vueltas por cuenta)
        const relTurns = turnsFromStart(positionMeters) - turnsFromStart(zeroReferenceMeters);
        const counts = Math.round(relTurns / 1.12);
        return ((counts % 1000) + 1000) % 1000;
    }
    pressPlay(hasArmedActiveTrack) {
        const cur = this.engine.getState();
        if ((cur === 'RECORD_PAUSE' || cur === 'RECORD_READY') && !hasArmedActiveTrack) {
            // Si se desarmaron todas las pistas antes de reanudar desde REC/PAUSE, pasa a PLAY seguro
            this.recMuteActive = false;
            this.syncPitchLock('PLAY');
            this.engine.pressStop();
            this.engine.pressPlay();
            return;
        }
        const target = cur === 'RECORD_PAUSE' || cur === 'RECORD_READY' ? 'RECORD' : 'PLAY';
        this.syncPitchLock(target);
        this.engine.pressPlay();
        if (this.engine.getState() !== 'RECORD') {
            this.recMuteActive = false;
        }
    }
    pressRecordPause(hasArmedActiveTrack) {
        if (!hasArmedActiveTrack) {
            return false;
        }
        const cur = this.engine.getState();
        if (cur === 'REWIND' || cur === 'FAST_FORWARD' || cur === 'ZERO_RETURN') {
            return false;
        }
        this.recMuteActive = false;
        this.syncPitchLock('RECORD_PAUSE');
        if (cur === 'STOP') {
            this.engine.pressRecordReady();
            this.engine.pressPause();
            return true;
        }
        if (cur === 'RECORD' || cur === 'RECORD_READY') {
            this.engine.pressPause();
            return true;
        }
        if (cur === 'PLAY') {
            this.engine.pressPause();
            this.engine.pressRecordReady();
            return true;
        }
        if (cur === 'PAUSE') {
            this.engine.pressRecordReady();
            return true;
        }
        return cur === 'RECORD_PAUSE';
    }
    pressRecord(hasArmedActiveTrack) {
        if (!hasArmedActiveTrack) {
            return false;
        }
        const cur = this.engine.getState();
        if (cur === 'REWIND' || cur === 'FAST_FORWARD' || cur === 'ZERO_RETURN') {
            return false;
        }
        this.syncPitchLock('RECORD');
        this.engine.pressRecord();
        return this.engine.getState() === 'RECORD';
    }
    punchOutToPlay() {
        this.recMuteActive = false;
        this.syncPitchLock('PLAY');
        this.engine.punchOutToPlay();
    }
    pressStop() {
        this.recMuteActive = false;
        this.engine.pressStop();
        this.syncPitchLock('STOP');
    }
    pressRewind() {
        this.recMuteActive = false;
        this.engine.pressRewind();
        this.syncPitchLock('REWIND');
    }
    pressFastForward() {
        this.recMuteActive = false;
        this.engine.pressFastForward();
        this.syncPitchLock('FAST_FORWARD');
    }
    pressZeroStop() {
        this.recMuteActive = false;
        this.setZeroReturnMode('stop');
        this.syncPitchLock('STOP');
        this.engine.pressZeroReturn();
    }
    pressZeroPlay() {
        this.recMuteActive = false;
        this.setZeroReturnMode('play');
        this.syncPitchLock('PLAY');
        this.engine.pressZeroReturn();
    }
    pressPause() {
        this.recMuteActive = false;
        this.engine.pressPause();
        this.syncPitchLock();
    }
    seekToMeters(targetMeters) {
        this.recMuteActive = false;
        this.engine.seekToMeters(targetMeters);
        this.syncPitchLock();
    }
    restoreSnapshot(snapshot) {
        this.engine.restoreSnapshot(snapshot);
        if (snapshot.zeroReturnMode === 'play' || snapshot.zeroReturnMode === 'stop') {
            this.zeroReturnMode = snapshot.zeroReturnMode;
        }
        if (snapshot.state !== 'RECORD') {
            this.recMuteActive = false;
        }
        this.syncPitchLock();
    }
    getPositionMeters() {
        return this.engine.getPositionMeters();
    }
    getState() {
        return this.engine.getState();
    }
    stepMotionSample(dtSeconds, outSnap) {
        this.syncPitchLock();
        const reachedTapeLimit = this.engine.stepMotionSample(dtSeconds, outSnap);
        if (outSnap.state !== 'RECORD') {
            this.recMuteActive = false;
        }
        return reachedTapeLimit;
    }
    fillBaseSnapshot(outSnap) {
        return this.engine.fillSnapshot(outSnap);
    }
    step(dtSeconds) {
        this.syncPitchLock();
        const stepResult = this.engine.step(dtSeconds);
        if (stepResult.snapshot.state !== 'RECORD') {
            this.recMuteActive = false;
        }
        return {
            stepResult,
            snapshot: this.buildSnapshot(stepResult.snapshot),
        };
    }
    getSnapshot() {
        return this.buildSnapshot(this.engine.getSnapshot());
    }
    buildSnapshot(base) {
        const locked = this.isPitchLockedByStereoRecord(base.state);
        return {
            ...base,
            recMuteActive: this.recMuteActive && base.state === 'RECORD',
            zeroReturnMode: this.zeroReturnMode,
            mechanicalCounter: this.computeMechanicalCounter(base.positionMeters, base.zeroReferenceMeters),
            requestedPitchFraction: this.requestedPitchFraction,
            effectivePitchFraction: locked ? 0 : this.requestedPitchFraction,
            pitchLockedByStereoRecord: locked,
        };
    }
}
exports.Mt44TransportController = Mt44TransportController;
