"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.resolveSignalArchitecture = resolveSignalArchitecture;
exports.validateSessionSignalArchitecture = validateSessionSignalArchitecture;
function resolveSignalArchitecture(hardwareConfig) {
    if (hardwareConfig.signalArchitecture) {
        return hardwareConfig.signalArchitecture;
    }
    if (hardwareConfig.capabilities.signalArchitecture) {
        return hardwareConfig.capabilities.signalArchitecture;
    }
    const mixerChannels = hardwareConfig.controls.channelCount;
    const recorderTracks = hardwareConfig.controls.trackCount;
    const playbackChannels = hardwareConfig.controls.trackCount;
    const auxSends = hardwareConfig.controls.auxSendCount ?? 1;
    const auxReturns = hardwareConfig.controls.hasDualAuxIn ? 2 : 1;
    return {
        mixerChannels,
        recorderTracks,
        playbackChannels,
        masterOutputs: 2,
        auxSends,
        auxReturns,
        architectureSummary: `${mixerChannels} ch consola → ${recorderTracks} pistas grabador / ${playbackChannels} ch reproducción / Master 2 (L/R) / ${auxSends} AUX`,
    };
}
function validateSessionSignalArchitecture(session, hardwareConfig) {
    const arch = resolveSignalArchitecture(hardwareConfig);
    const channels = session.mixer?.channels ?? session.channels ?? [];
    const violations = [];
    const mixerOnlyChannels = [];
    if (channels.length !== arch.mixerChannels) {
        violations.push(`La consola de ${hardwareConfig.identity.shortName} tiene ${arch.mixerChannels} canales de mezcla, pero la sesión declara ${channels.length}.`);
    }
    if (session.tracks.length !== arch.recorderTracks) {
        violations.push(`El grabador físico de ${hardwareConfig.identity.shortName} tiene ${arch.recorderTracks} pistas, pero la sesión declara ${session.tracks.length}.`);
    }
    for (let i = 0; i < channels.length; i++) {
        const ch = channels[i];
        const chNum = ch.id ?? i + 1;
        if (chNum > arch.playbackChannels) {
            mixerOnlyChannels.push(chNum);
            if (ch.inputSelect === 'tape') {
                violations.push(`Canal de consola ${chNum} no tiene pista de reproducción física (pistas disponibles: 1–${arch.playbackChannels}); no puede seleccionarse en modo TAPE.`);
            }
        }
    }
    return {
        valid: violations.length === 0,
        architecture: arch,
        mixerOnlyChannels,
        violations,
    };
}
