const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { buildSeoCatalog } = require('../../scripts/import-seo-catalog.cjs');

const SCRIPT = path.join(__dirname, '../../scripts/import-seo-catalog.cjs');
const SLUGS = require('../../_data/songs.json').songs.map(s => s.slug);

// Report ranks 1..6; listeners are deliberately out of rank order, B and C tie.
const LISTENERS = { A: 10, B: 50, C: 50, D: 90, E: 999, F: 999 };

const reportTrack = slug => ({
    slug,
    genre: 'Heavy Metal',
    secondary_genre: 'Groove Metal',
    // Listed out of rank order: the importer follows `rank`, not array position.
    bands: ['F', 'D', 'A', 'E', 'C', 'B'].map(band => ({
        band,
        band_genre: `${band} genre`,
        rank: 'ABCDEF'.indexOf(band) + 1,
        closest_reference_tracks: [`${band}1`, `${band}2`, `${band}3`, `${band}4`],
    })),
});

// A2 is in review, A3 is missing from the preview; A1/A4 stay, in report order.
const previewTracks = () => [
    { band: 'A', title: 'A4', status: 'ok' },
    { band: 'A', title: 'A2', status: 'review' },
    { band: 'A', title: 'A1', status: 'ok' },
    { band: 'Insane Driver', title: 'Own', status: 'ok' },
    ...['B', 'C', 'D'].flatMap(band => [4, 3, 2, 1].map(n => ({ band, title: `${band}${n}`, status: 'ok' }))),
];

const sources = (slugs = SLUGS) => ({
    slugs,
    report: { tracks: slugs.map(reportTrack) },
    signals: { bands: Object.fromEntries(Object.entries(LISTENERS).map(([n, l]) => [n, { lastfm: { listeners: l } }])) },
    state: Object.fromEntries(slugs.map(s => [s, `id-${s}`])),
    preview: slugs.map(slug => ({ slug, name: `Name of ${slug} | B & D's!`, tracks: previewTracks() })),
});

test('SBP-01: each song gets genres, 4 bands and its playlist', () => {
    const out = buildSeoCatalog(sources());
    assert.deepEqual(Object.keys(out), SLUGS);
    assert.equal(SLUGS.length, 24);
    const e = out['endless-path'];
    assert.equal(e.primaryGenre, 'Heavy Metal');
    assert.equal(e.secondaryGenre, 'Groove Metal');
    assert.equal(e.bands.length, 4);
    assert.deepEqual(e.bands[0], { name: 'D', genre: 'D genre', rank: 4, referenceTracks: ['D1', 'D2', 'D3'] });
    assert.deepEqual(e.playlist, {
        name: "Name of endless-path | B & D's!",
        url: 'https://open.spotify.com/playlist/id-endless-path',
    });
});

test('SBP-02: ranks 1 to 4, most listeners first, ties in report order', () => {
    const out = buildSeoCatalog(sources());
    assert.deepEqual(out['endless-path'].bands.map(b => b.name), ['D', 'B', 'C', 'A']);
});

test('SBP-03: only ok reference tracks, in report order, at most 3', () => {
    const bands = buildSeoCatalog(sources())['endless-path'].bands;
    assert.deepEqual(bands.find(b => b.name === 'A').referenceTracks, ['A1', 'A4']);
    assert.deepEqual(bands.find(b => b.name === 'B').referenceTracks, ['B1', 'B2', 'B3']);
});

// SBP-04: each condition is the only fault in its own case.
const faults = {
    'absent from the report': s => { s.report.tracks = s.report.tracks.filter(t => t.slug !== 'change'); },
    'fewer than 4 bands': s => { const t = s.report.tracks.find(x => x.slug === 'change'); t.bands = t.bands.filter(b => b.rank <= 3); },
    'no genre': s => { delete s.report.tracks.find(x => x.slug === 'change').genre; },
    'no secondary genre': s => { delete s.report.tracks.find(x => x.slug === 'change').secondary_genre; },
    'no listener data': s => { s.report.tracks.find(x => x.slug === 'change').bands.find(b => b.band === 'A').band = 'Unknown'; s.preview.find(p => p.slug === 'change').tracks.push({ band: 'Unknown', title: 'A1', status: 'ok' }); },
    'no ok reference track': s => { const p = s.preview.find(x => x.slug === 'change'); p.tracks = p.tracks.map(t => (t.band === 'B' ? { ...t, status: 'review' } : t)); },
    'no playlist ID': s => { delete s.state.change; },
    'no playlist name': s => { delete s.preview.find(x => x.slug === 'change').name; },
    'no preview entry': s => { s.preview = s.preview.filter(x => x.slug !== 'change'); },
};

for (const [label, breakIt] of Object.entries(faults)) {
    test(`SBP-04: a song with ${label} fails the import, naming the song`, () => {
        const s = sources();
        breakIt(s);
        assert.throws(() => buildSeoCatalog(s), /seo-catalog: change\b/);
    });
}

function writeSources(dir, s) {
    const files = {
        'seo_catalog_local.json': s.report,
        'band_signals_cache.json': s.signals,
        'spotify_playlists_state.json': s.state,
        'spotify_playlists_preview.json': s.preview,
    };
    for (const [name, data] of Object.entries(files)) fs.writeFileSync(path.join(dir, name), JSON.stringify(data));
}

function withTemp(run) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'seo-import-'));
    try { run(dir); } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

const runCli = (dir, out) => spawnSync(process.execPath, [SCRIPT, dir, out], { encoding: 'utf8' });

test('SBP-05: a failed import exits non-zero, names the song and keeps the existing file', () => {
    withTemp(dir => {
        const s = sources();
        delete s.state.change;
        writeSources(dir, s);
        const out = path.join(dir, 'out.json');
        fs.writeFileSync(out, 'previous');
        const res = runCli(dir, out);
        assert.notEqual(res.status, 0);
        assert.match(res.stderr, /seo-catalog: change\b/);
        assert.equal(fs.readFileSync(out, 'utf8'), 'previous');
    });
});

test('SBP-06: two runs over the same sources write byte-identical files', () => {
    withTemp(dir => {
        writeSources(dir, sources());
        const [first, second] = ['one.json', 'two.json'].map(name => {
            const out = path.join(dir, name);
            const res = runCli(dir, out);
            assert.equal(res.status, 0, res.stderr);
            return fs.readFileSync(out);
        });
        assert.ok(first.equals(second));
        assert.deepEqual(JSON.parse(first), buildSeoCatalog(sources()));
    });
});

test('SBP-07: nothing the site build loads refers to the classifier-agent repository', () => {
    const root = path.join(__dirname, '../..');
    const files = [
        ...['lib', '_data'].flatMap(dir => fs.readdirSync(path.join(root, dir)).filter(f => f.endsWith('.js')).map(f => path.join(dir, f))),
        '.eleventy.js',
        'package.json',
    ];
    assert.ok(files.length > 3);
    for (const file of files) {
        assert.ok(!/classifier-agent/.test(fs.readFileSync(path.join(root, file), 'utf8')), `${file} reads classifier-agent`);
    }
});
