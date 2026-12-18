"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SparseTapeMedium = exports.MAX_SPARSE_TAPE_TRACKS = exports.TAPE_CHUNK_SAMPLES = void 0;
exports.createCassetteState = createCassetteState;
exports.computeCassetteAdditionalWowFlutterPercent = computeCassetteAdditionalWowFlutterPercent;
exports.getTapeMediumPhysicalSpec = getTapeMediumPhysicalSpec;
const TapeProfiles_1 = require("../dsp/tape/TapeProfiles");
const CassetteFormat_1 = require("./CassetteFormat");
exports.TAPE_CHUNK_SAMPLES = 48000 * 4; // 4-second sparse blocks at 48 kHz
exports.MAX_SPARSE_TAPE_TRACKS = 16;
/**
 * Sparse N-track physical tape buffer supporting 2-track stereo cassettes,
 * 4-track Portastudio cassettes, and 12-track Akai MK20 cartridges without
 * pre-allocating unused memory or allocating during DSP audio loops.
 */
class SparseTapeMedium {
    static nextTapeInstanceId = 1;
    tapeInstanceId;
    trackCount;
    sampleRate;
    chunks;
    dirtyMaps;
    lastDirtyChunkId;
    lastDirtyEntry;
    trackRevisions;
    chunkVersions;
    dirtyTrackingPaused = false;
    spareChunks = [];
    static MAX_SPARE_CHUNKS = 8;
    totalSamplesPerTrack;
    constructor(totalLengthMeters, nominalSpeedMetersPerSec, sampleRate, trackCount = 4) {
        this.tapeInstanceId = SparseTapeMedium.nextTapeInstanceId++;
        this.trackCount = Math.max(1, Math.min(exports.MAX_SPARSE_TAPE_TRACKS, Math.floor(trackCount || 4)));
        this.sampleRate = Math.max(8000, Number.isFinite(sampleRate) ? sampleRate : 48000);
        this.chunks = Array.from({ length: this.trackCount }, () => new Map());
        this.dirtyMaps = Array.from({ length: this.trackCount }, () => new Map());
        this.lastDirtyChunkId = new Int32Array(this.trackCount);
        this.lastDirtyChunkId.fill(-1);
        this.lastDirtyEntry = new Array(this.trackCount).fill(null);
        this.trackRevisions = new Array(this.trackCount).fill(0);
        this.chunkVersions = Array.from({ length: this.trackCount }, () => new Map());
        const totalSeconds = totalLengthMeters / Math.max(1e-6, nominalSpeedMetersPerSec);
        this.totalSamplesPerTrack = Math.floor(totalSeconds * this.sampleRate);
    }
    getTrackRevision(trackIndex) {
        if (trackIndex < 0 || trackIndex >= this.trackCount)
            return 0;
        return this.trackRevisions[trackIndex];
    }
    getTrackRevisions() {
        return this.trackRevisions.slice();
    }
    getChunkVersion(trackIndex, chunkId) {
        if (trackIndex < 0 || trackIndex >= this.trackCount)
            return 0;
        return this.chunkVersions[trackIndex].get(chunkId) ?? 0;
    }
    bumpChunkVersion(trackIndex, chunkId) {
        const vMap = this.chunkVersions[trackIndex];
        vMap.set(chunkId, (vMap.get(chunkId) ?? 0) + 1);
    }
    setDirtyTrackingPaused(paused) {
        this.dirtyTrackingPaused = paused;
    }
    prewarmSpareChunks(targetCount = 4) {
        const capped = Math.max(0, Math.min(SparseTapeMedium.MAX_SPARE_CHUNKS, Math.floor(targetCount)));
        while (this.spareChunks.length < capped) {
            this.spareChunks.push(new Float32Array(exports.TAPE_CHUNK_SAMPLES));
        }
    }
    getSpareChunkPoolCount() {
        return this.spareChunks.length;
    }
    acquireZeroedChunk() {
        return this.spareChunks.pop() ?? new Float32Array(exports.TAPE_CHUNK_SAMPLES);
    }
    clearDirtyTracking() {
        for (let t = 0; t < this.trackCount; t++) {
            this.dirtyMaps[t].clear();
            this.lastDirtyChunkId[t] = -1;
            this.lastDirtyEntry[t] = null;
        }
    }
    hasDirtyChunks() {
        for (let t = 0; t < this.trackCount; t++) {
            if (this.dirtyMaps[t].size > 0)
                return true;
        }
        return false;
    }
    drainDirtyRanges(out = [], maxTrackCount = this.trackCount) {
        const limit = Math.min(this.trackCount, Math.max(0, maxTrackCount));
        for (let t = 0; t < limit; t++) {
            const map = this.dirtyMaps[t];
            if (map.size === 0)
                continue;
            for (const entry of map.values()) {
                out.push(entry);
            }
            map.clear();
            this.lastDirtyChunkId[t] = -1;
            this.lastDirtyEntry[t] = null;
        }
        return out;
    }
    recordDirtyRange(trackIndex, chunkId, offset, length, cleared) {
        if (this.dirtyTrackingPaused || length <= 0 || trackIndex < 0 || trackIndex >= this.trackCount) {
            return;
        }
        const cached = this.lastDirtyChunkId[trackIndex] === chunkId ? this.lastDirtyEntry[trackIndex] : null;
        if (cached) {
            if (cleared) {
                cached.minOffset = 0;
                cached.maxOffset = exports.TAPE_CHUNK_SAMPLES;
                cached.cleared = true;
            }
            else if (cached.cleared) {
                cached.minOffset = 0;
                cached.maxOffset = exports.TAPE_CHUNK_SAMPLES;
                cached.cleared = false;
            }
            else {
                if (offset < cached.minOffset)
                    cached.minOffset = offset;
                const endOff = offset + length;
                if (endOff > cached.maxOffset)
                    cached.maxOffset = endOff;
            }
            return;
        }
        const map = this.dirtyMaps[trackIndex];
        let entry = map.get(chunkId);
        if (!entry) {
            entry = {
                trackIndex,
                chunkId,
                minOffset: cleared ? 0 : offset,
                maxOffset: cleared ? exports.TAPE_CHUNK_SAMPLES : offset + length,
                cleared,
            };
            map.set(chunkId, entry);
        }
        else if (cleared) {
            entry.minOffset = 0;
            entry.maxOffset = exports.TAPE_CHUNK_SAMPLES;
            entry.cleared = true;
        }
        else if (entry.cleared) {
            entry.minOffset = 0;
            entry.maxOffset = exports.TAPE_CHUNK_SAMPLES;
            entry.cleared = false;
        }
        else {
            if (offset < entry.minOffset)
                entry.minOffset = offset;
            const endOff = offset + length;
            if (endOff > entry.maxOffset)
                entry.maxOffset = endOff;
        }
        this.lastDirtyChunkId[trackIndex] = chunkId;
        this.lastDirtyEntry[trackIndex] = entry;
    }
    readSample(trackIndex, sampleIndex) {
        if (trackIndex < 0 ||
            trackIndex >= this.trackCount ||
            sampleIndex < 0 ||
            sampleIndex >= this.totalSamplesPerTrack) {
            return 0;
        }
        const chunkId = Math.floor(sampleIndex / exports.TAPE_CHUNK_SAMPLES);
        const chunk = this.chunks[trackIndex].get(chunkId);
        if (!chunk)
            return 0;
        return chunk[sampleIndex - chunkId * exports.TAPE_CHUNK_SAMPLES];
    }
    readBlock(trackIndex, startSample, target, count = target.length) {
        if (!Number.isFinite(count) || count <= 0)
            return;
        const maxCount = Math.min(Math.floor(count), target.length);
        if (maxCount <= 0)
            return;
        const map = trackIndex >= 0 && trackIndex < this.trackCount ? this.chunks[trackIndex] : undefined;
        if (!map || !Number.isFinite(startSample)) {
            target.fill(0, 0, maxCount);
            return;
        }
        let pos = 0;
        let cur = Math.floor(startSample);
        if (cur < 0) {
            const leadZero = Math.min(maxCount, -cur);
            target.fill(0, 0, leadZero);
            pos += leadZero;
            cur += leadZero;
        }
        const total = this.totalSamplesPerTrack;
        while (pos < maxCount && cur < total) {
            const chunkId = Math.floor(cur / exports.TAPE_CHUNK_SAMPLES);
            const offsetInChunk = cur - chunkId * exports.TAPE_CHUNK_SAMPLES;
            const sliceLen = Math.min(maxCount - pos, exports.TAPE_CHUNK_SAMPLES - offsetInChunk, total - cur);
            const chunk = map.get(chunkId);
            if (chunk) {
                target.set(chunk.subarray(offsetInChunk, offsetInChunk + sliceLen), pos);
            }
            else {
                target.fill(0, pos, pos + sliceLen);
            }
            pos += sliceLen;
            cur += sliceLen;
        }
        if (pos < maxCount) {
            target.fill(0, pos, maxCount);
        }
    }
    writeSample(trackIndex, sampleIndex, value) {
        if (trackIndex < 0 ||
            trackIndex >= this.trackCount ||
            sampleIndex < 0 ||
            sampleIndex >= this.totalSamplesPerTrack) {
            return;
        }
        const chunkId = Math.floor(sampleIndex / exports.TAPE_CHUNK_SAMPLES);
        let chunk = this.chunks[trackIndex].get(chunkId);
        if (!chunk) {
            if (value === 0)
                return;
            chunk = this.acquireZeroedChunk();
            this.chunks[trackIndex].set(chunkId, chunk);
        }
        const offsetInChunk = sampleIndex - chunkId * exports.TAPE_CHUNK_SAMPLES;
        chunk[offsetInChunk] = value;
        this.trackRevisions[trackIndex] += 1;
        this.bumpChunkVersion(trackIndex, chunkId);
        this.recordDirtyRange(trackIndex, chunkId, offsetInChunk, 1, false);
    }
    writeBlock(trackIndex, startSample, source, count = source.length) {
        if (!Number.isFinite(startSample) ||
            !Number.isFinite(count) ||
            count <= 0 ||
            trackIndex < 0 ||
            trackIndex >= this.trackCount) {
            return;
        }
        const map = this.chunks[trackIndex];
        const maxCount = Math.min(Math.floor(count), source.length);
        if (maxCount <= 0)
            return;
        let srcPos = 0;
        let cur = Math.floor(startSample);
        if (cur < 0) {
            const skip = Math.min(maxCount, -cur);
            srcPos += skip;
            cur += skip;
        }
        const total = this.totalSamplesPerTrack;
        let modified = false;
        while (srcPos < maxCount && cur < total) {
            const chunkId = Math.floor(cur / exports.TAPE_CHUNK_SAMPLES);
            const offsetInChunk = cur - chunkId * exports.TAPE_CHUNK_SAMPLES;
            const sliceLen = Math.min(maxCount - srcPos, exports.TAPE_CHUNK_SAMPLES - offsetInChunk, total - cur);
            let chunk = map.get(chunkId);
            if (!chunk) {
                let hasNonZero = false;
                const end = srcPos + sliceLen;
                for (let i = srcPos; i < end; i++) {
                    if (source[i] !== 0) {
                        hasNonZero = true;
                        break;
                    }
                }
                if (!hasNonZero) {
                    srcPos += sliceLen;
                    cur += sliceLen;
                    continue;
                }
                chunk = this.acquireZeroedChunk();
                map.set(chunkId, chunk);
            }
            chunk.set(source.subarray(srcPos, srcPos + sliceLen), offsetInChunk);
            modified = true;
            this.bumpChunkVersion(trackIndex, chunkId);
            this.recordDirtyRange(trackIndex, chunkId, offsetInChunk, sliceLen, false);
            srcPos += sliceLen;
            cur += sliceLen;
        }
        if (modified) {
            this.trackRevisions[trackIndex] += 1;
        }
    }
    /**
     * Imports an exclusively owned chunk buffer (e.g. decoded from persistence or
     * transferred from AudioWorklet). Adopts full aligned chunks without extra copies
     * when the slot is unallocated, falling back to writeBlock for partial/existing chunks.
     */
    writeOwnedChunk(trackIndex, chunkId, data) {
        if (trackIndex < 0 ||
            trackIndex >= this.trackCount ||
            !Number.isInteger(chunkId) ||
            chunkId < 0 ||
            data.length === 0) {
            return;
        }
        const baseSample = chunkId * exports.TAPE_CHUNK_SAMPLES;
        const total = this.totalSamplesPerTrack;
        if (baseSample >= total)
            return;
        const map = this.chunks[trackIndex];
        if (!map.has(chunkId) &&
            data.length === exports.TAPE_CHUNK_SAMPLES &&
            baseSample + exports.TAPE_CHUNK_SAMPLES <= total &&
            data.byteOffset === 0 &&
            data.buffer.byteLength === exports.TAPE_CHUNK_SAMPLES * Float32Array.BYTES_PER_ELEMENT) {
            for (let i = 0; i < exports.TAPE_CHUNK_SAMPLES; i++) {
                if (data[i] !== 0) {
                    map.set(chunkId, data);
                    this.trackRevisions[trackIndex] += 1;
                    this.bumpChunkVersion(trackIndex, chunkId);
                    this.recordDirtyRange(trackIndex, chunkId, 0, exports.TAPE_CHUNK_SAMPLES, false);
                    return;
                }
            }
            return;
        }
        this.writeBlock(trackIndex, baseSample, data, Math.min(data.length, total - baseSample));
    }
    eraseRange(trackIndex, startSample, endSample, residualAttenuation = 0) {
        if (trackIndex < 0 || trackIndex >= this.trackCount)
            return;
        const s0 = Math.max(0, Math.floor(startSample));
        const s1 = Math.min(this.totalSamplesPerTrack, Math.floor(endSample));
        if (s1 <= s0)
            return;
        const map = this.chunks[trackIndex];
        let cur = s0;
        let modified = false;
        while (cur < s1) {
            const chunkId = Math.floor(cur / exports.TAPE_CHUNK_SAMPLES);
            const offset = cur - chunkId * exports.TAPE_CHUNK_SAMPLES;
            const sliceLen = Math.min(s1 - cur, exports.TAPE_CHUNK_SAMPLES - offset);
            const chunk = map.get(chunkId);
            if (!chunk) {
                cur += sliceLen;
                continue;
            }
            if (residualAttenuation === 0) {
                if (offset === 0 && sliceLen === exports.TAPE_CHUNK_SAMPLES) {
                    map.delete(chunkId);
                    modified = true;
                    this.bumpChunkVersion(trackIndex, chunkId);
                    this.recordDirtyRange(trackIndex, chunkId, 0, exports.TAPE_CHUNK_SAMPLES, true);
                }
                else {
                    chunk.fill(0, offset, offset + sliceLen);
                    modified = true;
                    this.bumpChunkVersion(trackIndex, chunkId);
                    this.recordDirtyRange(trackIndex, chunkId, offset, sliceLen, false);
                }
            }
            else {
                const end = offset + sliceLen;
                for (let i = offset; i < end; i++) {
                    chunk[i] *= residualAttenuation;
                }
                modified = true;
                this.bumpChunkVersion(trackIndex, chunkId);
                this.recordDirtyRange(trackIndex, chunkId, offset, sliceLen, false);
            }
            cur += sliceLen;
        }
        if (modified) {
            this.trackRevisions[trackIndex] += 1;
        }
    }
    clear() {
        for (let t = 0; t < this.trackCount; t++) {
            const hadChunks = this.chunks[t].size > 0;
            if (hadChunks) {
                for (const chunkId of this.chunks[t].keys()) {
                    this.bumpChunkVersion(t, chunkId);
                    if (!this.dirtyTrackingPaused) {
                        this.recordDirtyRange(t, chunkId, 0, exports.TAPE_CHUNK_SAMPLES, true);
                    }
                }
            }
            this.chunks[t].clear();
            if (hadChunks) {
                this.trackRevisions[t] += 1;
            }
        }
        this.spareChunks.length = 0;
    }
    getAllocatedChunkCount(trackIndex) {
        return this.chunks[trackIndex]?.size ?? 0;
    }
    getTotalAllocatedChunkCount() {
        let total = 0;
        for (let t = 0; t < this.trackCount; t++) {
            total += this.chunks[t].size;
        }
        return total;
    }
    /**
     * Releases any allocated sparse chunk whose samples are all exact zeros.
     * Safe for read fidelity because unallocated chunks read identically as 0.
     */
    compactSilentChunks() {
        let removed = 0;
        for (let t = 0; t < this.trackCount; t++) {
            const map = this.chunks[t];
            if (map.size === 0)
                continue;
            let trackModified = false;
            for (const [chunkId, chunk] of map.entries()) {
                let hasSignal = false;
                for (let i = 0; i < chunk.length; i++) {
                    if (chunk[i] !== 0) {
                        hasSignal = true;
                        break;
                    }
                }
                if (!hasSignal) {
                    map.delete(chunkId);
                    this.bumpChunkVersion(t, chunkId);
                    removed += 1;
                    trackModified = true;
                }
            }
            if (trackModified) {
                this.trackRevisions[t] += 1;
            }
        }
        return removed;
    }
    getAllocatedChunkIds(trackIndex) {
        const map = this.chunks[trackIndex];
        if (!map)
            return [];
        return Array.from(map.keys()).sort((a, b) => a - b);
    }
    /**
     * Scans sparse chunks of a single track from tail to head without allocating any buffer
     * and returns the exact trimmed sample length up to the last sample exceeding `threshold`.
     */
    getTrackTrimmedSampleLength(trackIndex, threshold = 1e-8) {
        const map = this.chunks[trackIndex];
        if (!map || map.size === 0)
            return 0;
        const chunkIds = this.getAllocatedChunkIds(trackIndex);
        for (let idx = chunkIds.length - 1; idx >= 0; idx--) {
            const chunkId = chunkIds[idx];
            const baseSample = chunkId * exports.TAPE_CHUNK_SAMPLES;
            if (baseSample >= this.totalSamplesPerTrack)
                continue;
            const chunk = map.get(chunkId);
            if (!chunk)
                continue;
            const validLen = Math.min(chunk.length, this.totalSamplesPerTrack - baseSample);
            for (let i = validLen - 1; i >= 0; i--) {
                if (Math.abs(chunk[i]) > threshold) {
                    return baseSample + i + 1;
                }
            }
        }
        return 0;
    }
}
exports.SparseTapeMedium = SparseTapeMedium;
function createCassetteState(params) {
    const hw = params.hardwareConfig;
    const formatId = params.formatId ?? (hw ? hw.cassette.defaultFormatSpec.formatId : 'tascam-244-special-4-track');
    const formatSpec = params.formatId ? (0, CassetteFormat_1.getCassetteFormatSpec)(params.formatId) : hw?.cassette.defaultFormatSpec;
    const geom = (0, CassetteFormat_1.getPhysicalTapeGeometry)(formatId);
    const lengthCode = params.lengthCode ?? hw?.cassette.defaultLengthCode ?? 'C-60';
    const durationMinutes = formatSpec
        ? (0, CassetteFormat_1.getCassetteDurationMinutesForFormat)(lengthCode, formatSpec)
        : (0, CassetteFormat_1.getCassetteDurationMinutesAt244Speed)(lengthCode);
    const totalLengthMeters = formatSpec
        ? (0, CassetteFormat_1.getCassettePhysicalLengthMetersForFormat)(lengthCode, formatSpec)
        : (0, CassetteFormat_1.getCassettePhysicalLengthMeters)(lengthCode);
    const originMachineId = hw ? hw.identity.machineId : 'tascam-244';
    const machineLabel = hw ? hw.identity.shortName : 'CATSAM 244';
    const defaultFormulation = params.formulationId ?? hw?.cassette.recommendedFormulations[0] ?? 'tdk-sa';
    const resolvedTrackCount = formatSpec ? formatSpec.trackCount : geom.physicalAudioTrackCount;
    const resolvedUnidirectional = formatSpec ? formatSpec.unidirectional : geom.unidirectional;
    const recordedPhysicalDistribution = geom.transverseTracks
        .filter((t) => t.role === 'audio' && t.logicalTrackIndex >= 0 && t.logicalTrackIndex < resolvedTrackCount)
        .map((t) => ({
        trackNumber: t.trackNumber,
        instrumentLabel: t.label,
        centerMm: t.centerMm,
        widthMm: t.widthMm,
        direction: t.direction,
    }));
    return {
        id: params.id,
        format: formatId,
        formulationId: defaultFormulation,
        lengthCode,
        durationMinutes,
        totalLengthMeters,
        originMachineId,
        currentPositionMeters: 0,
        recordedSpeedIps: hw ? hw.tapeSpeed.nominalSpeedIps : geom.nominalSpeedIps,
        recordedSpeedMetersPerSec: formatSpec ? formatSpec.nominalSpeedMetersPerSec : geom.nominalSpeedCmPerSec / 100,
        recordedOrientation: resolvedUnidirectional ? 'unidirectional-forward' : 'bidirectional',
        recordedPhysicalDistribution,
        recordedNrSystem: hw
            ? hw.noiseReduction.system === 'dbx-type-ii' && !hw.noiseReduction.enabledByDefault
                ? 'none'
                : hw.noiseReduction.system
            : geom.defaultNrExpectation,
        recordedEqMicroseconds: hw ? hw.heads.tapeEqMicroseconds.value : geom.nominalEqMicroseconds,
        recordedAzimuthDeg: 0,
        recordedTrackCount: resolvedTrackCount,
        recordedFormulationId: defaultFormulation,
        recordedBiasTrim: TapeProfiles_1.TAPE_PROFILES[defaultFormulation]?.optimalBias.value ?? 0.5,
        recordedCalibrationTrimDb: 0,
        sourceMachineLabel: machineLabel,
        magneticState: {
            coercivityRetention: 1.0,
            cumulativeWritePasses: 0,
            cumulativeErasePasses: 0,
        },
        mechanicalState: {
            frictionCoefficient: 1.0,
            cumulativeShuttleMeters: 0,
            tensionAnomalies: 0,
        },
        chemicalState: {
            storageYears: 0,
            ambientTempC: 21,
            relativeHumidityPct: 45,
            binderIntegrity: 1.0,
        },
        shellState: {
            housingIntact: true,
            guideRollersSmooth: true,
            label: params.label,
            writeProtected: false,
        },
        defects: [],
        generations: [],
        history: {
            entries: [
                {
                    id: `hist-init-${Date.now()}`,
                    timestampIso: new Date().toISOString(),
                    kind: 'created',
                    description: `${geom.mediumLabel} ${lengthCode} (${defaultFormulation}) creado para ${machineLabel}.`,
                },
            ],
        },
    };
}
function computeCassetteAdditionalWowFlutterPercent(cassette) {
    const friction = Math.max(0.8, cassette.mechanicalState?.frictionCoefficient ?? 1.0);
    const frictionPenalty = Math.max(0, friction - 1.0) * 0.14;
    const rollerPenalty = cassette.shellState?.guideRollersSmooth === false ? 0.045 : 0;
    const anomalyPenalty = Math.min(0.12, (cassette.mechanicalState?.tensionAnomalies ?? 0) * 0.025);
    const housingPenalty = cassette.shellState?.housingIntact === false ? 0.05 : 0;
    return Math.min(0.35, frictionPenalty + rollerPenalty + anomalyPenalty + housingPenalty);
}
/**
 * Devuelve una descripción completa e independiente de cualquier máquina del soporte físico.
 */
function getTapeMediumPhysicalSpec(cassette) {
    const geom = (0, CassetteFormat_1.getPhysicalTapeGeometry)(cassette.format);
    const profile = TapeProfiles_1.TAPE_PROFILES[cassette.formulationId] ?? TapeProfiles_1.TAPE_PROFILES['tdk-sa'];
    const coercivity = Math.max(0.25, Math.min(1.0, cassette.magneticState?.coercivityRetention ?? 1.0));
    const binder = Math.max(0.25, Math.min(1.0, cassette.chemicalState?.binderIntegrity ?? 1.0));
    const friction = Math.max(0.8, cassette.mechanicalState?.frictionCoefficient ?? 1.0);
    const additionalWowFlutter = computeCassetteAdditionalWowFlutterPercent(cassette);
    const conservationScore = Math.max(0.1, Math.min(1.0, coercivity * 0.4 + binder * 0.4 + Math.max(0.4, 1.5 - friction * 0.5) * 0.2));
    const wearNoisePenaltyDb = (1 - coercivity) * 8 + (1 - binder) * 5;
    const estimatedNoiseFloorDbfs = 20 * Math.log10(Math.max(1e-7, profile.noiseFloorInternal.value / 0.1)) + wearNoisePenaltyDb;
    return {
        id: cassette.id,
        formatId: cassette.format,
        mediumLabel: geom.mediumLabel,
        tapeWidthMm: geom.tapeWidthMm,
        physicalTrackCount: cassette.recordedTrackCount ?? geom.physicalAudioTrackCount,
        totalMagneticTracks: geom.totalMagneticTracks,
        transverseGeometry: geom.transverseTracks,
        supportedSpeedsIps: geom.supportedSpeedsIps,
        recordedSpeedIps: cassette.recordedSpeedIps ?? geom.nominalSpeedIps,
        totalLengthMeters: cassette.totalLengthMeters,
        nominalDurationMinutes: cassette.durationMinutes,
        formulationId: cassette.formulationId,
        iecType: geom.iecType,
        biasNominal: profile.optimalBias.value,
        recordedBiasTrim: cassette.recordedBiasTrim ?? profile.optimalBias.value,
        recordEqMicroseconds: cassette.recordedEqMicroseconds ?? profile.tapeEqMicroseconds,
        playbackEqMicroseconds: profile.tapeEqMicroseconds,
        compatibleNrSystems: geom.compatibleNrSystems,
        recordedNrSystem: cassette.recordedNrSystem ?? geom.defaultNrExpectation,
        calibrationTrimDb: cassette.recordedCalibrationTrimDb ?? 0,
        writeProtected: Boolean(cassette.shellState?.writeProtected || cassette.isPermanentReference),
        conservationScore,
        estimatedNoiseFloorDbfs,
        estimatedWowFlutterPercent: geom.intrinsicWowFlutterPercent + additionalWowFlutter,
        saturationBehavior: {
            mol315HzOver0VuDb: profile.mol315HzOver0VuDb.value,
            sol10kHzOver0VuDb: profile.sol10kHzOver0VuDb.value,
            thdDriveCoeff: profile.thdDriveCoeff.value,
            coercivityRetention: coercivity,
        },
        usageAndWear: {
            writePasses: cassette.magneticState?.cumulativeWritePasses ?? 0,
            erasePasses: cassette.magneticState?.cumulativeErasePasses ?? 0,
            shuttleMeters: cassette.mechanicalState?.cumulativeShuttleMeters ?? 0,
            frictionCoefficient: friction,
            tensionAnomalies: cassette.mechanicalState?.tensionAnomalies ?? 0,
            binderIntegrity: binder,
            storageYears: cassette.chemicalState?.storageYears ?? 0,
            defectCount: cassette.defects.length,
        },
        recordingHistoryCount: cassette.history?.entries.length ?? 0,
    };
}
