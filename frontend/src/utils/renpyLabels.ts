// frontend/src/utils/renpyLabels.ts
//
// Scene IDs stay opaque in the editor. Ren'Py label names are derived from
// scene names at export time only, so renaming a scene never breaks stored
// data — the next export simply regenerates labels and every `jump` from the
// same map, so they always agree.

import type { Scene } from '@/types/models';

type SceneRef = Pick<Scene, 'id' | 'name'>;

// Prefixing every label avoids three Ren'Py problems at once:
//  - labels can't start with a digit (a scene named "1st Day")
//  - reserved/special labels such as `start`, `quit`, `splash`, `after_load`
//  - an empty slug (a scene named "???")
export const DEFAULT_LABEL_PREFIX = 'scene_';

/** "Café Rendez-vous!" -> "cafe_rendez_vous" (no prefix, never empty) */
export const slugifyLabel = (name: string): string => {
    const slug = (name ?? '')
        .normalize('NFKD')
        .replace(/[\u0300-\u036f]/g, '')   // strip accents
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')       // anything else -> underscore
        .replace(/^_+|_+$/g, '');          // trim underscores
    return slug || 'untitled';
};

/**
 * Builds sceneId -> unique Ren'Py label. Scenes are processed in array order,
 * so output is deterministic: duplicates get _2, _3, ... on the later ones.
 */
export const buildSceneLabelMap = (
    scenes: SceneRef[],
    prefix: string = DEFAULT_LABEL_PREFIX
): Map<string, string> => {
    const map = new Map<string, string>();
    const used = new Set<string>();

    for (const scene of scenes) {
        const base = `${prefix}${slugifyLabel(scene.name)}`;
        let label = base;
        let n = 2;
        while (used.has(label)) {
            label = `${base}_${n++}`;
        }
        used.add(label);
        map.set(scene.id, label);
    }
    return map;
};

/**
 * Resolves a menu choice's target to a Ren'Py label.
 * Returns undefined when there is no target OR the target scene no longer
 * exists — callers should treat undefined as "fall through to the next line"
 * and may record `dangling: true` as an export warning.
 */
export const resolveTargetLabel = (
    targetSceneId: string | undefined,
    labelMap: Map<string, string>
): { label?: string; dangling: boolean } => {
    if (!targetSceneId) return { dangling: false };
    const label = labelMap.get(targetSceneId);
    return label ? { label, dangling: false } : { dangling: true };
};