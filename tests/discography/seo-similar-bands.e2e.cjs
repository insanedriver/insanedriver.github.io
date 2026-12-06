const { test, expect } = require('../photos/browser.cjs');
const { albums, playlists } = require('../seo/seo-regression.fixture.json');
const songs = require('../../_data/songs.json').songs;
const pageOf = s => (s.single ? `/discography/${s.single}/` : `/discography/${s.album}/${s.slug}/`);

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

  test('SBP-09 edge: a band with a single published reference track shows only that track, without a separator', async ({ page }) => {
    await page.goto('/discography/waiting-for-you/');
    const scorpions = page.locator('[data-song-sonic-dna] .song-similar-item', { hasText: 'Scorpions' });
    await expect(scorpions.locator('.song-similar-refs')).toHaveText('Reference tracks: Always Somewhere');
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

  test('SBP-10: the 24 songs link to their own playlist, named, in a new tab, before the band list', async ({ page }) => {
    expect(songs).toHaveLength(24);
    for (const song of songs) {
      await page.goto(pageOf(song));
      const link = page.locator('[data-song-sonic-dna] a[data-song-playlist]');
      await expect(link, song.slug).toHaveCount(1);
      await expect(link).toHaveAttribute('href', playlists[song.slug].url);
      await expect(link).toHaveAttribute('target', '_blank');
      await expect(link).toHaveAttribute('rel', 'noopener');
      await expect(link.locator('.cyber-link-name')).toHaveText(playlists[song.slug].name);
      await expect(link.locator('.cyber-link-sub')).toHaveText('Playlist · Opens in Spotify');
      await expect(page.locator('[data-song-sonic-dna] iframe')).toHaveCount(0);
    }
  });

  test('SBP-10: the link sits after the genre tags and before the band list', async ({ page }) => {
    await page.goto('/discography/insane-driver/tide-of-fears/');
    const order = await page.locator('[data-song-sonic-dna]').evaluate(dna => {
      const at = sel => [...dna.querySelectorAll('*')].indexOf(dna.querySelector(sel));
      return [at('.song-genre-tags'), at('[data-song-playlist]'), at('.song-similar-list')];
    });
    expect(order[0]).toBeGreaterThanOrEqual(0);
    expect(order[0]).toBeLessThan(order[1]);
    expect(order[1]).toBeLessThan(order[2]);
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

test('SBP-11: the playlist link is Spotify-styled with a visible hover state, in the three layouts', async ({ page }) => {
  for (const url of ['/discography/insane-driver/tide-of-fears/', '/discography/silicon-fortress/age-of-lies/', '/discography/insane-driver/endless-path/']) {
    await page.goto(url);
    const link = page.locator('[data-song-sonic-dna] [data-song-playlist]');
    await expect(link, url).toBeVisible();
    await expect(link).toHaveClass(/cyber-link-btn/);
    await expect(link).toHaveClass(/cyber-link--spotify/);
    await link.scrollIntoViewIfNeeded();
    const resting = await link.evaluate(el => getComputedStyle(el).borderTopColor);
    await link.hover();
    await expect.poll(() => link.evaluate(el => getComputedStyle(el).borderTopColor), { message: url }).toBe('rgb(29, 185, 84)');
    expect(resting).not.toBe('rgb(29, 185, 84)');
  }
});

test('SBP-11: Sonic DNA section has no horizontal overflow on mobile or desktop', async ({ page }) => {
  for (const viewport of [{ width: 375, height: 812 }, { width: 1280, height: 800 }]) {
    await page.setViewportSize(viewport);
    await page.goto('/discography/insane-driver/tide-of-fears/');
    await expect(page.locator('.song-bento--video')).toHaveCount(1);
    await expect(page.locator('[data-song-sonic-dna]')).toBeVisible();
    await expect(page.locator('[data-song-playlist]')).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow, `overflow at ${viewport.width}px`).toBe(false);
  }
});

test.describe('SBP-12: playlist click tracking', () => {
  // The anchor targets _blank; blocking the navigation keeps the assertions about the pushed event.
  const stopNavigation = page => page.evaluate(() => {
    document.addEventListener('click', e => { const a = e.target.closest('a'); if (a) e.preventDefault(); });
  });
  const clicks = page => page.evaluate(() => window.dataLayer.filter(e => e.event === 'release_click'));

  for (const [url, slug] of [
    ['/discography/insane-driver/tide-of-fears/', 'tide-of-fears'],
    ['/discography/silicon-fortress/age-of-lies/', 'age-of-lies'],
    ['/discography/insane-driver/endless-path/', 'endless-path'],
  ]) {
    test(`${url} reports the playlist click with the song slug`, async ({ page }) => {
      await page.goto(url);
      await stopNavigation(page);
      await page.locator('[data-song-playlist]').click();
      expect(await clicks(page)).toEqual([{ event: 'release_click', platform: 'spotify-playlist', release: slug }]);
    });
  }

  test('the handler does not cancel the link default', async ({ page }) => {
    await page.goto('/discography/insane-driver/tide-of-fears/');
    const defaultPrevented = await page.evaluate(() => {
      const event = new MouseEvent('click', { bubbles: true, cancelable: true });
      document.querySelector('[data-song-playlist]').dispatchEvent(event);
      return event.defaultPrevented;
    });
    expect(defaultPrevented).toBe(false);
  });
});
