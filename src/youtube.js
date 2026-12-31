'use strict';
const { createHash } = require('node:crypto');
/**
 * Finds things on YouTube without an account or an API key, by asking the same address youtube.com's own pages ask.
 * The answers are deep and change shape now and then, so nothing here relies on where in them something is: it walks
 * through everything and picks out what looks like a video or a channel.
 */
const API = 'https://www.youtube.com/youtubei/v1/';
const VERSION = '2.20260101.00.00';
const text = t => !t ? '' : typeof t === 'string' ? t : t.content ?? t.simpleText ?? (t.runs || []).map(r => r.text).join('');
const big = l => { const s = Array.isArray(l) ? l.at(-1)?.url || '' : ''; return s.startsWith('//') ? 'https:' + s : s; };

/** Calls f with every { key: value } in there. When f gives back true, that part has been dealt with. */
function walk(o, f) {
  if (Array.isArray(o)) { for (const v of o) walk(v, f); return; }
  if (!o || typeof o !== 'object') return;
  for (const [k, v] of Object.entries(o)) if (v && typeof v === 'object' && !f(k, v)) walk(v, f);
}
function first(o, key) { let r; walk(o, (k, v) => { if (r === undefined && k === key) r = v; return r !== undefined; }); return r; }
function browseId(o) { let r = ''; walk(o, (k, v) => { if (!r && k === 'browseEndpoint' && /^UC/.test(v.browseId || '')) r = v.browseId; return !!r; }); return r; }
const LIVE = /^(live|en directo|en direct)$/i;

function video(v) {
  const by = v.ownerText || v.longBylineText || v.shortBylineText;
  const style = (v.thumbnailOverlays || []).map(o => o.thumbnailOverlayTimeStatusRenderer).find(Boolean);
  const live = style?.style === 'LIVE' || (v.badges || []).some(b => /LIVE/.test(b.metadataBadgeRenderer?.style || ''));
  if (style?.style === 'SHORTS' || v.upcomingEventData) return null;
  return {
    kind: 'video', id: v.videoId, title: text(v.title), channel: text(by), channelId: browseId(by),
    face: big(first(v.channelThumbnailSupportedRenderers || v.channelThumbnail, 'thumbnails')),
    len: live ? '' : text(v.lengthText) || text(style?.text), live,
    info: [text(v.shortViewCountText) || text(v.viewCountText), text(v.publishedTimeText)].filter(Boolean).join(' · '),
  };
}
/** The newer shape of the same thing. */
function lockup(l) {
  if (l.contentType !== 'LOCKUP_CONTENT_TYPE_VIDEO' || !l.contentId) return null;
  const m = l.metadata?.lockupMetadataViewModel || {}, badges = [];
  walk(l.contentImage, (k, v) => { if (k === 'thumbnailBadgeViewModel') badges.push(text(v.text)); return false; });
  const rows = (m.metadata?.contentMetadataViewModel?.metadataRows || []).map(r => (r.metadataParts || []).map(p => text(p.text)).filter(Boolean)).filter(r => r.length);
  const live = badges.some(b => LIVE.test(b)), named = rows.length > 1;
  return {
    kind: 'video', id: l.contentId, title: text(m.title), channel: named ? rows[0][0] : '', channelId: browseId(m),
    face: big(first(m.image, 'sources')), len: badges.find(b => /^[\d:.]+$/.test(b)) || '', live,
    info: (rows[named ? 1 : 0] || []).join(' · '),
  };
}
function channel(c) {
  return { kind: 'channel', id: c.channelId, title: text(c.title), face: big(c.thumbnail?.thumbnails), info: text(c.videoCountText) || text(c.subscriberCountText) };
}
const VIDEO = new Set(['videoRenderer', 'compactVideoRenderer', 'gridVideoRenderer', 'playlistVideoRenderer']);
function parse(data) {
  const items = [], seen = new Set();
  let more = '';
  const add = i => { if (i && i.id && i.title && !seen.has(i.id)) { seen.add(i.id); items.push(i); } return true; };
  walk(data, (k, v) => {
    if (VIDEO.has(k)) return add(video(v));
    if (k === 'lockupViewModel') return add(lockup(v));
    if (k === 'channelRenderer') return add(channel(v));
    if (k === 'continuationItemRenderer') { more = first(v, 'continuationCommand')?.token || more; return true; }
    return k === 'reelShelfRenderer' || k === 'adSlotRenderer' || k === 'engagementPanels';
  });
  return { items, more };
}

class YouTube {
  /** cookies(): those for youtube.com, as [{ name, value }], once somebody signed in */
  constructor(fetch, cookies = async () => []) { this.fetch = fetch; this.cookies = cookies; this.lang = 'en'; this.land = 'US'; }
  /** What youtube.com's own pages send to show who's asking. */
  async who() {
    const l = await this.cookies(), key = (l.find(c => c.name === 'SAPISID') || l.find(c => c.name === '__Secure-3PAPISID'))?.value;
    if (!key || !l.some(c => c.name === 'LOGIN_INFO')) return null;
    const at = Math.floor(Date.now() / 1000), site = 'https://www.youtube.com';
    return { Cookie: l.map(c => c.name + '=' + c.value).join('; '), Authorization: `SAPISIDHASH ${at}_${createHash('sha1').update(`${at} ${key} ${site}`).digest('hex')}`, 'X-Origin': site, Origin: site, 'X-Goog-AuthUser': '0' };
  }
  async ask(what, body) {
    const r = await this.fetch(API + what + '?prettyPrint=false', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-YouTube-Client-Name': '1', 'X-YouTube-Client-Version': VERSION, ...await this.who() },
      body: JSON.stringify({ context: { client: { clientName: 'WEB', clientVersion: VERSION, hl: this.lang, gl: this.land } }, ...body }),
      signal: AbortSignal.timeout(15000),
    });
    if (!r.ok) throw new Error('YouTube answered with error ' + r.status);
    return r.json();
  }
  async search({ q, week }) { return parse(await this.ask('search', { query: q, params: week ? 'EgQIAxAB' : undefined })); }
  /** from: which of the three it continues */
  async more({ from, token }) { return parse(await this.ask(from, { continuation: token })); }
  /** What YouTube shows beside a video, and who made it. */
  async related({ id }) {
    const d = await this.ask('next', { videoId: id }), two = d.contents?.twoColumnWatchNextResults;
    const main = first(two?.results, 'videoPrimaryInfoRenderer'), owner = first(two?.results, 'videoOwnerRenderer');
    return {
      ...parse(two?.secondaryResults || {}),
      about: owner && { title: text(main?.title), channel: text(owner.title), channelId: browseId(owner.title) || browseId(owner.navigationEndpoint), face: big(owner.thumbnail?.thumbnails) },
    };
  }
  /** Only with an account: home, subscriptions, history */
  async mine({ what }) { return parse((await this.ask('browse', { browseId: { home: 'FEwhat_to_watch', subscriptions: 'FEsubscriptions', history: 'FEhistory' }[what] })).contents || {}); }
  async account() {
    if (!await this.who()) return { name: '' };
    const h = first(await this.ask('account/account_menu', {}), 'activeAccountHeaderRenderer');
    return h ? { name: text(h.accountName) || 'Signed in', face: big(h.accountPhoto?.thumbnails) } : { name: '', expired: true };
  }
  async channel({ id }) {
    const d = await this.ask('browse', { browseId: id, params: 'EgZ2aWRlb3PyBgQKAjoA' }), m = d.metadata?.channelMetadataRenderer || {};
    const r = parse(d.contents), title = m.title || '', face = big(m.avatar?.thumbnails);
    for (const i of r.items) { i.channel ||= title; i.channelId ||= id; i.face ||= face; }
    return { ...r, title, face };
  }
  /** Where creators read out an ad of their own, from SponsorBlock (https://sponsor.ajay.app). It only hears the start of a hash, not which video. */
  async sponsors({ id }) {
    const r = await this.fetch(`https://sponsor.ajay.app/api/skipSegments/${createHash('sha256').update(id).digest('hex').slice(0, 4)}?categories=${encodeURIComponent('["sponsor"]')}`, { signal: AbortSignal.timeout(10000) });
    if (!r.ok) return [];
    return ((await r.json()).find(v => v.videoID === id)?.segments || []).filter(s => (s.actionType || 'skip') === 'skip' && s.segment?.[1] > s.segment[0]).map(s => s.segment);
  }
  async suggest({ q }) {
    const r = await this.fetch('https://suggestqueries.google.com/complete/search?client=firefox&ds=yt&oe=utf-8&hl=' + this.lang + '&q=' + encodeURIComponent(q), { signal: AbortSignal.timeout(6000) });
    return (JSON.parse(await r.text())[1] || []).slice(0, 8);
  }
}
module.exports = { YouTube, parse };
