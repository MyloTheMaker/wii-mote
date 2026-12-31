import { toast } from '../core.js';
/** These open in Edge, with the Wii Remote as keys and mouse. Their addresses are in src/services.js. */
const NAMES = { netflix: 'Netflix', disney: 'Disney+', prime: 'Prime Video', hulu: 'Hulu', max: 'HBO Max', twitch: 'Twitch', crunchyroll: 'Crunchyroll', tubi: 'Tubi' };
export default Object.entries(NAMES).map(([id, name]) => ({ id, name, open: async () => { toast(`Opening ${name}`); const e = await hub.ask('service', { id }); if (e) toast(e); } }));
