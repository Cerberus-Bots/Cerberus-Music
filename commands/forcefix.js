const { EmbedBuilder, MessageFlags, PermissionFlagsBits } = require('discord.js');
const config = require("../config.js");

module.exports = {
    name: "forcefix",
    description: "Forcefully fix a stuck or broken music player",
    permissions: PermissionFlagsBits.ManageChannels,
    options: [],
    run: async (client, interaction) => {
        const player = client.riffy.players.get(interaction.guildId);
        if (!player) return await interaction.reply({ content: '❌ No active player to fix.', flags: MessageFlags.Ephemeral });

        const vc = player.voiceChannel;
        const tc = player.textChannel;
        const currentTrack = player.current;

        player.destroy();
        
        // Recreate
        const newPlayer = client.riffy.createConnection({
            guildId: interaction.guildId,
            voiceChannel: vc,
            textChannel: tc,
            deaf: true
        });

        if (currentTrack) newPlayer.queue.add(currentTrack);
        if (newPlayer.queue.length > 0) newPlayer.play();

        await interaction.reply({ embeds: [new EmbedBuilder().setColor('#57F287').setDescription('✅ Forcefully restarted the music player.')] });
    },
};