/*
╔════════════════════════════════════════════════════════════════════════╗
║  ## Created by LowTideCoder!                                        ║
╚════════════════════════════════════════════════════════════════════════╝
*/

const { ApplicationCommandOptionType, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ComponentType, MessageFlags, PermissionFlagsBits } = require('discord.js');
const config = require("../config.js");

async function lyrics(client, interaction) {
    try {
        await interaction.deferReply();

        const player = client.riffy.players.get(interaction.guildId);
        const value = interaction.options.getString('search');

        if (!player && !value) {
            return await interaction.editReply({ 
                embeds: [new EmbedBuilder().setColor('#ff0000').setDescription('❌ No active player found, and no search query provided.')] 
            });
        }
        
        let searchQuery = value;

        if (!searchQuery && player) {
            const currentSong = player.current.info;
            const titles = currentSong.title.replace(/\(Official (Video|Audio|Music Video)\)/gi, "").trim();
            const authors = currentSong.author.replace(/- Topic$/gi, "").trim();
            searchQuery = `${titles} ${authors}`;
        }

        let lyricSong = null;
        let lyricUrl = null;
        let lyricThumbnail = null;
        let lyricAuthor = null;
        let lyricTitle = null;

        try {
            const res = await fetch(`https://weeb-api.vercel.app/genius?query=${encodeURIComponent(searchQuery)}`);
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
            return await interaction.editReply({ embeds: [new EmbedBuilder().setColor('#ff0000').setDescription(`❌ No lyrics were found!`)] });
        }

        if (!lyricSong) {
            return await interaction.editReply({ embeds: [new EmbedBuilder().setColor('#ff0000').setDescription(`❌ No lyrics were found!`)] });
        }

        const lyricsArray = lyricSong.match(/[\s\S]{1,2000}/g);
        let currentPage = 0;

        const generateEmbed = (page) => {
            return new EmbedBuilder()
                .setTitle(`${lyricTitle} by ${lyricAuthor} Lyrics`)
                .setDescription(lyricsArray[page])
                .setColor(config.embedColor)
                .setThumbnail(lyricThumbnail)
                .setFooter({ text: `Page ${page + 1} of ${lyricsArray.length} | Requested by ${interaction.user.tag}` })
                .setTimestamp();
        };

        const createActionRow = (currentPage, totalPages) => {
            return new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId('prev').setLabel('Previous').setStyle(ButtonStyle.Secondary).setEmoji("◀️").setDisabled(currentPage === 0),
                new ButtonBuilder().setCustomId('next').setLabel('Next').setStyle(ButtonStyle.Secondary).setEmoji("▶️").setDisabled(currentPage === totalPages - 1)
            );
        };

        const message = await interaction.editReply({
            embeds: [generateEmbed(currentPage)],
            components: [createActionRow(currentPage, lyricsArray.length)]
        });

        const collector = message.createMessageComponentCollector({ componentType: ComponentType.Button, time: 300000 });

        collector.on('collect', async (i) => {
            if (i.customId === 'prev' && currentPage > 0) currentPage--;
            else if (i.customId === 'next' && currentPage < lyricsArray.length - 1) currentPage++;

            await i.update({
                embeds: [generateEmbed(currentPage)],
                components: [createActionRow(currentPage, lyricsArray.length)]
            });
        });

        collector.on('end', async () => {
            const disabledRow = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId('prev').setLabel('Previous').setStyle(ButtonStyle.Secondary).setEmoji("◀️").setDisabled(true),
                new ButtonBuilder().setCustomId('next').setLabel('Next').setStyle(ButtonStyle.Secondary).setEmoji("▶️").setDisabled(true)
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
    name: "lyrics",
    description: "Displays the lyrics of the current song",
    permissions: PermissionFlagsBits.SendMessages,
    options: [{
        name: 'search',
        description: 'Search query for lyrics',
        type: ApplicationCommandOptionType.String,
        required: false
    }],
    run: lyrics
};