"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createDefaultRoutingOutputConfig = createDefaultRoutingOutputConfig;
exports.cloneUniversalRoutingConfig = cloneUniversalRoutingConfig;
function createDefaultRoutingOutputConfig() {
    return {
        printReturnsToMixdown: true,
        printMasterInsertsToMixdown: true,
        printChannelInsertsToRecord: true,
    };
}
function cloneUniversalRoutingConfig(src) {
    const processorSlots = new Array(src.processorSlots.length);
    for (let i = 0; i < src.processorSlots.length; i++) {
        const s = src.processorSlots[i];
        processorSlots[i] = {
            id: s.id,
            label: s.label,
            processorType: s.processorType,
            bypassed: s.bypassed,
            params: { ...s.params },
            ...(s.reelTapeIndependentBackup
                ? { reelTapeIndependentBackup: { ...s.reelTapeIndependentBackup } }
                : {}),
        };
    }
    const buses = new Array(src.buses.length);
    for (let i = 0; i < src.buses.length; i++) {
        const b = src.buses[i];
        buses[i] = {
            ...b,
            insertSlotIds: b.insertSlotIds.slice(),
        };
    }
    const returns = new Array(src.returns.length);
    for (let i = 0; i < src.returns.length; i++) {
        const r = src.returns[i];
        returns[i] = {
            ...r,
            insertSlotIds: r.insertSlotIds.slice(),
        };
    }
    const connections = new Array(src.connections.length);
    for (let i = 0; i < src.connections.length; i++) {
        const c = src.connections[i];
        connections[i] = {
            ...c,
            params: { ...c.params },
            processorSlotIds: c.processorSlotIds ? c.processorSlotIds.slice() : undefined,
        };
    }
    const cloned = {
        machineId: src.machineId,
        processorSlots,
        buses,
        returns,
        connections,
    };
    if (src.outputConfig) {
        cloned.outputConfig = {
            printReturnsToMixdown: src.outputConfig.printReturnsToMixdown !== false,
            printMasterInsertsToMixdown: src.outputConfig.printMasterInsertsToMixdown !== false,
            printChannelInsertsToRecord: src.outputConfig.printChannelInsertsToRecord !== false,
        };
    }
    if (src.reelTapeGroups) {
        const copiedGroups = {};
        for (const gk of Object.keys(src.reelTapeGroups)) {
            const val = src.reelTapeGroups[gk];
            if (val && typeof val === 'object') {
                copiedGroups[gk] = { ...val };
            }
        }
        cloned.reelTapeGroups = copiedGroups;
    }
    return cloned;
}
