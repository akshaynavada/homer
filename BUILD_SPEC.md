# Homer — Build Specification

Generated: 2026-12-14 · Task: kanban t_37d1fbe3 · Author: software-eng agent

## Sources read for this spec

| Doc | Path | Role |
|---|---|---|
| REPORT.md | private research notes (not in repo) | Product teardown, feasibility, competitive gaps |
| FEATURE-MVP.md | private research notes (not in repo) | Feature inventory (Part A), classification (Part B), v0 scope F1–F18 (Part C), sync wedge (Part D) |
| BRIEF.md / BRIEF-FEATURES.md | same research folder | The research task prompts; context only, not build scope |
| Existing code | `/Users/akshay/homer/` (`index.html`, `app.js`, `main.js`, `styles.css`, empty `src/`) | Audited in §3 below |

> ⚠️ **Ambiguity #1 (flagged, not guessed):** the task says "the plan docs inside the homer folder," but `/Users/akshay/homer/` contains **zero** planning docs — only prototype code. The authoritative plan lives in private research notes outside the repo (FEATURE-MVP.md Part C defines v0 as features **F1–F18**). This spec treats FEATURE-MVP.md Part C as the source of truth for v0 scope. If that was not intended, stop and re-scope before building.

> ⚠️ **Ambiguity #2:** FEATURE-MVP.md states its effort figures and MVP cut are the analyst's judgment, not sourced fact, and lists unverifiable items (dark mode, find/replace, iPad corkboard). This spec treats those features as **required scope anyway** (they're in the v0 table), but implementers should not treat the effort estimates as commitments.

> ⚠️ **Ambiguity #3:** The existing prototype is vanilla `contenteditable` + `document.execCommand` + localStorage. FEATURE-MVP F4/F1 specifies TipTap/ProseMirror + Yjs CRDTs + SQLite/IndexedDB, and F2 specifies **Tauri** as the app shell. This spec specifies building the v0 features on **TipTap + Yjs** as the plan says; whether to keep the current Electron shell or switch to Tauri is an open decision (see §1, Q1). The current prototype files are treated as disposable reference, not as the base.

---

## §1. Open questions for the product owner (answer before or during build)

These are things the plan docs leave genuinely undecided. Each has a default this spec assumes; if the owner disagrees, only the listed items change.

| # | Question | Assumed default in this spec |
|---|---|---|
| Q1 | Ship the desktop app on **Tauri** (per F2) or keep the existing **Electron** shell? | Tauri per plan; Electron prototype is reference only |
| Q2 | Does v0 need **real-time co-authoring**, or only multi-device sync? F17 lists sync; Part D puts co-authoring at v0.5–v1. | v0 = sync only; co-authoring UI deferred |
| Q4 | Does the web build (browser) ship in v0 alongside desktop, or desktop only? | Both: same codebase, Tauri for desktop, static build for web |
| Q5 | Persistence backend: plan says SQLite (desktop) / IndexedDB (web). Confirm shipping both from one codebase? | Yes — one core, two storage adapters |

---

## §2. What v0 must contain (feature inventory)

Every feature below is required. "Status" reflects the code in `/Users/akshay/homer/` as of 2026-12-14.

| ID | Feature | Status today |
|---|---|---|
| F1 | Sync-native project model (Yjs CRDT, SQLite/IndexedDB persistence, Markdown+JSON export) | ❌ Missing (localStorage JSON blob only) |
| F2 | App shell: Tauri desktop (Mac/Win), web build, installers, auto-update | ⚠️ Partial — Electron shell exists (`main.js`), no Tauri, no installers/auto-update |
| F3 | Binder: tree, drag-reorder, Draft/Research/Trash roots, doc & folder types | ⚠️ Partial — flat folder list, no tree, no drag-reorder, no Draft/Research/Trash roots |
| F4 | Editor: TipTap/ProseMirror with bold/italic/headings/lists/block quote/scene break/images/footnotes/spell-check | ⚠️ Partial — raw contenteditable with execCommand for B/I/U/lists only |
| F5 | Comments: anchored margin comments | ❌ Missing |
| F6 | Continuous: virtualised editable composite of a subtree | ❌ Missing |
| F7 | Corkboard: synopsis cards, drag to reorder, label colour stripe | ❌ Missing |
| F8 | Outliner: title/synopsis/label/status/word-count columns, drag reorder | ❌ Missing |
| F9 | Inspector + core metadata (synopsis, notes, label, status) | ❌ Missing |
| F10 | Snapshots + Compare (word-level diff, restore) | ❌ Missing |
| F11 | Targets & counts (project + per-doc word targets, live footer count) | ⚠️ Partial — live word count only, no targets |
| F12 | Project search, find/replace, Quick Search (jump to doc) | ❌ Missing |
| F13 | Composition (focus) mode + typewriter scroll + dark theme | ⚠️ Partial — dark theme exists (`styles.css`); no focus mode, no typewriter scroll |
| F14 | Export presets: Standard Manuscript (DOCX/PDF), ePub, Markdown via Pandoc + Typst | ❌ Missing |
| F15 | Import: DOCX/Markdown with split-on-heading | ❌ Missing |
| F16 | Auto-save + rolling zipped local backups + restore | ⚠️ Partial — auto-save on input exists; no backups |
| F17 | Sync service: relay + auth + offline-first merge + device list | ❌ Missing |
| F18 | Project templates + 3-step onboarding tour | ❌ Missing |
| QA | 150k-word perf harness, data-loss fuzzing, crash reporting, release | ❌ Missing |

---

## §3. What exists today (audit of `/Users/akshay/homer/`)

| File | What it does | Verdict |
|---|---|---|
| `index.html` | Two-pane layout: left binder sidebar, right editor with B/I/U/list toolbar, word-count span, contenteditable editor + title div | Keep layout; replace editor internals |
| `app.js` | localStorage state `{docs:[{id,title,content,folder}], folders:[], selectedId}`; flat folder filter; click-to-select; `execCommand` formatting; save-on-input | Prototype only — no tree, no hierarchy, no CRDT |
| `main.js` | Electron BrowserWindow loading `index.html` | Replaceable by Tauri shell (Q1) |
| `styles.css` | Dark theme via CSS vars (`--bg`, `--accent`, …) | Reusable as theme token base |
| `src/` | Empty directory | This is where the real app code goes |
| `package.json` | Electron devDependency only; `npm test` is a stub | Needs real test script |

**Bottom line:** today's code is a demo of the core loop (draft → folder → list). None of F5–F18 exists; F1/F3/F4/F11/F13/F16 exist only as prototype stubs.

---

## §4. Implementation steps (file-level)

Target structure (all paths relative to `/Users/akshay/homer/`):

```
src/
  core/schema.js        # node/section types, order keys
  core/store.js         # Yjs project doc: binder tree + per-section Y.Docs
  core/persistence.js   # SQLite (Tauri) / IndexedDB (web) adapters
  core/mirror.js        # plain Markdown+JSON export ("open format")
  editor/editor.js      # TipTap setup, semantic styles
  editor/commands.js    # toolbar + keyboard commands
  views/binder.js       # tree view (F3)
  views/continuous.js  # composite view (F6)
  views/corkboard.js    # cards (F7)
  views/outliner.js     # table view (F8)
  views/inspector.js    # F9 panel
  comments/comments.js  # F5 anchored comments
  snapshots/snapshots.js# F10 create/compare/restore
  targets/targets.js    # F11 goals + footer count
  search/search.js      # F12 find/replace + quick jump
  focus/focus.js        # F13 composition mode + typewriter scroll
  export/presets.js      # F14 pandoc/typst pipelines
  import/ingest.js      # F15 DOCX/MD ingestion
  backup/backups.js     # F16 rolling zips + restore
  sync/                 # F17 client: websocket relay, auth, device list
  templates/           # F18 starter projects + onboarding tour
```

### F1 — Sync-native data model (foundation; do first)
1. Add `yjs`, `y-prosemirror`, `y-indexeddb` deps. Create `src/core/store.js`: one `Y.Doc` per section holding a ProseMirror fragment; one project `Y.Doc` holding a `Y.Map` of nodes with `parentId` + fractional `orderKey` (per Part D sketch) so concurrent moves never duplicate nodes.
2. Create `src/core/persistence.js`: on desktop write Yjs updates to SQLite via Tauri; on web use `y-indexeddb`. Keep a plain-text projection updated on every change.
3. Create `src/core/mirror.js`: after each checkpoint, write a human-readable Markdown + JSON mirror of the project to disk (the "open format / you own it" promise).
4. Acceptance: two browser tabs on the same project merge edits without conflict prompts; a 150k-word project opens via lazy per-section docs.

### F2 — App shell
1. Scaffold Tauri app (`src-tauri/`) loading `index.html`; keep the Electron entry only if Q1 says keep it.
2. Wire installers (dmg/msi) and auto-update via `tauri.conf.json` updater.
3. Acceptance: app launches from installed package on macOS and Windows; update check runs on start.

### F3 — Binder
1. `src/views/binder.js`: render the Y.Map tree; support nested folders; roots `Draft`, `Research`, `Trash`; doc vs folder node types; drag-to-reorder writes `orderKey` updates through the CRDT.
2. Acceptance: create nested folders; drag a chapter above another; reload — order persists; delete moves to Trash, never destroys.

### F4 — Editor
1. `src/editor/editor.js`: instantiate TipTap bound to the section's Y.Doc; enable bold/italic/underline, headings H1–H3, lists, block quote, scene break (`# # #` node), image insert, footnotes; browser spellcheck via `spellcheck` attribute.
2. `src/editor/commands.js`: wire toolbar buttons + keyboard shortcuts; each command dispatches through the CRDT so edits merge across devices.
3. Acceptance: formatting survives export; two devices editing the same paragraph merge character-level.

### F5 — Comments
1. `src/comments/comments.js`: anchored comments via Yjs awareness-free annotations (store anchor positions as ProseMirror marker attrs); margin rendering; each comment carries author + timestamp.
2. Acceptance: comment stays anchored when text above it is edited.

### F6 — Continuous
1. `src/views/continuous.js`: render a folder subtree as one continuous editable document by chaining section editors; virtualise rows for 150k words; edits write back to each section's Y.Doc.
2. **De-risk early** (plan calls this the hardest perf item): benchmark on a 150k-word corpus in week 0–4.

### F7 — Corkboard
1. `src/views/corkboard.js`: one card per document showing title + synopsis; drag to reorder updates `orderKey`; colour stripe from the section's label colour.
2. Acceptance: moving a card reorders the binder; synopsis edits reflect here.

### F8 — Outliner
1. `src/views/outliner.js`: hierarchical table with columns title, synopsis, label, status, word count, target; drag reorder; sortable columns.

### F9 — Inspector + core metadata
1. `src/views/inspector.js`: side panel showing/editing synopsis, notes, label (one colour dimension), status (To Do / First Draft / Final) on the selected node.
2. Note: keywords/custom fields are **v0.5** — do not build them in v0.

### F10 — Snapshots + Compare
1. `src/snapshots/snapshots.js`: create named snapshots (Yjs state vector + delete set); manual "Save snapshot" + auto-snapshot on major edits; Compare renders word-level diff between snapshot and current text; Restore writes restored content back through the editor.

### F11 — Targets & counts
1. `src/targets/targets.js`: project word target + per-document target fields; live word count in footer; progress bar per document in outliner.

### F12 — Search
1. `src/search/search.js`: project-wide find/replace across all sections (results list → jump to hit); Quick Search palette (Cmd/Ctrl+K) filtering by title or body text.

### F13 — Composition mode + typewriter scroll
1. `src/focus/focus.js`: full-screen focus mode hiding binder; typewriter scrolling keeps current line vertically centred; theme toggle using existing `styles.css` variables.

### F14 — Export presets
1. `src/export/presets.js`: three presets — Standard Manuscript (DOCX + PDF via Pandoc), Ebook (ePub 3), Markdown. Section type inferred from tree depth (folder = chapter, doc = scene). Invoke Pandoc from the Tauri sidecar; produce files into a chosen output folder.
2. Acceptance: exporting a demo project yields openable DOCX, PDF, and ePub.

### F15 — Import
1. `src/import/ingest.js`: DOCX and Markdown import with split-on-heading into binder sections. On ambiguity, import as plain text sections rather than failing.

### F16 — Auto-save + backups
1. Auto-save: continuous (CRDT updates are the save). `src/backup/backups.js`: rolling zipped project backups (keep last N, configurable), plus a "Restore project" command that reloads a backup as the current state.

### F17 — Sync service
1. Self-hosted relay (Hocuspocus or y-websocket) with user auth; encrypted update logs; client `src/sync/` handles offline-first merge, "Devices & history" panel (last sync per device), rollback to any snapshot.
2. Conflict semantics to implement + fuzz-test: concurrent binder moves (no cycles), delete-vs-edit (resurrect into "Recovered"), rich-text mark conflicts.

### F18 — Templates + onboarding
1. `src/templates/`: starter projects (novel, non-fiction, short story) as data; 3-step onboarding tour highlighting binder → editor → export.

### QA
1. Test suite: 150k-word corpus perf tests, multi-client data-loss fuzzing (simulate random concurrent edits, assert no text loss), crash reporting hook, release checklist. Wire `npm test` to the real suite (currently a stub).

---

## §5. Out of scope for v0 (do NOT build)

Per FEATURE-MVP.md Part C2, these are deferred — building them in v0 is scope creep:

- Keywords, custom metadata fields, custom outliner columns, smart collections → v0.5
- Cards-by-label lanes / multi-plotline grid → v0.5
- Split editor (2-pane), research PDF/image/web import → v1
- Session targets, deadline pacing, writing history → v0.5
- Section-type→layout mapping, compile customiser → v1
- Internal doc links / worldbuilding wiki → v1
- Mobile apps (iOS/Android) → v1
- Real-time co-authoring UI → v0.5–v1
- Citations (Zotero/BibTeX) → v1.x
- Freeform corkboard, copyholders, quick-reference windows, bookmarks, revision colours, page view, text statistics → v1.x polish
- Script mode, FDX, Fountain → v2 or never
- Name generator, linguistic focus, placeholder tags, equations, media transcription, external-folder sync → skip entirely

---

## §6. Build order (dependency-respecting)

```
Phase 0 (wk 0–4)   F1 data model + F2 shell; F6 perf spike on 150k words FIRST
Phase 1 (wk 4–12)  F3 Binder → F4 Editor → F16 autosave/backups → F9 Inspector
Phase 2 (wk 10–18) F6 Continuous │ F7 Corkboard │ F8 Outliner (parallel) + F11/F12/F13 fill-in
Phase 3 (wk 14–22) F10 Snapshots/Compare, F14 Export, F15 Import
Phase 4 (wk 8–24)  F17 Sync (relay + auth from wk 8; client wiring once F1 stable), F5 Comments
Phase 5 (wk 22–26) F18 templates/onboarding, perf + fuzzing, beta
```

Hard dependencies: F1 before everything; F4 before F5/F6/F10/F14/F15; F9 before F7/F8; F3+F4+F9 before F14; F1 schema frozen by week 8 before F17 client work.

---

## §7. Definition of done (acceptance checklist)

- [ ] A 150k-word project opens, edits merge across two devices without conflict prompts, and exports to DOCX/PDF/ePub/Markdown
- [ ] Binder tree with nested folders + drag reorder; corkboard cards reorder the binder; outliner shows metadata columns
- [ ] Continuous view edits a folder subtree as one document without dropped keystrokes
- [ ] Snapshot + word-level diff + restore works; project survives simulated concurrent-edit fuzzing with zero text loss
- [ ] `.docx`/`.md` import splits into sections
- [ ] Tests run via `npm test`; no stubs left in the acceptance path