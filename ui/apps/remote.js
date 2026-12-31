import { S, h, pick, go, save, pads, gamepads, focus, motion, setMotion, toast, now } from '../core.js';

export function wii() {
  const say = h('p.big'), list = h('div.rows'), steps = h('ol', h('li', 'Take the cover off the back of the remote.'), h('li', 'Choose “Connect” below.'), h('li', 'Press the red SYNC button next to the batteries.'));
  let working = false;
  const connect = pick('button.row', async () => {
    if (working) return;
    working = true; connect.firstChild.textContent = 'Looking…'; document.body.classList.add('busy');
    say.textContent = 'Press the red SYNC button now. The lights on the remote should blink.';
    const r = await hub.ask('pair');
    working = false; connect.firstChild.textContent = 'Connect'; document.body.classList.remove('busy');
    if (pads().remotes.length) return s.remotes();
    if (r.count) say.textContent = 'Paired. Press a button on the remote.';
    else if (r.error) say.textContent = r.error;
    else if (say.textContent.startsWith('Press the red')) say.textContent = 'No remote found. Check its batteries and that Bluetooth is on, then try again.';
  }, h('span', 'Connect'));
  const tilt = pick('button.row', () => { setMotion(!motion); s.remotes(); }, h('span', 'Tilt'), h('em'));
  const forget = pick('button.row', async () => { if (working) return; const r = await hub.ask('forget'); toast(r.error || (r.count ? 'Forgotten. Connect it again to use it' : 'Windows has no Wii Remotes saved')); }, h('span', 'Forget all remotes'));
  list.append(connect, tilt, forget);
  hub.on('pairing', t => { if (working) say.textContent = t; });
  const s = {
    el: h('div.panel.scroll', h('h1', 'Wii Remote'), say, steps, list),
    remotes() {
      const r = pads().remotes[0];
      if (r) say.textContent = `Connected, battery ${r.battery}%.` + (motion ? r.gyro ? ' Aiming with its gyroscope.' : ' Aiming by tilting it.' : '');
      else if (!working) say.textContent = pads().problem ? `Can't read controllers: ${pads().problem}` : 'Already paired? Press any button on it. Otherwise:';
      steps.hidden = !!r;
      tilt.lastChild.textContent = motion ? 'On' : 'Off';
      tilt.hidden = !r;
      if (now() === s && !list.querySelector('.on')) focus(connect, 'pointer');
    },
    show() { this.remotes(); },
  };
  return s;
}

// ---- a phone
export function phone() {
  const img = h('img.code', { alt: 'Code to scan with the phone' }), url = h('p.big'), rows = h('div.rows');
  const s = {
    el: h('div.panel.scroll.phone', h('div', h('h1', 'Phone'), h('p.big', 'Scan the code with the camera of a phone on the same Wi-Fi. If Windows asks, let Wii-mote through on private networks.'), rows), h('div', img, url)),
    async show(what) {
      const x = await hub.ask('phone', what);
      if (x.problem) toast(x.problem);
      img.hidden = !x.code; if (x.code) img.src = x.code;
      url.textContent = x.url ? x.url.replace('http://', '') : x.on ? 'This PC is on no network right now' : '';
      const at = Math.max(0, [...rows.children].findIndex(e => e.classList.contains('on')));
      rows.replaceChildren(pick('button.row', async () => { S.settings.phone = !x.on; save(); await s.show(x.on ? 'off' : 'on'); }, h('span', 'Phone as a remote'), h('em', x.on ? 'On' : 'Off')), ...(x.on ? [pick('button.row', async () => { await s.show('renew'); toast('Phones have to scan the new code'); }, h('span', 'New code'), h('em', 'Locks out every phone that had the old one'))] : []));
      if (now() === s) focus(rows.children[at] || rows.firstChild, true);
    },
  };
  return s;
}
// ---- all of them
export default function remotes() {
  const list = h('div.rows'), swap = pick('button.row', () => { S.settings.swapAB = !S.settings.swapAB; save(); s.remotes(); }, h('span', 'Swap A and B on controllers'), h('em'));
  const w = pick('button.row', () => go(wii()), h('span', 'Wii Remote'), h('em')), p = pick('button.row', () => go(phone()), h('span', 'Phone'), h('em')), others = h('div.rows');
  list.append(w, p, others, swap);
  const s = {
    el: h('div.panel.scroll', h('h1', 'Remotes'), list, h('p.quiet', 'Xbox, PlayStation and Switch controllers work as soon as Windows knows them: plug them in, or pair them in Windows’ Bluetooth settings. A chooses, B goes back, X searches, the shoulder buttons are + and −, Start goes to the main menu. In a game, hold Select and Start together to come back. TV remotes with a USB stick and media keyboards work, too.')),
    remotes() {
      const r = pads().remotes, l = gamepads();
      w.lastChild.textContent = r.length ? r.map(x => (x.battery >= 0 ? `${x.battery}%` : 'Connected') + ({ nunchuk: ' with Nunchuk', classic: ' with Classic Controller' }[x.ext] || '')).join(', ') : 'Not connected';
      p.lastChild.textContent = S.settings.phone ? 'On' : 'Off';
      others.replaceChildren(...l.map(x => h('div.row.still', h('span', x.name), h('em', 'Connected')))); others.hidden = !l.length;
      swap.lastChild.textContent = S.settings.swapAB ? 'On' : 'Off';
    },
    show() { this.remotes(); },
  };
  return s;
}
