const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

// Reads the built site: run `npm run build` first.
const DOCS = path.join(__dirname, '../../docs');
const built = file => fs.readFileSync(path.join(DOCS, file), 'utf8');

test('SEO-03: robots.txt allows every crawler and points at the sitemap', () => {
  const lines = built('robots.txt').split(/\r?\n/).map(l => l.trim());
  assert.ok(lines.includes('User-agent: *'));
  assert.ok(lines.includes('Allow: /'));
  assert.ok(lines.includes('Sitemap: https://insanedriver.com.br/sitemap.xml'));
  assert.ok(!lines.some(l => /^Disallow:\s*\S/i.test(l)), 'no path is disallowed');
});

const ORIGIN = 'https://insanedriver.com.br';
const INDEXABLE = ['/', '/band/', '/contact/', '/dates/', '/discography/', '/newsletter/', '/photos/', '/press/', '/press/reviews/', '/store/', '/videos/'];
// REL-01: one page per release that does not fold into a song page.
const RELEASES = ['silicon-fortress', 'insane-driver', 'insane-driver-deluxe',
  'today-is-sunday-eder-franco', 'change-live', 'fallen-dreams-acoustic'].map(slug => `/discography/${slug}/`);
// SONG-01: one page per song of the two studio albums. SLYR-17: one per song released only as a single.
const SONGS = [
  ...['endless-path', 'the-edge-of-life', 'firstly-my-breakfast', 'tide-of-fears', 'buried-thoughts', 'fallen-dreams',
    'change', 'today-is-sunday', 'faithless-breath', 'make-decisions', 'tears-of-blood'].map(s => `/discography/insane-driver/${s}/`),
  ...['back-to-1994', 'faceless-demons', 'keep-away', 'silicon-fortress', 'age-of-lies', 'insane-driver',
    'desperate-prayer', 'ghosts', 'imagined-realities', 'invisible-chains', 'distant-hearts'].map(s => `/discography/silicon-fortress/${s}/`),
  '/discography/waiting-for-you/', '/discography/the-sun-will-rise/',
];
const sitemapLocs = () => {
  const xml = built('sitemap.xml');
  // Well-formed sitemap: declaration, one urlset in the sitemap namespace, only <url><loc> children, no raw & or < in a loc.
  const shape = /^<\?xml version="1\.0" encoding="UTF-8"\?>\s*<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">(\s*<url>\s*<loc>[^<&]+<\/loc>\s*<\/url>)*\s*<\/urlset>\s*$/;
  assert.match(xml, shape, 'sitemap.xml is a well-formed urlset');
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
};

test('SEO-01: every <loc> is an absolute insanedriver.com.br URL ending in /', () => {
  const locs = sitemapLocs();
  assert.ok(locs.length > 0);
  for (const loc of locs) {
    assert.ok(loc.startsWith(`${ORIGIN}/`), loc);
    assert.ok(loc.endsWith('/'), loc);
  }
  assert.equal(new Set(locs).size, locs.length, 'no URL is listed twice');
});

test('SEO-02: the sitemap lists exactly the indexable pages', () => {
  assert.deepEqual([...sitemapLocs()].sort(), [...INDEXABLE, ...RELEASES, ...SONGS].map(u => ORIGIN + u).sort());
});

test('Success criteria: the sitemap lists 41 URLs (11 pages, 6 releases, 24 songs)', () => {
  assert.equal(sitemapLocs().length, 41);
});

test('SEO-02: redirects, campaign pages and verification files stay out of the sitemap', () => {
  const paths = sitemapLocs().map(loc => loc.slice(ORIGIN.length));
  for (const p of paths) {
    assert.ok(!p.startsWith('/preorder/'), p);
    assert.ok(!p.startsWith('/pre-save/'), p);
    assert.ok(!p.startsWith('/reward/'), p);
    assert.ok(!/google[^/]*\.html/.test(p), p);
  }
});

test('BANDSEO-04/06: built song pages include both summary and the top four For fans of in meta description and MusicRecording JSON-LD', () => {
  const html = built('discography/insane-driver/endless-path/index.html');
  assert.match(html, /<meta name="description" content="Endless Path is the instrumental[^"]+For fans of Black Sabbath, Tool, Sepultura and Gojira\."/);
  assert.ok(!html.includes('Symphony X'), 'fifth-ranked band must not leak into endless-path');
  const ldMatch = html.match(/<script type="application\/ld\+json">\s*(\{[\s\S]*?"@type":\s*"MusicRecording"[\s\S]*?\})\s*<\/script>/);
  assert.ok(ldMatch, 'MusicRecording JSON-LD present');
  const ld = JSON.parse(ldMatch[1]);
  assert.deepEqual(ld.genre, ['Progressive Metal', 'Heavy Metal']);
  assert.ok(ld.keywords.includes('bands like Black Sabbath'));
  assert.ok(!ld.keywords.includes('Symphony X'));
  assert.ok(ld.description.includes('instrumental'));
  assert.ok(ld.description.includes('For fans of Black Sabbath, Tool, Sepultura and Gojira.'));

  for (const songPath of SONGS) {
    const songHtml = built(`${songPath.slice(1)}index.html`);
    const descMatch = songHtml.match(/<meta name="description" content="([^"]+)"/);
    assert.ok(descMatch, `${songPath} missing meta description`);
    const desc = descMatch[1].replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&');
    assert.ok(desc.length >= 50 && desc.length <= 160, `${songPath} description length ${desc.length}`);
    assert.match(desc, /^.{15,}\sFor fans of .+\.$/, `${songPath} must keep both summary and For fans of: ${desc}`);
  }
});
