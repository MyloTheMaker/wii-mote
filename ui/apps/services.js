import { toast } from '../core.js';
/** All of these can be watched for free. They open in Edge, with the Wii Remote as keys and mouse. Their addresses are in src/services.js. */
const NAMES = { tubi: 'Tubi', pluto: 'Pluto TV', twitch: 'Twitch', kick: 'Kick', plex: 'Plex', roku: 'Roku Channel', dailymotion: 'Dailymotion' };
export const openSite = async url => { toast('Opening it'); const e = await hub.ask('service', { id: 'site', url }); if (e) toast(e); };
export default Object.entries(NAMES).map(([id, name]) => ({ id, name, open: async () => { toast(`Opening ${name}`); const e = await hub.ask('service', { id }); if (e) toast(e); } }));
