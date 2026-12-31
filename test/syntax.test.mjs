import test from 'node:test'; import assert from 'node:assert';
import { spawnSync } from 'node:child_process'; import { readFileSync } from 'node:fs';
for (const f of ['ui/app.js', 'ui/core.js', 'ui/probe.mjs', 'ui/overlay.js', 'ui/apps/services.js', 'ui/apps/games.js', 'ui/apps/homebrew.js', 'ui/apps/menu.js', 'ui/apps/power.js', 'ui/apps/miis.js', 'ui/apps/getgames.js', 'ui/apps/retro.js', 'ui/apps/arcade.js', 'ui/apps/look.js', 'ui/gamepads.js', 'ui/games.mjs', 'ui/type.js', 'ui/overlay.js', 'ui/apps/youtube.js', 'ui/apps/player.js', 'ui/apps/remote.js', 'ui/apps/settings.js'])
  test('reads ' + f, () => { const r = spawnSync(process.execPath, ['--check', '--input-type=module'], { input: readFileSync(f) }); assert.equal(r.status, 0, String(r.stderr)); });
