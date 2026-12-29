// Made by LowTideCoder
const fs = require('node:fs');
const path = require('node:path');
const { Collection, PermissionFlagsBits: P } = require('discord.js');
const { palette, color } = require('./brand');

const groups = {
  playback: ['Playback', color(palette.mint)],
  queue: ['Queue & playlists', color(palette.queue)],
  audio: ['Audio & filters', color(palette.audio)],
  utility: ['Utility & settings', color(palette.utility)],
};

// Complete discovery before login so a partial scan cannot replace the global command list.
function loadCommands(directory = './commands') {
  const root = path.resolve(__dirname, '..', directory);
  const commands = new Collection();
  function scan(folder, group) {
    const entries = fs
      .readdirSync(folder, { withFileTypes: true })
      .sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      const file = path.join(folder, entry.name);
      if (entry.isDirectory()) {
        scan(file, group || entry.name);
      } else if (entry.isFile() && entry.name.endsWith('.js')) {
        const cmd = require(file);
        if (!cmd.name || !cmd.description || typeof cmd.run !== 'function')
          throw new Error('Invalid command module: ' + file);
        if (commands.has(cmd.name)) throw new Error('Duplicate command: ' + cmd.name);
        commands.set(cmd.name, { ...cmd, category: Object.hasOwn(groups, group) ? group : 'utility' });
      }
    }
  }
  scan(root);
  if (!commands.size) throw new Error('No commands found in ' + root);
  return commands;
}

function inviteURL(id) {
  const permissions =
    P.ViewChannel |
    P.SendMessages |
    P.EmbedLinks |
    P.AttachFiles |
    P.ReadMessageHistory |
    P.Connect |
    P.Speak;
  const params = new URLSearchParams({
    client_id: id,
    permissions: String(permissions),
    scope: 'bot applications.commands',
  });
  return 'https://discord.com/oauth2/authorize?' + params;
}

module.exports = { loadCommands, groups, inviteURL };
