# CLAUDE.md

Guidance for Claude Code when working in this repository.

## What this is

A browser-based visual editor for Ren'Py visual novels. Users build characters, scenes, dialogue and branching menus, then export a ZIP containing a `game/` folder of `.rpy` files.

Only the frontend works. It runs on in-memory sample data, so edits are lost on page reload. The FastAPI backend is an unconnected scaffold that does not start. See `README.MD` for user-facing features and instructions.

## Commands

Run from `frontend/` (Node `^20.19.0 || >=22.12.0`):

```bash
npm install
npm run dev          # http://localhost:5173
npm run type-check   # vue-tsc --build
npm run build        # type-check + vite build
npm run build-only   # vite build without type-checking
npx eslint .         # lint, report only
npm run lint         # lint with --fix: rewrites files across the project
```

There is no test framework. Verify changes with type-check, lint and the running app.

Baseline as of 2026-12-28, so you can tell old failures from new ones:
- `type-check` has 1 error (`BackgroundLibPanel.vue`, `createdAt` is not on `BackgroundAsset`), which also fails `npm run build`.
- `eslint` reports 38 errors, mostly unused variables, `any` and `@ts-ignore`.

## Architecture

```
views / components  →  services/*Service.ts  →  utils/dummyData.ts (mutable arrays)
                                             ⇢  services/api.ts (axios; not used yet)
scenes + project    →  renpyExportService.ts →  zipService.ts → download
```

All paths below are relative to `frontend/src/`. `@` is an alias for that directory.

- **`types/models.ts`**: the domain types. `utils/dummyData.ts` re-exports many of them and older files import from there; use `@/types/models` in new code.
- **`services/{project,character,scene}Service.ts`**: async CRUD over the dummy arrays. The function signatures are meant to survive the switch to `api.ts`, so change the bodies rather than the call sites.
- **`services/dialogueService.ts`**: pure factories and array helpers for scene lines. Lines are nested in a scene and saved only through `saveScene()`.
- **`services/VariableManagerService.ts`**: pure functions for the story variable registry, including usage scanning and rename cascade.
- **State** lives in component refs. Pinia is installed, but its only store is the unused template `counter.ts`.
- **localStorage** holds only the per-project activity log (`utils/activityLog.ts`) and the project creation draft.

### Data model

- `Project` owns `character_ids`, `variables`, `background_assets`, `music_assets`, `export_settings` and `export_records`. Characters are global and can be shared between projects.
- `Scene.dialogue_lines` is a `SceneLine[]`, a union discriminated by `type`:
  - `DialogueLine`: `type` is optional, so treat a missing type as dialogue. `character: null` means narration. `character` is a snapshot of id, name and colour.
  - `MenuNode`: choices with an optional `target_scene_id`, `effects` and conditions.
  - `ActionNode`: `background_change` or `music_change`.
- **Every scene must start with an `is_initial` background action at index 0.** It can be edited but not deleted or moved. Use `ensureInitialBackgroundLine()`, `deleteLine()` and `reorderLines()` to preserve this and the 1-based `order` values.
- For conditions, `_conditionParts` is the source of truth and `condition` is the string derived from it. The exporter prefers `_conditionParts`, so update both.
- Comments in `models.ts` call effects and conditions "dormant". That is outdated: the exporter emits both.

### Scene editor (`views/project/ProjectSceneEditorView.vue`)

This view owns all editor state; its children take props and emit events. The main route is `/projects/:id/scenes`.

- `dialogueLines` is a working draft of the open scene, separate from `scenes`. Drafts of other scenes sit in `sceneDialogueCache`. Use `scenesWithDrafts` whenever you need what the user currently sees, such as for export.
- A line mutation should follow this sequence: `pushHistory()` **before** the change, update `dialogueLines`, add the scene to `dirtyScenes`, then `scheduleAutoSave()` (3 s debounce).
- Undo and redo are per-scene snapshot stacks, capped at 50.
- `CharacterSetupView` (Setup & Exports) is shown inside this view through `activeView`. It edits local drafts and emits `save`; the parent persists them.

### Ren'Py export (`services/renpyExportService.ts`)

`exportProject()` compiles **every** scene, collects issues, then emits files for the selected scenes only. Shared files (`characters.rpy`, `images.rpy`, `variables.rpy`) therefore never depend on the selection.

Rules to keep:
- **Stay pure and deterministic.** No Vue, network or timestamps in generated text. File content is hashed for change tracking, so any change to the output marks users' existing exports as "changed".
- **Escape user text.** Use `textLiteral()` for dialogue and menu text (it neutralises `[`, `{` and `%`), `q()` for paths and names, and `pyLiteral()` for values.
- **Names have one source.** Labels and file names come from `buildSceneNaming()` (`scene_02_the_library`, numbered by position in the full scene list). Character tags come from `resolveCharacterTags()`. `utils/renpyLabels.ts` is an older, unused scheme.
- Reordering or inserting scenes renumbers later ones, which changes their labels and file names.
- `Stage` tracks what is on screen and emits `show`/`hide` only on changes. A Ren'Py `scene` statement clears all sprites, so they are shown again afterwards.
- Report problems with `issue()`, including `sceneId` and `lineId` so the export dialog can link to the line. Avoid throwing.
- `ExportSettings` holds project defaults; `ExportOptions` applies to one run and is seeded by `optionsFromSettings()`.
- Assets are not bundled in the ZIP. `blob:`, `data:` and `http(s):` paths produce an `asset_not_persisted` warning.

`zipService.ts` is a handwritten, uncompressed ZIP writer. `jszip` and `vuedraggable` are installed but not used; drag-and-drop uses native HTML5 events.

## Conventions

- Vue 3 `<script setup lang="ts">` with typed `defineProps`/`defineEmits`. Vue and service files use 4-space indentation and semicolons, despite the 2-space `.editorconfig`; match the file you are editing.
- Tailwind CSS 3, dark theme (gray/slate with sky-400 accents). Shared classes such as `.btn-primary`, `.card` and `.input` are in `assets/tailwind.css`.
- `noUncheckedIndexedAccess`-style checks are in effect: array and record lookups may be `undefined`.
- Model fields are `snake_case`; TypeScript variables are `camelCase`. Variable keys must match `^[a-z][a-z0-9_]*$`.
- Commit messages use a `feat: ...` prefix style.

## Known problems

Check whether these still apply before relying on them, and remove entries once fixed.

**Frontend**
- **Path casing:** Git tracks `views/Character/` and `views/Project/`, but imports use lowercase. This works on Windows and breaks on case-sensitive systems (Linux, and CI or image builds there).
- **Scene switching can mix up scenes:** `selectScene()` starts `saveScene()` without awaiting it. When the save finishes it sets `currentScene` back to the old scene while `dialogueLines` holds the new one, so a later save can overwrite the old scene. Found by reading the code; not reproduced in the app.
- **Line reordering is not saved:** `DialogueHistory` emits `reorder-lines`, but `DialogueEditor` does not handle it.
- **Variable renames miss conditions:** `renameVariableInScenes()` updates `condition` but not `_conditionParts`, so exports still use the old name.
- **README missing from exports:** `ExportModal.download()` zips `visibleFiles`, which excludes the README shown in the preview (`previewFiles` includes it).
- **`/projects/:id/setup` has no data:** the route passes only `id`, but `CharacterSetupView` needs `project`, `characters` and `scenes`.

**Backend** (`backend/`: FastAPI, async SQLAlchemy, SQLite)
- `main.py` imports `projects`, `dialogue` and `export` routers that do not exist.
- Docker runs `app.main:app`, but the file is `backend/main.py` (`main:app`).
- There are no `__init__.py` files, so `from app.database import Base` and `from app.models import Project` cannot resolve.
- `DialogueLine.metadata` uses a name reserved by SQLAlchemy's declarative API.
- `routers/characters.py` does not import `select`, and `aiosqlite` is missing from `requirements.txt`.
- Models and routes do not match the frontend: there is no `Scene` model, and `GET /api/characters/{id}` expects a project ID while `api.ts` passes a character ID.
