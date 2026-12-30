import { h, pick, pads, focus, motion, setMotion, toast, now } from '../core.js';

export default function remote() {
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
