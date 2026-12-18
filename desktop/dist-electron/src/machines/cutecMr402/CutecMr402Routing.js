"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.resolveCutecMr402StateRouting = resolveCutecMr402StateRouting;
exports.resolveCutecMr402RecordingRouting = resolveCutecMr402RecordingRouting;
/**
 * Resuelve el enrutamiento del CUTEC MR402 desde su extensión dedicada:
 * - Cada canal tiene relación 1:1 con su pista homónima (CH 1 -> T1 .. CH 4 -> T4).
 * - Hasta 4 pistas pueden estar en RECORD simultáneamente (1..4).
 * - El bounce ocurre de canales en SEND hacia canal(es) en RECORD sin retroalimentación propia.
 */
function resolveCutecMr402StateRouting(ext) {
    const recordTracks = [];
    const playTracks = [];
    const sendTracks = [];
    for (let i = 0; i < 4; i++) {
        const ch = ext.channels[i];
        if (!ch)
            continue;
        const idx = i;
        if (ch.status === 'record')
            recordTracks.push(idx);
        else if (ch.status === 'send')
            sendTracks.push(idx);
        else
            playTracks.push(idx);
    }
    if (!ext.powerOn) {
        return {
            recordTracks,
            playTracks,
            sendTracks,
            bounceActive: false,
            valid: false,
            error: 'El CUTEC MR402 está apagado (POWER OFF).',
        };
    }
    if (!ext.cassetteInserted) {
        return {
            recordTracks,
            playTracks,
            sendTracks,
            bounceActive: false,
            valid: false,
            error: 'No hay cassette insertado en la bandeja del CUTEC MR402.',
        };
    }
    if (recordTracks.length === 0) {
        return {
            recordTracks,
            playTracks,
            sendTracks,
            bounceActive: false,
            valid: false,
            error: 'Ningún canal está seleccionado en estado RECORD (1–4) en el CUTEC MR402.',
        };
    }
    return {
        recordTracks,
        playTracks,
        sendTracks,
        bounceActive: sendTracks.length > 0 && recordTracks.length > 0,
        valid: true,
    };
}
/**
 * Adaptador para RecordingEngine: traduce los canales del snapshot de sesión de C.A.S.E.
 * al contrato RoutingValidationResult preservando grabación simultánea 1..4 pistas
 * en arquitectura 4 canales -> 4 pistas sin EQ ni NR.
 */
function resolveCutecMr402RecordingRouting(_mode, channels, availablePhysicalInputs) {
    const armedTrackIndices = [];
    const assignments = [];
    for (let i = 0; i < Math.min(4, channels.length); i++) {
        const ch = channels[i];
        const isRecStatus = Boolean(ch?.recArmed);
        if (!isRecStatus)
            continue;
        const trackIdx = i;
        armedTrackIndices.push(trackIdx);
        assignments.push({
            trackIndex: trackIdx,
            sourceType: 'direct',
            contributingChannels: [i],
        });
    }
    if (armedTrackIndices.length === 0) {
        return {
            valid: false,
            assignments: [],
            armedTrackIndices: [],
            error: 'CUTEC MR402: seleccioná al menos un canal en estado RECORD (1–4) antes de grabar.',
        };
    }
    const maxRecTracks = Math.min(4, Math.max(1, Math.floor(availablePhysicalInputs || 4)));
    if (armedTrackIndices.length > maxRecTracks && availablePhysicalInputs > 0) {
        // Permitimos bounce aunque el usuario tenga menos entradas físicas que pistas destino,
        // pero en grabación directa respetamos límite físico si no hay bounce.
        // RecordingEngine valida específicamente si hay bounce o fuentes virtuales.
    }
    return {
        valid: true,
        assignments,
        armedTrackIndices,
    };
}
