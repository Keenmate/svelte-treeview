# Test notes

Component bugs (and suspected ones) the e2e suite found — rulebook testing.md: **Where** /
**Symptom** / **Where it bites users** / **Possible fix**, then the fixing version once fixed. A
spec pinning a known bug that isn't fixed yet is `test.fixme` / `test.fail` with `NOTES.md #N`.

The first three-browser run (2026-12-01, `npm run test:e2e:all`): Chromium and Firefox green,
WebKit 4 failures (#1 – #4). Since specs wait for the ready signal (loadFixture), #2 and #4 no
longer reproduce; #3 was the test (WebKit's Backspace = history back). #1 was fixed in core
(OS from `navigator.platform`) and arrived with the vendored-core resync — all three browsers green.

---

## 1. ~~Shortcuts formatted the Mac way on WebKit for Windows~~ — fixed in core, vendored 2026-12-01

- **Where:** vendored core `src/lib/vendor/core/environment` — `detectOS()` read the user agent
  first. Playwright's WebKit on Windows reports a Mac UA (`Macintosh … Safari`) but
  `navigator.platform` `Win32`.
- **Symptom:** `menu-actions.spec.ts` "item shortcut is shown formatted" sees `⌃K` instead of
  `Ctrl+K`; `Mod` resolves to Meta. Since the built-in shortcuts use `Mod` and a copy-drag reads
  Option on Apple (2026-12-01), WebKit also fails `keyboard-nav` Ctrl+A, `disabled-readonly`
  Ctrl+C, `event-context` copy / cut, `clipboard-transform` Mod+Backspace and the two Ctrl
  copy-drags in `drag-drop` — each presses Ctrl where the tree waits for ⌘ / Option.
- **Where it bites users:** any browser whose UA claims Mac on another OS (WebKit builds, UA
  spoofing): menu shortcuts read as Mac glyphs and `Mod+…` key bindings expect ⌘.
- **Possible fix:** core 388aa47 checks `navigator.platform` before the UA; 2aa5627 adds the page
  setting `window.components.os`.
- **Resolved 2026-12-01:** vendored-core resync to core 26f9709 (1.0.0 content) — the full suite passes in
  Chromium, Firefox and WebKit (1668 tests).

## 2. ~~contract-parity fails to load on WebKit~~ — not a component bug

- **Where:** `contract-parity.spec.ts` / fixture `contract-parity`.
- **Symptom:** WebKit reports `TypeError: Importing a module script failed.`
- **Where it bites users:** unknown — may be the dev server's module graph under WebKit, not the tree.
- **Resolved 2026-12-01:** gone once the spec waited for the page to be ready (loadFixture +
  markFixtureReady) — the spec raced a page that was still loading.

## 3. ~~keyBindings: an unbound Backspace times out on WebKit~~ — not a component bug

- **Where:** `keyboard-nav.spec.ts` "keyBindings … null leaves a key alone".
- **Symptom:** the step that presses Backspace with the binding set to `null` times out on WebKit.
- **Cause:** a key bound to `null` is left to the page (not prevented), and WebKit's default for
  Backspace on a non-editable target is "history back" — the page navigated away. Chromium and
  Firefox have no such default. (web-multiselect hit the same, af202a8.)
- **Where it bites users:** `keyBindings: { Backspace: null }` hands Backspace to the page —
  expected; a page that doesn't want "back" prevents it itself.
- **Resolved 2026-12-01:** the test records the key on the page, checks the tree did not prevent
  it, and prevents it there (web-treeview the same).

## 4. ~~Sequential search scroll on WebKit~~ — not a component bug

- **Where:** `search-deep.spec.ts` sequential search.
- **Symptom:** the scroll assertion fails on WebKit only.
- **Where it bites users:** unknown.
- **Possible fix:** —
- **Resolved 2026-12-01:** passes since the spec waits for the ready signal (as #2).
