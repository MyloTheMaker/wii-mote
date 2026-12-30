# Wii-mote

A TV-style hub for streaming apps on Windows, driven by a Wii Remote. No sensor bar needed. The first app is YouTube.

**[Download Wii-mote.exe](https://github.com/MyloTheMaker/wii-mote/releases/latest)**. The app isn't signed, so Windows may warn you: choose *More info*, then *Run anyway*.

## Connecting the remote

Turn on Bluetooth, open **Wii Remote** in the hub, choose **Connect** and press the red SYNC button next to the batteries. You only do this once. After that, any button on the remote brings it back. Hold its power button to turn it off.

## Buttons

| | In menus | While watching |
|---|---|---|
| D-pad | Move | Left/right: skip 10 seconds, hold for more. Up/down: more buttons and videos |
| A | Choose | Play or pause, skip an ad once YouTube allows it |
| B | Back | Back |
| + and − | Page up and down | Volume |
| 1 | Tilt on or off. Hold to centre the pointer | |
| 2 | Search | |
| HOME | The hub | The hub |

On a keyboard: arrows, Enter, Escape, + and −, 1, 2, Home. F11 switches full screen.

**Tilt** moves a pointer. Remotes with MotionPlus (built in, or as an add-on) aim with their gyroscope; older ones aim by tilting. In Settings it can also move step by step instead. It's off by default.

## YouTube

There's no sign-in. "For you" comes from what you watched here, and channels you follow are kept on this computer. Videos play in YouTube's own player, so its ads stay. Search uses the address youtube.com itself uses, which isn't an official interface, so it can break when YouTube changes it.

## Working on it

`npm install`, `npm start`, `npm test`. Every push to `main` builds the .exe and publishes a release.

To add an app, make a file in `ui/apps/` that exports `{ id, name, open() }` and put it in `APPS` in `ui/app.js`.

Not affiliated with Nintendo or YouTube.
