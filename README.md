# Wii-mote

A TV-style hub for Windows, driven by a Wii Remote, a game controller or your phone: YouTube, free streaming services, your games, Minecraft instances and Dolphin library. No sensor bar needed.

**[Download Wii-mote.exe](https://github.com/MyloTheMaker/wii-mote/releases/latest)**. The app isn't signed, so Windows may warn you: choose *More info*, then *Run anyway*.

## Updates

The app looks for a new version when it starts and every four hours. When there is one, **Update to …** appears in the main menu: choose it, and it downloads, replaces itself and starts again. Shortcuts to an older version, on the desktop, in the Start menu or on the taskbar, lead to the new one afterwards. **Check for updates** in the main menu looks right away. Versions without *Updates* in their settings can't do this yet and have to be replaced by hand once.

## Connecting the remote

Turn on Bluetooth, open **Wii Remote** in the hub, choose **Connect** and press the red SYNC button next to the batteries. You only do this once. After that, any button on the remote brings it back. Hold its power button to turn it off.

## Buttons

| | In menus | While watching |
|---|---|---|
| D-pad | Move | Left/right: skip 10 seconds, hold for more. Up/down: more buttons and videos |
| A | Choose | Play or pause, skip an ad once YouTube allows it |
| B | Back. On a tile of the home page: its options | Back |
| + and − | Page up and down | Volume |
| 1 | Tilt on or off. Hold to centre the pointer | |
| 2 | Search everything. In YouTube: search there | |
| HOME | The hub. In a game: hold it to come back | The hub |

On a keyboard: arrows, Enter, Escape, + and −, 1, 2, Home. F11 switches full screen.

**Tilt** moves a pointer. Remotes with MotionPlus (built in, or as an add-on) aim with their gyroscope; older ones aim by tilting. In Settings it can also move step by step instead. It's off by default.

## Other remotes

- **Nunchuk and Classic Controller:** plugged into the Wii Remote, their sticks and buttons work, too.
- **Xbox, PlayStation, Switch and other controllers:** plug them in, or pair them in Windows. A chooses, B goes back, X searches, the shoulder buttons are + and −, Start goes to the main menu. In a game that was started here, hold Select and Start together to come back.
- **Phone:** *Remotes > Phone* shows a code to scan. The phone gets buttons and can type. It has to be on the same Wi-Fi, and only a phone that has the code gets in. It's off until you turn it on.
- **TV remotes with a USB stick** and media keyboards.

## Home page

Tiles in pages of twelve, the ones you use most first: apps, services, websites and the games you play. *Settings > Look and sound* switches to your own order or to the big YouTube tile, and has colours, backgrounds (a picture of yours, too), sizes, sounds, the weather (from [Open-Meteo](https://open-meteo.com)) and the clock that covers the screen when nobody's there.

**B on a tile** keeps it at the front, renames it, colours it or takes it off.

## Today and linked apps

**Today** has a greeting, the day, the weather, what you can carry on with, and whatever you link. Everything in *Link apps* is off until you switch it on.

- **Apps:** Discord, WhatsApp, Telegram, Instagram, Reddit, Spotify, YouTube Music, Gmail, Google Calendar, Xbox Cloud Gaming, Netflix, Disney+, Crunchyroll, Steam Chat, GitHub and more get tiles. They open in a browser of Wii-mote's own that stays signed in. You sign in on their own pages. Music apps keep playing when you press HOME; holding HOME for five seconds ends them.
- **Discord:** *Open Discord* has your friends, chats and calls. *Link a server* shows who's online in it, what they play and which voice channel they're in, here and on Today. For that, the server's owner has to switch on *Server Settings > Widget > Enable Server Widget*; Discord then shows it to anyone who has the server's ID. *Show what I'm doing* puts the game or service on your Discord profile. It needs the Discord app running on the PC. Titles of videos are only shown if you want that.
- **Mail:** a sentence or two about unread mail since yesterday, for Gmail, Yahoo, iCloud, AOL, GMX, Fastmail and other IMAP servers. It needs an *app password*, which Windows keeps encrypted for your account. The inbox is opened read-only, the review is made on your PC by simple rules, and nothing is sent anywhere else. Outlook, Hotmail and Live don't allow this, so they only work as an app.
- **Messages:** new notifications from Discord and other programs that run on this PC. You choose which, and whether the text shows. They aren't stored.
- **Now playing:** what Spotify, a browser or another player has on, with pause, next and previous.

## My files

Plays the videos, music and photos on the PC, from the folders you choose. It only reads them. MP4, WebM and most MKV files work, AVI and WMV don't. Subtitles are `.srt` or `.vtt` files with the same name next to the video. Music goes on while you're on other pages. *Settings > Look and sound* can show your photos when nobody's there.

## Lock

*Settings > Lock* makes a code of buttons. Settings, Link apps and the options of tiles ask for it then, and so does every tile you lock (B on the tile). It keeps small hands out, but it isn't a safe: whoever uses the PC itself can get around it. Forgot the code? Close Wii-mote and start it once with `--unlock` behind its name (Win+R, drag the .exe in, add ` --unlock`).

## Arcade

Snake, Bricks, Targets, Doubles, Four in a row (alone or for two) and Mii pairs. Tilt works in Bricks and Targets.

## YouTube

Signing in is optional (*YouTube > Sign in*). It happens on Google's own page, and brings your own start page, subscriptions, history and, with Premium, no ads. Without it, "For you" comes from what you watched here, and channels you follow are kept on this computer.

Videos play in YouTube's own player, so its ads stay. They play silently and are skipped as soon as YouTube allows it. Parts that creators read out for a sponsor are skipped, using [SponsorBlock](https://sponsor.ajay.app) data (CC BY-NC-SA 4.0). Both can be turned off in Settings. Search and feeds use the address youtube.com itself uses, which isn't an official interface, so they can break when YouTube changes it.

## Other services

**Free TV** has two dozen services that cost nothing: Tubi, Pluto TV, Plex, Popcornflix, PBS, The CW, Twitch, RetroCrush, NASA+ and more. *Settings > Main menu* puts any of them in the main menu. They open full screen in Microsoft Edge (or Chrome), with a profile of their own. There the D-pad works as arrow keys, A chooses, B goes back, 2 is the space bar, + and − change the volume, and tilt moves the mouse. HOME closes the service. **Hold 2** for a keyboard: the D-pad picks a letter, A types it, B deletes, 2 closes it.

## Games

**Games** lists what it finds by itself:

- **Dolphin:** everything in the game folders set in Dolphin. Covers come from GameTDB, by the disc's ID.
- **Minecraft:** instances from CurseForge, Prism Launcher, MultiMC and ATLauncher start directly. For CurseForge, choose *Use CurseForge launcher* in its Minecraft settings, or the Minecraft launcher opens in between and wants its Play button pressed. The Modrinth App and the official launcher can only be opened.
- **PC games:** *Get games* installs free games such as SuperTuxKart, Clone Hero and OpenTTD, and launchers such as Steam, Epic, itch.io and CurseForge. They come from their makers through winget, Windows' own package manager.
- **Retro games:** *Get games > Retro games* has over a thousand free ones that people made for the Game Boy, Game Boy Advance and NES, from [Homebrew Hub](https://hh.gbdev.io). They run in mGBA and Mesen, which *Get games > Emulators* installs, along with ares, melonDS, PPSSPP, DuckStation, PCSX2, Cemu and ScummVM.
- **Your own games:** *Add a game > A folder with your games* lists what's in it and starts each with the emulator that fits. Some consoles need their own system files, which you have to bring yourself.
- **Homebrew:** *Get games > Homebrew* downloads free games and programs that people made for the Wii, and Dolphin runs them. Each has an SD card of its own. Wii-mote is an Open Shop Channel client: all credit to [Open Shop Channel](https://oscwii.org), the Open Shop Channel Team and Repository Manager.

**Add a game** lists your Start menu, so it works with the remote. *Look for a file* takes any program, shortcut or disc, and Dolphin.exe or a launcher that isn't in the usual place.

**Press 2** on a game to uninstall homebrew and PC games that came from here, or to take an added one off the list.

**Steam** has a tile of its own with the installed games.

In emulators the Wii Remote is the controller, held sideways: the D-pad moves, 2 is A, 1 is B, A and B are the shoulder buttons, + is Start and − is Select. It types the keys arrows, X, Z, A, S, Enter and Backspace, which are mGBA's own. In another emulator, set its buttons once by pressing them on the remote.

While any other game runs, Wii-mote leaves the remote alone and only listens, so Dolphin can use it: set Wii Remote 1 to *Real Wii Remote* in Dolphin's controller settings. **Hold HOME** for a second to come back to the hub, where you can close the game or go on. **Keep holding it for five seconds** and whatever you opened closes and you're at the main menu. A game that hasn't closed eight seconds later is ended, so save first.

## Miis

**Miis** shows the ones you made in Dolphin's Mii Channel, and lets you make your own with an editor. Choose *Show in the menus* and yours is at the top of every screen. Dolphin's file is only read, never changed. The pictures are drawn in high definition by Nintendo's [Mii Studio](https://my.nintendo.com/mii): it gets the numbers that describe the face, not the name. They're kept, so they also show without internet.

## Other things

- **Main menu:** *Settings > Main menu* hides tiles and adds websites of your own, which open like the other services.
- **YouTube:** *Save* keeps a video for later under *Saved*. The *sleep timer* stops the video after a while.
- **Turn off** closes the app, puts the PC to sleep, restarts it or shuts it down. *Sleep by itself* does it after a while, also while a game or a film is on. Any button in the last minute stops it.
- **Screen:** with more than one, *Settings > Screen* chooses where Wii-mote opens.
- **Backup:** *Settings > Backup* saves settings, tiles, the list of games, Miis and history as a file, brings one back, or starts over. The file isn't encrypted, so mind who gets it.
- **Problems:** *Settings > Help* has the buttons, the problem log and a link to report something. The log only has errors, and nothing is sent by itself.
- The remote gives a tiny rumble when the choice moves. *Settings* can turn it off.

## Working on it

`npm install`, `npm start`, `npm test`. What an update brings goes at the end of `ui/news.js` and is shown once. Every push to `main` builds the .exe and publishes a release.

To add an app, make a file in `ui/apps/` that exports `{ id, name, open() }` and put it in `APPS` in `ui/app.js`.

Not affiliated with Nintendo, YouTube or any of the other services.
