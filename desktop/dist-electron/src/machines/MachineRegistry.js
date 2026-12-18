"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.defaultMachineRegistry = exports.MachineRegistry = exports.DEFAULT_MACHINE_ID = void 0;
exports.registerMachineHardwareConfig = registerMachineHardwareConfig;
exports.unregisterMachine = unregisterMachine;
exports.resolveMachineHardwareConfig = resolveMachineHardwareConfig;
exports.resolveMachineCapabilities = resolveMachineCapabilities;
exports.listRegisteredMachines = listRegisteredMachines;
exports.isMachineDspImplemented = isMachineDspImplemented;
exports.formatChronologicalMachineMenuLabel = formatChronologicalMachineMenuLabel;
const Fostex250Config_1 = require("./fostex250/Fostex250Config");
const FostexX15Config_1 = require("./fostexX15/FostexX15Config");
const Tascam244Config_1 = require("./tascam244/Tascam244Config");
const Tascam246Config_1 = require("./tascam246/Tascam246Config");
const Teac144Config_1 = require("./teac144/Teac144Config");
const Teac144Profile_1 = require("./teac144/Teac144Profile");
const YamahaMt44HardwareConfig_1 = require("./yamahaMt44/YamahaMt44HardwareConfig");
const Clarion5500HardwareConfig_1 = require("./clarion5500/Clarion5500HardwareConfig");
const CutecMr402Config_1 = require("./cutecMr402/CutecMr402Config");
exports.DEFAULT_MACHINE_ID = 'tascam-244';
class ConfiguredPortastudioMachine {
    capabilities;
    hardwareConfig;
    constructor(hardwareConfig) {
        this.hardwareConfig = hardwareConfig;
        this.capabilities = hardwareConfig.capabilities;
    }
    getMaxSimultaneousRecordings(mode, availablePhysicalInputs) {
        const machineCap = this.capabilities.maxSimultaneousRecordings[mode] ?? 0;
        return Math.max(0, Math.min(machineCap, Math.floor(availablePhysicalInputs)));
    }
}
class MachineRegistry {
    entries = new Map();
    constructor() {
        this.registerBuiltinMachines();
    }
    registerBuiltinMachines() {
        this.register({
            machineId: 'tascam-244',
            displayName: Tascam244Config_1.TASCAM_244_CAPABILITIES.displayName,
            releaseYear: Tascam244Config_1.TASCAM_244_CAPABILITIES.releaseYear,
            implementationStatus: 'full-dsp',
            capabilities: Tascam244Config_1.TASCAM_244_CAPABILITIES,
            hardwareConfig: Tascam244Config_1.TASCAM_244_HARDWARE_CONFIG,
            createMachine: () => new Tascam244Config_1.Tascam244Machine(),
        });
        this.register({
            machineId: 'tascam-246',
            displayName: Tascam246Config_1.TASCAM_246_CAPABILITIES.displayName,
            releaseYear: Tascam246Config_1.TASCAM_246_CAPABILITIES.releaseYear,
            implementationStatus: 'full-dsp',
            capabilities: Tascam246Config_1.TASCAM_246_CAPABILITIES,
            hardwareConfig: Tascam246Config_1.TASCAM_246_HARDWARE_CONFIG,
            createMachine: () => new Tascam246Config_1.Tascam246Machine(),
        });
        this.register({
            machineId: 'teac-144',
            displayName: Teac144Profile_1.TEAC_144_CAPABILITIES.displayName,
            releaseYear: Teac144Profile_1.TEAC_144_CAPABILITIES.releaseYear,
            implementationStatus: 'full-dsp',
            capabilities: Teac144Profile_1.TEAC_144_CAPABILITIES,
            hardwareConfig: Teac144Config_1.TEAC_144_HARDWARE_CONFIG,
            createMachine: () => new Teac144Profile_1.Teac144Machine(),
        });
        this.register({
            machineId: 'fostex-250',
            displayName: Fostex250Config_1.FOSTEX_250_CAPABILITIES.displayName,
            releaseYear: Fostex250Config_1.FOSTEX_250_CAPABILITIES.releaseYear,
            implementationStatus: 'full-dsp',
            capabilities: Fostex250Config_1.FOSTEX_250_CAPABILITIES,
            hardwareConfig: Fostex250Config_1.FOSTEX_250_HARDWARE_CONFIG,
            createMachine: () => new Fostex250Config_1.Fostex250Machine(),
        });
        this.register({
            machineId: 'fostex-x15',
            displayName: FostexX15Config_1.FOSTEX_X15_CAPABILITIES.displayName,
            releaseYear: FostexX15Config_1.FOSTEX_X15_CAPABILITIES.releaseYear,
            implementationStatus: 'full-dsp',
            capabilities: FostexX15Config_1.FOSTEX_X15_CAPABILITIES,
            hardwareConfig: FostexX15Config_1.FOSTEX_X15_HARDWARE_CONFIG,
            createMachine: () => new FostexX15Config_1.FostexX15Machine(),
        });
        this.register({
            machineId: 'yamaha-mt44',
            displayName: YamahaMt44HardwareConfig_1.YAMAHA_MT44_CAPABILITIES.displayName,
            releaseYear: YamahaMt44HardwareConfig_1.YAMAHA_MT44_CAPABILITIES.releaseYear,
            implementationStatus: 'full-dsp',
            capabilities: YamahaMt44HardwareConfig_1.YAMAHA_MT44_CAPABILITIES,
            hardwareConfig: YamahaMt44HardwareConfig_1.YAMAHA_MT44_HARDWARE_CONFIG,
            createMachine: () => new YamahaMt44HardwareConfig_1.YamahaMt44Machine(),
        });
        this.register({
            machineId: 'clarion-5500',
            displayName: Clarion5500HardwareConfig_1.CLARION_5500_CAPABILITIES.displayName,
            releaseYear: Clarion5500HardwareConfig_1.CLARION_5500_CAPABILITIES.releaseYear,
            implementationStatus: 'full-dsp',
            capabilities: Clarion5500HardwareConfig_1.CLARION_5500_CAPABILITIES,
            hardwareConfig: Clarion5500HardwareConfig_1.CLARION_5500_HARDWARE_CONFIG,
            createMachine: () => new Clarion5500HardwareConfig_1.Clarion5500Machine(),
        });
        this.register({
            machineId: 'cutec-mr402',
            displayName: CutecMr402Config_1.CUTEC_MR402_CAPABILITIES.displayName,
            releaseYear: CutecMr402Config_1.CUTEC_MR402_CAPABILITIES.releaseYear,
            implementationStatus: 'full-dsp',
            capabilities: CutecMr402Config_1.CUTEC_MR402_CAPABILITIES,
            hardwareConfig: CutecMr402Config_1.CUTEC_MR402_HARDWARE_CONFIG,
            createMachine: () => new CutecMr402Config_1.CutecMr402Machine(),
        });
    }
    register(entry) {
        this.entries.set(entry.machineId, entry);
    }
    registerHardwareConfig(hardwareConfig) {
        this.register({
            machineId: hardwareConfig.identity.machineId,
            displayName: hardwareConfig.identity.displayName,
            releaseYear: hardwareConfig.identity.releaseYear,
            implementationStatus: hardwareConfig.identity.implementationStatus,
            capabilities: hardwareConfig.capabilities,
            hardwareConfig,
            createMachine: () => new ConfiguredPortastudioMachine(hardwareConfig),
        });
    }
    unregister(machineId) {
        if (machineId === exports.DEFAULT_MACHINE_ID ||
            machineId === 'tascam-246' ||
            machineId === 'teac-144' ||
            machineId === 'fostex-250' ||
            machineId === 'fostex-x15' ||
            machineId === 'yamaha-mt44' ||
            machineId === 'clarion-5500' ||
            machineId === 'cutec-mr402') {
            return false;
        }
        return this.entries.delete(machineId);
    }
    getEntry(machineId) {
        if (!machineId)
            return this.entries.get(exports.DEFAULT_MACHINE_ID);
        return this.entries.get(machineId);
    }
    listAll() {
        return Array.from(this.entries.values()).sort((a, b) => a.releaseYear - b.releaseYear || a.displayName.localeCompare(b.displayName));
    }
    listDspImplemented() {
        return this.listAll().filter((e) => e.implementationStatus === 'full-dsp' && e.hardwareConfig !== undefined);
    }
    isDspImplemented(machineId) {
        if (!machineId)
            return true;
        const entry = this.entries.get(machineId);
        return Boolean(entry && entry.implementationStatus === 'full-dsp' && entry.hardwareConfig);
    }
    resolveMachineId(machineId) {
        if (!machineId || typeof machineId !== 'string' || machineId.trim().length === 0) {
            return exports.DEFAULT_MACHINE_ID;
        }
        const entry = this.entries.get(machineId);
        if (!entry)
            return exports.DEFAULT_MACHINE_ID;
        return entry.machineId;
    }
    resolveHardwareConfig(machineId) {
        const requested = typeof machineId === 'string' && machineId.trim().length > 0 ? machineId.trim() : undefined;
        const defaultEntry = this.entries.get(exports.DEFAULT_MACHINE_ID);
        if (!requested) {
            return {
                requestedMachineId: undefined,
                resolvedMachineId: exports.DEFAULT_MACHINE_ID,
                hardwareConfig: defaultEntry.hardwareConfig,
                machine: defaultEntry.createMachine(),
                implementationStatus: defaultEntry.implementationStatus,
                usedFallback: false,
            };
        }
        const entry = this.entries.get(requested);
        if (!entry) {
            return {
                requestedMachineId: requested,
                resolvedMachineId: exports.DEFAULT_MACHINE_ID,
                hardwareConfig: defaultEntry.hardwareConfig,
                machine: defaultEntry.createMachine(),
                implementationStatus: defaultEntry.implementationStatus,
                usedFallback: true,
                reason: `Modelo "${requested}" no registrado; se resuelve usando ${exports.DEFAULT_MACHINE_ID}.`,
            };
        }
        if (entry.implementationStatus !== 'full-dsp' || !entry.hardwareConfig) {
            return {
                requestedMachineId: requested,
                resolvedMachineId: exports.DEFAULT_MACHINE_ID,
                hardwareConfig: defaultEntry.hardwareConfig,
                machine: defaultEntry.createMachine(),
                implementationStatus: entry.implementationStatus,
                usedFallback: true,
                reason: `El modelo "${entry.displayName}" solo dispone de perfil de capacidades en esta etapa; el motor de audio se resuelve sobre ${exports.DEFAULT_MACHINE_ID}.`,
            };
        }
        return {
            requestedMachineId: requested,
            resolvedMachineId: entry.machineId,
            hardwareConfig: entry.hardwareConfig,
            machine: entry.createMachine(),
            implementationStatus: entry.implementationStatus,
            usedFallback: false,
        };
    }
}
exports.MachineRegistry = MachineRegistry;
exports.defaultMachineRegistry = new MachineRegistry();
function registerMachineHardwareConfig(hardwareConfig) {
    exports.defaultMachineRegistry.registerHardwareConfig(hardwareConfig);
}
function unregisterMachine(machineId) {
    return exports.defaultMachineRegistry.unregister(machineId);
}
function resolveMachineHardwareConfig(machineId) {
    return exports.defaultMachineRegistry.resolveHardwareConfig(machineId);
}
function resolveMachineCapabilities(machineId) {
    const entry = exports.defaultMachineRegistry.getEntry(machineId);
    return entry?.capabilities ?? Tascam244Config_1.TASCAM_244_CAPABILITIES;
}
function listRegisteredMachines() {
    return exports.defaultMachineRegistry.listAll();
}
function isMachineDspImplemented(machineId) {
    return exports.defaultMachineRegistry.isDspImplemented(machineId);
}
const KNOWN_MENU_LABELS = {
    'teac-144': 'CATE 144 (1979)',
    'fostex-250': 'FOXTEC 250 (1981)',
    'tascam-244': 'CATSAM 244 (1982)',
    'clarion-5500': 'CLARION XD/XA-5500 (1983)',
    'cutec-mr402': 'CUTEC MR402 (1983)',
    'fostex-x15': 'Fostex X-15 (1983)',
    'yamaha-mt44': 'MAHAYA MT44 (1983)',
    'tascam-246': 'CATSAM 246 (1985)',
};
/**
 * Formats a registered machine entry for chronological selection menus.
 * New models registered in the future automatically inherit year-sorted labeling.
 */
function formatChronologicalMachineMenuLabel(entry) {
    const known = KNOWN_MENU_LABELS[entry.machineId];
    if (known)
        return known;
    const shortName = entry.hardwareConfig?.identity.shortName?.trim();
    const rawDisplay = entry.displayName
        .replace(/\s*\(\d{4}\)\s*$/, '')
        .replace(/\s+Portastudio$/i, '')
        .trim();
    return `${shortName || rawDisplay || entry.machineId} (${entry.releaseYear})`;
}
