// frontend/src/services/readmeService.ts
// Pure: builds the README.md that ships next to game/ in the export ZIP.
import type { Project } from '@/types/models';
import type { ExportFile, ExportIssue } from '@/services/renpyExportService';

export const README_PATH = 'README.md';

interface ReadmeInput {
    project: Project;
    files: ExportFile[];        // the files that will be in the ZIP (without the README)
    sceneNames: string[];
    issues: ExportIssue[];
    exportedAt?: Date;
}

const IMAGE_EXT = /\.(png|jpe?g|webp|avif|gif)$/i;
const QUOTED_ASSET = /"([^"\\\n]+\.(?:png|jpe?g|webp|avif|gif|ogg|mp3|wav|opus|flac))"/gi;
const TEMP_PATH = /^(blob:|data:|https?:)/i;

// Finds every image/audio path the generated .rpy files point at.
export const collectAssetPaths = (files: ExportFile[]) => {
    const images = new Set<string>();
    const audio = new Set<string>();
    let temporary = 0;

    for (const f of files) {
        if (!f.path.endsWith('.rpy')) continue;
        for (const m of f.content.matchAll(QUOTED_ASSET)) {
            const p = m[1]!;
            if (TEMP_PATH.test(p)) { temporary++; continue; }
            (IMAGE_EXT.test(p) ? images : audio).add(p);
        }
    }
    const sort = (s: Set<string>) => [...s].sort((a, b) => a.localeCompare(b));
    return { images: sort(images), audio: sort(audio), temporary };
};

const checklist = (paths: string[]) =>
    paths.length ? paths.map(p => `- [ ] \`game/${p}\``).join('\n') : '_None referenced._';

export const buildReadme = ({ project, files, sceneNames, issues, exportedAt = new Date() }: ReadmeInput): string => {
    const { images, audio, temporary } = collectAssetPaths(files);
    const errors = issues.filter(i => i.severity === 'error').length;
    const warnings = issues.filter(i => i.severity === 'warning').length;
    const rpy = files.filter(f => f.path.endsWith('.rpy'));
    const hasScript = rpy.some(f => f.path.endsWith('script.rpy'));

    return `# ${project.name} - Ren'Py export

Generated ${exportedAt.toLocaleString()} by Ren'Py Creator Studio.

## Quick start

1. Open the **Ren'Py Launcher** and click **Create New Project** (any name, any resolution - 1920x1080 is a good default).
2. Open the new project's folder (Launcher > **Open Directory: game**).
3. Copy the \`.rpy\` files from this ZIP's \`game/\` folder into that \`game/\` folder.
${hasScript
            ? '4. Say **yes** to overwriting `script.rpy` - the exported one replaces the template\'s default.'
            : '4. This export has no `script.rpy`, so your existing one stays. Make sure it jumps to one of the scene labels below.'}
5. Copy your images and audio into place (see the checklist below).
6. Back in the Launcher, run **Check Script (Lint)**, then **Launch Project**.

## What's in this export

| File | Purpose |
|------|---------|
${rpy.map(f => `| \`${f.path}\` | ${describe(f.path)} |`).join('\n')}

Scenes: ${sceneNames.length ? sceneNames.join(', ') : '_none_'}

${errors || warnings ? `> Heads up: the editor reported **${errors} error(s)** and **${warnings} warning(s)** for this export. Fix them in the editor and re-export if something doesn't run.\n` : ''}
## Where assets go

Paths are relative to your project's \`game/\` folder and must match exactly (Ren'Py is **case-sensitive** on Linux/macOS, so keep names lowercase and avoid spaces).

### Images
${checklist(images)}

### Audio
${checklist(audio)}
${temporary > 0 ? `\n> ${temporary} asset reference(s) were still temporary uploads (blob:/http). Re-assign them to real files in the editor's Setup before the game can load them.\n` : ''}
## Re-exporting later

- Re-exporting only the changed files is safe: files are independent, so just overwrite them.
- Don't hand-edit exported \`.rpy\` files you plan to re-export - your edits will be overwritten. Put custom code in your own file (e.g. \`game/custom.rpy\`).
- Delete \`.rpyc\` files in \`game/\` if the game behaves as if old code is still running.

## Handy Ren'Py shortcuts (while testing)

- **Shift+R** reload the game after changing scripts
- **Shift+D** developer menu
- **Shift+O** console (inspect variables, e.g. \`reputation\`)
- **Shift+E** open the current line in your editor
`;
};

const describe = (path: string): string => {
    const name = path.split('/').pop() ?? path;
    if (name === 'script.rpy') return 'Entry point - `label start:` jumps to the first scene';
    if (name === 'characters.rpy') return 'Character definitions (names and colours)';
    if (name === 'images.rpy') return 'Image / sprite declarations';
    if (name === 'variables.rpy') return 'Story variables (`default` statements)';
    return 'Scene dialogue and choices';
};