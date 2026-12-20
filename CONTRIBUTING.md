# Contributing to Cerberus Music

Thanks for taking the time to contribute! 🐺

This document explains how to set up the bot locally, the conventions used
in the codebase, and how to get a change merged.

By participating in this project you agree to follow our
[Code of Conduct](./CODE_OF_CONDUCT.md).

---

## Ways to contribute

- **Bug reports** — use the bug report issue template. Include the exact
  steps to reproduce, your Node.js version, which Lavalink node you were
  connected to, and the relevant console output.
- **Feature requests** — use the feature request template. Explain the
  use case, not just the solution.
- **Documentation** — README, `SECURITY.md`, this file, and inline comments
  are all fair game.
- **Code** — bug fixes and features. Please open an issue first for anything
  larger than a small fix so we can agree on the approach.

**Do not report security vulnerabilities through public issues.**
See [SECURITY.md](./SECURITY.md) for the private reporting process.

---

## Development setup

### Prerequisites

| Requirement | Notes |
| --- | --- |
| **Node.js 22.15+** | Matches `engines.node` in `package.json`. OpenTelemetry dependencies require 22.15+. |
| **Git** | Any recent version. |
| **A Lavalink v4 server** | Riffy is a Lavalink client — the bot cannot play audio without a node. Self-host it or use a provider. |
| **A Discord application + bot token** | From the [Developer Portal](https://discord.com/developers/applications). Enable the **Message Content** intent on the Bot page. |

### 1. Fork and clone

```bash
git clone https://github.com/lowtidecoder/Cerberus-Music.git
cd Cerberus-Music
## Adding a command

Choose a directory under `commands/` that matches the feature. Export a unique `name`, a `description`, an `options` array and an asynchronous `run(client, interaction)` function. The loader scans subdirectories before login. The help menu and response styling use the categories in `util/commands.js`.

Update the command list in README.md and tests/commands.cjs. Run `npm test` for offline checks, then verify permissions and playback with a test server before release.

[Cerberus Music website](https://cerberusmusic.hostedbyfps.com/)
