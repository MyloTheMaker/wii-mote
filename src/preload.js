'use strict';
const { contextBridge, ipcRenderer } = require('electron');
const on = (what, f) => { ipcRenderer.on(what, (_, d) => f(d)); };
contextBridge.exposeInMainWorld('hub', {
  ask: (what, x) => {
    if (!['load', 'save', 'yt', 'fullscreen', 'quit', 'aim', 'remotes', 'version', 'player', 'click', 'pair', 'forget', 'signin', 'signout', 'service', 'games', 'play', 'add', 'remove', 'resume', 'endgame', 'update', 'homebrew', 'homebrew-get', 'homebrew-remove', 'get-dolphin', 'autostart', 'buzz', 'power', 'recent-games', 'miis', 'mii-picture', 'mii-save', 'mii-use', 'mii-remove', 'mii-add', 'pc-games', 'pc-change', 'pc-play', 'start-menu', 'add-shortcut', 'retro', 'retro-get', 'retro-remove', 'folders', 'folder-add', 'folder-drop', 'gamepad', 'phone', 'weather', 'city', 'wallpaper', 'timer', 'volume', 'screens', 'screen', 'backup', 'restore', 'reset', 'report', 'mail', 'mail-add', 'mail-remove', 'mail-read', 'listen', 'media', 'discord', 'discord-find', 'discord-show', 'discord-state', 'doing', 'library', 'library-add', 'library-drop', 'library-seen', 'library-photos'].includes(what)) throw new Error('unknown');
    return ipcRenderer.invoke(what, x);
  },
  on: (what, f) => { if (['pad', 'motion', 'remotes', 'window', 'pairing', 'service', 'game', 'mainmenu', 'update', 'typed', 'mail', 'media', 'note', 'gone', 'access'].includes(what)) on(what, f); },
});
