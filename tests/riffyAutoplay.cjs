const { test } = require('node:test');
const assert = require('node:assert/strict');
const undici = require('undici');
// Exercise the installed Riffy package rather than a mock implementation:
// this is the DOM-consuming path affected by the parser security advisory.
const { autoPlay } = require('riffy/build/functions/autoPlay');
const { JSDOM } = require('jsdom');

const fixtures = [
  {
    source: 'sound-cloud',
    url: 'https://example.test/track',
    expectedRequest: 'https://example.test/track/recommended',
    html: '<noscript>Intro</noscript><noscript><section><article><h2 itemprop="name"><a itemprop="url" href="/artist/example-track">Example</a></h2></article></section></noscript>',
    expected: 'https://soundcloud.com/artist/example-track',
  },
  {
    source: 'spotify',
    url: 'https://example.test/track',
    expectedRequest: 'https://example.test/track',
    html: '<div data-testid="track-internal-link-recommender"><a href="/album/irrelevant">Ignore</a><a href="/track/example">Example</a></div>',
    expected: 'https://open.spotify.com/track/example',
  },
  {
    source: 'apple-music',
    url: 'https://example.test/track',
    expectedRequest: 'https://example.test/track',
    html: '<div data-testid="section-container" aria-label="More By Example"><ul slot="shelf-content"><li><div data-testid="lockup-control"><a href="/test/album/example">Example</a></div></li></ul></div>',
    expected: 'https://music.apple.com/test/album/example',
  },
];

for (const fixture of fixtures) {
  test('installed Riffy autoplay selects a synthetic ' + fixture.source + ' recommendation', async (t) => {
    let count = 0;
    t.mock.method(undici, 'fetch', async (url) => {
      count++;
      assert.equal(String(url), fixture.expectedRequest);
      return { status: 200, text: async () => fixture.html };
    });
    assert.equal(await autoPlay(fixture.url, fixture.source), fixture.expected);
    assert.equal(count, 1);
  });
}

test('installed Riffy autoplay handles missing recommendations and HTTP errors', async (t) => {
  const fetch = t.mock.method(undici, 'fetch', async () => ({ status: 200, text: async () => '<main>Empty</main>' }));
  for (const fixture of fixtures) assert.equal(await autoPlay(fixture.url, fixture.source), '');
  fetch.mock.mockImplementation(async () => ({ status: 503 }));
  await assert.rejects(autoPlay(fixtures[0].url, fixtures[0].source), /Status code: 503/);
});

test('installed JSDOM safely parses malformed UTF-16 without throwing', () => {
  // A defensive parser regression, performed on an in-memory synthetic string.
  const noise = String.fromCharCode(0xdc00, 0xdc00);
  let dom;
  assert.doesNotThrow(() => { dom = new JSDOM('<p>' + noise + '</p>'); });
  assert.equal(dom.window.document.querySelector('p').textContent.length, 2);
  dom.window.close();
});
