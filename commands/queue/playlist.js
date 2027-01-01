/*
╔════════════════════════════════════════════════════════════════════════╗
║  ## Created by LowTideCoder!                                           ║
╚════════════════════════════════════════════════════════════════════════╝
*/

// /playlist <subcommand> — save track URLs per Discord user.
const {
  EmbedBuilder,
  ApplicationCommandOptionType,
  MessageFlags,
  PermissionFlagsBits,
  escapeMarkdown,
} = require('discord.js');
const config = require('../../config.js');
const { getPlaylistStore } = require('../../util/playlistStore');
const { resolveMusic, createResolvedPlayer } = require('../../util/musicSearch');
const { classifyLink } = require('../../util/musicSources');

module.exports = {
  name: 'playlist',
  description: 'Manage your custom playlists',
  permissions: PermissionFlagsBits.SendMessages,
  options: [
    {
      name: 'save',
      description: 'Save the current queue to a playlist',
      type: ApplicationCommandOptionType.Subcommand,
      options: [
        {
          name: 'name',
          description: 'Name of the playlist',
          type: ApplicationCommandOptionType.String,
          required: true,
        },
      ],
    },
    {
      name: 'load',
      description: 'Load a saved playlist into the queue',
      type: ApplicationCommandOptionType.Subcommand,
      options: [
        {
          name: 'name',
          description: 'Name of the playlist',
          type: ApplicationCommandOptionType.String,
          required: true,
        },
      ],
    },
    {
      name: 'list',
      description: 'View your saved playlists',
      type: ApplicationCommandOptionType.Subcommand,
    },
    {
      name: 'delete',
      description: 'Delete a saved playlist',
      type: ApplicationCommandOptionType.Subcommand,
      options: [
        {
          name: 'name',
          description: 'Name of the playlist to delete',
          type: ApplicationCommandOptionType.String,
          required: true,
        },
      ],
    },
  ],

  run: async (client, interaction) => {
    try {
      await interaction.deferReply({ flags: MessageFlags.Ephemeral });
      const subcommand = interaction.options.getSubcommand();
      const userId = interaction.user.id;
      const store = getPlaylistStore();
      const message = (content) => interaction.editReply({
        content, allowedMentions: { parse: [] },
      });
      const embed = (text, title) => {
        const value = new EmbedBuilder().setColor(config.embedColor).setDescription(text);
        if (title) value.setTitle(title);
        return interaction.editReply({ embeds: [value], allowedMentions: { parse: [] } });
      };

      if (subcommand === 'list') {
        const rows = await store.list(userId);
        let list = '';
        let shown = 0;
        for (const { name, count } of rows) {
          const line = `• **${escapeMarkdown(name.slice(0, 191))}** (${count} tracks)\n`;
          if (list.length + line.length > 3700) break;
          list += line;
          shown++;
        }
        if (shown < rows.length) list += `…plus ${rows.length - shown} more.`;
        return await embed(list || 'You have no saved playlists.', 'Your Playlists');
      }

      const name = interaction.options.getString('name', true).toLowerCase();
      if (!name.trim() || [...name].length > 191)
        return await message('❌ Use a playlist name between 1 and 191 characters.');
      const label = escapeMarkdown(name);
      const missing = () => message(`❌ You don't have a playlist named **${label}**.`);

      if (subcommand === 'delete') {
        if (!await store.remove(userId, name)) return await missing();
        return await embed(`✅ Deleted playlist **${label}**.`);
      }

      if (subcommand === 'save') {
        const player = client.riffy.players.get(interaction.guildId);
        const tracks = player
          ? [player.current, ...player.queue].map((track) => track?.info?.uri)
            .filter((uri) => classifyLink(uri))
          : [];
        if (!tracks.length) return await message('❌ There are no playable tracks in the queue to save.');
        await store.put(userId, name, tracks);
        return await embed(`✅ Saved **${tracks.length}** tracks to playlist **${label}**.`);
      }

      if (subcommand === 'load') {
        const voice = interaction.member?.voice?.channelId;
        if (!voice) return await message('❌ You need to be in a voice channel.');
        // Revalidate the voice session after every asynchronous lookup. Do
        // not create a connection or mutate a shared queue until all playable
        // tracks have been resolved and the caller's original channel is valid.
        const voiceError = () => {
          if (interaction.member?.voice?.channelId !== voice)
            return '❌ Your voice channel changed while loading. Run /playlist load again.';
          const current = client.riffy.players.get(interaction.guildId);
          if (current?.voiceChannel && current.voiceChannel !== voice)
            return '❌ Join the same voice channel as Cerberus.';
          return null;
        };
        let error = voiceError();
        if (error) return await message(error);
        const tracks = await store.get(userId, name);
        error = voiceError();
        if (error) return await message(error);
        if (!tracks) return await missing();

        const resolved = [];
        let resolvedNode = client.riffy.players.get(interaction.guildId)?.node;
        for (const url of tracks) {
          if (!classifyLink(url)) continue;
          const result = await resolveMusic(client.riffy, url, userId, null, { preferredNode: resolvedNode });
          error = voiceError();
          if (error) return await message(error);
          const track = result?.tracks?.[0];
          if (track?.info && result.node) {
            resolvedNode ||= result.node;
            resolved.push(track);
          }
        }
        if (!resolved.length) return await message('❌ No playable tracks could be loaded from this playlist.');

        const player = createResolvedPlayer(client.riffy, resolvedNode, {
          guildId: interaction.guildId,
          voiceChannel: voice,
          textChannel: interaction.channelId,
          deaf: true,
        });
        if (!player) return await message('❌ This music node or voice session changed. Run /playlist load again.');
        for (const track of resolved) {
          track.info.requester = userId;
          player.queue.add(track);
        }
        if (!player.playing && !player.paused && player.queue.length > 0) await player.play();
        return await embed(`✅ Loaded **${resolved.length}** tracks from playlist **${label}**.`);
      }
    } catch (error) {
      // Connector errors may include parameters; log only their machine-readable code.
      console.error('[Playlist Command Error]', /^[A-Z0-9_]+$/.test(error.code || '') ? error.code : 'UNKNOWN');
      const content = '❌ Could not complete the playlist command. Try again or check the bot console.';
      if (interaction.deferred) await interaction.editReply({ content }).catch(() => {});
      else await interaction.reply({ content, flags: MessageFlags.Ephemeral }).catch(() => {});
    }
  },
};
