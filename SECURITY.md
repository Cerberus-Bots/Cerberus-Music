# Security Policy

## Supported Versions

Only the latest released version receives security fixes. Older versions
are not maintained — please upgrade before reporting an issue.

| Version | Supported          |
| ------- | ------------------ |
| 3.0.x   | :white_check_mark: |
| < 3.0   | :x:                |

The current version is listed in `package.json`.

## Reporting a Vulnerability

**Please do not report security vulnerabilities through public GitHub issues,
Discord servers, or social media.**

Report them privately via
[GitHub Security Advisories](../../security/advisories/new)
(repository → Security → Report a vulnerability). If you can't use that,
contact the maintainer at [your email or Discord handle].

### What to include

- A description of the vulnerability and its impact
- Steps to reproduce it (or a proof of concept)
- The affected version, commit, or branch
- Any suggested fix, if you have one

### What to expect

- **Acknowledgement** within [3] business days.
- **Initial assessment** within [7] days — whether we consider it valid
  and its severity.
- **If accepted:** we'll work on a fix, release it, and publish a security
  advisory. We'll credit you unless you prefer to stay anonymous.
- **If declined:** we'll explain why and, where relevant, suggest how to
  report it elsewhere.

Please give us a reasonable amount of time to fix the issue before any
public disclosure.

## Scope

**In scope:**
- The bot's source code in this repository
- Vulnerabilities in dependencies that affect the bot

**Out of scope:**
- Issues caused by misconfiguration of a self-hosted instance
  (exposed `.env` / `config.js` tokens, weak permissions, public config files)
- Vulnerabilities in Discord itself or its API
- Spam, rate-limit abuse, or DoS against the Discord API
- Social engineering

## Guidelines

- Do not test against the production bot or servers you don't own.
- Do not access, modify, or delete other users' data.
- Never share bot tokens or credentials in a report — redact them.
