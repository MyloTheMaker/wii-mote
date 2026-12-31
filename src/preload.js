'use strict';
const { contextBridge, ipcRenderer } = require('electron');
const on = (what, f) => { ipcRenderer.on(what, (_, d) => f(d)); };
contextBridge.exposeInMainWorld('hub', {
  ask: (what, x) => {
    if (!['load', 'save', 'yt', 'fullscreen', 'quit', 'aim', 'remotes', 'version', 'player', 'click', 'pair', 'forget', 'signin', 'signout', 'service', 'games', 'play', 'add', 'remove', 'resume', 'endgame', 'update'].includes(what)) throw new Error('unknown');
    return ipcRenderer.invoke(what, x);
  },
  on: (what, f) => { if (['pad', 'motion', 'remotes', 'window', 'pairing', 'service', 'game', 'mainmenu', 'update'].includes(what)) on(what, f); },
});
