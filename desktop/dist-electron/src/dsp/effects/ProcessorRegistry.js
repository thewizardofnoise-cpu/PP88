"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.universalProcessorRegistry = exports.DspProcessorRegistry = void 0;
class DspProcessorRegistry {
    plugins = new Map();
    orderedTypes = [];
    register(plugin, hidden = false) {
        const typeId = plugin.descriptor.type;
        if (!hidden && !this.orderedTypes.includes(typeId)) {
            this.orderedTypes.push(typeId);
        }
        this.plugins.set(typeId, plugin);
    }
    has(typeId) {
        return this.plugins.has(typeId);
    }
    listDescriptors() {
        return this.orderedTypes
            .map((t) => this.plugins.get(t)?.descriptor)
            .filter((d) => Boolean(d));
    }
    getDescriptor(typeId) {
        return (this.plugins.get(typeId)?.descriptor ??
            this.plugins.get('bypass')?.descriptor ?? {
            type: 'bypass',
            name: 'Bypass (Directo)',
            category: 'utility',
            description: 'Paso directo sin alteración de señal.',
            stereoCapable: true,
            params: [],
        });
    }
    getDefaultParams(typeId) {
        const desc = this.getDescriptor(typeId);
        const out = {};
        for (let i = 0; i < desc.params.length; i++) {
            out[desc.params[i].key] = desc.params[i].defaultValue;
        }
        return out;
    }
    create(typeId, sampleRate, params) {
        const plugin = this.plugins.get(typeId) ?? this.plugins.get('bypass');
        if (!plugin) {
            throw new Error(`No DSP processor plugin registered for "${typeId}".`);
        }
        return plugin.createInstance(sampleRate, params);
    }
}
exports.DspProcessorRegistry = DspProcessorRegistry;
exports.universalProcessorRegistry = new DspProcessorRegistry();
