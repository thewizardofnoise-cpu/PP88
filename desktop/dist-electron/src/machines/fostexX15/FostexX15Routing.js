"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.resolveFostexX15RecordingRouting = resolveFostexX15RecordingRouting;
exports.resolveFostexX15ExtensionRouting = resolveFostexX15ExtensionRouting;
exports.detectFostexX15PingPongFeedback = detectFostexX15PingPongFeedback;
const Machine_1 = require("../Machine");
/**
 * Resuelve el enrutamiento de grabación desde los selectores 4×2 del Fostex X-15:
 *  - Canal A (index 0): solo puede grabar en Pista 1 o Pista 3 (SAFE/OFF por defecto).
 *  - Canal B (index 1): solo puede grabar en Pista 2 o Pista 4 (SAFE/OFF por defecto).
 *  - Máximo 2 pistas grabando simultáneamente.
 */
function resolveFostexX15RecordingRouting(_mode, channels, availablePhysicalInputs) {
    const chA = channels[0];
    const chB = channels[1];
    const assignments = [];
    const armedTrackIndices = [];
    let requiredExternalInputs = 0;
    if (chA && chA.inputSelect !== 'off' && chA.recArmed !== false) {
        const targetA = chA.busLAssign === 1 || chA.busLAssign === 3 ? chA.busLAssign : 'off';
        if (targetA === 1 || targetA === 3) {
            const trackIdx = (targetA - 1);
            assignments.push({
                trackIndex: trackIdx,
                sourceType: 'bus-l',
                contributingChannels: [0],
            });
            armedTrackIndices.push(trackIdx);
            if ((0, Machine_1.isExternalChannelInput)(chA.inputSelect)) {
                requiredExternalInputs++;
            }
        }
    }
    if (chB && chB.inputSelect !== 'off' && chB.recArmed !== false) {
        const targetB = chB.busRAssign === 2 || chB.busRAssign === 4 ? chB.busRAssign : 'off';
        if (targetB === 2 || targetB === 4) {
            const trackIdx = (targetB - 1);
            assignments.push({
                trackIndex: trackIdx,
                sourceType: 'bus-r',
                contributingChannels: [1],
            });
            armedTrackIndices.push(trackIdx);
            if ((0, Machine_1.isExternalChannelInput)(chB.inputSelect)) {
                requiredExternalInputs++;
            }
        }
    }
    const maxPhysical = Math.max(0, Math.floor(availablePhysicalInputs));
    if (requiredExternalInputs > maxPhysical) {
        return {
            valid: false,
            error: `El hardware actual expone ${availablePhysicalInputs} entrada(s) física(s); no pueden grabarse ${requiredExternalInputs} canales MIC/LINE simultáneamente en el X-15.`,
            assignments: [],
            armedTrackIndices: [],
        };
    }
    return {
        valid: true,
        assignments,
        armedTrackIndices,
    };
}
/**
 * Resuelve el enrutamiento directamente a partir de la extensión de sesión del Fostex X-15.
 */
function resolveFostexX15ExtensionRouting(ext, availablePhysicalInputs) {
    const assignments = [];
    const armedTrackIndices = [];
    let requiredExternalInputs = 0;
    const chA = ext.channels[0];
    if (chA.inputSelect !== 'off' && (chA.recAssign === 1 || chA.recAssign === 3)) {
        const trackIdx = (chA.recAssign - 1);
        assignments.push({
            trackIndex: trackIdx,
            sourceType: 'bus-l',
            contributingChannels: [0],
        });
        armedTrackIndices.push(trackIdx);
        if (chA.inputSelect !== 'remix') {
            requiredExternalInputs++;
        }
    }
    const chB = ext.channels[1];
    if (chB.inputSelect !== 'off' && (chB.recAssign === 2 || chB.recAssign === 4)) {
        const trackIdx = (chB.recAssign - 1);
        assignments.push({
            trackIndex: trackIdx,
            sourceType: 'bus-r',
            contributingChannels: [1],
        });
        armedTrackIndices.push(trackIdx);
        if (chB.inputSelect !== 'remix') {
            requiredExternalInputs++;
        }
    }
    const maxPhysical = Math.max(0, Math.floor(availablePhysicalInputs));
    if (requiredExternalInputs > maxPhysical) {
        return {
            valid: false,
            error: `El hardware actual expone ${availablePhysicalInputs} entrada(s) física(s); se necesitan ${requiredExternalInputs} entradas MIC/LINE activas.`,
            assignments: [],
            armedTrackIndices: [],
        };
    }
    return {
        valid: true,
        assignments,
        armedTrackIndices,
    };
}
/**
 * Detecta si la configuración actual de MONMIX + REMIX + REC TRACK crea el lazo de
 * realimentación advertido en el manual del Fostex X-15 (dejar abierto el GAIN MONMIX
 * de la pista destino mientras el canal A o B graba desde REMIX).
 */
function detectFostexX15PingPongFeedback(ext) {
    const tracks = [false, false, false, false];
    const warningTracks = [];
    const chA = ext.channels[0];
    if (chA.inputSelect === 'remix' &&
        (chA.recAssign === 1 || chA.recAssign === 3)) {
        const idx = (chA.recAssign - 1);
        const mon = ext.monmix[idx];
        // El canal A toma REMIX L (izquierda); incluso con pan a L o centro hay retorno significativo
        if (mon && mon.gain > 0.005 && mon.pan < 0.95) {
            tracks[idx] = true;
            warningTracks.push(chA.recAssign);
        }
    }
    const chB = ext.channels[1];
    if (chB.inputSelect === 'remix' &&
        (chB.recAssign === 2 || chB.recAssign === 4)) {
        const idx = (chB.recAssign - 1);
        const mon = ext.monmix[idx];
        // El canal B toma REMIX R (derecha)
        if (mon && mon.gain > 0.005 && mon.pan > -0.95) {
            tracks[idx] = true;
            warningTracks.push(chB.recAssign);
        }
    }
    return {
        active: warningTracks.length > 0,
        tracks,
        warningTracks,
    };
}
