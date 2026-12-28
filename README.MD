# Ren'Py Creator Studio

A visual editor for writing [Ren'Py](https://www.renpy.org/) visual novels. You build characters, scenes, dialogue and branching choices in the browser, and the editor exports a ready-to-drop-in `game/` folder of `.rpy` files.

> **Status: early development.** The frontend editor works end to end using in-memory sample data. The FastAPI backend is scaffolded but not yet connected (see [Project status](#project-status)).

---

## Features

**Projects and characters**
- Create, edit and browse projects and their cast
- Character profiles: display name, name colour, sprite outfits and expressions, voice preview
- Character Setup screen for bulk-previewing a project's cast

**Scene editor** (`/projects/:id/scenes`)
- Scene manager with multiple scenes per project
- Dialogue editor with per-line speaker, outfit/expression, and on-screen position
- Action cards (show/hide sprites, backgrounds), music/audio cards, and menu (choice) cards
- Menu choices can jump to other scenes and set variables
- Variable manager for story flags
- Drag-and-drop reordering, plus insert-between-lines dividers in the dialogue history

**Ren'Py export**
- Exports a ZIP containing a `game/` folder:
  - one `.rpy` file per scene (named from the scene label)
  - shared files: `characters.rpy`, `images.rpy`, `variables.rpy`
  - optional `script.rpy` with `label start:` that jumps to the chosen first scene
  - an optional `README.md` describing the export and listing the assets it expects
- Validation before export (errors, warnings, and dangling jumps), with links back to the offending line
- Change tracking: each file is hashed, so the export dialog can show only the scenes that changed since your last export

---

## Tech stack

| Part     | Technology                                                                    |
| -------- | ----------------------------------------------------------------------------- |
| Frontend | Vue 3, TypeScript, Vite, Vue Router, Pinia, Tailwind CSS, vuedraggable, JSZip |
| Backend  | Python 3.11, FastAPI, SQLAlchemy (async), SQLite, Pydantic                    |
| Tooling  | Docker Compose, ESLint, vue-tsc                                               |

---

## Getting started

### Option 1: frontend only (recommended for now)

The editor runs fully on its own using the sample data in `frontend/src/utils/dummyData.ts`.

Requires Node.js `^20.19.0` or `>=22.12.0`.

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173.

### Option 2: Docker Compose

```bash
docker compose build
docker compose up            # add -d to run in the background
```

| Service  | URL                                         |
| -------- | ------------------------------------------- |
| Frontend | http://localhost:5173                       |
| Backend  | http://localhost:8000 (API docs at `/docs`) |

To rebuild and restart only the frontend:

```bash
docker compose build frontend
docker compose up -d frontend
```

> The backend container won't start yet. See [Project status](#project-status).

### Frontend scripts

Run these from `frontend/`:

| Command              | What it does                              |
| -------------------- | ----------------------------------------- |
| `npm run dev`        | Start the Vite dev server with hot reload |
| `npm run build`      | Type-check and build for production       |
| `npm run preview`    | Serve the production build locally        |
| `npm run type-check` | Run `vue-tsc`                             |
| `npm run lint`       | Run ESLint with `--fix`                   |

### Configuration

| Variable       | Where    | Default                                 |
| -------------- | -------- | --------------------------------------- |
| `VITE_API_URL` | frontend | `http://localhost:8000`                 |
| `DATABASE_URL` | backend  | `sqlite+aiosqlite:///./renpy_editor.db` |

---

## Using the exported game files

### 1. Export from the editor

1. Open your project and click **Export** in the scene workspace header.
2. Pick the scenes to include, the start scene (optional), and whether to include the shared files and the README.
3. Review the issues panel. Errors can still be downloaded, but fix them first if you can.
4. Click **Download ZIP**.

### 2. Set up the Ren'Py project

The editor generates scripts only. It does not create the Ren'Py project itself, so start in Ren'Py:

1. Open the **Ren'Py Launcher** and click **Create New Project**.
2. Choose a name and a resolution (1920x1080 is a good default), then finish the wizard.
3. In the launcher, select the project and click **Open Directory: game**.
4. Unzip the export and copy the **contents of its `game/` folder** into that `game/` folder.
5. Replace files if asked. The exported `script.rpy` replaces the template's default one.

If your project already has its own `script.rpy` / `label start:`, leave the start scene unset in the export dialog so it doesn't overwrite yours.

### 3. Add your images and audio

The export contains code only, not image or audio files. Every path in the generated `.rpy` files is relative to your project's `game/` folder, so each file must sit at exactly the path the scripts expect.

The exported `README.md` (inside the ZIP) lists these paths as a checklist, for example:

```
game/images/alice_happy.png
game/images/cyberpunk_alley.png
game/audio/theme.ogg
```

Typical layout:

```
your_project/
└── game/
    ├── script.rpy          ← exported
    ├── characters.rpy      ← exported
    ├── images.rpy          ← exported
    ├── variables.rpy       ← exported
    ├── scene_*.rpy         ← exported, one per scene
    ├── images/             ← sprites and backgrounds
    └── audio/              ← music and voice lines
```

### 4. Test it

1. In the launcher, run **Check Script (Lint)**. It catches missing images and bad jumps.
2. Click **Launch Project**.

### Tips

- **Names are case-sensitive on Linux and macOS.** Use lowercase file names with no spaces (`alice_happy.png`, not `Alice Happy.PNG`).
- **Audio:** `.ogg` or `.opus` is recommended for music and voice. Ren'Py also plays `.mp3` and `.wav`.
- **Temporary uploads don't export.** Assets that are still browser uploads (`blob:` paths) can't be loaded by Ren'Py. Assign real file names in the editor first, or the game will show missing-image errors.
- **Don't hand-edit exported `.rpy` files** you plan to re-export, because the next export overwrites your changes. Put custom code in your own file, such as `game/custom.rpy`.
- **Re-exporting is safe.** Use "Skip files already exported and unchanged" to download only what changed, then overwrite the old files.
- **Stale behaviour?** Delete the `.rpyc` files in `game/` and relaunch.
- **Back up your project** before overwriting files in an existing Ren'Py project.
- **Useful shortcuts while testing:** `Shift+R` reloads scripts, `Shift+D` opens the developer menu, `Shift+O` opens the console (check variables like `reputation`), `Shift+E` opens the current line in your editor.
- **Missing sprites?** Check that the character's outfit and expression names in the editor match the image names declared in `images.rpy`.

---

## Project structure

```
RenpyCreatorStudio/
├── docker-compose.yml
├── backend/                     # FastAPI service (work in progress)
│   ├── main.py                  # App entry, CORS, router registration
│   ├── requirements.txt
│   └── app/
│       ├── database/            # Async SQLAlchemy engine and session
│       ├── models/              # Project, Character, Dialogue ORM models
│       ├── routers/             # API routes (characters so far)
│       └── schemas/             # Pydantic schemas
└── frontend/
    └── src/
        ├── components/
        │   ├── layout/          # AppLayout, AppHeader
        │   ├── character/       # Character panels, picker, setup view
        │   ├── background/      # Background library panel
        │   └── scene/           # Scene editor: dialogue, cast, menus, variables
        │       ├── cards/       # Dialogue / Action / Menu / Music cards
        │       └── export/      # ExportModal
        ├── views/
        │   ├── character/       # List, detail, create, edit
        │   └── project/         # List, detail, create, edit, scene editor
        ├── services/
        │   ├── *Service.ts      # Data access (currently backed by dummy data)
        │   ├── api.ts           # Axios client for the FastAPI backend
        │   ├── renpyExportService.ts  # Pure project → .rpy compiler and validator
        │   ├── readmeService.ts       # README.md generated inside the export
        │   └── zipService.ts          # ZIP building and download
        ├── types/models.ts      # Shared domain types
        ├── utils/               # Dummy data, Ren'Py label helpers, activity log
        └── router/index.ts
```

---

## Project status

**Working**
- The whole editor workflow in the frontend: projects → characters → scenes → export.

**Not finished yet**
- **No persistence.** Services in `frontend/src/services/` read and write the in-memory sample data, so changes are lost on page reload. `api.ts` already has typed endpoints ready to swap in.
- **The backend is incomplete.** `main.py` imports routers that don't exist yet (`projects`, `dialogue`, `export`), and the Docker command points to `app.main:app` while the file lives at `backend/main.py`. Only the characters router exists, and it is missing a `select` import. `aiosqlite` also needs adding to `requirements.txt` for the default `DATABASE_URL`.

---

## Roadmap

- Connect the frontend services to the FastAPI backend and persist projects
- Visual screen builder: drag-and-drop textboxes, buttons, images and bars, exported as Ren'Py `screen` code
- Node-based view of the dialogue tree for branching stories
- In-editor playtest with variable tracking and branch simulation
- Two-way sync: import existing `.rpy` files back into the editor
- Customisable code-style templates for the generated output

**Who it's for:** visual novel beginners who find code intimidating, writers who want to focus on the story, small teams that split writing and coding, and experienced developers who want to prototype faster.
