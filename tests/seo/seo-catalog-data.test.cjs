const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const seoCatalog = require('../../_data/seo-catalog.json');
const songsData = require('../../_data/songs.json');

test('BANDSEO-01: seo-catalog.json covers all 24 songs from songs.json', () => {
    const expectedSlugs = songsData.songs.map(s => s.slug).sort();
    const actualSlugs = Object.keys(seoCatalog).sort();
    assert.deepEqual(actualSlugs, expectedSlugs);
});

test('SBP-01: every song has two genres, 4 bands with genre, rank and 1-3 reference tracks, and its playlist', () => {
    for (const [slug, entry] of Object.entries(seoCatalog)) {
        assert.ok(entry.primaryGenre, `${slug} missing primaryGenre`);
        assert.ok(entry.secondaryGenre, `${slug} missing secondaryGenre`);
        assert.equal(entry.bands.length, 4, `${slug} needs 4 bands`);
        for (const band of entry.bands) {
            assert.ok(band.name && band.genre, `${slug} band missing name or genre`);
            assert.ok(Number.isInteger(band.rank) && band.rank >= 1 && band.rank <= 4, `${slug}/${band.name} rank`);
            assert.ok(band.referenceTracks.length >= 1 && band.referenceTracks.length <= 3, `${slug}/${band.name} reference tracks`);
            assert.ok(!('justification' in band) && !('score' in band), `${slug}/${band.name} keeps removed fields`);
        }
        assert.match(entry.playlist.url, /^https:\/\/open\.spotify\.com\/playlist\/[A-Za-z0-9]{22}$/, `${slug} playlist url`);
        assert.ok(entry.playlist.name, `${slug} missing playlist name`);
    }
});
