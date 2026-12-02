# Orbite

Orbite is a local, visual task manager that helps you see what matters, what needs your attention, and what you have accomplished. Instead of rows of cards, tasks appear as gently floating bubbles: larger bubbles represent greater importance, while red outlines highlight approaching or overdue deadlines.

The board separates ideas from active work, distinguishes tasks you are working on from those waiting on someone else, and keeps completed work visible to celebrate progress.

![Orbite task board showing sample tasks across Maybe/New, Working, Waiting, and Completed, with bubble sizes indicating importance and red outlines highlighting deadlines.](docs/images/orbite-board.png)

*The screenshot uses fictional sample tasks.*

## Features

- **Four task states:** Maybe/New, Working, Waiting, and Completed.
- **Visual priorities:** bubble size reflects importance on a scale from 0 to 100. Tasks display their age, with red deadline outlines and urgency labels when due soon or overdue.
- **Task details:** titles, descriptions, checklist steps, colors, and optional deadlines.
- **Drag and drop:** move tasks between states or rearrange bubbles within a lane.
- **Focused workspace:** collapse the Maybe/New and Completed panels to give active work more room.
- **Progress feedback:** optional transition sounds and a completion celebration.
- **Local persistence:** automatic saves to a JSON file, a backup of the preceding saved version, and conflict detection when the file changes elsewhere.

## Run locally

Python 3 is required to serve the app and save tasks. The repository includes a prebuilt `Orbite.html`, so Node.js is only needed when working on the source code.

### macOS launcher

With Python 3 and Google Chrome installed, double-click **Lancer Orbite.command**, or run it from the project directory:

```sh
./"Lancer Orbite.command"
```

The launcher starts the local server and opens Orbite in a Chrome app window at `http://127.0.0.1:48173`.

### Start the server manually

From the project directory:

```sh
python3 scripts/orbite-server.py --serve
```

Open **http://127.0.0.1:48173** in your browser. Stop the foreground server with `Ctrl+C`.

Use the local server rather than opening `Orbite.html` directly: loading and automatic saving require its `/api/tasks` endpoint. A new task file starts with an empty board.

## Use the board

1. Click **New task** or the **+** button in Maybe/New.
2. Enter a title and optionally add a description, checklist, deadline, color, and importance.
3. Drag the bubble into **Working** when you start, **Waiting** when another person or event is blocking progress, and **Completed** when finished.
4. Double-click a bubble to edit its details. Keyboard users can focus a bubble and activate it with Enter or Space.
5. Check the save indicator before closing the app; it should read **All changes saved**.

## Data and backups

Tasks are stored in `Orbite-tasks.json` in the project directory. The server creates this file if it does not exist and keeps the previous saved contents in `Orbite-tasks.json.bak`. Both files are excluded from Git.

There is no account or external database. To back up your board, copy the JSON file somewhere safe. If the file is modified elsewhere while Orbite is open, saving stops with a conflict message; preserve any unsaved edits before reloading the file from disk.

## Development

The frontend uses **React 18**, **TypeScript**, and **Vite 7**. The local persistence server uses only the Python standard library.

Use Node.js **22.12 or later** and npm:

```sh
npm ci
npm run build:portable
python3 scripts/orbite-server.py --serve
```

`build:portable` checks TypeScript, builds the frontend, and bundles its JavaScript and CSS into `Orbite.html`. Rebuild after source changes, then reload the browser to see them in the Python-served app.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Vite development server. |
| `npm run build` | Check TypeScript and build into `dist/`. |
| `npm run build:portable` | Build and regenerate the self-contained `Orbite.html`. |
| `npm run preview` | Preview the Vite production build. |
| `npm test` | Run the task serialization and validation tests. |

The Vite development and preview servers do not provide `/api/tasks`, and no API proxy is configured. Use the Python server with the portable build for a working board with persistence. The test command requires a Node.js release supporting `--experimental-strip-types`.

## Project layout

| File | Role |
| --- | --- |
| `main.tsx` | Board layout, bubble placement, and drag interactions. |
| `TaskDialog.tsx` | Task creation and editing dialog. |
| `model.ts` | Task types, bubble sizing, and deadline calculations. |
| `storage.ts` | JSON serialization and validation. |
| `useTaskFile.ts` | Loading, automatic saving, and conflict handling. |
| `effects.ts` | Audio feedback. |
| `style.css`, `dialog.css` | Board and dialog styles. |
| `scripts/orbite-server.py` | Local HTTP server, JSON persistence, and launcher. |
| `scripts/build-portable.mjs` | Packaging of the frontend into a single HTML file. |
| `tests/storage.test.mjs` | Storage tests. |
