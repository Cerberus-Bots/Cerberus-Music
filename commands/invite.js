/*
╔════════════════════════════════════════════════════════════════════════╗
║  ## Created by LowTideCoder!                                           ║
╚════════════════════════════════════════════════════════════════════════╝
*/

// /invite — sends a button with the bot's OAuth2 invite link.
// Uses the live client.user.id so it always matches the running instance.

const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, PermissionFlagsBits } = require('discord.js');
const config = require("../config.js");

module.exports = {
    name: "invite",
    description: "Get the invite link for the bot",
    permissions: PermissionFlagsBits.SendMessages,
    options: [],

    run: async (client, interaction) => {
        const embed = new EmbedBuilder()
            .setColor(config.embedColor)
            .setAuthor({ name: 'Invite Cerberus Music', iconURL: client.user.displayAvatarURL() })
            .setDescription('Click the button below to add me to your server!');

        // `permissions=8` = Administrator. Change to an integer bitfield of
        // only the perms you need if you want a least-privilege invite.
        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setLabel('Invite Me')
                .setURL(`https://discord.com/oauth2/authorize?client_id=${client.user.id}&permissions=8&scope=bot`)
                .setStyle(ButtonStyle.Link)
        );

        await interaction.reply({ embeds: [embed], components: [row] });
    },
};