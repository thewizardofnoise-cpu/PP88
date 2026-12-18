"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PERFORMANCE_PROFILE_LIST = exports.PERFORMANCE_PROFILES = exports.DEFAULT_PERFORMANCE_PROFILE = void 0;
exports.isPerformanceProfileId = isPerformanceProfileId;
exports.resolvePerformanceProfile = resolvePerformanceProfile;
exports.DEFAULT_PERFORMANCE_PROFILE = 'balanced';
exports.PERFORMANCE_PROFILES = {
    'low-latency': {
        id: 'low-latency',
        label: 'LOW LATENCY',
        shortLabel: 'Baja Latencia',
        description: 'Prioriza respuesta inmediata en monitoreo en vivo: hint interactive, buffer fallback 256, telemetría ágil (45 Hz), oversampling acotado a 2× e interpolación lineal de cinta.',
        audioContextLatencyHint: 'interactive',
        fallbackBufferSize: 256,
        telemetryRateHz: 45,
        maxOversamplingFactor: 2,
        tapeInterpolationMode: 'linear',
        enableSelectiveVectorization: true,
    },
    balanced: {
        id: 'balanced',
        label: 'BALANCED',
        shortLabel: 'Balanceado',
        description: 'Perfil de estudio predeterminado: hint balanced, buffer fallback 1024, telemetría 30 Hz, oversampling completo hasta 32× e interpolación nativa por máquina.',
        audioContextLatencyHint: 'balanced',
        fallbackBufferSize: 1024,
        telemetryRateHz: 30,
        maxOversamplingFactor: 32,
        tapeInterpolationMode: 'machine-default',
        enableSelectiveVectorization: true,
    },
    'high-quality': {
        id: 'high-quality',
        label: 'HIGH QUALITY',
        shortLabel: 'Alta Calidad',
        description: 'Máxima fidelidad para mezcla y masterización: hint playback, buffer fallback 2048, telemetría ligera (20 Hz), oversampling completo 32× e interpolación cúbica de cinta 4 puntos.',
        audioContextLatencyHint: 'playback',
        fallbackBufferSize: 2048,
        telemetryRateHz: 20,
        maxOversamplingFactor: 32,
        tapeInterpolationMode: 'cubic',
        enableSelectiveVectorization: true,
    },
};
exports.PERFORMANCE_PROFILE_LIST = [
    exports.PERFORMANCE_PROFILES['low-latency'],
    exports.PERFORMANCE_PROFILES.balanced,
    exports.PERFORMANCE_PROFILES['high-quality'],
];
function isPerformanceProfileId(value) {
    return value === 'low-latency' || value === 'balanced' || value === 'high-quality';
}
function resolvePerformanceProfile(profile) {
    if (profile && isPerformanceProfileId(profile)) {
        return exports.PERFORMANCE_PROFILES[profile];
    }
    return exports.PERFORMANCE_PROFILES[exports.DEFAULT_PERFORMANCE_PROFILE];
}
