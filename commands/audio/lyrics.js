const { themeReplies } = require('../../util/commandStyle');
/*
╔════════════════════════════════════════════════════════════════════════╗
║  ## Created by LowTideCoder!                                           ║
╚════════════════════════════════════════════════════════════════════════╝
*/

// /lyrics [search] — fetches lyrics from weeb-api (Genius proxy) and shows
// them paginated with Previous/Next buttons. Auto-uses the current track if
// no search query was given.

const {
  ApplicationCommandOptionType,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ComponentType,
  MessageFlags,
  PermissionFlagsBits,
} = require('discord.js');
const config = require('../../config.js');

async function lyrics(client, interaction) {
  try {
    await interaction.deferReply();

    const player = client.riffy.players.get(interaction.guildId);
    const value = interaction.options.getString('search');

    // Need at least one of: active player, or explicit search query
    if (!player && !value) {
      return await interaction.editReply({
        embeds: [
          new EmbedBuilder()
            .setColor('#ff0000')
            .setDescription('❌ No active player found, and no search query provided.'),
        ],
      });
    }

    // ---------- Build the search query ----------
    let searchQuery = value;

    if (!searchQuery && player && player.current) {
      // Clean "Official Video" style noise off the title
      const currentSong = player.current.info;
      const titles = currentSong.title.replace(/\(Official (Video|Audio|Music Video)\)/gi, '').trim();
      const authors = currentSong.author.replace(/- Topic$/gi, '').trim();
      searchQuery = `${titles} ${authors}`;
    }

    // ---------- Fetch lyrics from weeb-api ----------
    let lyricSong = null;
    let lyricUrl = null;
    let lyricThumbnail = null;
    let lyricAuthor = null;
    let lyricTitle = null;

    try {
      const res = await fetch(
        `https://weeb-api.vercel.app/genius?query=${encodeURIComponent(searchQuery)}`,
      );
      const data = await res.json();

      if (data && data.length > 0) {
        lyricUrl = data[0].url;
        lyricThumbnail = data[0].image;
        lyricAuthor = data[0].artist;
        lyricTitle = data[0].title;

        const lyricsRes = await fetch(`https://weeb-api.vercel.app/lyrics?url=${lyricUrl}`);
        lyricSong = await lyricsRes.json();
      }
    } catch (err) {
      return await interaction.editReply({
        embeds: [new EmbedBuilder().setColor('#ff0000').setDescription(`❌ No lyrics were found!`)],
      });
    }

    if (!lyricSong) {
      return await interaction.editReply({
        embeds: [new EmbedBuilder().setColor('#ff0000').setDescription(`❌ No lyrics were found!`)],
      });
    }

    // ---------- Paginate the lyrics ----------
    // Discord embeds cap descriptions at 4096 chars, but 2000 is a safe
    // chunk size that also reads nicely.
    const lyricsArray = lyricSong.match(/[\s\S]{1,2000}/g);
    let currentPage = 0;

    const generateEmbed = (page) => {
      return new EmbedBuilder()
        .setTitle(`${lyricTitle}  •  ${lyricAuthor}`.slice(0, 250))
        .setDescription(lyricsArray[page])
        .setColor(config.embedColor)
        .setThumbnail(
          typeof lyricThumbnail === 'string' && /^https?:\/\//.test(lyricThumbnail)
            ? lyricThumbnail
            : null,
        )
        .setFooter({
          text: `${'▰'.repeat(Math.ceil((8 * (page + 1)) / lyricsArray.length))}${'▱'.repeat(8 - Math.ceil((8 * (page + 1)) / lyricsArray.length))}   ${page + 1}/${lyricsArray.length}  ·  Requested by ${interaction.user.username}`,
        })
        .setTimestamp();
    };

    const createActionRow = (currentPage, totalPages) => {
      return new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId('prev')
          .setLabel('Previous')
          .setStyle(ButtonStyle.Secondary)
          .setEmoji('◀️')
          .setDisabled(currentPage === 0),
        new ButtonBuilder()
          .setCustomId('next')
          .setLabel('Next')
          .setStyle(ButtonStyle.Secondary)
          .setEmoji('▶️')
          .setDisabled(currentPage === totalPages - 1),
      );
    };

    const message = await interaction.editReply({
      embeds: [generateEmbed(currentPage)],
      components: [createActionRow(currentPage, lyricsArray.length)],
    });

    // Buttons live for 5 minutes
    const collector = message.createMessageComponentCollector({
      componentType: ComponentType.Button,
      time: 300000,
    });

    collector.on('collect', async (i) => {
      themeReplies(i, client.user.displayAvatarURL(), 'lyrics');
      if (i.customId === 'prev' && currentPage > 0) currentPage--;
      else if (i.customId === 'next' && currentPage < lyricsArray.length - 1) currentPage++;

      await i.update({
        embeds: [generateEmbed(currentPage)],
        components: [createActionRow(currentPage, lyricsArray.length)],
      });
    });

    // Disable buttons when the collector expires
    collector.on('end', async () => {
      const disabledRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId('prev')
          .setLabel('Previous')
          .setStyle(ButtonStyle.Secondary)
          .setEmoji('◀️')
          .setDisabled(true),
        new ButtonBuilder()
          .setCustomId('next')
          .setLabel('Next')
          .setStyle(ButtonStyle.Secondary)
          .setEmoji('▶️')
          .setDisabled(true),
      );
      await message.edit({ components: [disabledRow] }).catch(() => {});
    });
  } catch (error) {
    console.error('[Lyrics Command Error]:', error);
    if (interaction.deferred) {
      await interaction.editReply({ content: '❌ An error occurred while fetching the lyrics.' });
    }
  }
}

module.exports = {
  name: 'lyrics',
  description: 'Displays the lyrics of the current song',
  permissions: PermissionFlagsBits.SendMessages,
  options: [
    {
      name: 'search',
      description: 'Search query for lyrics',
      type: ApplicationCommandOptionType.String,
      required: false,
    },
  ],
  run: lyrics,
};
