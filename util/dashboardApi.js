const { resolveMusic } = require('./musicSearch');
/*
╔════════════════════════════════════════════════════════════════════════╗
║                                                                        ║
║  ## Cerberus Music — Web Dashboard API (Express + Socket.io)           ║
║                                                                        ║
╚════════════════════════════════════════════════════════════════════════╝
*/

const express = require("express");
const http = require("http");
const cors = require("cors");
const path = require("path");
const { Server } = require("socket.io");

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
// SERVER
// ==========================================
function startDashboardApi(client) {
    const app = express();
    const server = http.createServer(app);

    const configuredOrigins = (process.env.DASHBOARD_ORIGIN || "")
        .split(",")
        .map(o => o.trim())
        .filter(Boolean)
        .filter(o => /^https?:\/\/[^/\s]+$/i.test(o));

    const corsOptions = {
        origin: configuredOrigins.length > 0 ? configuredOrigins : false
    };

    const io = new Server(server, {
        cors: corsOptions
    });

    app.use(cors(corsOptions));
    app.use(express.json({ limit: "10kb" }));

    app.get("/", (req, res) => {
        res.sendFile(path.join(__dirname, "..", "index.html"));
    });

    // Keep the dashboard read-only until a private key is configured.
    const key = process.env.DASHBOARD_API_KEY?.trim();
    const readOnly = !key || key === "your_secret_key_here";
    const requireAuth = (req, res, next) => {
        if (readOnly) return res.status(403).json({ error: "Dashboard is read-only. Configure DASHBOARD_API_KEY to enable controls." });
        if (req.headers["x-api-key"] !== key) {
            return res.status(401).json({ error: "Unauthorized" });
        }
        next();
    };

    if (readOnly) {
        console.log("[Dashboard API] Read-only mode. Set DASHBOARD_API_KEY to enable controls.");
    }

    // Returns the player, or sends a 404 and returns null
    const getPlayer = (req, res) => {
        const player = client.riffy.players.get(req.params.guildId);
        if (!player) {
            res.status(404).json({ error: "No active player" });
            return null;
        }
        return player;
    };

    // Broadcast helper so player.js can push real-time updates
    const emitGuildState = async (guildId) => {
        try {
            const player = client.riffy.players.get(guildId);
            io.to(`guild:${guildId}`).emit("playerUpdate", await formatPlayerState(client, player));
        } catch (err) {
            console.error("[Dashboard API] emitGuildState failed:", err.message);
        }
    };

    // ---------- REST: global ----------

    // Health check & basic bot stats
    app.get("/api/stats", (req, res) => {
        const mem = process.memoryUsage();
        res.json({
            status: "online",
            guilds: client.guilds.cache.size,
            activePlayers: client.riffy.players.size,
            uptime: Math.floor(process.uptime()),
            ping: client.ws.ping,
            memoryMb: Math.round(mem.rss / 1024 / 1024)
        });
    });

    // Lavalink node status
    app.get("/api/nodes", (req, res) => {
        res.json(getNodes(client));
    });

    // Servers with an active player
    app.get("/api/players", (req, res) => {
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
        res.json(list);
    });

    // ---------- REST: per guild ----------

    // Get live state for a guild
    app.get("/api/guilds/:guildId", async (req, res) => {
        const player = client.riffy.players.get(req.params.guildId);
        res.json(await formatPlayerState(client, player));
    });

    // Skip current track
    app.post("/api/guilds/:guildId/skip", requireAuth, (req, res) => {
        const player = getPlayer(req, res);
        if (!player) return;
        player.stop();
        emitGuildState(req.params.guildId);
        res.json({ ok: true });
    });

    // Pause / Resume toggle
    app.post("/api/guilds/:guildId/pause", requireAuth, (req, res) => {
        const player = getPlayer(req, res);
        if (!player) return;
        const shouldPause = typeof req.body.paused === "boolean" ? req.body.paused : !player.paused;
        player.pause(shouldPause);
        emitGuildState(req.params.guildId);
        res.json({ ok: true, paused: player.paused });
    });

    // Set volume (0–100)
    app.post("/api/guilds/:guildId/volume", requireAuth, (req, res) => {
        const player = getPlayer(req, res);
        if (!player) return;
        const raw = Number(req.body.volume);
        const vol = Number.isFinite(raw) ? Math.max(0, Math.min(100, raw)) : 100;
        player.setVolume(vol);
        emitGuildState(req.params.guildId);
        res.json({ ok: true, volume: player.volume });
    });

    // Loop mode ("none" | "track" | "queue")
    app.post("/api/guilds/:guildId/loop", requireAuth, (req, res) => {
        const player = getPlayer(req, res);
        if (!player) return;
        const mode = ["none", "track", "queue"].includes(req.body.mode) ? req.body.mode : "none";
        player.setLoop(mode);
        emitGuildState(req.params.guildId);
        res.json({ ok: true, loop: player.loop });
    });

    // Clear queue
    app.post("/api/guilds/:guildId/clear", requireAuth, (req, res) => {
        const player = getPlayer(req, res);
        if (!player) return;
        player.queue.clear();
        emitGuildState(req.params.guildId);
        res.json({ ok: true });
    });

    // Stop & disconnect
    app.post("/api/guilds/:guildId/stop", requireAuth, (req, res) => {
        const player = getPlayer(req, res);
        if (!player) return;
        player.stop();
        player.destroy();
        emitGuildState(req.params.guildId);
        res.json({ ok: true });
    });

    // Shuffle the queue (Fisher–Yates)
    app.post("/api/guilds/:guildId/shuffle", requireAuth, (req, res) => {
        const player = getPlayer(req, res);
        if (!player) return;
        const items = Array.from(player.queue);
        for (let i = items.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [items[i], items[j]] = [items[j], items[i]];
        }
        setQueue(player, items);
        emitGuildState(req.params.guildId);
        res.json({ ok: true });
    });

    // Remove one track from the queue by index
    app.post("/api/guilds/:guildId/remove", requireAuth, (req, res) => {
        const player = getPlayer(req, res);
        if (!player) return;
        const index = Number(req.body.index);
        const items = Array.from(player.queue);
        if (!Number.isInteger(index) || index < 0 || index >= items.length) {
            return res.status(400).json({ error: "Invalid index" });
        }
        const [removed] = items.splice(index, 1);
        setQueue(player, items);
        emitGuildState(req.params.guildId);
        res.json({ ok: true, removed: removed?.info?.title });
    });

    // Move a queue item from one position to another
    app.post("/api/guilds/:guildId/move", requireAuth, (req, res) => {
        const player = getPlayer(req, res);
        if (!player) return;
        const from = Number(req.body.from);
        const to = Number(req.body.to);
        const items = Array.from(player.queue);
        const valid = (n) => Number.isInteger(n) && n >= 0 && n < items.length;
        if (!valid(from) || !valid(to)) {
            return res.status(400).json({ error: "Invalid position" });
        }
        const [moved] = items.splice(from, 1);
        items.splice(to, 0, moved);
        setQueue(player, items);
        emitGuildState(req.params.guildId);
        res.json({ ok: true });
    });

    // Seek within the current track (position in ms)
    app.post("/api/guilds/:guildId/seek", requireAuth, (req, res) => {
        const player = getPlayer(req, res);
        if (!player) return;
        const track = player.current;
        if (!track) return res.status(409).json({ error: "Nothing is playing" });
        if (track.info.isStream) return res.status(409).json({ error: "Can't seek a live stream" });
        const raw = Number(req.body.position);
        if (!Number.isFinite(raw)) return res.status(400).json({ error: "Invalid position" });
        const position = Math.max(0, Math.min(track.info.length - 1000, Math.floor(raw)));
        player.seek(position);
        player.position = position;
        emitGuildState(req.params.guildId);
        res.json({ ok: true, position });
    });

    // Autoplay on/off
    app.post("/api/guilds/:guildId/autoplay", requireAuth, (req, res) => {
        const player = getPlayer(req, res);
        if (!player) return;
        player.autoplayEnabled = typeof req.body.enabled === "boolean" ? req.body.enabled : !player.autoplayEnabled;
        emitGuildState(req.params.guildId);
        res.json({ ok: true, autoplay: Boolean(player.autoplayEnabled) });
    });

    // 24/7 mode on/off
    app.post("/api/guilds/:guildId/247", requireAuth, (req, res) => {
        const player = getPlayer(req, res);
        if (!player) return;
        player.is247 = typeof req.body.enabled === "boolean" ? req.body.enabled : !player.is247;
        emitGuildState(req.params.guildId);
        res.json({ ok: true, is247: Boolean(player.is247) });
    });

    // Search / add a song or link to the queue (bot must already be in a voice channel)
    app.post("/api/guilds/:guildId/play", requireAuth, async (req, res) => {
        const player = client.riffy.players.get(req.params.guildId);
        if (!player) {
            return res.status(409).json({
                error: "The bot isn't in a voice channel for this server. Start a song with /play in Discord first."
            });
        }

        const query = String(req.body.query || "").trim().slice(0, 300);
        if (!query) return res.status(400).json({ error: "Enter a song name or link" });

        try {
            const result = await resolveMusic(client.riffy, query, client.user.id);
            if (!result || !Array.isArray(result.tracks) || result.tracks.length === 0) {
                return res.status(404).json({ error: result?.searchError || "No results found" });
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

            emitGuildState(req.params.guildId);
            res.json({
                ok: true,
                added: added.length,
                title: added[0].info.title,
                playlist: result.loadType === "playlist" ? (result.playlistInfo?.name || "Playlist") : null
            });
        } catch (err) {
            console.error("[Dashboard API] play failed:", err);
            res.status(500).json({ error: "Couldn't load that track" });
        }
    });

    // ---------- Socket.io Subscriptions ----------
    io.on("connection", (socket) => {
        socket.on("subscribe", async (guildId) => {
            if (!guildId) return;
            socket.join(`guild:${guildId}`);
            const player = client.riffy.players.get(guildId);
            socket.emit("playerUpdate", await formatPlayerState(client, player));
        });

        socket.on("unsubscribe", (guildId) => {
            if (guildId) socket.leave(`guild:${guildId}`);
        });
    });

    // Wire Riffy events for instant dashboard updates
    client.riffy.on("trackStart", (player) => emitGuildState(player.guildId));
    client.riffy.on("trackEnd", (player) => emitGuildState(player.guildId));
    client.riffy.on("queueEnd", (player) => emitGuildState(player.guildId));
    client.riffy.on("playerDisconnect", (player) => emitGuildState(player.guildId));

    // Periodic refresh so changes made from Discord (/play, /skip...) and position drift show up
    setInterval(() => {
        for (const room of io.sockets.adapter.rooms.keys()) {
            if (room.startsWith("guild:")) emitGuildState(room.slice("guild:".length));
        }
    }, 5000);

    const port = Number(process.env.DASHBOARD_PORT) || 3001;
    server.listen(port, () => {
        console.log(`[Dashboard API] Listening on http://localhost:${port}`);
    });
}

module.exports = { startDashboardApi };
