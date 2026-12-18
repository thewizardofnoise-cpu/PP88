"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.param = param;
exports.isExternalChannelInput = isExternalChannelInput;
function param(value, certainty, source, note) {
    return note ? { value, certainty, source, note } : { value, certainty, source, note: undefined };
}
function isExternalChannelInput(inputSelect) {
    return inputSelect === 'mic-line' || inputSelect === 'line' || inputSelect === 'line-b';
}
