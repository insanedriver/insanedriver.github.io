# Similar Bands v2 & Song Playlists Specification

## Problem Statement

Song pages still show the old similar-band classification and do not lead the listener to the 24 Spotify playlists published on 2026-12-05. The importer reads the old Markdown report and cannot read the new JSON one.

Source: `classifier-agent/docs/prd/site-similar-bands-and-playlists.md`, amended by the decisions below. This feature replaces the data and display rules of `song-similar-bands-seo`.

## Goals

- [ ] All 24 song pages show the new classification (4 bands) and link to their own playlist.
- [ ] The album pages show bands aggregated from the new classification.
- [ ] `npm test` passes with the old expectations updated.

## Out of Scope

| Feature | Reason |
| --- | --- |
| Any change, commit or run in `classifier-agent` | Other repository; this feature only reads its data files. |
| Embedded Spotify player | The playlist is a plain link. |
| Playlist covers on the site | PRD. |
| Playlist links on album and release pages | PRD. |
| Per-band descriptive text | The report text is a fixed template that repeats the reference track. |
| Home, `/band/`, live and acoustic release pages | Keep the current fallback copy. |

---

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Bands per song | The first 4 of the report (it has 6), shown by Last.fm listeners, most first; equal listeners keep report order | Same set and order as the playlists | y |
| Per-band content | Name, band genre and reference tracks; no descriptive text (amends PRD requirements 1 and 6) | Template text is repetitive | y |
| Reference tracks | Only report tracks whose preview status is `ok`, in report order | Page matches the playlist it links to; 5 band/song pairs differ from the report | y |
| Playlist link placement | Inside Sonic DNA, after the genre tags and before the band list; Spotify-styled button with the playlist name and `Playlist · Opens in Spotify` | Visible without scrolling past the bands | y |
| Click tracking | `release_click` with `platform: "spotify-playlist"` and `release: <song slug>` | Separates playlist clicks from listen clicks and identifies the playlist | y |
| Deluxe edition | `insane-driver-deluxe` aggregates like the two albums the PRD names | Same songs; current behaviour | y |
| Meta description composition | Existing rule: song summary plus `For fans of ...` within 160 characters | Longest new band suffix is 87 characters, so it always fits | n |
| Reference track separator | `, ` after the label `Reference tracks:` | Current display | n |
| Importer source | A directory argument, default `/home/deivid/Projects/InsaneDriver/classifier-agent/data` | The importer now needs 4 files from it | n |
| Pending `.specs/LESSONS.md` and `lessons.json` edits | Carried on the branch, left out of feature commits | Not part of this feature | y |

**Open questions:** none - all resolved or logged above.

---

## Implicit-Requirement Dimensions

| Dimension | Coverage |
| --- | --- |
| Input validation & bounds | SBP-04 |
| Failure / partial-failure states | SBP-05 |
| Idempotency / retry / duplicate handling | SBP-06 |
| Auth boundaries & rate limits | N/A because the site is static and the importer reads local files. |
| Concurrency / ordering | SBP-02, SBP-14 (deterministic ordering). |
| Data lifecycle / expiry | N/A because a recreated playlist is picked up by running the importer again (SBP-06). |
| Observability | SBP-04 error messages; SBP-12 click event. |
| External-dependency failure | SBP-07 |
| State-transition integrity | N/A because pages are stateless. |

---

## User Stories

### P1: Import the new classification ⭐ MVP

**User Story**: As the site owner, I want one command to import the new report and playlists so that the site matches what was published on Spotify.

**Why P1**: Every page change depends on this data.

**Acceptance Criteria**:

1. **SBP-01** WHEN `scripts/import-seo-catalog.cjs` runs THEN the importer SHALL write to `_data/seo-catalog.json`, for each of the 24 songs of `_data/songs.json`, `primaryGenre` (report `genre`), `secondaryGenre` (report `secondary_genre`), 4 `bands` (`name`, `genre`, `rank`, `referenceTracks` as a list) and `playlist` (`name` from the preview, `url` = `https://open.spotify.com/playlist/<id from the state file>`).
2. **SBP-02** The importer SHALL take the bands of report ranks 1 to 4 and order them by Last.fm listeners from most to least, keeping report order on equal listeners.
3. **SBP-03** The importer SHALL include in `referenceTracks` only the report's closest reference tracks that the preview marks `ok` for that song and band, in report order, at most 3.
4. **SBP-04** IF a song is absent from the report, has fewer than 4 bands, lacks a genre or secondary genre, has a band without listener data or without any `ok` reference track, or has no playlist ID or name THEN the importer SHALL exit non-zero with a message naming the song.
5. **SBP-05** IF the import fails THEN the importer SHALL leave the existing `_data/seo-catalog.json` unchanged.
6. **SBP-06** WHEN the importer runs twice over the same sources THEN it SHALL produce byte-identical output.
7. **SBP-07** The site build SHALL read only files inside this repository.

**Independent Test**: Run the importer twice and compare the output; run it over a fixture with a missing playlist and read the error.

---

### P1: Song page shows the bands and the playlist ⭐ MVP

**User Story**: As a listener, I want to see which bands a song sounds like and open its playlist so that I can hear Insane Driver among them.

**Why P1**: The visible value of the feature.

**Acceptance Criteria**:

1. **SBP-08** WHEN a song page is built THEN the `For fans of` line SHALL list the song's 4 bands in the imported order, as `For fans of A, B, C and D`.
2. **SBP-09** WHEN a song page is built THEN the "Sonic DNA & Similar Artists" section SHALL show the primary and secondary genres and, for each of the 4 bands, its name, its genre and `Reference tracks: <tracks joined by ", ">`, with no descriptive paragraph.
3. **SBP-10** WHEN a song page is built THEN the section SHALL show, after the genre tags and before the band list, one link to the song's playlist whose visible text is the playlist name and `Playlist · Opens in Spotify`, with `target="_blank"` and `rel="noopener"`, and with no embedded player.
4. **SBP-11** The playlist link SHALL use the Spotify platform-button style, including a visible hover and focus state, and SHALL cause no horizontal overflow at 375px or 1280px.
5. **SBP-12** WHEN a visitor clicks the playlist link THEN the page SHALL push `{ event: "release_click", platform: "spotify-playlist", release: <song slug> }` to `dataLayer` without cancelling the navigation.
6. **SBP-13** The song layouts `video`, `lyrics` and `stack` SHALL each satisfy SBP-08 to SBP-12.

**Independent Test**: Open one song page of each layout, read the section and click the link.

---

### P1: SEO and album pages use the same data ⭐ MVP

**User Story**: As the site owner, I want search metadata and album pages to match what is visible so that search engines see one consistent classification.

**Why P1**: Otherwise the old classification stays published.

**Acceptance Criteria**:

1. **SBP-14** WHEN an album page (`insane-driver`, `insane-driver-deluxe`, `silicon-fortress`) is built THEN `For fans of` SHALL list the 4 bands present in most of its songs, breaking ties by best report rank and then by name.
2. **SBP-15** WHEN a song page is built THEN the meta description SHALL end with the song's `For fans of ... .` sentence and be at most 160 characters.
3. **SBP-16** WHEN a song page is built THEN its `MusicRecording` JSON-LD SHALL carry `genre` (the two genres, deduplicated), `description` equal to the meta description, and `keywords` composed of `Insane Driver`, the title, the genres, the 4 bands and `bands like <band>` for each, and no other band.
4. **SBP-17** WHEN an album page is built THEN its `MusicAlbum` JSON-LD `genre` SHALL list the unique genres of its songs.
5. **SBP-18** IF a page has no catalog data (home, `/band/`, live and acoustic releases) THEN it SHALL render `For fans of Alter Bridge, Killswitch Engage and Avenged Sevenfold`.

**Independent Test**: Read the meta tags and JSON-LD of one song and one album page.

---

## Edge Cases

- A band with a single `ok` reference track shows that one track, without a separator (SBP-03, SBP-09).
- A playlist name with `|`, `&`, `'` or `!` appears literally in the rendered text (SBP-10).

---

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| --- | --- | --- | --- |
| SBP-01 | Import | Execute | Implementing |
| SBP-02 | Import | Execute | Implementing |
| SBP-03 | Import | Execute | Implementing |
| SBP-04 | Import | Execute | Implementing |
| SBP-05 | Import | Execute | Implementing |
| SBP-06 | Import | Execute | Implementing |
| SBP-07 | Import | Execute | Implementing |
| SBP-08 | Song page | Execute | Implementing |
| SBP-09 | Song page | Execute | Implementing |
| SBP-10 | Song page | Execute | Implementing |
| SBP-11 | Song page | Execute | Implementing |
| SBP-12 | Song page | Execute | Implementing |
| SBP-13 | Song page | Execute | Implementing |
| SBP-14 | SEO and albums | Execute | Implementing |
| SBP-15 | SEO and albums | Execute | Implementing |
| SBP-16 | SEO and albums | Execute | Implementing |
| SBP-17 | SEO and albums | Execute | Implementing |
| SBP-18 | SEO and albums | Execute | Implementing |

**Coverage:** 18 total.

---

## Success Criteria

- [ ] 24 song pages show the new bands and their own playlist link.
- [ ] 3 album pages show the newly aggregated bands.
- [ ] `npm test` exits 0.
