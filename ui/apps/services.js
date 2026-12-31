import { S, h, pick, go, back, focus, toast } from '../core.js';
/**
 * Free to watch, without an account. Every one of these was opened in Edge and really played something before it went in
 * here. Their addresses are in src/services.js.
 */
const GROUPS = {
  'Films and shows': { tubi: 'Tubi', pluto: 'Pluto TV', plex: 'Plex', xumo: 'Xumo Play', popcornflix: 'Popcornflix', shout: 'Shout! TV', cw: 'The CW', pbs: 'PBS', archive: 'Internet Archive' },
  'Live streams and sport': { twitch: 'Twitch', kick: 'Kick', redbull: 'Red Bull TV' },
  Anime: { retrocrush: 'RetroCrush', asiancrush: 'AsianCrush', bilibili: 'Bilibili' },
  News: { cbs: 'CBS News', abc: 'ABC News', haystack: 'Haystack News', newson: 'NewsON', bloomberg: 'Bloomberg' },
  'Science and documentaries': { nasa: 'NASA+', ted: 'TED', arte: 'Arte' },
  Videos: { dailymotion: 'Dailymotion', odysee: 'Odysee' },
};
export const open = async (what, quiet) => { if (!quiet) toast('Opening it'); const e = await hub.ask('service', what); if (e) toast(e); else { const a = services.find(x => x.id === what.id); hub.ask('doing', a ? { details: `Watching ${a.name}` } : null); } };
hub.on('service', s => { if (s.on === false) hub.ask('doing', null); });
export const openSite = url => open({ id: 'site', url });
/** In the main menu from the start: these. The others can be put there in Settings. */
const FIRST = ['tubi', 'pluto', 'twitch', 'kick'];
export const services = Object.entries(GROUPS).flatMap(([group, l]) => Object.entries(l).map(([id, name]) => ({ id, name, group, extra: !FIRST.includes(id), open: () => open({ id }) })));
const tile = a => pick(`button.tile.small.${a.id}`, () => a.open(), h('b', a.name));

function freeTv() {
  return {
    el: h('div.scroll', h('h1', 'Free TV'), Object.keys(GROUPS).map(g => [h('h2', g), h('div.shelf', services.filter(a => a.group === g).map(tile))])),
    legend: () => [['a', 'Watch'], ['b', 'Back'], ['minus', 'Down'], ['plus', 'Up']],
  };
}
export default { id: 'freetv', name: 'Free TV', open: () => go(freeTv()) };
