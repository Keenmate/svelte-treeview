# Test notes

Component bugs (and suspected ones) the e2e suite found — rulebook testing.md: **Where** /
**Symptom** / **Where it bites users** / **Possible fix**, then the fixing version once fixed. A
spec pinning a known bug that isn't fixed yet is `test.fixme` / `test.fail` with `NOTES.md #N`.

The first three-browser run (2026-12-01, `npm run test:e2e:all`): Chromium and Firefox green,
WebKit 4 failures (#1 – #4). Since specs wait for the ready signal (loadFixture), #2 and #4 no
longer reproduce; #3 is not yet diagnosed — the cause may be the test, not the tree.

---

## 1. Shortcuts formatted the Mac way on WebKit for Windows — open (fixed in core, not yet vendored)

- **Where:** vendored core `src/lib/vendor/core/environment` — `detectOS()` read the user agent
  first. Playwright's WebKit on Windows reports a Mac UA (`Macintosh … Safari`) but
  `navigator.platform` `Win32`.
- **Symptom:** `menu-actions.spec.ts` "item shortcut is shown formatted" sees `⌃K` instead of
  `Ctrl+K`; `Mod` resolves to Meta.
- **Where it bites users:** any browser whose UA claims Mac on another OS (WebKit builds, UA
  spoofing): menu shortcuts read as Mac glyphs and `Mod+…` key bindings expect ⌘.
- **Possible fix:** core 388aa47 checks `navigator.platform` before the UA; 2aa5627 adds the page
  setting `window.components.os`. Arrives with the next vendored-core resync (CORE-SYNC.md).

## 2. ~~contract-parity fails to load on WebKit~~ — not a component bug

- **Where:** `contract-parity.spec.ts` / fixture `contract-parity`.
- **Symptom:** WebKit reports `TypeError: Importing a module script failed.`
- **Where it bites users:** unknown — may be the dev server's module graph under WebKit, not the tree.
- **Resolved 2026-12-01:** gone once the spec waited for the page to be ready (loadFixture +
  markFixtureReady) — the spec raced a page that was still loading.

## 3. keyBindings: an unbound Backspace times out on WebKit — open, not diagnosed

- **Where:** `keyboard-nav.spec.ts` "keyBindings … null leaves a key alone".
- **Symptom:** the step that presses Backspace with the binding set to `null` times out; the page
  seems to navigate back (WebKit's Backspace = history back when nothing handles the key).
- **Where it bites users:** if confirmed, a tree that leaves Backspace unbound lets it reach the
  browser — expected browser behaviour, so likely a test problem.
- **Possible fix:** —

## 4. ~~Sequential search scroll on WebKit~~ — not a component bug

- **Where:** `search-deep.spec.ts` sequential search.
- **Symptom:** the scroll assertion fails on WebKit only.
- **Where it bites users:** unknown.
- **Possible fix:** —
- **Resolved 2026-12-01:** passes since the spec waits for the ready signal (as #2).
