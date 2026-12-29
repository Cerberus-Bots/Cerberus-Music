# Cerberus Music

## Unreleased

- Make Lavalink node selection health-aware using fresh CPU/frame statistics, measured latency, connected players and temporary cooldowns.
- Repair modern Lavalink voice migration by including the voice channel ID and checking REST error responses; detect repeated stalled positions and try one compatible backup.
- Keep paused tracks, streams, near-end tracks and intentional stops out of the position watchdog.

- Retire the unfinished web-player bridge; `/dashboard` provides a private coming-soon notice and no external connection.
- Align Discord embeds and now-playing cards with the website’s mint-and-forest brand palette and current product-site link.

## v3.5.3

- Distribute new guild lookups across ready Lavalink nodes according to reported/local player counts and pending lookups instead of lifetime request counts alone.
- Keep active players pinned to their own node and isolate queue, requester and voice state by guild.
- Skip nodes that have a connected socket but not a ready session.
- Remove unused unbounded process-wide play history and requester bookkeeping.
- Add concurrent synthetic guild regressions; provider capacity and live latency remain unverified.

## v3.5.2

- Configure up to 10 Lavalink v4 nodes with opt-in TLS (HTTPS/WSS); existing plaintext configurations remain compatible.
- Route recognized media links and explicit text searches to compatible source managers while retaining the current player node.
- Validate saved playlist media links and avoid incompatible backup nodes when capabilities are known.
- Display `/help | cerberusmusic.org` in Discord activity while preserving full canonical links.
- Keep runtime startup and /ping version reporting tied to package metadata.

## v3.5.1

- Wait for playback startup and show an error if it fails instead of reporting success.
- Check backup Lavalink nodes before giving up on a search.
- Keep the final track in `/history` after the queue ends, including after an automatic disconnect.
- Show the running bot and Node.js versions at startup and in `/ping`. Report actual Lavalink connection status.
- Point the install and update instructions at the `main` branch.

## v3.5.0

Made by LowTideCoder

- Browse 41 commands with `/help`. Look up options with `/help command:playlist save`.
- Command embeds share category colors, timestamps, version credits and contextual shortcuts.
- Use `/history` or `/restart` during playback. Try `/find query:Rod Wave` and `/swap first:1 second:3` to manage upcoming songs. All four require the same voice channel as the bot.
- When YouTube fails, **Search SoundCloud** opens a private picker on nodes with SoundCloud search enabled. The first eligible listener has 90 seconds to request results and another 30 seconds to choose. Only a selected track enters the queue. This does not repair YouTube playback on Lavalink.

## Upgrade

Keep your existing configuration and secrets. Use Node and npm as described in the README, run `npm ci`, then `node tests/commands.cjs`. Restart the bot and confirm all 41 commands register. Test playback, alternate selection, and queue order in a private Discord server before publishing.

[Cerberus Music website](https://cerberusmusic.org/)
