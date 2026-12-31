const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { Games, discId } = require('../src/games');
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'games')), put = (f, d = '') => { f = path.join(root, f); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, d); return f; };
const disc = (at, id) => { const b = Buffer.alloc(at + 64); b.write(id, at, 'latin1'); b.writeUInt32BE(0x5D1C9EA3, at + 0x18); return b; };
const iso = put('discs/My Game (USA) (Rev 1).iso', disc(0, 'TSTE01')), rvz = put('discs/more/Other_Game.rvz', disc(0x58, 'TSTP02')); put('discs/readme.txt');
put('docs/Dolphin Emulator/Config/Dolphin.ini', `[General]\r\nISOPaths = 1\r\nISOPath0 = ${path.join(root, 'discs')}\r\nRecursiveISOPaths = True\r\n`);
put('local/Programs/PrismLauncher/prismlauncher.exe'); put('roaming/PrismLauncher/prismlauncher.cfg', '[General]\nInstanceDir=instances\n');
put('roaming/PrismLauncher/instances/abc/instance.cfg', '[General]\nname=Encore test\n'); put('roaming/PrismLauncher/instances/.tmp/x');
put('steam/steamapps/appmanifest_10.acf', '"AppState" { "appid" "10" "name" "Some Game" }'); put('steam/steamapps/appmanifest_228980.acf', '"appid" "228980" "name" "Steamworks Common Redistributables"');
put('home/curseforge/minecraft/Instances/Pack A/minecraftinstance.json', JSON.stringify({ guid: 'f92bec02-7539-421d-82c4-aa3f826bd593', gameTypeID: 432, name: 'Pack  A', installedModpack: { thumbnailUrl: 'https://media.forgecdn.net/a.png' } }));
put('home/curseforge/minecraft/Instances/Other/minecraftinstance.json', '{"guid":"0c","gameTypeID":1}'); put('home/curseforge/minecraft/Instances/Broken/minecraftinstance.json', '{');
const opened = [];
const make = () => new Games({ home: path.join(root, 'home'), file: path.join(root, 'games.json'), documents: path.join(root, 'docs'), steam: path.join(root, 'steam'), env: { LOCALAPPDATA: path.join(root, 'local'), APPDATA: path.join(root, 'roaming') }, open: x => opened.push(x), started() {} });
test('finds Dolphin games, Minecraft instances and Steam games', () => {
  const r = make().list();
  assert.deepEqual(r.items.map(g => [g.kind, g.name]), [['Minecraft', 'Encore test'], ['Dolphin', 'My Game'], ['Dolphin', 'Other Game'], ['Minecraft', 'Pack A'], ['Steam', 'Some Game']]);
  assert.match(r.items[1].pic, /US\/TSTE01/); assert.equal(discId(rvz), 'TSTP02'); assert.equal(r.dolphin.found, false);
});
test('starts them the right way, and remembers', () => {
  const g = make(), ran = []; g.spawn = (e, a) => { ran.push([path.basename(e), a]); return ''; }; g.list();
  assert.match(g.launch('disc:' + iso), /Where is Dolphin/);
  g.add([put('Dolphin.exe')]); g.launch('disc:' + iso); g.launch('prism:abc');
  assert.deepEqual([ran[0][0], ran[0][1].at(-1), ran[0][1][0]], ['Dolphin.exe', iso, '-b']); assert.deepEqual(ran[1], ['prismlauncher.exe', ['--launch', 'abc']]);
  g.launch('curseforge:f92bec02-7539-421d-82c4-aa3f826bd593'); assert.deepEqual(opened, ['curseforge://launch-game?instanceId=f92bec02-7539-421d-82c4-aa3f826bd593&gameId=432']);
  assert.match(g.launch('nothing'), /any more/);
  assert.ok(make().list().items[0].played);
});
test('adds and removes', () => {
  const g = make(), f = put('Fun.lnk'); assert.equal(g.add([f]), 'Added Fun'); assert.equal(g.add([put('x.png')]), '');
  assert.ok(make().list().items.some(i => i.added && i.name === 'Fun')); assert.equal(g.remove('file:' + f), true); assert.ok(!make().list().items.some(i => i.added));
});
