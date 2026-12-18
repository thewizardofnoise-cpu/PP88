"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createInitialTrackStates = createInitialTrackStates;
function createInitialTrackStates(trackCount = 4) {
    const safeCount = Math.max(1, Math.min(16, Math.floor(trackCount || 4)));
    const makeTrack = (id) => ({
        id,
        recordings: [],
        dbx: {
            encoderActive: true,
            decoderActive: true,
            rmsEnvelope: 0,
        },
        calibration: {
            recordSensitivityTrimDb: 0,
            playbackGainTrimDb: 0,
        },
        playbackEnabled: true,
    });
    const tracks = [];
    for (let i = 1; i <= safeCount; i++) {
        tracks.push(makeTrack(i));
    }
    return tracks;
}
