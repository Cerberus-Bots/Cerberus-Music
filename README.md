# 🐺 Cerberus Music

> **Your server's three-headed guardian of great sound.** Stream crisp audio, manage queues, loop tracks, and keep playlists ready. Fast, reliable, and built for communities that never want the music to stop.

[![Add to Discord](https://img.shields.io/badge/Add%20to%20Discord-5865F2?style=for-the-badge&logo=discord&logoColor=white)](https://cerberusmusic.org/)
[![Website](https://img.shields.io/badge/Website-cerberusmusic.org-8a2be2?style=for-the-badge&logo=google-chrome&logoColor=white)](https://cerberusmusic.org/)
[![Free](https://img.shields.io/badge/100%25-Free-00d2ff?style=for-the-badge)](#)

---

## 📖 Overview

Cerberus Music is a free, high-quality Discord music bot designed for communities that take their audio seriously. With **24/7 uptime**, support for **7+ major streaming platforms**, and a robust set of **39 commands**, Cerberus ensures the music never stops. Whether you're running a small friend server or a massive community, Cerberus delivers lag-free playback, seamless queues, and powerful audio filters to transform your listening experience.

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

| Platform | Status |
| :--- | :--- |
| YouTube / YouTube Music | ✅ Supported |
| Spotify | ✅ Supported |
| Apple Music | ✅ Supported |
| Deezer | ✅ Supported |
| Tidal | ✅ Supported |
| SoundCloud | ✅ Supported |

---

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

### 🛠️ Self-Hosting (Coming Soon)
We are working on a public repository for self-hosting. In the meantime, if you have questions about the bot's architecture or want to contribute, feel free to open an issue or join our support server.

---

## 🛡️ Security & Best Practices
*If you are developing or self-hosting a similar bot, always follow these guidelines:*
- **Never commit your `.env` file** or API tokens.
- **Use environment variables** for sensitive data (Discord Token, Database URLs, etc.).
- **Enable required intents only** on the Discord Developer Portal.
- **Keep dependencies up to date** to avoid vulnerabilities.

---

## 🤝 Contributing

Contributions, issues, and feature requests are welcome!
Feel free to check the [issues page](https://github.com/lowtidecoder/cerberus-music/issues) if you want to contribute.

1.  Fork the Project.
2.  Create your Feature Branch (`git checkout -b feature/AmazingFeature`).
3.  Commit your Changes (`git commit -m 'Add some AmazingFeature'`).
4.  Push to the Branch (`git push origin feature/AmazingFeature`).
5.  Open a Pull Request.

---

## 📄 License

Distributed under the MIT License. See `LICENSE` for more information.

---

## 📞 Support

- **Website:** [https://cerberusmusic.org/](https://cerberusmusic.org/)
- **Support Server:** [Join here](https://discord.gg/xScUBK5T74) 

---

<p align="center">
  <i>Built with ❤️ for the Discord community.</i>
</p>
