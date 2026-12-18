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
const { Server } = require("socket.io");

function formatPlayerState(player) {
    if (!player) {
        return { active: false, current: null, queue: [], volume: 100, paused: false, loop: "none", position: 0 };
    }

    return {
        active: true,
        guildId: player.guildId,
        voiceChannel: player.voiceChannel,
        textChannel: player.textChannel,
        playing: player.playing,
        paused: player.paused,
        volume: player.volume,
        loop: player.loop || "none",
        is247: Boolean(player.is247),
        autoplay: Boolean(player.autoplayEnabled),
        position: player.position || 0,
        current: player.current ? {
            title: player.current.info.title,
            author: player.current.info.author,
            uri: player.current.info.uri,
            length: player.current.info.length,
            thumbnail: player.current.info.thumbnail,
            isStream: player.current.info.isStream,
            requester: player.current.info.requester || null
        } : null,
        queue: player.queue.slice(0, 25).map(t => ({
            title: t.info.title,
            author: t.info.author,
            uri: t.info.uri,
            length: t.info.length,
            thumbnail: t.info.thumbnail
        }))
    };
}

function startDashboardApi(client) {
    const app = express();
    const server = http.createServer(app);
    const io = new Server(server, {
        cors: { origin: process.env.DASHBOARD_ORIGIN || "*" }
    });

    app.use(cors({ origin: process.env.DASHBOARD_ORIGIN || "*" }));
    app.use(express.json());

    const path = require("path");

app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "..", "index.html"));
});

    // Optional API key guard for control endpoints (set DASHBOARD_API_KEY in .env)
    const requireAuth = (req, res, next) => {
        const key = process.env.DASHBOARD_API_KEY;
        if (!key) return next();
        if (req.headers["x-api-key"] !== key) {
            return res.status(401).json({ error: "Unauthorized" });
        }
        next();
    };

    // Broadcast helper so player.js can push real-time updates
    const emitGuildState = (guildId) => {
        const player = client.riffy.players.get(guildId);
        io.to(`guild:${guildId}`).emit("playerUpdate", formatPlayerState(player));
    };

    // ---------- REST Endpoints ----------

    // Health check & basic bot stats
    app.get("/api/stats", (req, res) => {
        res.json({
            status: "online",
            guilds: client.guilds.cache.size,
            activePlayers: client.riffy.players.size,
            uptime: Math.floor(process.uptime()),
            ping: client.ws.ping
        });
    });

    // Get live state for a guild
    app.get("/api/guilds/:guildId", (req, res) => {
        const player = client.riffy.players.get(req.params.guildId);
        res.json(formatPlayerState(player));
    });

    // Skip current track
    app.post("/api/guilds/:guildId/skip", requireAuth, (req, res) => {
        const player = client.riffy.players.get(req.params.guildId);
        if (!player) return res.status(404).json({ error: "No active player" });
        player.stop();
        emitGuildState(req.params.guildId);
        res.json({ ok: true });
    });

    // Pause / Resume toggle
    app.post("/api/guilds/:guildId/pause", requireAuth, (req, res) => {
        const player = client.riffy.players.get(req.params.guildId);
        if (!player) return res.status(404).json({ error: "No active player" });
        const shouldPause = typeof req.body.paused === "boolean" ? req.body.paused : !player.paused;
        player.pause(shouldPause);
        emitGuildState(req.params.guildId);
        res.json({ ok: true, paused: player.paused });
    });

    // Set volume (0–100)
    app.post("/api/guilds/:guildId/volume", requireAuth, (req, res) => {
        const player = client.riffy.players.get(req.params.guildId);
        if (!player) return res.status(404).json({ error: "No active player" });
        const vol = Math.max(0, Math.min(100, Number(req.body.volume) || 100));
        player.setVolume(vol);
        emitGuildState(req.params.guildId);
        res.json({ ok: true, volume: player.volume });
    });

    // Loop mode ("none" | "track" | "queue")
    app.post("/api/guilds/:guildId/loop", requireAuth, (req, res) => {
        const player = client.riffy.players.get(req.params.guildId);
        if (!player) return res.status(404).json({ error: "No active player" });
        const mode = ["none", "track", "queue"].includes(req.body.mode) ? req.body.mode : "none";
        player.setLoop(mode);
        emitGuildState(req.params.guildId);
        res.json({ ok: true, loop: player.loop });
    });

    // Clear queue
    app.post("/api/guilds/:guildId/clear", requireAuth, (req, res) => {
        const player = client.riffy.players.get(req.params.guildId);
        if (!player) return res.status(404).json({ error: "No active player" });
        player.queue.clear();
        emitGuildState(req.params.guildId);
        res.json({ ok: true });
    });

    // Stop & disconnect
    app.post("/api/guilds/:guildId/stop", requireAuth, (req, res) => {
        const player = client.riffy.players.get(req.params.guildId);
        if (!player) return res.status(404).json({ error: "No active player" });
        player.stop();
        player.destroy();
        emitGuildState(req.params.guildId);
        res.json({ ok: true });
    });

    // ---------- Socket.io Subscriptions ----------
    io.on("connection", (socket) => {
        socket.on("subscribe", (guildId) => {
            if (!guildId) return;
            socket.join(`guild:${guildId}`);
            const player = client.riffy.players.get(guildId);
            socket.emit("playerUpdate", formatPlayerState(player));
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

    const port = Number(process.env.DASHBOARD_PORT) || 3001;
    server.listen(port, () => {
        console.log(`[Dashboard API] Listening on http://localhost:${port}`);
    });
}

module.exports = { startDashboardApi };