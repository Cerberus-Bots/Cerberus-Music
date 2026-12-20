// Keep a short-lived history after Cerberus automatically leaves an empty queue.
const archives = new WeakMap();
const expiryMs = 30 * 60 * 1000;
const maxGuilds = 250;

function saveRecentHistory(client, player) {
  if (!player.voiceChannel || !player.history?.length) return;
  let guilds = archives.get(client);
  if (!guilds) archives.set(client, (guilds = new Map()));
  guilds.delete(player.guildId);
  guilds.set(player.guildId, {
    voiceChannel: player.voiceChannel,
    tracks: player.history.slice(-10).map(({ info = {} }) => ({
      info: { title: info.title, author: info.author, length: info.length, isStream: info.isStream },
    })),
    expires: Date.now() + expiryMs,
  });
  if (guilds.size > maxGuilds) guilds.delete(guilds.keys().next().value);
}

function recentHistory(client, guildId) {
  const guilds = archives.get(client);
  const history = guilds?.get(guildId);
  if (history && history.expires <= Date.now()) {
    guilds.delete(guildId);
    return undefined;
  }
  return history;
}

module.exports = { saveRecentHistory, recentHistory };
