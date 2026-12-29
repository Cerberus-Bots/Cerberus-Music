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

// Riffy already waits for the voice handshake. Share one start per player so
// simultaneous /play requests don't consume multiple tracks before it connects.
const pendingStarts = new WeakMap();
async function startIfIdle(player) {
  const pending = pendingStarts.get(player);
  if (pending) return pending;
  if (player.playing || player.paused || !player.queue.length) return;
  const start = Promise.resolve().then(() => player.play());
  pendingStarts.set(player, start);
  try {
    await start;
  } finally {
    pendingStarts.delete(player);
  }
}

async function play(client, interaction) {
  try {
    // ---------- 1. Voice channel check ----------
    const voice = interaction.member?.voice?.channelId;
    if (!voice) {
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

    const existing = client.riffy.players.get(interaction.guildId);
    if (existing?.voiceChannel && existing.voiceChannel !== voice) {
      return await interaction.reply({
        content: '❌ Join the same voice channel as Cerberus.',
        flags: MessageFlags.Ephemeral,
      });
    }

    // ---------- 2. Lavalink node check ----------
    if (!client.riffy.leastUsedNodes.length) {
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
    const resolve = await resolveMusic(client.riffy, query, interaction.user.id, source, { preferredNode: existing?.node });

    if (!resolve || typeof resolve !== 'object' || !Array.isArray(resolve.tracks)) {
      throw new TypeError('Invalid response from Lavalink');
    }

    const { loadType, tracks, playlistInfo } = resolve;
    if (!tracks.length) {
      return interaction.editReply({ content: resolve.searchError || 'No playable match found. Try another source or a direct SoundCloud link.' });
    }
    // The search can take several seconds. Recheck the current member and
    // player before changing a shared guild queue.
    if (interaction.member?.voice?.channelId !== voice) {
      return interaction.editReply({ content: '❌ Your voice channel changed while searching. Run /play again.' });
    }
    const current = client.riffy.players.get(interaction.guildId);
    if (current?.voiceChannel && current.voiceChannel !== voice) {
      return interaction.editReply({ content: '❌ Join the same voice channel as Cerberus.' });
    }

    const player = createResolvedPlayer(client.riffy, resolve.node, {
      guildId: interaction.guildId,
      voiceChannel: voice,
      textChannel: interaction.channelId,
      deaf: true,
    });

    if (!player) return interaction.editReply({ content: '❌ This music node or voice session changed. Please try /play again.' });

    let responseEmbed;
    const added = [];
    function add(track) {
      track.info.requester = interaction.user.id;
      player.queue.add(track);
      added.push(track);
    }

    // ---------- 4. Handle each load type ----------
    if (loadType === 'playlist') {
      for (const track of tracks) add(track);

      responseEmbed = new EmbedBuilder()
        .setColor(config.embedColor)
        .setAuthor({ name: 'Playlist Added to Queue', iconURL: interaction.user.displayAvatarURL() })
        .setTitle(playlistInfo?.name || 'Unknown Playlist')
        .setDescription(`Added **${tracks.length}** tracks to the queue.`)
        .setFooter({
          text: `Requested by ${interaction.user.username}`,
          iconURL: interaction.user.displayAvatarURL(),
        });
    } else if (loadType === 'search' || loadType === 'track') {
      const track = tracks[0];
      add(track);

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

    try {
      await startIfIdle(player);
    } catch (error) {
      console.error('[Playback start failed]', error);
      for (const track of added) {
        const index = player.queue.indexOf(track);
        if (index !== -1) player.queue.remove(index);
      }
      return await interaction.editReply({
        content: '❌ Could not start playback. Check the voice connection and try /play again.',
      });
    }
    for (const { info } of added) {
      queueNames.push(`[${info.title} - ${info.author}](${info.uri})`);
      requesters.set(info.uri, interaction.user.id);
    }
    const rawThumb = await Promise.resolve(added[0]?.info.thumbnail).catch(() => null);
    if (typeof rawThumb === 'string' && rawThumb.startsWith('http')) responseEmbed.setThumbnail(rawThumb);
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

const { resolveMusic, sourceOption, createResolvedPlayer } = require('../../util/musicSearch');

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
    sourceOption,
  ],
  run: play,
  queueNames: queueNames,
  requesters: requesters,
};
