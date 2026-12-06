const { test, expect } = require('../photos/browser.cjs');
const albums = require('../seo/seo-regression.fixture.json').albums;

// Expected values come from classifier-agent/data/seo_catalog_local.json (ranks 1-4), ordered by
// Last.fm listeners, with the reference tracks the published playlist kept.
const FALLBACK = 'For fans of Alter Bridge, Killswitch Engage and Avenged Sevenfold';

test.describe('SBP: song and album similar-band SEO', () => {
  test.use({ javaScriptEnabled: false });

  test('video layout: SBP-08/09/15/16 fans-of, Sonic DNA, meta description and MusicRecording JSON-LD', async ({ page }) => {
    await page.goto('/discography/insane-driver/tide-of-fears/');
    await expect(page.locator('.song-bento--video')).toHaveCount(1);
    await expect(page.locator('.fans-of')).toHaveText('For fans of Soundgarden, Breaking Benjamin, Creed and Chevelle');

    const dna = page.locator('[data-song-sonic-dna]');
    await expect(dna).toBeVisible();
    await expect(dna.locator('.song-genre-tag')).toHaveText(['Alternative Metal', 'Post-Grunge']);
    await expect(dna.locator('.song-similar-band')).toHaveText(['Soundgarden', 'Breaking Benjamin', 'Creed', 'Chevelle']);
    await expect(dna.locator('.song-similar-genre')).toHaveText(['Post-Grunge', 'Alternative Metal', 'Alternative Metal', 'Alternative Metal']);
    await expect(dna.locator('.song-similar-refs')).toHaveText([
      'Reference tracks: Mailman, 4th of July, Limo Wreck',
      'Reference tracks: So Cold, Forget It, You Fight Me',
      'Reference tracks: Bullets, Torn, Beautiful',
      'Reference tracks: Comfortable Liar, Grab Thy Hand, Forfeit',
    ]);
    await expect(dna.locator('.song-similar-why')).toHaveCount(0);
    await expect(dna).not.toContainText('shares the');

    const desc = await page.locator('meta[name="description"]').getAttribute('content');
    expect(desc).toContain('Tide of Fears');
    expect(desc.length).toBeLessThanOrEqual(160);
    expect(desc.endsWith('For fans of Soundgarden, Breaking Benjamin, Creed and Chevelle.')).toBe(true);

    const ld = await page.locator('script[type="application/ld+json"]')
      .evaluateAll(els => els.map(el => JSON.parse(el.textContent)).find(d => d['@type'] === 'MusicRecording'));
    expect(ld.genre).toEqual(['Alternative Metal', 'Post-Grunge']);
    expect(ld.description).toBe(desc);
    expect(ld.keywords).toBe([
      'Insane Driver', 'Tide of Fears', 'Alternative Metal', 'Post-Grunge',
      'Soundgarden', 'Breaking Benjamin', 'Creed', 'Chevelle',
      'bands like Soundgarden', 'bands like Breaking Benjamin', 'bands like Creed', 'bands like Chevelle',
    ].join(', '));
  });

  test('lyrics layout: SBP-13 four bands, a band with fewer reference tracks shows only those', async ({ page }) => {
    await page.goto('/discography/silicon-fortress/age-of-lies/');
    await expect(page.locator('.song-bento--lyrics')).toHaveCount(1);
    await expect(page.locator('.fans-of')).toHaveText('For fans of Slipknot, Ghost, Iced Earth and Savatage');
    const dna = page.locator('[data-song-sonic-dna]');
    await expect(dna).toBeVisible();
    await expect(dna.locator('.song-similar-band')).toHaveText(['Slipknot', 'Ghost', 'Iced Earth', 'Savatage']);
    await expect(dna.locator('.song-similar-refs').nth(1)).toHaveText('Reference tracks: Year Zero, Rats');
  });

  test('stack layout: SBP-13 instrumental song renders the bands and Sonic DNA', async ({ page }) => {
    await page.goto('/discography/insane-driver/endless-path/');
    await expect(page.locator('.song-page:not(.song-page--bento)')).toHaveCount(1);
    await expect(page.locator('.fans-of')).toHaveText('For fans of Black Sabbath, Tool, Sepultura and Gojira');
    const dna = page.locator('[data-song-sonic-dna]');
    await expect(dna).toBeVisible();
    await expect(dna.locator('.song-similar-band')).toHaveText(['Black Sabbath', 'Tool', 'Sepultura', 'Gojira']);
    await expect(dna.locator('.song-similar-refs').first()).toHaveText('Reference tracks: Orchid, Solitude, Planet Caravan');
    await expect(dna).not.toContainText('Symphony X');
  });

  for (const slug of ['insane-driver', 'insane-driver-deluxe', 'silicon-fortress']) {
    test(`SBP-14/17: ${slug} lists its most frequent bands and its songs' genres`, async ({ page }) => {
      await page.goto(`/discography/${slug}/`);
      const expected = albums[slug === 'insane-driver-deluxe' ? 'insane-driver' : slug];
      await expect(page.locator('.fans-of')).toHaveText(expected.fansOf);
      const ld = await page.locator('script[type="application/ld+json"]')
        .evaluateAll(els => els.map(el => JSON.parse(el.textContent)).find(d => d['@type'] === 'MusicAlbum'));
      expect(ld.genre).toEqual(expected.genres);
    });
  }

  test('SBP-18: home, band, and live release pages keep the default fallback', async ({ page }) => {
    for (const url of ['/', '/band/', '/discography/change-live/']) {
      await page.goto(url);
      await expect(page.locator('.fans-of')).toHaveText(FALLBACK);
    }
  });
});

test('SBP-11: Sonic DNA section has no horizontal overflow on mobile or desktop', async ({ page }) => {
  for (const viewport of [{ width: 375, height: 812 }, { width: 1280, height: 800 }]) {
    await page.setViewportSize(viewport);
    await page.goto('/discography/insane-driver/tide-of-fears/');
    await expect(page.locator('.song-bento--video')).toHaveCount(1);
    await expect(page.locator('[data-song-sonic-dna]')).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow, `overflow at ${viewport.width}px`).toBe(false);
  }
});
