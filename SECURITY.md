# Security Policy

## Supported Versions

Only the latest released version receives security fixes. Older versions
are not maintained — please upgrade before reporting an issue.

| Version | Supported          |
| ------- | ------------------ |
| 3.2.x   | :white_check_mark: |
| 3.1.x   | :white_check_mark: |
| < 3.1   | :x:                |

The current version is listed in `package.json` (`"version": "3.2"`).

## Reporting a Vulnerability

**Please do not report security vulnerabilities through public GitHub issues,
Discord servers, or social media.**

Report them privately via
[GitHub Security Advisories](../../security/advisories/new)
(repository → **Security** → **Report a vulnerability**).

If you can't use that, contact the maintainer directly:

- **Email:** `lowtidecoder@proton.me` *(replace with your real address)*
- **Discord:** `@lowtidecoder` *(replace with your real handle)*

### What to include

- A description of the vulnerability and its impact
- Steps to reproduce it (or a proof of concept)
- The affected version, commit, or branch
- Any suggested fix, if you have one

### What to expect

- **Acknowledgement** within **3 business days**.
- **Initial assessment** within **7 days** — whether we consider it valid
  and its severity.
- **If accepted:** we'll work on a fix, release it, and publish a security
  advisory. We'll credit you unless you prefer to stay anonymous.
- **If declined:** we'll explain why and, where relevant, suggest how to
  report it elsewhere.

Please give us a reasonable amount of time to fix the issue before any
public disclosure.

## Scope

**In scope:**

- The bot's source code in this repository (`bot.js`, `index.js`,
  `player.js`, `config.js`, `commands/`, `events/`, `util/`)
- Vulnerabilities in dependencies that affect the bot (including the
  `undici` version pinned via the `overrides` block in `package.json`)
- Authentication / authorisation bugs in slash commands
  (e.g. a permission check that can be bypassed)
- Injection flaws in any user-supplied input that reaches
  Lavalink, the filesystem (`playlists.json`), or outbound HTTP

**Out of scope:**

- Issues caused by misconfiguration of a self-hosted instance
  (exposed `.env` / `config.js` tokens, weak Discord permissions,
  public config files, world-readable `playlists.json`)
- Vulnerabilities in Discord itself or its API
- Spam, rate-limit abuse, or DoS against the Discord API
- Social engineering
- Vulnerabilities in third-party Lavalink nodes you choose to connect to

## Self-Hosting Security Notes

Because this repository ships with a working default configuration, a few
things are worth calling out for anyone running their own instance:

### 1. `config.js` contains public Lavalink credentials

The `nodes` array in `config.js` lists **free community Lavalink servers**
with their host, port, and password in plain text. These are public,
shared credentials — they are **not** secrets belonging to this project,
but they also are not private. Anyone can use them, and the operators can
change or revoke them at any time.

For a production instance you should:

- Run your own Lavalink server, or use a paid provider, and
- Move the credentials to `.env` (see below) instead of committing them

### 2. Never commit your `.env`

`.env` holds your **Discord bot token** and optionally `OWNER_ID` and
`UPBOT_TOKEN`. If any of those leak, rotate them immediately:

- Discord token → [Developer Portal](https://discord.com/developers/applications)
  → your app → **Bot** → **Reset Token**
- Monitoring token → rotate in the UpBotHQ dashboard

Make sure your `.gitignore` contains:

```gitignore
.env
node_modules/
playlists.json
*.tar.gz