# 🐺 Cerberus Music

> **Your server's three-headed guardian of great sound.** Stream crisp audio, manage queues, loop tracks, and keep playlists ready. Fast, reliable, and built for communities that never want the music to stop.

[![Add to Discord](https://img.shields.io/badge/Add%20to%20Discord-5865F2?style=for-the-badge&logo=discord&logoColor=white)](https://cerberusmusic.org/)
[![Website](https://img.shields.io/badge/Website-cerberusmusic.org-8a2be2?style=for-the-badge&logo=google-chrome&logoColor=white)](https://cerberusmusic.org/)
[![Free](https://img.shields.io/badge/100%25-Free-00d2ff?style=for-the-badge)](#)

---

## 📖 Overview

Cerberus Music is a free, high-quality Discord music bot designed for communities that take their audio seriously. With **24/7 uptime**, support for **7+ major streaming platforms**, and a robust set of **39 commands**, Cerberus ensures the music never stops. Whether you're running a small friend server or a massive community, Cerberus delivers lag-free playback, seamless queues, and powerful audio filters to transform your listening experience.

**Now self-hostable.** Run your own private instance from this repository — see [Self-Hosting](#-self-hosting).

---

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
| YouTube / YouTube Music | ✅ Supported | Default text search (`ytsearch`) |
| SoundCloud | ✅ URL links | Built-in Lavalink v4 source; text search falls back to YouTube |
| Spotify | ✅ URL links* | Requires LavaSrc on the node (mirror → plays via YouTube/Deezer) |
| Apple Music | ✅ URL links* | Requires LavaSrc + Apple Music credentials on the node (mirror) |
| Deezer | ✅ URL links* | Requires LavaSrc + Deezer ARL on the node (direct) |
| Tidal | ✅ URL links* | Requires LavaSrc + Tidal token on the node (mirror) |

\* Text search is not wired up for these platforms — paste a link.---

## 📜 Commands

Cerberus Music offers **39 commands** across several categories. Here's a breakdown of the essentials.

### 🎵 Playback
| Command | Description |
| :--- | :--- |
| `/play [query]` | Play a song or playlist from supported platforms. |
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
| `/help` | Show all of Cerberus Music's commands. |
| `/uptime` | Check how long the bot has been online. |
| `/invite` | Get the invite link to add the bot to another server. |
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
1.  Click the **[Add to Discord](https://cerberusmusic.org/)** button at the top of this README.
2.  Select the server you want to add Cerberus Music to.
3.  Authorize the necessary permissions (Voice Channel, Send Messages, Embed Links, etc.).
4.  Join a voice channel and type `/play [song name]` to start listening! 🎶

---

## 🛠️ Self-Hosting

Run your own private instance of Cerberus Music. You'll need a Discord application, a bot token, and a **Lavalink** node for audio playback.

### Prerequisites

- **Node.js 22.15+** (see `engines` in `package.json`)
- **Git**
- A **Lavalink** server (v4) — either self-hosted or a hosted provider. Riffy is a Lavalink client, so the bot cannot play audio without one.
- A **Discord application** and bot token from the [Developer Portal](https://discord.com/developers/applications)

### 1. Clone and install

```bash
git clone https://github.com/lowtidecoder/cerberus-music.git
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
rm -rf node_modules package-lock.json
npm install
npm ls undici   # should list a single version
```

**Image cards fail to render (canvas errors)**

`canvas` relies on native libraries. Most platforms use prebuilt binaries, but minimal Linux containers may need them installed:

```bash
apt-get install -y build-essential libcairo2-dev libpango1.0-dev libjpeg-dev libgif-dev librsvg2-dev
```
