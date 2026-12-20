![Cerberus Music](pics/cerberus-music-banner.svg)

**Made by LowTideCoder**

A Discord music bot with shared queues, saved playlists, audio filters and custom now-playing cards.

[Commands](#-commands) · [Self-hosting](#%EF%B8%8F-self-hosting) · [Support server](https://discord.gg/xScUBK5T74)

[![Add to Discord](https://img.shields.io/badge/Add%20to%20Discord-5865F2?style=for-the-badge&logo=discord&logoColor=white)](https://discord.com/oauth2/authorize?client_id=1580603865265344624&permissions=3263488&scope=bot+applications.commands)
[![Website](https://img.shields.io/badge/Website-cerberusmusic.org-8a2be2?style=for-the-badge&logo=google-chrome&logoColor=white)](https://cerberusmusic.org/)
[![Free](https://img.shields.io/badge/100%25-Free-00d2ff?style=for-the-badge)](#)

---

## 📖 Overview

Use `/play` in voice chat, `/queue` to check upcoming tracks and `/np` to refresh the progress snapshot. Save a track privately with `/grab`. If the cover is unavailable, the card displays a vinyl record.

**Upgrading an existing bot?** Pull the complete commit or use a fresh checkout. Keep your environment file and root `playlists.json` private. Replace the previous flat commands folder rather than merging old and new handlers. Run `npm test` after installing dependencies and restart the bot.

## ✨ Features

- **🎵 Crisp Audio** – Experience high-quality, lag-free audio streaming built for Discord communities that never want the music to stop.
- **📋 Queue Management** – Easily manage your music queue. Add, remove, skip, shuffle, or even bump tracks with simple commands.
- **🎛️ Audio Filters** – Transform your music with Nightcore, Bassboost, 8D Audio, Karaoke, and more using the `/filter` command.
- **💾 Custom Playlists** – Save your favorite songs and keep playlists ready. Load them up anytime with our robust playlist system.
- **🕒 24/7 Mode** – Toggle 24/7 mode to ensure the bot never leaves your voice channel, keeping the vibes alive around the clock.
- **🌐 Multi-Platform Support** – Plays from Spotify, Apple Music, YouTube Music, YouTube, Deezer, Tidal, and SoundCloud.
- **⚡ Fast & Reliable** – Instant, lag-free playback with seamless queues—no silence between songs, ever.

---

## 🎶 Supported Platforms

| Platform | Status | Notes |
| :--- | :--- | :--- |
| YouTube / YouTube Music | ✅ Supported | Select YouTube explicitly or paste a link. Playback depends on the node. |
| SoundCloud | ✅ Search and links | Default for song names. Enable SoundCloud search on Lavalink. |
| Spotify | ✅ URL links* | Requires LavaSrc on the node (mirror → plays via YouTube/Deezer) |
| Apple Music | ✅ URL links* | Requires LavaSrc + Apple Music credentials on the node (mirror) |
| Deezer | ✅ Search and links | Requires LavaSrc + Deezer ARL on the node (direct) |
| Tidal | ✅ URL links* | Requires LavaSrc + Tidal token on the node (mirror) |

\* Text search is not wired up for these platforms — paste a link.

Use `/play name:artist song` to queue the first match or `/search query:artist song` to choose from five results. Both commands and the dashboard try SoundCloud first, then Deezer when search fails or finds nothing. Deezer needs LavaSrc with Deezer configured. The optional Discord source limits the search to one service. Leave it blank for links. A playback failure after queueing does not trigger another search.

---

## 📜 Commands

Browse all **37 commands** with `/help`, or use `/help command:play` to see a command’s arguments.

[Playback](commands/playback) · [Queue](commands/queue) · [Audio](commands/audio) · [Utility](commands/utility)

### 🎵 Playback
| Command | Description |
| :--- | :--- |
| `/play [name]` | Play a song or playlist from supported platforms. |
| `/search [query]` | Search for a song and pick from the top 5 results. |
| `/pause` | Pause the currently playing track. |
| `/resume` | Resume the paused track. |
| `/skip` | Skip the current track and play the next one. |
| `/stop` | Stop the music, destroy the player, and clear the queue. |
| `/seek [time]` | Seek to a specific timestamp in the current track. |
| `/replay` | Replay the song that played before the current one. |
| `/forward [seconds]` | Fast forward the current song by seconds. |
| `/backward [seconds]` | Rewind the current song by seconds. |

### 📋 Queue Management
| Command | Description |
| :--- | :--- |
| `/queue` | View the current music queue. |
| `/shuffle` | Randomize the tracks in the queue. |
| `/remove [position]` | Remove a specific song from the queue by position. |
| `/clearqueue` | Clear all upcoming songs from the queue. |
| `/skipto [position]` | Skip directly to a specific song in the queue. |
| `/bump [position]` | Move a track to the #1 position in the queue. |
| `/move [from] [to]` | Move a track to a different position in the queue. |
| `/removedupes` | Remove all duplicate tracks from the queue. |
| `/leavecleanup` | Remove songs queued by users who left the voice channel. |
| `/playlist` | Save, load, list, or delete your custom playlists. |

### 🎛️ Audio & Filters
| Command | Description |
| :--- | :--- |
| `/volume [level]` | Adjust the volume of the player (0-100). |
| `/np` | Show the currently playing song with a beautiful visual card. |
| `/grab` | DM yourself the currently playing song. |
| `/lyrics` | Get the lyrics for the currently playing song. |
| `/autoplay` | Toggle whether the bot plays related songs when the queue ends. |
| `/loop [mode]` | Set loop mode to Off, Track, or Queue. |
| `/filter [type]` | Apply filters like Nightcore, Bassboost, 8D, and Karaoke. |
| `/247` | Toggle 24/7 mode (bot never leaves the voice channel). |

### ⚙️ Utility & Settings
| Command | Description |
| :--- | :--- |
| `/movebot` | Move the bot to your current voice channel. |
| `/forcefix` | Forcefully restart a stuck or broken music player. |
| `/ping` | Check the bot's latency and connection speed. |
| `/help` | Browse categories or look up one command. |
| `/uptime` | Check how long the bot has been online. |
| `/invite` | Get the invite link to add the bot to another server. |
| `/dashboard` | Open the web player for a server you manage. |
| `/join` | Make the bot join your voice channel. |
| `/leave` | Make the bot leave the voice channel. |

---

## 🎚️ Audio Filters

Cerberus runs on a powerful audio engine built for Discord. Use `/filter` to transform your music instantly.

| Filter | Effect |
| :--- | :--- |
| **Original** | No effect. |
| **Bassboost** | More bass. |
| **Nightcore** | Faster, higher pitch. |
| **Vaporwave** | Slower, lower pitch. |
| **8D Audio** | Music circles around your head. |
| **Karaoke** | Removes vocals. |

---

## 🚀 Getting Started

### ➕ Invite the Bot
1.  Click the **[Add to Discord](https://discord.com/oauth2/authorize?client_id=1580603865265344624&permissions=3263488&scope=bot+applications.commands)** button at the top of this README.
2.  Select the server you want to add Cerberus Music to.
3.  Authorize the necessary permissions (Voice Channel, Send Messages, Embed Links, etc.).
4.  Join a voice channel and type `/play [song name]` to start listening! 🎶

---

## 🛠️ Self-Hosting

Run your own private instance of Cerberus Music. You'll need a Discord application, a bot token, and a **Lavalink** node for audio playback.

### Prerequisites

- **Node.js 26.15.0** (see `engines` in `package.json`)
- **Git**
- A **Lavalink** server (v4) — either self-hosted or a hosted provider. Riffy is a Lavalink client, so the bot cannot play audio without one.
- A **Discord application** and bot token from the [Developer Portal](https://discord.com/developers/applications)

### 1. Clone and install

```bash
git clone --branch bot-only https://github.com/lowtidecoder/cerberus-music.git
cd cerberus-music
npm install
```

### 2. Configure environment

```bash
cp .env.example .env
```

Open `.env` and fill in your Discord bot token, Lavalink node details, and any other required values. `dotenv` loads these into `process.env` on startup.

### 3. Start the bot

```bash
npm start
```

### 🩹 Troubleshooting

**`body must be a FormData created by this undici package instance`**

This happens when multiple `undici` versions are installed — Riffy and `@discordjs/rest` each pull their own. `package.json` includes an `overrides` block that pins a single undici version. If you still see this error after updating, clean and reinstall:

```bash
npm ci
npm ls undici   # should list a single version
```

**Image cards fail to render (canvas errors)**

`canvas` relies on native libraries. Most platforms use prebuilt binaries, but minimal Linux containers may need them installed:

```bash
apt-get install -y build-essential libcairo2-dev libpango1.0-dev libjpeg-dev libgif-dev librsvg2-dev
```

## Optional remote dashboard

The bot has no inbound web port. Leave DASHBOARD_URL blank to run it without a dashboard.

### FPS.ms Web Hosting

Use the [FPS.ms web hosting release](https://github.com/lowtidecoder/Cerberus-Music/tree/fps-webhosting#setup). Set these three values on the bot server after installing the PHP site.

```env
DASHBOARD_URL=https://cerberusmusic.hostedbyfps.com
DASHBOARD_TRANSPORT=fps
DASHBOARD_LINK_TOKEN=
```

Use a private, random token of at least 32 characters that matches link_token in the private FPS.ms configuration. Keep the existing Discord bot token and Lavalink settings on BerryHost. Restart the bot and look for "FPS.ms dashboard connected".

### Separate Node web server

If the website runs the [dashboard-server branch](https://github.com/lowtidecoder/Cerberus-Music/tree/dashboard-server), leave DASHBOARD_TRANSPORT blank for Socket.IO. Set DASHBOARD_URL and DASHBOARD_LINK_TOKEN on the bot server and follow the OAuth setup on the dashboard branch.

Both versions require owner, Administrator or Manage Server permissions. Join a voice channel and use /dashboard to open your player. The bot can play independently while the dashboard is offline.

### Cerberus avatar

Upload [the 1024px avatar](pics/cerberus-music.png) to the Bot page of your Discord application. Discord manages the account avatar separately from the website and now-playing cards.
