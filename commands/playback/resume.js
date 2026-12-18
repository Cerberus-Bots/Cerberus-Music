const { clock } = require('../../util/musicCard');
/*
╔════════════════════════════════════════════════════════════════════════╗
║  ## Created by LowTideCoder!                                           ║
╚════════════════════════════════════════════════════════════════════════╝
*/

// /resume — unpauses the current track.

const { EmbedBuilder, MessageFlags, PermissionFlagsBits } = require('discord.js');
const config = require('../../config.js');

async function resume(client, interaction) {
  try {
    const player = client.riffy.players.get(interaction.guildId);

    if (!player?.current) {
      return await interaction.reply({
        embeds: [new EmbedBuilder().setColor('#ff0000').setDescription('❌ No active player found.')],
        flags: MessageFlags.Ephemeral,
      });
    }

    player.pause(false);

    const embed = new EmbedBuilder()
      .setColor(config.embedColor)
      .setAuthor({ name: '▶️ Playback Resumed', iconURL: client.user.displayAvatarURL() })
      .setTitle(String(player.current.info.title || 'Untitled').slice(0, 250))
      .setDescription(String(player.current.info.author || 'Unknown artist').slice(0, 300))
      .addFields(
        {
          name: 'Position',
          value: player.current.info.isStream
            ? 'LIVE'
            : clock(player.position) + ' / ' + clock(player.current.info.length),
          inline: true,
        },
        { name: 'Up next', value: String(player.queue?.length || 0), inline: true },
      )
      .setFooter({
        text: `Action by ${interaction.user.username}`,
        iconURL: interaction.user.displayAvatarURL(),
      })
      .setTimestamp();

    const image = player.current.info.thumbnail;
    if (typeof image === 'string' && /^https?:\/\//.test(image)) embed.setThumbnail(image);

    await interaction.reply({ embeds: [embed] });
  } catch (error) {
    console.error('[Resume Command Error]:', error);
    await interaction.reply({ content: '❌ An error occurred.', flags: MessageFlags.Ephemeral });
  }
}

module.exports = {
  name: 'resume',
  description: 'Resume the current song',
  permissions: PermissionFlagsBits.SendMessages,
  options: [],
  run: resume,
};
