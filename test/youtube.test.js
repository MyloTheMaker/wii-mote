const test = require('node:test'), assert = require('node:assert');
const { parse } = require('../src/youtube');
const old = { videoRenderer: { videoId: 'aaaaaaaaaaa', title: { runs: [{ text: 'Old ' }, { text: 'shape' }] }, ownerText: { runs: [{ text: 'Someone', navigationEndpoint: { browseEndpoint: { browseId: 'UC1' } } }] }, lengthText: { simpleText: '3:21' }, shortViewCountText: { simpleText: '1M views' }, publishedTimeText: { simpleText: '2 days ago' } } };
const fresh = { lockupViewModel: { contentId: 'bbbbbbbbbbb', contentType: 'LOCKUP_CONTENT_TYPE_VIDEO', contentImage: { thumbnailViewModel: { overlays: [{ thumbnailOverlayBadgeViewModel: { thumbnailBadges: [{ thumbnailBadgeViewModel: { text: '12:34' } }] } }] } }, metadata: { lockupMetadataViewModel: { title: { content: 'New shape' }, metadata: { contentMetadataViewModel: { metadataRows: [{ metadataParts: [{ text: { content: 'Somebody' } }] }, { metadataParts: [{ text: { content: '5K views' } }, { text: { content: '1 hour ago' } }] }] } } } } } };
test('reads both shapes, skips doubles, Shorts and playlists, finds the next page', () => {
  const r = parse({ contents: [{ itemSectionRenderer: { contents: [old, fresh, old, { reelShelfRenderer: { items: [old] } }, { lockupViewModel: { contentId: 'PL1', contentType: 'LOCKUP_CONTENT_TYPE_PLAYLIST' } }, { channelRenderer: { channelId: 'UC9', title: { simpleText: 'Chan' }, thumbnail: { thumbnails: [{ url: '//x/y.jpg' }] } } }] } }, { continuationItemRenderer: { continuationEndpoint: { continuationCommand: { token: 'T' } } } }] });
  assert.equal(r.more, 'T');
  assert.deepEqual(r.items.map(i => [i.kind, i.title, i.channel, i.len, i.info]), [['video', 'Old shape', 'Someone', '3:21', '1M views · 2 days ago'], ['video', 'New shape', 'Somebody', '12:34', '5K views · 1 hour ago'], ['channel', 'Chan', undefined, undefined, '']]);
  assert.equal(r.items[0].channelId, 'UC1'); assert.equal(r.items[2].face, 'https://x/y.jpg');
});
