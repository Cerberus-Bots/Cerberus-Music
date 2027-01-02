![Cerberus Music](pics/cerberus-music-banner.svg)

<div align="center">

# Cerberus Music

**42 slash commands · Discord.js · Lavalink v4**

A Discord music bot with shared queues, saved playlists, audio filters and custom now-playing cards. **4.0 beta** includes an optional [listening dashboard](#listening-dashboard).

[Commands](#commands) · [Self-hosting](#self-hosting) · [Support server](https://discord.gg/qW7cnFaWqY)

[![Add to Discord](https://img.shields.io/badge/Add%20to%20Discord-5865F2?style=for-the-badge&logo=discord&logoColor=white)](https://discord.com/oauth2/authorize?client_id=1580603865265344624&permissions=3263488&scope=bot+applications.commands)
[![Website](https://img.shields.io/badge/Website-cerberusmusic.org-85f8ce?style=for-the-badge&logo=google-chrome&logoColor=06130e)](https://cerberusmusic.org/)

[Releases](https://github.com/Cerberus-Bots/Cerberus-Music/releases) · [Built by LowTideCoder](https://github.com/lowtidecoder)

</div>

---

## 📖 Overview

Use `/play` in voice chat, `/queue` to check upcoming tracks and `/np` to refresh the progress snapshot. Save a track privately with `/grab`. If the cover is unavailable, the card displays a vinyl record.

**Upgrading an existing bot?** Pull the complete commit or use a fresh checkout. Keep your environment file and root `playlists.json` private. Replace the previous flat commands folder rather than merging old and new handlers. Run `npm test` after installing dependencies and restart the bot.

## Listening dashboard

1. Configure a dedicated HTTPS origin such as `MUSIC_WEB_ORIGIN=https://music.example.org` without a trailing slash. Leave it empty for Discord-only operation.
2. Reverse proxy that hostname to `127.0.0.1:8787` on the bot machine. Preserve the external Host and Origin headers. Set `MUSIC_WEB_HOST` and `MUSIC_WEB_PORT` for a private container network if needed. Keep the HTTP listener private, rate-limit requests at the proxy and exclude cookies and X-Pair-Code from logs.
3. Restart the bot. Join voice, start music with `/play`, then run `/dashboard`. Open the link and paste the private single-use code within 90 seconds. Anyone with the code can act as you. Never share it.
4. Use the Listening Station to view the current track, pause/resume, restart, seek, skip, adjust volume (0–100), choose repeat mode, and inspect the next 25 tracks. Audio stays in Discord. The browser refreshes every four seconds. Each request checks your original Discord voice channel and the bot's presence. Disconnect to sign out. Sessions expire after an hour or on restart.

**Browser player:** Switch to Browser player to open audio files you own or are permitted to play. Build a local playlist, use native audio controls, move between files and repeat. Files remain on your device; no server upload or third-party audio downloads occur. The local player does not require a Discord session.

Use one bot process per dashboard origin. The server checks the latest stable GitHub release at most once every five minutes. No GitHub token, playback metadata or Discord credentials are sent to GitHub. Release lookup failures do not block playback.

To roll back, clear MUSIC_WEB_ORIGIN and restart. To test the dashboard in isolation, run `node --test tests/dashboard.cjs`. Before a public rollout, test two real servers, check permissions after leaving voice and verify playback with your Lavalink node.

## Your first listening session

| Goal | Try this |
| --- | --- |
| Find a recording | Join voice and use `/search` to choose from five matches. |
| Share the queue | Use `/find` to locate a song and `/swap` to change the order. |
| Change the sound | Open `/filter` for Nightcore, Bass Boost, Karaoke or 8D Audio. |
| Keep listening | Save the queue with `/playlist save` or toggle `/247` to stay in voice. |

## 🎶 Supported Platforms

The configured Lavalink v4 node must actually support the requested source.
Use authorized, publicly accessible audio only; metadata/search support is not a
guarantee of playback, and each provider's terms and availability still apply.

| Source input | Supported bot routing (conditional on the node) |
| :--- | :--- |
| YouTube, Spotify, SoundCloud, Deezer | Automatic text search and recognized media links |
| YouTube Music, Apple Music, JioSaavn, Gaana, Bandcamp, Tidal, Qobuz | Explicit text search and recognized media links |
| Twitch, Vimeo, Amazon Music, Pandora, Audiomack, Shazam, GetYarn, Clyp, Reddit (direct v.redd.it media), OC ReMix, TikTok, Mixcloud | Recognized media links only |

Use `/play name:artist song` or `/search query:artist song`. With no
source selected, text searches try YouTube → Spotify → SoundCloud → Deezer, skipping unsupported services. Each service gets up to 4.5 seconds across nodes. A match ends search even if playback later fails. An explicit source
does not silently switch providers. For links leave source blank. The bot
accepts recognized media URLs, not arbitrary HTTP hosts, local files, adult
sources, TTS, or links containing credentials. Unsupported saved playlist
entries are skipped. It does not independently verify provider rights or
guarantee the safety of a third-party node.

Separate Discord servers have separate players, queues, and voice sessions.
New sessions prefer ready nodes with fewer current reported/local players and
pending lookups; equally loaded nodes retain Riffy’s order. This is a
load-distribution heuristic, not an unlimited-capacity or latency guarantee.

Playback stays on the node that resolved a track; an existing player does not
move just to search a different source. Finish the current session before
starting another on a different node. Source-manager capabilities reported by
the node guide selection; playback and autoplay remain dependent on the
provider. See [Lavalink's REST API](https://lavalink.dev/api/rest) and
[LavaSrc's supported URLs and queries](https://github.com/topi314/LavaSrc#supported-urls-and-queries).

---

## Commands

Browse all **42 commands** with `/help`, or use `/help command:play` to see a command’s arguments.

[Playback](commands/playback) · [Queue](commands/queue) · [Audio](commands/audio) · [Utility](commands/utility)

### 🎵 Playback
| Command | Description |
| :--- | :--- |
| `/play [name]` | Play a song or playlist from supported platforms. |
| `/search [query]` | Search for a song and pick from the top 5 results. |
| `/history` | Show up to ten recent songs from this session. |
| `/restart` | Return to the beginning of a seekable track. |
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
| `/find [query]` | Find an upcoming song by artist or title. |
| `/swap [first] [second]` | Exchange two queue positions. |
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
| `/faq topic:<topic>` | Look up public help on playback, queues, or Lavalink (opt-in). |
| `/uptime` | Check how long the bot has been online. |
| `/invite` | Get the invite link to add the bot to another server. |
| `/dashboard` | Pair a browser with your current voice channel. |
| `/join` | Make the bot join your voice channel. |
| `/leave` | Make the bot leave the voice channel. |

---

## Optional online FAQ

`/faq topic:<topic>` shows a private reply for one of three fixed public help topics.
To enable lookups, set `VEYRA_SUPPORT_ORIGIN` to an HTTPS Veyra Support API origin
with no path, port, or credentials. The bot sends only the selected prewritten
question. It sends no Discord IDs, messages, song searches, playlists, or playback
state to Veyra. Leave the setting blank for no outgoing FAQ calls. `/help` and
the project guide remain available when online answers are off or unreachable.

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

## Self-Hosting

Run your own private instance of Cerberus Music. You'll need a Discord application, a bot token, and a **Lavalink** node for audio playback.

### Prerequisites

- **Node.js 26.15.0** (see `engines` in `package.json`)
- **Git**
- A **Lavalink** server (v4) — either self-hosted or a hosted provider. Riffy is a Lavalink client, so the bot cannot play audio without one.
- A **Discord application** and bot token from the [Developer Portal](https://discord.com/developers/applications)

### 1. Clone and install

```bash
git clone --branch main https://github.com/Cerberus-Bots/Cerberus-Music.git
cd Cerberus-Music
npm ci
```

### 2. Configure environment

```bash
cp .env.example .env
```

Open `.env` and fill in your Discord bot token, Lavalink node details, and any other required values. `dotenv` loads these into `process.env` on startup. The legacy web-player bridge has been removed; old `DASHBOARD_URL`, `DASHBOARD_LINK_TOKEN` and `DASHBOARD_TRANSPORT` settings are unused and can be removed. Discord playback, Lavalink and saved playlists work without them.

### Lavalink stability and node selection

New voice sessions prefer ready nodes with lower current player counts, pending lookups, measured latency, and fresh CPU/audio-frame statistics. Transport errors and stuck tracks temporarily deprioritize a node for 60 seconds. A compatible backup is tried once after a failure; seekable tracks with repeated fresh unchanged position updates for 15 seconds are treated as stuck. Paused tracks, streams, near-end tracks and intentionally disconnected voice sessions are excluded from this watchdog.

Use `LAVA_PREFERRED_SLOT=5` (or the configured slot of your own private node) only as a tie-breaker. A connected WebSocket does not guarantee that the voice channel is receiving audio. Prefer trusted TLS nodes and authorized audio.

### Optional: public TLS Lavalink nodes

Set up to ten numbered slots: `LAVA_HOST_N`, `LAVA_PORT_N`,
`LAVA_PASS_N`, and `LAVA_SECURE_N` for N = 1–10. A slot is enabled only
if host and password are set. TLS requires `LAVA_SECURE_N=true` (HTTPS/WSS);
it defaults to port 443 when no port is supplied. Existing plaintext slots
remain unchanged unless TLS is explicitly enabled. Specify just the hostname,
without a URI scheme, path or port.

These examples use public provider passwords, not bot tokens. Choose only
providers you trust and are authorized to use, and put the settings in unused
private environment slots. Nothing below is enabled automatically.

```dotenv
# Optional CrateHost example
LAVA_HOST_4=lavalink-free.cratehost.in
LAVA_PORT_4=443
LAVA_PASS_4=https://cratehost.in
LAVA_SECURE_4=true

# Optional TriniumHost example
LAVA_HOST_5=lavalink-v4.triniumhost.com
LAVA_PORT_5=443
LAVA_PASS_5=free
LAVA_SECURE_5=true

# Optional Naig example
LAVA_HOST_6=lavalink.naig.me
LAVA_PORT_6=443
LAVA_PASS_6=naig1229
LAVA_SECURE_6=true
```

Check [CrateHost's free offering](https://cratehost.in/free-lavalink) and
[the public SSL node listing](https://lavalink.darrennathanael.com/SSL/Lavalink-SSL/)
for current details. Shared nodes may receive search queries and Discord voice
session information and may have capacity, privacy and availability limits.
Prefer a trusted private node for production. Never share a Discord bot token,
private provider credentials, or confidential audio with a public node.
A healthy node and its reported source-manager list do not establish actual
playback availability.

### 3. Start the bot

```bash
npm start
```

### Update an existing bot

Keep the existing server variables, `.env` and saved playlists. Deploy the latest `main`
and select the Node version pinned in `package.json`. On panels that use the
`AUTO_UPDATE=1` startup option, verify the bot folder is a Git checkout tracking
`main`; changing the option does not switch an existing checkout to another branch.
For uploads without a `.git` folder, update the code through the panel instead of
relying on that option.

After restarting, verify the bot version and Node version in the startup banner
or run `/ping` in Discord. Restarting without updating the deployed files does not
change the bot version.

### Optional: save playlists in MariaDB

Without database credentials, Cerberus continues to save playlists in the local
`playlists.json` file. To enable MariaDB, set `MARIADB_HOST`, `MARIADB_PORT` (default 3306),
`MARIADB_DATABASE`, `MARIADB_USER` and `MARIADB_PASSWORD` in the **bot host's private
environment**. The host must be reachable from the bot server. Use an account
limited to a dedicated database for the bot; it needs permission to create and
read/write its `cerberus_playlists` table. Keep TLS on for a remote database, and
set `MARIADB_CA_FILE` to the provider's CA file path if required. Use
`MARIADB_TLS=false` only for localhost or a trusted private network.

If you already have local playlists, back up the file, stop the bot, and run
`node scripts/import-playlists.cjs` from the bot folder with the MariaDB
settings in place before restarting. You can pass the JSON file's path as the
first argument. The importer leaves the original file and existing database
playlists intact and reports invalid entries rather than overwriting them.
Once restarted, use `/playlist list` and verify one save and load in Discord.
A configured database outage shows an error rather than silently writing a
second copy to the file.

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

## Spotify setup for 3.5

Use a compatible [LavaSrc](https://github.com/topi314/LavaSrc#readme) plugin on Lavalink v4. Choose Spotify in the source option of /search or /play for metadata search. For an open.spotify.com link leave source blank.

Create a Web API app in the [Spotify Developer Dashboard](https://developer.spotify.com/dashboard). Client credentials use no callback. Keep credentials in the Lavalink host's private environment. Merge these settings into the existing application.yml under the top-level plugins section, preserving the other sources and providers.

```yaml
plugins:
  lavasrc:
    sources:
      spotify: true
    spotify:
      clientId: "${SPOTIFY_CLIENT_ID}"
      clientSecret: "${SPOTIFY_CLIENT_SECRET}"
```

Restart Lavalink. Verify /search with source Spotify before testing playback. A match only confirms metadata access. Configure an available mirror provider separately and respect provider terms. Development mode and playlist permissions can limit results. With managed nodes, ask the node operator whether Spotify search is enabled. Never send them your private credentials.
