/*
╔════════════════════════════════════════════════════════════════════════╗
║                                                                        ║
║  ## Created by LowTideCoder!                                           ║
║                                                                        ║
╚════════════════════════════════════════════════════════════════════════╝
*/

// ==========================================
// 🎯 SLASH COMMAND DISPATCHER
// ==========================================
// Fired for every interaction the bot receives. For chat-input commands
// it looks up the command in client.commands and runs its `.run()` method.
//
// NOTE: command files export `run:` (see /commands/*.js); event files export
// `execute:` (see /events/*.js). bot.js wires them up with the appropriate
// key, so this file exposes `execute`.

const { MessageFlags } = require('discord.js');
// (PermissionFlagsBits and InteractionType were imported before but never
//  used — removed to keep imports clean.)

module.exports = {
    name: 'interactionCreate',
    once: false,

    execute: async (client, interaction) => {
        // Ignore non-slash interactions (buttons, select menus, modals…)
        // Those are handled by their own collectors in player.js / search.js.
        if (!interaction.isChatInputCommand()) return;

        const command = client.commands.get(interaction.commandName);
        if (!command) return; // unknown command — silently ignore

        try {
            await command.run(client, interaction);
        } catch (e) {
            // 10062 = "Unknown Interaction". This happens when the bot took
            // longer than 3 seconds to acknowledge and Discord timed out the
            // token. Safe to ignore — the user just sees "interaction failed".
            if (e.code === 10062) return;

            console.error(`[Command Error: ${interaction.commandName}]`, e);

            // Reply with an ephemeral error ONLY if we haven't already
            // acknowledged the interaction (Discord forbids two responses).
            // MessageFlags is imported above — previously this would have
            // thrown `ReferenceError: MessageFlags is not defined` here.
            if (!interaction.replied && !interaction.deferred) {
                return interaction.reply({
                    content: `❌ An error occurred: ${e.message}`,
                    flags: MessageFlags.Ephemeral
                }).catch(() => {});
            }
        }
    }
};