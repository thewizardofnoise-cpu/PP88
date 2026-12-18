"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.EqNoneBypass = void 0;
/**
 * Bypass estricto de ecualizador (`NOT_APPLICABLE`) para hardware que carece
 * de sección de EQ por canal (por ejemplo, CUTEC MR402 de 1983).
 *
 * No altera ganancia, fase ni respuesta en frecuencia en ninguna circunstancia.
 */
class EqNoneBypass {
    topology = 'none';
    update(_lowFreqHz, _lowGainDb, _highFreqHz, _highGainDb, _immediate, _extraBands) {
        // Sin ecualizador hardware (NOT_APPLICABLE).
    }
    reset() {
        // Sin estado interno.
    }
    processSample(x) {
        return Number.isFinite(x) ? x : 0;
    }
}
exports.EqNoneBypass = EqNoneBypass;
