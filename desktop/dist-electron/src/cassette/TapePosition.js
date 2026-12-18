"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.metersToNominalSeconds = metersToNominalSeconds;
exports.nominalSecondsToMeters = nominalSecondsToMeters;
exports.metersToSampleIndex = metersToSampleIndex;
exports.sampleIndexToMeters = sampleIndexToMeters;
exports.fillReelGeometry = fillReelGeometry;
exports.computeReelGeometry = computeReelGeometry;
const CassetteFormat_1 = require("./CassetteFormat");
function metersToNominalSeconds(positionMeters, nominalSpeedMetersPerSec = CassetteFormat_1.TASCAM_244_CASSETTE_FORMAT.nominalSpeedMetersPerSec) {
    return positionMeters / nominalSpeedMetersPerSec;
}
function nominalSecondsToMeters(seconds, nominalSpeedMetersPerSec = CassetteFormat_1.TASCAM_244_CASSETTE_FORMAT.nominalSpeedMetersPerSec) {
    return seconds * nominalSpeedMetersPerSec;
}
function metersToSampleIndex(positionMeters, sampleRate, nominalSpeedMetersPerSec = CassetteFormat_1.TASCAM_244_CASSETTE_FORMAT.nominalSpeedMetersPerSec) {
    return Math.floor(metersToNominalSeconds(positionMeters, nominalSpeedMetersPerSec) * sampleRate);
}
function sampleIndexToMeters(sampleIndex, sampleRate, nominalSpeedMetersPerSec = CassetteFormat_1.TASCAM_244_CASSETTE_FORMAT.nominalSpeedMetersPerSec) {
    return nominalSecondsToMeters(sampleIndex / sampleRate, nominalSpeedMetersPerSec);
}
function fillReelGeometry(out, positionMeters, totalLengthMeters, linearVelocityMetersPerSec, cassetteFormat = CassetteFormat_1.TASCAM_244_CASSETTE_FORMAT) {
    const clampedPos = Math.max(0, Math.min(totalLengthMeters, positionMeters));
    const remainingSupply = totalLengthMeters - clampedPos;
    const { hubRadiusMeters, tapeThicknessMeters } = cassetteFormat;
    const rHubSq = hubRadiusMeters * hubRadiusMeters;
    const supplyRadiusMeters = Math.sqrt(rHubSq + (remainingSupply * tapeThicknessMeters) / Math.PI);
    const takeUpRadiusMeters = Math.sqrt(rHubSq + (clampedPos * tapeThicknessMeters) / Math.PI);
    out.supplyRadiusMeters = supplyRadiusMeters;
    out.takeUpRadiusMeters = takeUpRadiusMeters;
    out.supplyAngularVelocityRadPerSec = linearVelocityMetersPerSec / supplyRadiusMeters;
    out.takeUpAngularVelocityRadPerSec = linearVelocityMetersPerSec / takeUpRadiusMeters;
    return out;
}
function computeReelGeometry(positionMeters, totalLengthMeters, linearVelocityMetersPerSec, cassetteFormat = CassetteFormat_1.TASCAM_244_CASSETTE_FORMAT) {
    return fillReelGeometry({
        supplyRadiusMeters: 0,
        takeUpRadiusMeters: 0,
        supplyAngularVelocityRadPerSec: 0,
        takeUpAngularVelocityRadPerSec: 0,
    }, positionMeters, totalLengthMeters, linearVelocityMetersPerSec, cassetteFormat);
}
