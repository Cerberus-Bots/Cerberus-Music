const { resolveMusic } = require('./musicSearch');
// ==========================================
// HELPERS
// ==========================================

// track.info.thumbnail can be a Promise in some Riffy versions — always resolve it.
async function resolveThumb(value) {
    try {
        const v = await Promise.resolve(value);
        return typeof v === "string" && v.startsWith("http") ? v : null;
    } catch (_) {
        return null;
    }
}

// Turn a requester id (or object) into a readable name
function requesterName(client, requester) {
    if (!requester) return null;
    if (typeof requester === "object") return requester.username || requester.id || null;
    const user = client.users.cache.get(String(requester));
    return user ? user.username : String(requester);
}

async function formatTrack(client, t, { withRequester = false } = {}) {
    const out = {
        title: t.info.title,
        author: t.info.author,
        uri: t.info.uri,
        length: t.info.length,
        isStream: Boolean(t.info.isStream),
        thumbnail: await resolveThumb(t.info.thumbnail)
    };
    if (withRequester) out.requester = requesterName(client, t.info.requester);
    return out;
}

async function formatPlayerState(client, player) {
    if (!player) {
        return {
            active: false, current: null, queue: [], queueLength: 0, history: [],
            volume: 100, paused: false, loop: "none", position: 0
        };
    }

    const history = Array.isArray(player.history) ? player.history.slice(-10).reverse() : [];

    return {
        active: true,
        guildId: player.guildId,
        guildName: client.guilds.cache.get(player.guildId)?.name || null,
        voiceChannel: player.voiceChannel,
        textChannel: player.textChannel,
        playing: player.playing,
        paused: player.paused,
        volume: player.volume,
        loop: player.loop || "none",
        is247: Boolean(player.is247),
        autoplay: Boolean(player.autoplayEnabled),
        position: player.position || 0,
        current: player.current ? await formatTrack(client, player.current, { withRequester: true }) : null,
        queueLength: player.queue.length,
        queue: await Promise.all(Array.from(player.queue).slice(0, 50).map(t => formatTrack(client, t))),
        history: await Promise.all(history.map(t => formatTrack(client, t)))
    };
}

// Replace the queue contents in place (works with Riffy's Array-based Queue)
function setQueue(player, items) {
    player.queue.length = 0;
    for (const t of items) player.queue.push(t);
}

function getNodes(client) {
    const src = client.riffy.nodeMap || client.riffy.nodes;
    const list = src instanceof Map ? [...src.values()] : Array.isArray(src) ? src : [];
    return list.map(n => ({
        name: n.name || "Unknown",
        connected: Boolean(n.connected),
        players: n.stats?.players ?? 0,
        playingPlayers: n.stats?.playingPlayers ?? 0,
        memoryUsed: n.stats?.memory?.used ?? 0,
        cpuLoad: n.stats?.cpu?.lavalinkLoad ?? 0,
        uptime: n.stats?.uptime ?? 0
    }));
}

// ==========================================
function reply(status, data) {
    return { status, data };
}

function createActions(client) {
    const actions = Object.create(null);
    // Health check & basic bot stats
    actions["stats"] = async ({ guildId, body }) => {
        const mem = process.memoryUsage();
        return reply(200, {
            status: "online",
            guilds: client.guilds.cache.size,
            activePlayers: client.riffy.players.size,
            uptime: Math.floor(process.uptime()),
            ping: client.ws.ping,
            memoryMb: Math.round(mem.rss / 1024 / 1024)
        });
    };

    // Lavalink node status
    actions["nodes"] = async ({ guildId, body }) => {
        return reply(200, getNodes(client));
    };

    // Servers with an active player
    actions["players"] = async ({ guildId, body }) => {
        const list = [];
        for (const [guildId, player] of client.riffy.players) {
            const channel = client.channels.cache.get(player.voiceChannel);
            const listeners = channel?.members ? channel.members.filter(m => !m.user.bot).size : null;
            list.push({
                guildId,
                guildName: client.guilds.cache.get(guildId)?.name || guildId,
                playing: Boolean(player.playing) && !player.paused,
                paused: Boolean(player.paused),
                title: player.current?.info?.title || null,
                listeners
            });
        }
        return reply(200, list);
    };

    // ---------- REST: per guild ----------

    // Get live state for a guild
    actions["state"] = async ({ guildId, body }) => {
        const player = client.riffy.players.get(guildId);
        return reply(200, await formatPlayerState(client, player));
    };

    // Skip current track
    actions["skip"] = async ({ guildId, body }) => {
        const player = client.riffy.players.get(guildId);
        if (!player) return reply(404, { error: "No active player" });
        player.stop();
        return reply(200, { ok: true });
    };

    // Pause / Resume toggle
    actions["pause"] = async ({ guildId, body }) => {
        const player = client.riffy.players.get(guildId);
        if (!player) return reply(404, { error: "No active player" });
        const shouldPause = typeof body.paused === "boolean" ? body.paused : !player.paused;
        player.pause(shouldPause);
        return reply(200, { ok: true, paused: player.paused });
    };

    // Set volume (0–100)
    actions["volume"] = async ({ guildId, body }) => {
        const player = client.riffy.players.get(guildId);
        if (!player) return reply(404, { error: "No active player" });
        const raw = Number(body.volume);
        const vol = Number.isFinite(raw) ? Math.max(0, Math.min(100, raw)) : 100;
        player.setVolume(vol);
        return reply(200, { ok: true, volume: player.volume });
    };

    // Loop mode ("none" | "track" | "queue")
    actions["loop"] = async ({ guildId, body }) => {
        const player = client.riffy.players.get(guildId);
        if (!player) return reply(404, { error: "No active player" });
        const mode = ["none", "track", "queue"].includes(body.mode) ? body.mode : "none";
        player.setLoop(mode);
        return reply(200, { ok: true, loop: player.loop });
    };

    // Clear queue
    actions["clear"] = async ({ guildId, body }) => {
        const player = client.riffy.players.get(guildId);
        if (!player) return reply(404, { error: "No active player" });
        player.queue.clear();
        return reply(200, { ok: true });
    };

    // Stop & disconnect
    actions["stop"] = async ({ guildId, body }) => {
        const player = client.riffy.players.get(guildId);
        if (!player) return reply(404, { error: "No active player" });
        player.stop();
        player.destroy();
        return reply(200, { ok: true });
    };

    // Shuffle the queue (Fisher–Yates)
    actions["shuffle"] = async ({ guildId, body }) => {
        const player = client.riffy.players.get(guildId);
        if (!player) return reply(404, { error: "No active player" });
        const items = Array.from(player.queue);
        for (let i = items.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [items[i], items[j]] = [items[j], items[i]];
        }
        setQueue(player, items);
        return reply(200, { ok: true });
    };

    // Remove one track from the queue by index
    actions["remove"] = async ({ guildId, body }) => {
        const player = client.riffy.players.get(guildId);
        if (!player) return reply(404, { error: "No active player" });
        const index = Number(body.index);
        const items = Array.from(player.queue);
        if (!Number.isInteger(index) || index < 0 || index >= items.length) {
            return reply(400, { error: "Invalid index" });
        }
        const [removed] = items.splice(index, 1);
        setQueue(player, items);
        return reply(200, { ok: true, removed: removed?.info?.title });
    };

    // Move a queue item from one position to another
    actions["move"] = async ({ guildId, body }) => {
        const player = client.riffy.players.get(guildId);
        if (!player) return reply(404, { error: "No active player" });
        const from = Number(body.from);
        const to = Number(body.to);
        const items = Array.from(player.queue);
        const valid = (n) => Number.isInteger(n) && n >= 0 && n < items.length;
        if (!valid(from) || !valid(to)) {
            return reply(400, { error: "Invalid position" });
        }
        const [moved] = items.splice(from, 1);
        items.splice(to, 0, moved);
        setQueue(player, items);
        return reply(200, { ok: true });
    };

    // Seek within the current track (position in ms)
    actions["seek"] = async ({ guildId, body }) => {
        const player = client.riffy.players.get(guildId);
        if (!player) return reply(404, { error: "No active player" });
        const track = player.current;
        if (!track) return reply(409, { error: "Nothing is playing" });
        if (track.info.isStream) return reply(409, { error: "Can't seek a live stream" });
        const raw = Number(body.position);
        if (!Number.isFinite(raw)) return reply(400, { error: "Invalid position" });
        const position = Math.max(0, Math.min(track.info.length - 1000, Math.floor(raw)));
        player.seek(position);
        player.position = position;
        return reply(200, { ok: true, position });
    };

    // Autoplay on/off
    actions["autoplay"] = async ({ guildId, body }) => {
        const player = client.riffy.players.get(guildId);
        if (!player) return reply(404, { error: "No active player" });
        player.autoplayEnabled = typeof body.enabled === "boolean" ? body.enabled : !player.autoplayEnabled;
        return reply(200, { ok: true, autoplay: Boolean(player.autoplayEnabled) });
    };

    // 24/7 mode on/off
    actions["247"] = async ({ guildId, body }) => {
        const player = client.riffy.players.get(guildId);
        if (!player) return reply(404, { error: "No active player" });
        player.is247 = typeof body.enabled === "boolean" ? body.enabled : !player.is247;
        return reply(200, { ok: true, is247: Boolean(player.is247) });
    };

    // Search / add a song or link to the queue (bot must already be in a voice channel)
    actions["play"] = async ({ guildId, body }) => {
        const player = client.riffy.players.get(guildId);
        if (!player) {
            return reply(409, {
                error: "The bot isn't in a voice channel for this server. Start a song with /play in Discord first."
            });
        }

        const query = String(body.query || "").trim().slice(0, 300);
        if (!query) return reply(400, { error: "Enter a song name or link" });

        try {
            const result = await resolveMusic(client.riffy, query, client.user.id);
            if (!result || !Array.isArray(result.tracks) || result.tracks.length === 0) {
                return reply(404, { error: result?.searchError || "No results found" });
            }

            let added = [];
            if (result.loadType === "playlist") {
                added = result.tracks;
            } else {
                added = [result.tracks[0]];
            }

            for (const track of added) {
                track.info.requester = client.user.id;
                player.queue.add(track);
            }

            if (!player.playing && !player.paused && player.queue.length > 0) {
                player.play().catch(err => console.error("[Dashboard API] player.play() failed:", err));
            }

            return reply(200, {
                ok: true,
                added: added.length,
                title: added[0].info.title,
                playlist: result.loadType === "playlist" ? (result.playlistInfo?.name || "Playlist") : null
            });
        } catch (err) {
            console.error("[Dashboard API] play failed:", err);
            return reply(500, { error: "Couldn't load that track" });
        }
    };

    return actions;
}

function connectDashboard(client) {
    const url = process.env.DASHBOARD_URL?.trim();
    if (!url) return;
    const token = process.env.DASHBOARD_LINK_TOKEN?.trim();
    const target = URL.canParse(url) && new URL(url);
    if (!target || target.origin !== url.replace(/\/$/, "") ||
        !(target.protocol === "https:" || (target.protocol === "http:" &&
          ["localhost", "127.0.0.1"].includes(target.hostname))) || !token || token.length < 32) {
        console.warn("Dashboard disabled. Check DASHBOARD_URL and DASHBOARD_LINK_TOKEN.");
        return;
    }
    const actions = createActions(client);
    const socket = require("socket.io-client").io(target.origin, {
        auth: { token }, transports: ["websocket"], reconnectionDelayMax: 30000
    });
    socket.on("connect", () => console.log("Remote dashboard connected"));
    socket.on("connect_error", () => {
        if (!socket.active) console.warn("Dashboard connection refused. Check the link token.");
    });
    socket.on("request", async (message, ack) => {
        if (typeof ack !== "function") return;
        try {
            const action = actions[message.action];
            if (!action) return ack(reply(400, { error: "Unknown action" }));
            ack(await action(message));
        } catch (error) {
            console.error("Dashboard request failed", error.message);
            ack(reply(500, { error: "Player request failed" }));
        }
    });
    return socket;
}

module.exports = { connectDashboard };
