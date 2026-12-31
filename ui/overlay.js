const ROWS = ['1234567890', 'qwertyuiop', 'asdfghjkl@', 'zxcvbnm.-_'].map(r => [...r]).concat([['Shift', 'Space', 'Tab', 'Delete', 'Enter', 'Close']]);
const UP = { 1: '!', 2: '"', 3: '#', 4: '$', 5: '%', 6: '&', 7: '/', 8: '(', 9: ')', 0: '=', '@': '?', '.': ':', '-': '+', _: '*' };
const make = (t, text, cls = '') => { const e = document.createElement(t); if (text !== undefined) e.textContent = text; e.className = cls; return e; };
const say = () => {
  const t = decodeURIComponent(location.hash.slice(1));
  if (!t.startsWith('keys:')) { document.body.replaceChildren(make('p', t)); return; }
  const k = JSON.parse(t.slice(5)), m = make('main');
  ROWS.forEach((row, r) => { const d = make('div'); row.forEach((x, c) => d.append(make('b', x.length > 1 ? x : k.shift ? UP[x] || x.toUpperCase() : x, (r === k.at[0] && c === k.at[1] ? 'on ' : '') + (x === 'Shift' && k.shift ? 'set' : '')))); m.append(d); });
  m.append(make('small', 'A: type    B: delete    2: close'));
  document.body.replaceChildren(m);
};
say(); window.addEventListener('hashchange', say);
