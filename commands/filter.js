const { EmbedBuilder, ApplicationCommandOptionType, MessageFlags, PermissionFlagsBits } = require('discord.js');
const config = require("../config.js");

module.exports = {
    name: "filter",
    description: "Apply an audio filter to the music",
    permissions: PermissionFlagsBits.SendMessages,
    options: [{
        name: 'type',
        description: 'The filter to apply',
        type: ApplicationCommandOptionType.String,
        required: true,
        choices: [
            { name: 'Clear Filters', value: 'clear' },
            { name: 'Nightcore', value: 'nightcore' },
            { name: 'Bassboost', value: 'bassboost' },
            { name: '8D Audio', value: '8d' },
            { name: 'Vaporwave / Slowmo', value: 'slowmo' },
            { name: 'Chipmunk / Speed', value: 'chipmunk' },
            { name: 'Karaoke', value: 'karaoke' },
            { name: 'Soft', value: 'soft' },
            { name: 'Earrape', value: 'earrape' }
        ]
    }],
    run: async (client, interaction) => {
        try {
            const player = client.riffy.players.get(interaction.guildId);
            const filterType = interaction.options.getString('type');

            if (!player) return await interaction.reply({ content: '❌ No active player.', flags: MessageFlags.Ephemeral });

            player.filters.clearFilters();

            switch (filterType) {
                case 'nightcore':
                    player.filters.setTimescale({ speed: 1.2, pitch: 1.2, rate: 1.0 });
                    break;
                case 'bassboost':
                    player.filters.setEqualizer([{ band: 0, gain: 0.6 }, { band: 1, gain: 0.6 }, { band: 2, gain: 0.6 }]);
                    break;
                case '8d':
                    player.filters.setRotation({ rotationHz: 0.2 });
                    break;
                case 'slowmo':
                    player.filters.setTimescale({ speed: 0.8, pitch: 0.8, rate: 1.0 });
                    player.filters.setTremolo({ frequency: 2.0, depth: 0.5 });
                    break;
                case 'chipmunk':
                    player.filters.setTimescale({ speed: 1.5, pitch: 1.5, rate: 1.0 });
                    break;
                case 'karaoke':
                    player.filters.setKaraoke({ level: 1.0, monoLevel: 1.0, filterBand: 220.0, filterWidth: 100.0 });
                    break;
                case 'soft':
                    player.filters.setLowPass({ smoothing: 20.0 });
                    break;
                case 'earrape':
                    player.filters.setVolume(5.0); // 500% volume
                    break;
            }

            const embed = new EmbedBuilder()
                .setColor(config.embedColor)
                .setAuthor({ name: '🎛️ Filter Updated', iconURL: client.user.displayAvatarURL() })
                .setDescription(`Successfully applied the **${filterType}** filter.`)
                .setFooter({ text: `Action by ${interaction.user.username}`, iconURL: interaction.user.displayAvatarURL() });

            await interaction.reply({ embeds: [embed] });
        } catch (error) {
            console.error(error);
            await interaction.reply({ content: '❌ An error occurred.', flags: MessageFlags.Ephemeral });
        }
    },
};