const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), os = require('node:os'), path = require('node:path'), { PcGames, LIST } = require('../src/pcgames');
test('installs, finds and uninstalls', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'pc')), menu = path.join(root, 'Microsoft/Windows/Start Menu/Programs/SuperTuxKart 1.5'), ran = []; fs.mkdirSync(menu, { recursive: true });
  const p = new PcGames({ env: { APPDATA: root, LOCALAPPDATA: root }, run: async a => { ran.push(a); fs.writeFileSync(path.join(menu, 'SuperTuxKart 1.5.lnk'), ''); fs.writeFileSync(path.join(menu, 'Uninstall SuperTuxKart.lnk'), ''); return 0; } }), id = 'SuperTuxKart.SuperTuxKart';
  assert.equal(p.installed().length, 0); assert.equal(await p.change(id, 'install'), ''); assert.deepEqual(ran[0].slice(0, 3), ['install', '--id', id]);
  assert.deepEqual(p.installed().map(g => g.name), ['SuperTuxKart']); assert.equal(p.start().length, 1); await assert.rejects(p.change('Evil.App', 'install'));
  const d = path.join(root, 'Microsoft/WinGet/Packages/CloneHeroTeam.CloneHero_Microsoft.Winget.Source/ch'); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, 'UnityCrashHandler64.exe'), ''); fs.writeFileSync(path.join(d, 'Clone Hero.exe'), ''); assert.match(p.file(LIST.find(g => g.name === 'Clone Hero')), /Clone Hero\.exe$/);
});
