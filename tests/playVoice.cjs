const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// Isolate the command entry point, with no Discord client or Lavalink requests.
// The mock embed preserves response descriptions for assertions.
class EmbedBuilder {
  constructor() { this.data = {}; }
  setColor(value) { this.data.color = value; return this; }
  setAuthor(value) { this.data.author = value; return this; }
  setDescription(value) { this.data.description = value; return this; }
  setFooter(value) { this.data.footer = value; return this; }
  setTitle(value) { this.data.title = value; return this; }
  setURL(value) { this.data.url = value; return this; }
  setThumbnail(value) { this.data.thumbnail = value; return this; }
}

function fixture({ existingVoice, callerVoice = 'room-a', member = true, duringResolve } = {}) {
  const player = {
    voiceChannel: 'room-a',
    queue: [],
    playCalls: 0,
    async play() { this.playCalls++; this.playing = true; },
  };
  player.queue.add = (track) => player.queue.push(track);
  const players = new Map();
  if (existingVoice) {
    player.voiceChannel = existingVoice;
    players.set('guild', player);
  }
  const calls = { resolve: 0, connect: [] };
  const responses = { replies: [], edits: [], defer: 0 };
  const voice = { channelId: callerVoice };
  const interaction = {
    guildId: 'guild',
    channelId: 'text',
    member: member ? { voice } : null,
    user: { id: 'user', username: 'requester', displayAvatarURL: () => 'https://example.test/icon.png' },
    options: { getString: (name) => name === 'name' ? 'https://example.test/song' : null },
    async deferReply() { responses.defer++; this.deferred = true; },
    async reply(payload) { responses.replies.push(payload); },
    async editReply(payload) { responses.edits.push(payload); },
  };
  const riffy = {
    players,
    leastUsedNodes: [{}],
    createConnection(options) { calls.connect.push(options); return player; },
  };
  const resolvedTrack = {
    info: { title: 'Example track', author: 'An artist', uri: 'https://example.test/song', length: 120000 },
  };
  const module = { exports: {} };
  const code = fs.readFileSync(path.resolve(__dirname, '../commands/playback/play.js'), 'utf8');
  vm.runInNewContext('(function(require,module){' + code + '\n})', { console })(
    (name) => {
      if (name === 'discord.js')
        return { MessageFlags: { Ephemeral: 64 }, EmbedBuilder, PermissionFlagsBits: { SendMessages: 1 }, ApplicationCommandOptionType: { String: 3 } };
      if (name.endsWith('/config.js')) return { embedColor: 0xaa83ff };
      if (name.endsWith('/util/musicSearch')) return {
        sourceOption: {},
        resolveMusic: async () => {
          calls.resolve++;
          duringResolve?.({ voice, players, player });
          return { loadType: 'track', tracks: [resolvedTrack] };
        },
      };
      throw Error('Unexpected dependency: ' + name);
    },
    module,
  );
  const client = { riffy, user: { displayAvatarURL: () => 'https://example.test/icon.png' } };
  return { run: () => module.exports.run(client, interaction), calls, responses, player, resolvedTrack };
}

test('/play rejects callers in a different active voice channel before resolving', async () => {
  const f = fixture({ existingVoice: 'room-b' });
  await f.run();
  assert.equal(f.calls.resolve, 0);
  assert.equal(f.calls.connect.length, 0);
  assert.equal(f.player.queue.length, 0);
  assert.equal(f.responses.replies[0].flags, 64);
  assert.match(f.responses.replies[0].content, /same voice channel/i);
});

test('/play checks for a new conflicting player created during music resolution', async () => {
  const f = fixture({ duringResolve: ({ players, player }) => {
    player.voiceChannel = 'room-b';
    players.set('guild', player);
  } });
  await f.run();
  assert.equal(f.calls.resolve, 1);
  assert.equal(f.calls.connect.length, 0);
  assert.equal(f.player.queue.length, 0);
  assert.match(f.responses.edits[0].content, /same voice channel/i);
});

for (const newVoice of ['room-b', null]) {
  test(`/play refuses a caller who changes voice to ${newVoice} during resolution`, async () => {
    const f = fixture({ duringResolve: ({ voice }) => { voice.channelId = newVoice; } });
    await f.run();
    assert.equal(f.calls.resolve, 1);
    assert.equal(f.calls.connect.length, 0);
    assert.equal(f.player.queue.length, 0);
    assert.match(f.responses.edits[0].content, /voice channel/i);
  });
}

test('/play permits a caller already in the active voice channel', async () => {
  const f = fixture({ existingVoice: 'room-a' });
  await f.run();
  assert.equal(f.calls.resolve, 1);
  assert.equal(f.calls.connect[0].voiceChannel, 'room-a');
  assert.equal(f.player.playCalls, 1);
  assert.equal(f.player.queue[0], f.resolvedTrack);
  assert.equal(f.responses.edits[0].embeds[0].data.author.name, 'Added to Queue');
});

test('/play supports joining a new voice session when none exists', async () => {
  const f = fixture();
  await f.run();
  assert.equal(f.calls.connect[0].voiceChannel, 'room-a');
  assert.equal(f.player.playCalls, 1);
  assert.equal(f.player.queue.length, 1);
});

test('/play provides a normal voice-required reply for a missing guild member', async () => {
  const f = fixture({ member: false });
  await f.run();
  assert.equal(f.calls.resolve, 0);
  assert.equal(f.calls.connect.length, 0);
  assert.equal(f.responses.replies[0].flags, 64);
  assert.match(f.responses.replies[0].embeds[0].data.description, /need to be in a voice channel/i);
});
