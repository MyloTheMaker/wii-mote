import { S, h, pick, go, back, save, toast, busy, now, focus } from '../core.js';
import { typing } from '../type.js';
import { life, ago } from '../life.js';
const KINDS = [['gmail', 'Gmail', '@gmail.com', 'myaccount.google.com/apppasswords', 'Google wants 2-Step Verification on for that.'], ['yahoo', 'Yahoo', '@yahoo.com', 'login.yahoo.com/account/security', ''], ['icloud', 'iCloud', '@icloud.com', 'account.apple.com', ''], ['aol', 'AOL', '@aol.com', 'login.aol.com/account/security', ''], ['gmx', 'GMX', '@gmx.com', 'gmx.com', 'Switch on IMAP in its settings.'], ['fastmail', 'Fastmail', '@fastmail.com', 'app.fastmail.com', ''], ['other', 'Another one', '@', '', '']];
const secret = (title, done) => typing({ title, hint: 'App password', max: 200, wide: '-', wideName: '-', go: 'Link', secret: true, done });
/** Linking one: where it is, the address, the password */
function link([kind, name, at, where, extra]) {
  const user = done => typing({ title: `Your ${kind === 'other' ? 'mail' : name} address`, hint: `you${at}`, max: 120, wide: at, go: 'Next', done(t) { if (!/^\S+@\S+\.\S+$/.test(t)) return toast('That isn’t a mail address'); done(t); } });
  const pass = (u, host) => { const s = secret('App password', async p => { if (!p) return; toast('Signing in…'); const e = await busy(hub.ask('mail-add', { kind, user: u, pass: p, host })); if (e) return toast(e); toast('Linked'); if (now() === s) for (let i = host ? 5 : 4; i--;) back(); }); go(s); };
  return { el: h('div.panel.scroll', h('h1', name),
    h('ol', h('li', 'Make an ', h('b', 'app password'), where ? [' at ', h('b', where), ' on your phone or PC. ', extra] : ' in your mail account’s security settings.'), h('li', 'Type your address and that password here, not your normal one.')),
    h('p.quiet', 'An app password can be taken back any time, on the same page. Windows keeps it encrypted for your account on this PC. Wii-mote only reads: it can’t send, delete or mark anything, and no mail goes anywhere else.'),
    h('div.rows', pick('button.row', () => go(user(u => { if (kind === 'other') go(typing({ title: 'Its IMAP server', start: 'imap.' + u.split('@')[1], hint: 'imap.example.com', wide: '.com', go: 'Next', done: x => pass(u, x) })); else pass(u); })), h('span', 'I have one')))) };
}
const pickOne = () => ({ el: h('div.panel.scroll', h('h1', 'Which mail?'), h('div.rows', KINDS.map(k => pick('button.row', () => go(link(k)), h('span', k[1])))), h('p.quiet', 'Outlook, Hotmail and Live only let programs in that Microsoft has registered, so they can’t be reviewed here. Link Outlook as an app instead.')) });
/** The accounts and what shows where */
export function boxes() {
  const o = S.settings, rows = h('div.rows'), SHOW = { off: 'Nothing', count: 'How many', names: 'Who wrote' };
  const s = {
    el: h('div.panel.scroll', h('h1', 'Mail'), h('p.big', 'A short review of unread mail since yesterday, on the Today page. It’s worked out on this PC, by simple rules.'), rows),
    draw() {
      const at = Math.max(0, [...rows.children].findIndex(e => e.classList.contains('on')));
      rows.replaceChildren(...life.mail.boxes.map(b => { let sure = false; const e = pick('button.row', async () => { if (!sure) { sure = true; e.lastChild.textContent = 'Press again to unlink'; return; } await hub.ask('mail-remove', b.id); toast('Unlinked. You can also delete the app password now'); }, h('span', b.user, b.bad && h('small', b.bad)), h('em', 'Unlink')); return e; }),
        pick('button.row', () => life.mail.able ? go(pickOne()) : toast('Windows can’t keep a password safe on this PC'), h('span', life.mail.boxes.length ? 'Link another' : 'Link your mail')),
        (() => { const e = pick('button.row', () => { const k = Object.keys(SHOW); o.mailShow = k[(k.indexOf(o.mailShow) + 1) % 3]; save(); e.lastChild.textContent = SHOW[o.mailShow]; }, h('span', 'On the home page', h('small', 'Others in the room can read that, too')), h('em', SHOW[o.mailShow])); return e; })());
      if (now() === s) focus(rows.children[Math.min(at, rows.children.length - 1)], true);
    }, life() { s.draw(); }, show() { s.draw(); },
  };
  return s;
}
/** One mail, only its words */
export function mail(m) {
  const text = h('p.long', 'One moment…');
  return { el: h('div.panel.scroll.letter', h('h1', m.subject), h('p.quiet', `${m.name}  ·  ${m.mail}  ·  ${ago(m.at)}`), text, h('div.rows', pick('button.row', () => back(), h('span', 'Back')))),
    legend: () => [['b', 'Back'], ['minus', 'Down'], ['plus', 'Up']],
    async show() { const r = await busy(hub.ask('mail-read', { box: m.box, uid: m.uid })); text.textContent = r.text || r.error || 'This one has no text, only pictures or files.'; } };
}
