# Similar Bands v2 & Song Playlists Validation

**Verdict**: PASS. All 18 requirements are covered by a located assertion, 13 of 13 injected faults were killed, and the full suite is green in a clean checkout apart from one unrelated flaky test.

**Date**: 2026-12-06
**Spec**: `.specs/features/similar-bands-playlists/spec.md`
**Diff range**: `master..HEAD` (`6de1e62`, `7eabeac`, `4a8fcaf`, `910ab01`)
**Verifier**: standalone fresh-eyes pass by the implementing session. No sub-agent was dispatched: this session may not spawn agents unless the user asks. Author and verifier are therefore the same, so every claim below is backed by a mutation or a command run, not by reading.

---

## Task Completion

| Step | Status | Notes |
| ---- | ------ | ----- |
| 1 Importer | Done | `6de1e62` |
| 2 Data, albums, section | Done | `7eabeac` |
| 3 Playlist link, style, tracking | Done | `4a8fcaf` |
| 4 Gap fixes found while verifying | Done | `910ab01` (SBP-07 and the single-track edge case had no test) |

---

## Spec-Anchored Acceptance Criteria

| Requirement | Spec-defined outcome | `file:line` + assertion | Result |
| --- | --- | --- | --- |
| SBP-01 | 24 songs, genres, 4 bands with genre/rank/tracks, playlist name and URL | `tests/seo/seo-importer.test.cjs:45` `assert.deepEqual(e.playlist, {name: "Name of endless-path \| B & D's!", url: '.../playlist/id-endless-path'})`; real data `tests/seo/seo-catalog-data.test.cjs:14` `assert.equal(entry.bands.length, 4)` | PASS |
| SBP-02 | ranks 1 to 4, most listeners first, ties keep report order | `seo-importer.test.cjs:60` `deepEqual(bands.map(b => b.name), ['D', 'B', 'C', 'A'])` | PASS |
| SBP-03 | only `ok` tracks, report order, at most 3 | `seo-importer.test.cjs:65` `deepEqual(A.referenceTracks, ['A1', 'A4'])` and `['B1', 'B2', 'B3']` | PASS |
| SBP-04 | non-zero exit naming the song, for each of 9 faults | `seo-importer.test.cjs:85` `assert.throws(() => buildSeoCatalog(s), /seo-catalog: change\b/)` per fault (`:71` table) | PASS |
| SBP-05 | failed import leaves the file unchanged | `seo-importer.test.cjs:109` `assert.equal(fs.readFileSync(out, 'utf8'), 'previous')` | PASS |
| SBP-06 | byte-identical reruns | `seo-importer.test.cjs:123` `assert.ok(first.equals(second))` | PASS |
| SBP-07 | build reads only repository files | `seo-importer.test.cjs:137` `assert.ok(!/classifier-agent/.test(...))` over `lib/`, `_data/*.js`, `.eleventy.js`, `package.json` | PASS |
| SBP-08 | `For fans of A, B, C and D` in imported order | `tests/discography/seo-similar-bands.e2e.cjs:16` `toHaveText('For fans of Soundgarden, Breaking Benjamin, Creed and Chevelle')`; `:67` stack layout | PASS |
| SBP-09 | genres, per band name, genre, `Reference tracks: a, b, c`, no paragraph | `seo-similar-bands.e2e.cjs:13` block (tags, bands, genres, refs, `.song-similar-why` count 0); edge `:58` | PASS |
| SBP-10 | link after genres, before bands; name, sub label, new tab, no player, all 24 songs | `seo-similar-bands.e2e.cjs:75` `toHaveAttribute('href', playlists[song.slug].url)`, `:82` `target`, `:83` `rel`; order `:90` | PASS |
| SBP-11 | Spotify button style, hover state, no overflow at 375 and 1280 | `seo-similar-bands.e2e.cjs:125` `toHaveClass(/cyber-link--spotify/)`; hover colour `:120` block `toBe('rgb(29, 185, 84)')`; overflow `:135` | PASS |
| SBP-12 | `release_click` with `spotify-playlist` and the song slug, default not cancelled | `seo-similar-bands.e2e.cjs:163` `toEqual([{event:'release_click', platform:'spotify-playlist', release: slug}])`; `:174` `expect(defaultPrevented).toBe(false)` | PASS |
| SBP-13 | the three layouts satisfy SBP-08 to SBP-12 | `seo-similar-bands.e2e.cjs:13`, `:48`, `:64` (video, lyrics, stack); `:120` and `:147` loop all three | PASS |
| SBP-14 | album bands by frequency, then best rank, then name | `tests/seo/catalog.test.cjs:455` block `deepEqual(sf.seo.bands, ['As I Lay Dying', 'Trivium', 'Killswitch Engage', 'Slipknot'])`; page `seo-similar-bands.e2e.cjs:105` against fixture computed from the report | PASS |
| SBP-15 | meta description ends with the sentence, at most 160 | `seo-similar-bands.e2e.cjs:34-35`; all songs `tests/seo/output.test.cjs` loop `desc.length <= 160` and `/For fans of .+\.$/` | PASS |
| SBP-16 | JSON-LD genre, description, keywords exact | `seo-similar-bands.e2e.cjs:40` `expect(ld.description).toBe(desc)`; `:41` `expect(ld.keywords).toBe([...].join(', '))` | PASS |
| SBP-17 | album JSON-LD genres | `seo-similar-bands.e2e.cjs:105-108` `expect(ld.genre).toEqual(expected.genres)` | PASS |
| SBP-18 | fallback copy on pages without data | `seo-similar-bands.e2e.cjs:115` `toHaveText(FALLBACK)` for `/`, `/band/`, `/discography/change-live/` | PASS |

**Edge cases**: single reference track (`seo-similar-bands.e2e.cjs:58`, Scorpions on `waiting-for-you`): PASS. Playlist names with `|`, `&`, `'`, `!`: the 24-song test at `:75` compares each name from the PRD table: PASS.

**Spec-precision gaps**: none. One consequence worth knowing: for `the-sun-will-rise` the 68-character band sentence leaves a 92-character budget, so the existing `metaDescription` rule cuts the summary at a word boundary ("...things will turn…", `tests/seo/seo-regression.fixture.json`). The spec says "at most 160 characters", and this satisfies it.

---

## Discrimination Sensor

Scratch: temporary git worktree of `HEAD`, removed afterwards. Real-tree `git status --porcelain` matched the pre-sensor baseline. No `git stash` was used on the real tree.

| # | File | Fault | Killed by |
| - | ---- | ----- | --------- |
| M1 | `scripts/import-seo-catalog.cjs` | drop the listener sort | `seo-importer.test.cjs:45`, `:60` |
| M2 | `scripts/import-seo-catalog.cjs` | keep reference tracks the playlist lacks | `:65`, `:85` |
| M3 | `scripts/import-seo-catalog.cjs` | cap of 4 reference tracks | `:45`, `:65` |
| M4 | `lib/catalog.js` | reverse the best-rank tie-break | `catalog.test.cjs:455` |
| M5 | `scripts/import-seo-catalog.cjs` | take 5 bands | `:45`, `:60`, `:65`, `:85` |
| M6 | `scripts/import-seo-catalog.cjs` | playlist URL built from the slug | `:45` |
| M7 | `lib/catalog.js` | drop the best-rank tie-break | `catalog.test.cjs:455` |
| M8 | `scripts/import-seo-catalog.cjs` | write the output before the build succeeds | `:109` |
| E1 | `_includes/discography/song-dossier.liquid` | click reports the album slug | `seo-similar-bands.e2e.cjs:163` (3 failed) |
| E2 | same | reference tracks joined with ` / ` | `:13`, `:48`, `:58`, `:64` (3 failed) |
| E3 | same | link without `target` and `rel` | `:75` (1 failed) |
| E4 | same | platform `spotify` instead of `spotify-playlist` | `:163` (3 failed) |
| E5 | same | band rank shown in place of the band genre | `:13` (1 failed) |

**Sensor depth**: lightweight plus extra. **Result**: 13/13 killed, PASS.

---

## Code Quality

| Principle | Status |
| --------- | ------ |
| Minimum code | PASS: one pure function, one template block, one style block |
| Surgical changes | PASS: `.song-similar-why` removed because this change orphaned it |
| No scope creep | PASS |
| Matches patterns | PASS: reuses `cyber-link-btn`, `data-disc-link`, `discography.js` tracking, unchanged |
| Spec-anchored outcome check | PASS: fixtures come from the report and the PRD table, not from the importer output |
| Every test maps to a requirement | PASS |
| Guidelines | none found in the repository (no AGENTS.md or CONTRIBUTING.md); existing test style followed |

Existing expectations changed because the spec replaced them: `tests/seo/seo-catalog-data.test.cjs` (removed `justification` and `score`, and the `cleanJustification` test of the deleted function), `tests/seo/catalog.test.cjs`, `tests/seo/output.test.cjs`, `tests/seo/seo-regression.fixture.json`, and the link selector in `tests/seo/song.e2e.cjs:196` (the playlist link is not a platform link).

---

## Gate Check

- **Unit**: `npm run test:unit` in a clean worktree after `npm run build`: 0 failed. 382 tests (368 before the feature).
- **Browser**: full `npx playwright test` in the clean worktree: 871 passed, 1 failed (`tests/home/navbar-style.e2e.cjs:20`, HOME-37, a transition timing assertion). It passes with the feature on rerun and failed once on the baseline `HEAD` without step 3, so it is unrelated and flaky.
- **Working tree caveat**: in the author's working tree, `npm test` fails the two sitemap unit tests and `head.e2e.cjs` because untracked tool folders (`.devin/`, `.claude/`, ...) are built into pages. This predates the feature; the clean checkout is green.
- **Skipped tests**: none.

---

## Requirement Traceability Update

All of SBP-01 to SBP-18: Implementing → Verified.

---

## Summary

**Overall**: Ready.

**Spec-anchored check**: 18/18 requirements, 0 spec-precision gaps
**Sensor**: 13/13 killed
**Gate**: 382 unit passed; 871 of 872 browser tests passed, the one failure unrelated and flaky

**Issues found**: two requirements lacked a test (SBP-07, the single-track edge case). Both were closed in `910ab01` before this report.

**Next steps**: open the pull request on your go-ahead; nothing was pushed.
