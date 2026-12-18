// Build-time join of discography.json, songs.json, the lyrics files, videos.json and platforms.json
// into the models of the release pages (/discography/<slug>/) and the song pages
// (/discography/<album>/<song>/, or /discography/<single>/ for a song released only as a single).
// Pure: plain data in, plain data out.

const kebab = text => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// "Tide of Fears (Acoustic Version)" -> "tide-of-fears": versions of a song share its key.
function songKey(title) {
    return kebab(title.replace(/\s*\((Deluxe Version|Acoustic Version|Acoustic)\)\s*$/i, ''));
}

// "Today Is Sunday (Eder Franco)" -> "today-is-sunday": the song a distinct recording is a version of.
const baseKey = title => kebab(title.replace(/\s*\([^)]*\)\s*$/, ''));

const releaseUrl = slug => `/discography/${slug}/`;

// BENTO-32: "Silicon Fortress" -> "SF".
const albumCode = title => title.split(/\s+/).map(word => word[0].toUpperCase()).join('');

// Track position as two digits: 3 -> "03".
const trackNumber = position => String(position).padStart(2, '0');

// BENTO-18..20: the song page's Audio Uplink. Its own platform order (not platforms.json's
// primary flags, which the album pages and home use) and track-specific sub labels.
const UPLINK_PRIMARY = ['spotify', 'apple', 'ytmusic', 'bandcamp'];
const UPLINK_SECONDARY = ['deezer', 'tidal', 'amazon', 'pandora'];
const UPLINK_SUB = { spotify: 'Play the track', apple: 'Play the track', ytmusic: 'Audio stream', bandcamp: 'Lossless download' };

function uplink(platforms, listen) {
    const entry = (key, primary) => {
        const p = platforms.find(x => x.key === key);
        const url = listen.links[key];
        if (!p || !url) return null;
        const sub = listen.track[key] && UPLINK_SUB[key] ? UPLINK_SUB[key] : p.sub;
        return { key, name: p.name, icon: p.icon, url, sub, primary };
    };
    return UPLINK_PRIMARY.map(k => entry(k, true))
        .concat(UPLINK_SECONDARY.map(k => entry(k, false)))
        .filter(Boolean);
}

// NOVID-01/03: which song page layout a song uses - the video bento, the lyrics bento
// (no video, sung) or the old stack (instrumental without a video).
function songLayout(song) {
    if (song.video) return 'video';
    return song.instrumental ? 'stack' : 'lyrics';
}

// NOVID-12/13: LISTEN NOW opens the uplink's Spotify entry; no entry, no button.
function listenUrl(list) {
    const spotify = list.find(p => p.key === 'spotify');
    return spotify ? spotify.url : null;
}

// BENTO-27: the marker family of a lyrics section label ("Chorus 2" -> chorus).
function sectionFamily(label) {
    if (label === null) return null;
    if (/^verse/i.test(label)) return 'verse';
    if (/^chorus/i.test(label)) return 'chorus';
    if (/^bridge/i.test(label) || /^interlude$/i.test(label)) return 'bridge';
    return 'other';
}

// Lyrics text -> sections. A line like "[Chorus 1]" opens a labelled section; lines
// before the first label form an unlabelled one. Blank lines inside a section are kept.
function parseSections(text) {
    const sections = [];
    let current = null;
    for (const line of text.split('\n')) {
        const label = line.match(/^\[(.+)\]$/);
        if (label) {
            current = { label: label[1], lines: [] };
            sections.push(current);
        } else {
            if (!current) {
                current = { label: null, lines: [] };
                sections.push(current);
            }
            current.lines.push(line);
        }
    }
    for (const section of sections) {
        while (section.lines.length && section.lines[0].trim() === '') section.lines.shift();
        while (section.lines.length && section.lines[section.lines.length - 1].trim() === '') section.lines.pop();
    }
    return sections.filter(s => s.label !== null || s.lines.length);
}

// SEO: natural English list ("For fans of A", "A and B", "A, B and C").
function formatFansOf(names) {
    if (!names || names.length === 0) return null;
    if (names.length === 1) return `For fans of ${names[0]}`;
    return `For fans of ${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

function uniqueList(items) {
    const seen = new Set();
    const out = [];
    for (const item of items) {
        if (!item || seen.has(item)) continue;
        seen.add(item);
        out.push(item);
    }
    return out;
}

function buildSongSeo(entry, title) {
    if (!entry) return null;
    const genres = uniqueList([entry.primaryGenre, entry.secondaryGenre]);
    const bands = entry.bands || [];
    const bandNames = bands.map(b => b.name);
    const fansOf = formatFansOf(bandNames);
    const keywords = uniqueList([
        'Insane Driver',
        title,
        ...genres,
        ...bandNames,
        ...bandNames.map(b => `bands like ${b}`),
    ]).join(', ');
    return {
        primaryGenre: entry.primaryGenre,
        secondaryGenre: entry.secondaryGenre,
        genres,
        bands,
        fansOf,
        keywords,
        playlist: entry.playlist,
    };
}

function aggregateAlbumSeo(albumTracks, bySlug) {
    const stats = new Map();
    const genrePool = [];
    const songsSeen = new Set();

    for (const t of albumTracks) {
        const s = bySlug.get(songKey(t.title));
        if (!s || songsSeen.has(s) || !s.seo) continue;
        songsSeen.add(s);
        genrePool.push(...s.seo.genres);
        for (const band of s.seo.bands) {
            const cur = stats.get(band.name) || { name: band.name, count: 0, bestRank: Infinity };
            cur.count += 1;
            if (band.rank < cur.bestRank) cur.bestRank = band.rank;
            stats.set(band.name, cur);
        }
    }

    if (stats.size === 0) return null;
    const ranked = Array.from(stats.values()).sort(
        (a, b) => b.count - a.count || a.bestRank - b.bestRank || a.name.localeCompare(b.name),
    );
    const topNames = ranked.slice(0, 4).map(x => x.name);
    return {
        bands: topNames,
        fansOf: formatFansOf(topNames),
        genres: uniqueList(genrePool),
    };
}

function build({ discography, songs, lyrics, videos, platforms, seoCatalog }) {
    const albums = new Map(discography.albums.map(a => [a.slug, a]));
    const singles = new Map(discography.singles.map(s => [s.slug, s]));
    const copy = songs.releases || {};

    // Song shells, in the order of songs.json. A song belongs to an album track, or to a
    // single when it was released only as one (SLYR-01): then it takes the single's URL.
    const pages = songs.songs.map(song => {
        const single = song.single ? singles.get(song.single) : null;
        if (song.single && !single) {
            throw new Error(`seo-discovery: ${song.slug} references unknown single`);
        }
        const album = single || albums.get(song.album);
        const track = single
            ? { position: 1, title: single.title, duration: song.duration }
            : album && album.tracks.find(t => songKey(t.title) === song.slug);
        if (!track) {
            throw new Error(`seo-discovery: ${song.slug} references unknown album/track`);
        }
        const text = lyrics[`${single ? 'singles' : song.album}/${song.slug}`];
        if (!song.instrumental && typeof text !== 'string') {
            throw new Error(`seo-discovery: ${song.slug} has no lyrics file and is not instrumental`);
        }
        const lyricsText = song.instrumental ? '' : text.trim();
        return {
            slug: song.slug,
            title: track.title,
            url: single ? releaseUrl(single.slug) : `/discography/${album.slug}/${song.slug}/`,
            single: Boolean(single),
            album: { slug: album.slug, title: album.title, year: album.year, url: releaseUrl(album.slug), cover: album.cover, links: album.links },
            position: track.position,
            number: trackNumber(track.position),
            catalogCode: single ? `${albumCode(single.title)}-SINGLE` : `${albumCode(album.title)}-TRACK-${trackNumber(track.position)}`,
            duration: track.duration,
            instrumental: song.instrumental === true,
            sections: song.instrumental ? [] : parseSections(lyricsText).map(s => Object.assign(s, { family: sectionFamily(s.label) })),
            lyricsText,
            about: song.about || null,
            video: videos.find(v => v.slug === song.slug) || null,
            // SONG-07: the track's own platform URL where songs.json has one, else the album's.
            listen: { slug: album.slug, links: Object.assign({}, album.links, song.links), track: song.links || {} },
            sameAs: Object.values(song.links || {}),
            alsoReleasedAs: [],
            // The cover the song page shows: the song's own single when it has one, else the album's.
            cover: single ? { file: single.cover, alt: `${single.title} single cover` } : { file: album.cover, alt: `${album.title} cover` },
            seo: buildSongSeo(seoCatalog && seoCatalog[song.slug], track.title),
            prev: null,
            next: null,
        };
    });
    const bySlug = new Map(pages.map(p => [p.slug, p]));

    for (const p of pages) {
        const siblings = pages.filter(o => o.album.slug === p.album.slug);
        const prev = siblings.find(o => o.position === p.position - 1);
        const next = siblings.find(o => o.position === p.position + 1);
        p.prev = prev ? { title: prev.title, url: prev.url, number: prev.number } : null;
        p.next = next ? { title: next.title, url: next.url, number: next.number } : null;
        p.uplink = platforms ? uplink(platforms, p.listen) : [];
        p.listenUrl = listenUrl(p.uplink);
        p.layout = songLayout(p);
    }

    const releases = [];
    const links = {};
    const alsoReleased = (song, release, url) => song.alsoReleasedAs.push({
        title: release.title, year: release.year, releaseDate: release.releaseDate, links: release.links, url,
    });

    const releasePage = (release, extra) => {
        const page = Object.assign({
            slug: release.slug,
            title: release.title,
            type: release.type,
            year: release.year,
            url: releaseUrl(release.slug),
            cover: release.cover,
            coverWidth: release.coverWidth,
            coverHeight: release.coverHeight,
            releaseDate: release.releaseDate,
            links: release.links,
            description: copy[release.slug] || `${release.title} is a ${release.year} single by Insane Driver.`,
            tracks: [],
            songUrl: null,
            seo: null,
        }, extra);
        releases.push(page);
        return page;
    };

    // Every album gets a page; its tracks link to the songs (deluxe and acoustic versions included).
    for (const album of discography.albums) {
        const tracks = album.tracks.map(t => {
            const song = bySlug.get(songKey(t.title));
            if (!song) {
                throw new Error(`seo-discovery: ${album.slug} track "${t.title}" has no song`);
            }
            return { position: t.position, title: t.title, duration: t.duration, url: song.url };
        });
        const page = releasePage(album, { tracks, seo: aggregateAlbumSeo(album.tracks, bySlug) });
        links[album.slug] = { page: page.url, tracks: Object.fromEntries(tracks.map(t => [t.position, t.url])) };
        // An edition that is not the song's own album lists under "Also released as".
        for (const song of new Set(tracks.map(t => bySlug.get(songKey(t.title))))) {
            if (song.album.slug !== album.slug) alsoReleased(song, album, page.url);
        }
    }

    // A single folds into the song it is a version of, unless songs.json gives it its own
    // copy; any other single gets a page, linked from the song it is a recording of, when there is one.
    for (const single of discography.singles) {
        const own = bySlug.get(kebab(single.title));
        if (own) own.cover = { file: single.cover, alt: `${single.title} single cover` };
        const folded = bySlug.get(songKey(single.title));
        // SLYR-05: a single with its own song is that song's page, not a release page.
        if (folded && folded.single) {
            links[single.slug] = { page: folded.url, tracks: {} };
            continue;
        }
        if (folded && !copy[single.slug]) {
            alsoReleased(folded, single, null);
            links[single.slug] = { page: folded.url, tracks: {} };
            continue;
        }
        const original = folded || bySlug.get(baseKey(single.title));
        const page = releasePage(single, { songUrl: original ? original.url : null });
        if (original) alsoReleased(original, single, page.url);
        links[single.slug] = { page: page.url, tracks: {} };
    }

    for (const p of pages) {
        p.alsoReleasedAs.sort((a, b) => (a.releaseDate < b.releaseDate ? -1 : a.releaseDate > b.releaseDate ? 1 : 0));
    }

    return { songs: pages, releases, links };
}

module.exports = { songKey, sectionFamily, albumCode, uplink, songLayout, listenUrl, parseSections, formatFansOf, buildSongSeo, aggregateAlbumSeo, build };
