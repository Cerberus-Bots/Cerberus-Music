/*
╔════════════════════════════════════════════════════════════════════════╗
║  ## Created by LowTideCoder!                                           ║
╚════════════════════════════════════════════════════════════════════════╝
*/

// /play <name> — resolves a search query or URL via Lavalink and queues it.

const {
  EmbedBuilder,
  MessageFlags,
  ApplicationCommandOptionType,
  PermissionFlagsBits,
} = require('discord.js');
const config = require('../../config.js');

const queueNames = [];
const requesters = new Map();

// Format milliseconds as M:SS or H:MM:SS
function formatDuration(ms) {
  const seconds = Math.floor((ms / 1000) % 60);
  const minutes = Math.floor((ms / (1000 * 60)) % 60);
  const hours = Math.floor((ms / (1000 * 60 * 60)) % 24);

  const formattedSeconds = seconds < 10 ? `0${seconds}` : seconds;
  if (hours > 0) {
    const formattedMinutes = minutes < 10 ? `0${minutes}` : minutes;
    return `${hours}:${formattedMinutes}:${formattedSeconds}`;
  }
  return `${minutes}:${formattedSeconds}`;
}

// Wait until the player's voice handshake with Lavalink is complete.
// Resolves true if connected, false on timeout (after `timeoutMs`).
function waitForConnected(player, timeoutMs = 5000) {
  if (player.connected) return Promise.resolve(true);
  return new Promise((resolve) => {
    const started = Date.now();
    const check = () => {
      if (player.connected) return resolve(true);
      if (Date.now() - started >= timeoutMs) {
        console.warn(`[play] player.connected still false after ${timeoutMs}ms — trying play() anyway`);
        return resolve(false);
      }
      setTimeout(check, 100);
    };
    check();
  });
}

async function play(client, interaction) {
  try {
    // ---------- 1. Voice channel check ----------
    if (!interaction.member.voice.channelId) {
      const vcErrorEmbed = new EmbedBuilder()
        .setColor('#ff0000')
        .setAuthor({ name: 'Voice Channel Required', iconURL: client.user.displayAvatarURL() })
        .setDescription(
          '❌ You need to be in a voice channel to use this command.\n\n**Please join a voice channel and try again.**',
        )
        .setFooter({
          text: `Requested by ${interaction.user.username}`,
          iconURL: interaction.user.displayAvatarURL(),
        });

      return await interaction.reply({
        embeds: [vcErrorEmbed],
        flags: MessageFlags.Ephemeral,
      });
    }

    // ---------- 2. Lavalink node check ----------
    if (!client.riffy.nodes || client.riffy.nodes.size === 0) {
      const nodeErrorEmbed = new EmbedBuilder()
        .setColor('#ff0000')
        .setAuthor({ name: 'Node Offline', iconURL: client.user.displayAvatarURL() })
        .setDescription(
          '❌ No music nodes are currently available.\n\n**Please try again in a few seconds.**',
        )
        .setFooter({
          text: `Requested by ${interaction.user.username}`,
          iconURL: interaction.user.displayAvatarURL(),
        });

      return await interaction.reply({
        embeds: [nodeErrorEmbed],
        flags: MessageFlags.Ephemeral,
      });
    }

    // ---------- 3. Resolve the query ----------
    await interaction.deferReply();

    const query = interaction.options.getString('name').trim();
    const source = interaction.options.getString('source');
    if (source && /^https?:\/\//i.test(query)) {
      return interaction.editReply({ content: 'Send a link without choosing a source, or search by artist and song title.' });
    }
    const player = client.riffy.createConnection({
      guildId: interaction.guildId,
      voiceChannel: interaction.member.voice.channelId,
      textChannel: interaction.channelId,
      deaf: true,
    });

    // Kick off resolve while the voice handshake is in progress
    const resolve = await client.riffy.resolve({ query, source: source || undefined, requester: interaction.user.id });

    if (!resolve || typeof resolve !== 'object' || !Array.isArray(resolve.tracks)) {
      throw new TypeError('Invalid response from Lavalink');
    }

    const { loadType, tracks, playlistInfo } = resolve;
    // Riffy may try another service when a search returns no matches.
    if (source === 'scsearch' && !tracks[0]?.info?.sourceName?.toLowerCase().includes('soundcloud')) {
      return interaction.editReply({ content: 'No SoundCloud match on this node. Try a direct SoundCloud track link or check that SoundCloud search is enabled.' });
    }
    let responseEmbed;

    // ---------- 4. Handle each load type ----------
    if (loadType === 'playlist') {
      for (const track of tracks) {
        track.info.requester = interaction.user.id;
        player.queue.add(track);
        queueNames.push(`[${track.info.title} - ${track.info.author}](${track.info.uri})`);
        requesters.set(track.info.uri, interaction.user.id);
      }

      if (!player.playing && !player.paused && player.queue.length > 0) {
        await waitForConnected(player);
        player.play().catch((err) => console.error('[player.play() ERROR]:', err));
      }

      responseEmbed = new EmbedBuilder()
        .setColor(config.embedColor)
        .setAuthor({ name: 'Playlist Added to Queue', iconURL: interaction.user.displayAvatarURL() })
        .setTitle(playlistInfo?.name || 'Unknown Playlist')
        .setDescription(`Added **${tracks.length}** tracks to the queue.`)
        .setFooter({
          text: `Requested by ${interaction.user.username}`,
          iconURL: interaction.user.displayAvatarURL(),
        });

      const rawThumb = await Promise.resolve(tracks[0]?.info.thumbnail).catch(() => null);
      if (typeof rawThumb === 'string' && rawThumb.startsWith('http')) {
        responseEmbed.setThumbnail(rawThumb);
      }
    } else if (loadType === 'search' || loadType === 'track') {
      const track = tracks.shift();
      track.info.requester = interaction.user.id;

      player.queue.add(track);
      queueNames.push(`[${track.info.title} - ${track.info.author}](${track.info.uri})`);
      requesters.set(track.info.uri, interaction.user.id);

      if (!player.playing && !player.paused) {
        await waitForConnected(player);
        player.play().catch((err) => console.error('[player.play() ERROR]:', err));

        setTimeout(() => {
          console.log(
            `[Player State] connected: ${player.connected}, playing: ${player.playing}, paused: ${player.paused}, current: ${player.current?.info.title}`,
          );
        }, 2000);
      }

      responseEmbed = new EmbedBuilder()
        .setColor(config.embedColor)
        .setAuthor({ name: 'Added to Queue', iconURL: interaction.user.displayAvatarURL() })
        .setTitle(track.info.title)
        .setURL(track.info.uri)
        .setDescription(
          `By **${track.info.author}**\n⏱️ Duration: \`${formatDuration(track.info.length)}\``,
        )
        .setFooter({
          text: `Requested by ${interaction.user.username}`,
          iconURL: interaction.user.displayAvatarURL(),
        });

      const rawThumb = await Promise.resolve(track.info.thumbnail).catch(() => null);
      if (typeof rawThumb === 'string' && rawThumb.startsWith('http')) {
        responseEmbed.setThumbnail(rawThumb);
      }
    } else if (loadType === 'error') {
      const reason =
        resolve.exception?.cause ||
        resolve.exception?.message ||
        'The source may not be enabled on the node.';
      return await interaction.editReply({
        embeds: [
          new EmbedBuilder()
            .setColor('#ff0000')
            .setDescription(`❌ This Lavalink node couldn't resolve that link.\n\`${reason}\``),
        ],
      });
    } else {
      return await interaction.editReply({
        embeds: [new EmbedBuilder().setColor('#ff0000').setDescription('❌ No results found.')],
      });
    }

    await interaction.editReply({ embeds: [responseEmbed] });
  } catch (error) {
    if (error.code === 10062) return;

    console.error('[Play Command Error]:', error);
    const errorEmbed = new EmbedBuilder()
      .setColor('#ff0000')
      .setDescription('❌ An error occurred while processing your request.');

    if (interaction.deferred || interaction.replied) {
      await interaction.editReply({ embeds: [errorEmbed] }).catch(() => {});
    } else {
      await interaction.reply({ embeds: [errorEmbed], flags: MessageFlags.Ephemeral }).catch(() => {});
    }
  }
}

module.exports = {
  name: 'play',
  description: 'Play a song from a name or link',
  permissions: PermissionFlagsBits.SendMessages,
  options: [
    {
      name: 'name',
      description: 'Enter song name / link or playlist',
      type: ApplicationCommandOptionType.String,
      required: true,
    },
    {
      name: 'source',
      description: 'Search by song name on a specific service. Leave blank for links.',
      type: ApplicationCommandOptionType.String,
      required: false,
      choices: [
        { name: 'SoundCloud', value: 'scsearch' },
        { name: 'YouTube', value: 'ytsearch' },
      ],
    },
  ],
  run: play,
  queueNames: queueNames,
  requesters: requesters,
};
