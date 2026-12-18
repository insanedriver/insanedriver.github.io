// Imports the similar-bands report and the published playlists into _data/seo-catalog.json.
//   node scripts/import-seo-catalog.cjs [classifier data dir] [output file]
// Reads only; the site build uses the written file, never the source directory.
const fs = require('node:fs');
const path = require('node:path');

const DEFAULT_SOURCE_DIR = '/home/deivid/Projects/InsaneDriver/classifier-agent/data';
const DEFAULT_OUT = path.join(__dirname, '../_data/seo-catalog.json');
const SONGS = path.join(__dirname, '../_data/songs.json');

const SOURCES = {
    report: 'seo_catalog_local.json',
    signals: 'band_signals_cache.json',
    state: 'spotify_playlists_state.json',
    preview: 'spotify_playlists_preview.json',
};

const BANDS_PER_SONG = 4;
const MAX_REFERENCE_TRACKS = 3;

function buildSeoCatalog({ slugs, report, signals, state, preview }) {
    const tracks = new Map(report.tracks.map(t => [t.slug, t]));
    const playlists = new Map(preview.map(p => [p.slug, p]));
    const catalog = {};

    for (const slug of slugs) {
        const fail = reason => { throw new Error(`seo-catalog: ${slug} ${reason}`); };
        const track = tracks.get(slug);
        if (!track) fail('is absent from the report');
        if (!track.genre || !track.secondary_genre) fail('lacks a genre or secondary genre');

        const top = [...(track.bands || [])].sort((a, b) => a.rank - b.rank).slice(0, BANDS_PER_SONG);
        if (top.length < BANDS_PER_SONG) fail(`has fewer than ${BANDS_PER_SONG} bands`);

        const playlist = playlists.get(slug);
        if (!state[slug]) fail('has no playlist ID');
        if (!playlist || !playlist.name) fail('has no playlist name');

        const bands = top.map(({ band, band_genre: genre, rank, closest_reference_tracks: closest }) => {
            const listeners = signals.bands[band]?.lastfm?.listeners;
            if (!listeners) fail(`has no listener data for ${band}`);
            const published = new Set(playlist.tracks.filter(t => t.band === band && t.status === 'ok').map(t => t.title));
            const referenceTracks = closest.filter(title => published.has(title)).slice(0, MAX_REFERENCE_TRACKS);
            if (referenceTracks.length === 0) fail(`has no published reference track for ${band}`);
            return { listeners, entry: { name: band, genre, rank, referenceTracks } };
        });
        // Most listened first, as in the playlists; the sort is stable, so ties keep report order.
        bands.sort((a, b) => b.listeners - a.listeners);

        catalog[slug] = {
            primaryGenre: track.genre,
            secondaryGenre: track.secondary_genre,
            bands: bands.map(b => b.entry),
            playlist: { name: playlist.name, url: `https://open.spotify.com/playlist/${state[slug]}` },
        };
    }

    return catalog;
}

function main() {
    const sourceDir = process.argv[2] || DEFAULT_SOURCE_DIR;
    const outPath = process.argv[3] || DEFAULT_OUT;
    const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
    const sources = Object.fromEntries(
        Object.entries(SOURCES).map(([key, file]) => [key, read(path.join(sourceDir, file))]),
    );
    const catalog = buildSeoCatalog({ slugs: read(SONGS).songs.map(s => s.slug), ...sources });
    fs.writeFileSync(outPath, JSON.stringify(catalog, null, 2) + '\n', 'utf8');
    console.log(`Wrote ${Object.keys(catalog).length} tracks to ${outPath}`);
}

if (require.main === module) main();

module.exports = { buildSeoCatalog };
