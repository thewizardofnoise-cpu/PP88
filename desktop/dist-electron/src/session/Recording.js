"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.applyDestructiveRegionOverwrite = applyDestructiveRegionOverwrite;
/**
 * Applies destructive overwrite semantics (Spec 6.4):
 * Existing recording regions overlapping [startPosition, endPosition] are
 * trimmed or removed permanently—never kept as recoverable hidden layers.
 */
function applyDestructiveRegionOverwrite(existing, incoming) {
    const nextRegions = [];
    const discardedAssetIds = [];
    for (const region of existing) {
        // Non-overlapping before or after
        if (region.endPosition <= incoming.startPosition || region.startPosition >= incoming.endPosition) {
            nextRegions.push(region);
            continue;
        }
        // Completely covered -> permanently discarded
        if (region.startPosition >= incoming.startPosition && region.endPosition <= incoming.endPosition) {
            discardedAssetIds.push(region.audioAssetId);
            continue;
        }
        // Left surviving fragment
        if (region.startPosition < incoming.startPosition) {
            nextRegions.push({
                ...region,
                endPosition: incoming.startPosition,
            });
        }
        // Right surviving fragment
        if (region.endPosition > incoming.endPosition) {
            nextRegions.push({
                ...region,
                id: region.startPosition < incoming.startPosition ? `${region.id}-tail` : region.id,
                startPosition: incoming.endPosition,
            });
        }
    }
    nextRegions.push(incoming);
    nextRegions.sort((a, b) => a.startPosition - b.startPosition);
    return { nextRegions, discardedAssetIds };
}
