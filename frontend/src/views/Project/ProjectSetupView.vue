<!-- frontend/src/views/project/ProjectSetupView.vue -->
<!-- Loads what CharacterSetupView needs and persists what it emits. -->
<template>
    <div class="min-h-full">
        <div class="max-w-[1200px] mx-auto px-6 pt-4">
            <router-link :to="`/projects/${id}/scenes`" class="text-sm text-slate-400 hover:text-sky-400 transition-colors">
                ← Back to scene editor
            </router-link>
        </div>

        <p v-if="loadError" class="max-w-[1200px] mx-auto p-6 text-red-400 text-sm" id="setup-load-error">
            {{ loadError }}
        </p>

        <CharacterSetupView v-else :key="id" :project="project" :characters="characters" :scenes="scenes"
            :saving="saving" :save-error="saveError" @save="save" @dirty-change="isDirty = $event" />
    </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted, watch } from 'vue';
import { onBeforeRouteLeave, onBeforeRouteUpdate } from 'vue-router';
import CharacterSetupView from '@/components/character/CharacterSetupView.vue';
import type { Character, ExportSettings, Project, Scene, StoryVariable } from '@/types/models';
import { getProject, updateProject } from '@/services/projectService';
import { getCharacters } from '@/services/characterService';
import { getScenesByProject } from '@/services/sceneService';

const props = defineProps<{ id: string }>();

const project = ref<Project | null>(null);
const characters = ref<Character[]>([]);
const scenes = ref<Scene[]>([]);
const loadError = ref<string | null>(null);
const saving = ref(false);
const saveError = ref<string | null>(null);
const isDirty = ref(false);

const load = async (id: string) => {
    project.value = null;
    loadError.value = null;
    saveError.value = null;
    try {
        const [loadedProject, allCharacters, loadedScenes] = await Promise.all([
            getProject(id),
            getCharacters(),
            getScenesByProject(id),
        ]);
        if (id !== props.id) return; // the route changed while loading
        if (!loadedProject) {
            loadError.value = 'Project not found';
            return;
        }
        // Same roster rule as the scene editor.
        const roster = loadedProject.character_ids;
        characters.value = roster ? allCharacters.filter(c => roster.includes(c.id)) : allCharacters;
        scenes.value = loadedScenes;
        project.value = loadedProject;
    } catch (err) {
        console.error('Failed to load project setup:', err);
        loadError.value = 'Failed to load project setup';
    }
};

const save = async (payload: { export_settings: ExportSettings; variables: StoryVariable[] }) => {
    if (!project.value) return;
    saving.value = true;
    saveError.value = null;
    try {
        const updated = await updateProject(project.value.id, payload);
        if (!updated) throw new Error('Project not found');
        // A new object, so the child sees the change even if the service reuses one.
        project.value = { ...updated };
    } catch (err) {
        console.error('Failed to save project setup:', err);
        saveError.value = 'Failed to save changes';
    } finally {
        saving.value = false;
    }
};

// Don't lose unsaved settings by navigating or closing the tab.
const confirmLeave = () => !isDirty.value || window.confirm('Discard unsaved setup changes?');
onBeforeRouteLeave(confirmLeave);
onBeforeRouteUpdate(confirmLeave);

const warnOnUnload = (event: BeforeUnloadEvent) => {
    if (isDirty.value) event.preventDefault();
};

onMounted(() => window.addEventListener('beforeunload', warnOnUnload));
onUnmounted(() => window.removeEventListener('beforeunload', warnOnUnload));

watch(() => props.id, load, { immediate: true });
</script>