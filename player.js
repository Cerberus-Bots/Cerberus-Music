/*
╔════════════════════════════════════════════════════════════════════════╗
║                                                                        ║
║  ## Created by LowTideCoder!                                           ║
║                                                                        ║
╚════════════════════════════════════════════════════════════════════════╝
*/

// ==========================================
// 📦 IMPORTS
// ==========================================
const { Riffy } = require("riffy");
const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, AttachmentBuilder } = require("discord.js");
const fs = require("fs");
const path = require("path");
const config = require("./config.js");

// ==========================================
// 🎵 PLAYER INITIALIZER
// ==========================================
// Called once from bot.js. Creates client.riffy (the Lavalink manager) and
// wires up all player/track/node events.
function initializePlayer(client) {

    // Maps guildId -> messageId of the current "Now Playing" message.
    // Used to disable the control buttons when a track ends.
    const currentTrackMessages = new Map();

    // Convert the config node shape into what Riffy expects
    const nodes = config.nodes.map(node => ({
        name: node.name,
        host: node.host,
        port: node.port,
        password: node.password,
        secure: node.secure,
        reconnectTimeout: 5000,
        reconnectTries: Infinity
    }));

    // Create the Riffy manager and attach it as client.riffy
    client.riffy = new Riffy(client, nodes, {
        // Forward raw gateway packets (voice state/server updates) to Riffy
        send: (payload) => {
            const guild = client.guilds.cache.get(payload.d.guild_id);
            if (guild) guild.shard.send(payload);
        },
        defaultSearchPlatform: "ytsearch", // search source when the user didn't give a URL
        restVersion: "v4"                  // Lavalink REST API version
    });

    // ==========================================
    // 🟢 NODE EVENTS
    // ==========================================
    client.riffy.on("nodeConnect", node =>
        console.log(`[Lavalink] Node "${node.name}" connected.`)
    );

    client.riffy.on("nodeError", (node, error) => {
        // Riffy sometimes emits non-fatal "segment" notices as errors — ignore them
        if (error && error.message && (
            error.message.includes("SegmentsLoaded") ||
            error.message.includes("SegmentSkipped")
        )) return;

        const nodeName = node && node.name ? node.name : "Unknown";
        console.error(`[Lavalink Error] Node "${nodeName}": ${error.message}`);
    });

    client.riffy.on("trackError", (player, track, payload) => {
    console.error(`[Track Error] ${track?.info?.title} — ${payload?.exception?.message || payload?.exception?.cause || 'unknown'}`);
    console.log(`[Player State] connected: ${player.connected}, playing: ${player.playing}, node: ${player.node?.name}, current: ${player.current?.info.title}`);
});

    // ==========================================
    // 🎵 TRACK START — build & send "Now Playing" card
    // ==========================================
    client.riffy.on("trackStart", async (player, track) => {
        const channel = client.channels.cache.get(player.textChannel);
        if (!channel) return;

        try {
            // ---------- Clean title/author for the card ----------
            // Strip common YouTube decorations so the card looks tidy
            const cleanTitle = track.info.title
                .replace(/\(Official (Video|Audio|Music Video|Lyric Video)\)/gi, "")
                .replace(/\[Official (Video|Audio|Music Video|Lyric Video)\]/gi, "")
                .replace(/\(Lyrics\)/gi, "")
                .replace(/\(Visualizer\)/gi, "")
                .trim();

            // YouTube auto-generated channels end with "- Topic"
            const cleanAuthor = track.info.author.replace(/- Topic$/gi, "").trim();

            // Truncate long titles so the card stays readable
            const displayTitle = cleanTitle.length > 25
                ? cleanTitle.substring(0, 25) + "..."
                : cleanTitle;

            // ---------- Render the music card ----------
            // musicard is an ESM-only module → dynamic import is required from CJS
            const musicardModule = await import("musicard");
            const CardFunction = musicardModule.Calm || musicardModule.Drift || musicardModule.Haze;
            if (!CardFunction) throw new Error(`Could not find a Card function.`);

            // Download album art as a Buffer (safely resolve Promise thumbnails)
            let albumArtBuffer = null;
            const rawThumb = await Promise.resolve(track.info.thumbnail).catch(() => null);
            if (typeof rawThumb === "string" && rawThumb.startsWith("http")) {
                try {
                    const response = await fetch(rawThumb);
                    albumArtBuffer = Buffer.from(await response.arrayBuffer());
                } catch (e) {
                    console.error("Failed to download album art:", e);
                }
            }

            // Pick a random fallback background from /backgrounds
            const bgFolder = path.join(__dirname, 'backgrounds');
            let backgroundPath = null;
            if (fs.existsSync(bgFolder)) {
                const files = fs.readdirSync(bgFolder).filter(file =>
                    file.endsWith('.png') || file.endsWith('.jpg') || file.endsWith('.jpeg')
                );
                if (files.length > 0) {
                    const randomBg = files[Math.floor(Math.random() * files.length)];
                    backgroundPath = path.join(bgFolder, randomBg);
                }
            }

            // Progress bar 0–100 (streams always show 100%)
            const progressPercentage = track.info.isStream
                ? 100
                : Math.min((player.position / track.info.length) * 100, 100);

            // Render the card → PNG buffer
            const buffer = await CardFunction({
                trackName: displayTitle,
                artistName: cleanAuthor,
                albumArt: albumArtBuffer || backgroundPath || '',
                progressBar: progressPercentage,
                timeAdjust: {
                    timeStart: "0:00",
                    timeEnd: track.info.isStream
                        ? "LIVE"
                        : new Date(track.info.length).toISOString().substr(14, 5)
                }
            });

            const attachment = new AttachmentBuilder(buffer, { name: `musicard.png` });

            // ---------- Build & send the message ----------
            const embed = new EmbedBuilder()
                .setAuthor({ name: 'Now Playing', iconURL: config.MusicIcon })
                .setDescription('**Controls:**\n🔁 `Loop` • ❌ `Disable` • ⏭️ `Skip` • 📜 `Queue` • 🗑️ `Clear`\n⏹️ `Stop` • ⏸️ `Pause` • ▶️ `Resume` • 🔊 `Vol +` • 🔉 `Vol -`\n\n**Other Commands:**\n`/autoplay` • `/247` • `/filter` • `/grab` • `/replay` • `/seek` • `/loop` • `/np`')
                .setImage('attachment://musicard.png')
                .setColor(config.embedColor)
                .setFooter({ text: `Requested by ${track.info.requester ? `<@${track.info.requester}>` : "Unknown"}` });

            const message = await channel.send({
                embeds: [embed],
                files: [attachment],
                components: [createActionRow1(false), createActionRow2(false)]
            });

            // Remember this message so we can disable buttons on trackEnd
            currentTrackMessages.set(player.guildId, message.id);

            // ==========================================
            // 🔘 BUTTON COLLECTOR
            // ==========================================
            const collector = message.createMessageComponentCollector({
                filter: i => [
                    'loopToggle', 'skipTrack', 'disableLoop', 'showQueue', 'clearQueue',
                    'stopTrack', 'pauseTrack', 'resumeTrack', 'volumeUp', 'volumeDown'
                ].includes(i.customId)
            });

            collector.on('collect', async i => {
                await i.deferUpdate(); // stop the "interaction failed" timer

                // Users must be in the same voice channel as the bot
                if (!i.member.voice.channel || i.member.voice.channel.id !== player.voiceChannel) {
                    const vcEmbed = new EmbedBuilder()
                        .setColor(config.embedColor)
                        .setDescription('🔒 **You need to be in the same voice channel to use controls!**');
                    return sendTempMessage(channel, vcEmbed);
                }

                switch (i.customId) {
                    case 'loopToggle': await toggleLoop(player, channel); break;
                    case 'disableLoop': await disableLoop(player, channel); break;
                    case 'skipTrack': player.stop(); break;
                    case 'stopTrack': player.stop(); player.destroy(); break;
                    case 'pauseTrack': player.pause(true); break;
                    case 'resumeTrack': player.pause(false); break;
                    case 'volumeUp': player.setVolume(Math.min(player.volume + 10, 100)); break;
                    case 'volumeDown': player.setVolume(Math.max(player.volume - 10, 100)); break;
                    case 'clearQueue':
                        player.queue.clear();
                        sendTempMessage(channel, new EmbedBuilder()
                            .setColor(config.embedColor)
                            .setTitle("🗑️ **Queue has been cleared!**"));
                        break;
                    case 'showQueue':
                        // Show current track + first 10 queued tracks
                        const qMsg = player.queue.length > 0
                            ? `🎵 **Now Playing:**\n[${player.current.info.title}](${player.current.info.uri})\n\n📜 **Queue:**\n${player.queue.slice(0, 10).map((t, idx) => `${idx + 1}. [${t.info.title}](${t.info.uri})`).join('\n')}${player.queue.length > 10 ? '\n*...and more*' : ''}`
                            : "The queue is empty.";
                        sendTempMessage(channel, new EmbedBuilder()
                            .setColor(config.embedColor)
                            .setTitle("📜 **Current Queue**")
                            .setDescription(qMsg));
                        break;
                }
            });

        } catch (err) {
            console.error("[Player Error] Failed to build music card:", err);
        }
    });

    // ==========================================
    // 🗂️ SECOND trackStart LISTENER — history init
    // ==========================================
    // Kept separate from the card-builder above. Any command that reads
    // player.history (e.g. /replay) needs this array to exist even before
    // the first track ends.
    client.riffy.on("trackStart", async (player, track) => {
        if (!player.history) player.history = [];
    });

    // ==========================================
    // 🛑 TRACK END — save to history + disable buttons
    // ==========================================
    client.riffy.on("trackEnd", async (player, track) => {
        if (!player.history) player.history = [];
        if (track) {
            player.history.push(track);
            if (player.history.length > 50) player.history.shift(); // keep last 50
        }
        await disableControls(client, player);
    });

    // ==========================================
    // 🔌 PLAYER DISCONNECT
    // ==========================================
    client.riffy.on("playerDisconnect", async (player) => disableControls(client, player));

    // ==========================================
    // 📭 QUEUE END — decide what to do next
    // ==========================================
    client.riffy.on("queueEnd", async (player) => {
        await disableControls(client, player);

        // 24/7 mode → stay connected, do nothing
        if (player.is247) return;

        if (player.autoplayEnabled) {
            // Autoplay: ask Riffy to queue related tracks
            player.autoplay(player).catch(err => {
                if (!err.message.includes("Queue is empty")) console.error("[Autoplay Error]:", err.message);
            });
        } else {
            // Neither mode on → disconnect and notify
            player.destroy();
            const channel = client.channels.cache.get(player.textChannel);
            if (channel) {
                channel.send({ embeds: [new EmbedBuilder()
                    .setColor(config.embedColor)
                    .setDescription('**Queue ended! Disconnecting Bot!**')] });
            }
        }
    });

    // ==========================================
    // 🛠️ HELPER — disable the Now Playing buttons
    // ==========================================
    async function disableControls(client, player) {
        const msgId = currentTrackMessages.get(player.guildId);
        if (!msgId) return;

        const channel = client.channels.cache.get(player.textChannel);
        if (channel) {
            const message = await channel.messages.fetch(msgId).catch(() => null);
            if (message) {
                await message.edit({
                    components: [createActionRow1(true), createActionRow2(true)]
                }).catch(() => null);
            }
        }
        currentTrackMessages.delete(player.guildId);
    }
}

// ==========================================
// 🧰 UTILITIES (module-scope helpers)
// ==========================================

// Send an embed that auto-deletes after config.embedTimeout seconds
function sendTempMessage(channel, embed) {
    channel.send({ embeds: [embed] }).then(msg => {
        setTimeout(() => msg.delete().catch(() => {}), config.embedTimeout * 1000);
    });
}

// Toggle between track-loop and queue-loop
async function toggleLoop(player, channel) {
    player.setLoop(player.loop === "track" ? "queue" : "track");
    const msg = new EmbedBuilder()
        .setColor(config.embedColor)
        .setTitle(`🔁 **${player.loop === "queue" ? "Queue" : "Track"} loop activated!**`);
    sendTempMessage(channel, msg);
}

// Turn looping off
async function disableLoop(player, channel) {
    player.setLoop("none");
    const msg = new EmbedBuilder()
        .setColor(config.embedColor)
        .setTitle("❌ **Loop disabled!**");
    sendTempMessage(channel, msg);
}

// Row 1: Loop | Disable Loop | Skip | Queue | Clear
function createActionRow1(disabled) {
    return new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId("loopToggle").setEmoji('🔁').setStyle(ButtonStyle.Secondary).setDisabled(disabled),
        new ButtonBuilder().setCustomId("disableLoop").setEmoji('❌').setStyle(ButtonStyle.Secondary).setDisabled(disabled),
        new ButtonBuilder().setCustomId("skipTrack").setEmoji('⏭️').setStyle(ButtonStyle.Secondary).setDisabled(disabled),
        new ButtonBuilder().setCustomId("showQueue").setEmoji('📜').setStyle(ButtonStyle.Secondary).setDisabled(disabled),
        new ButtonBuilder().setCustomId("clearQueue").setEmoji('🗑️').setStyle(ButtonStyle.Secondary).setDisabled(disabled)
    );
}

// Row 2: Stop | Pause | Resume | Vol + | Vol -
function createActionRow2(disabled) {
    return new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId("stopTrack").setEmoji('⏹️').setStyle(ButtonStyle.Danger).setDisabled(disabled),
        new ButtonBuilder().setCustomId("pauseTrack").setEmoji('⏸️').setStyle(ButtonStyle.Secondary).setDisabled(disabled),
        new ButtonBuilder().setCustomId("resumeTrack").setEmoji('▶️').setStyle(ButtonStyle.Secondary).setDisabled(disabled),
        new ButtonBuilder().setCustomId("volumeUp").setEmoji('🔊').setStyle(ButtonStyle.Secondary).setDisabled(disabled),
        new ButtonBuilder().setCustomId("volumeDown").setEmoji('🔉').setStyle(ButtonStyle.Secondary).setDisabled(disabled)
    );
}

module.exports = { initializePlayer };