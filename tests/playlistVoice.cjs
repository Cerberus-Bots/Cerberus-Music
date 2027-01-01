const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

class EmbedBuilder {
  constructor() { this.data = {}; }
  setColor(value) { this.data.color = value; return this; }
  setDescription(value) { this.data.description = value; return this; }
  setTitle(value) { this.data.title = value; return this; }
}

function fixture({ duringGet, duringResolve, existingVoice, tracks = ['first', 'second'] } = {}) {
  const players = new Map();
  const voice = { channelId: 'room-a' };
  const calls = { get: 0, resolve: [], connect: [], replies: [], edits: [] };
  const player = {
    voiceChannel: existingVoice || 'room-a', queue: [], playCalls: 0,
    async play() { this.playCalls++; this.playing = true; },
  };
  player.queue.add = (track) => player.queue.push(track);
  if (existingVoice) players.set('guild', player);
  const ctx = { voice, players, player, calls };
  const node = { connected:true, sessionId:'fake', rest:{version:'v4', async makeRequest(method, path) {
      const url=decodeURIComponent(path.split('=')[1]);
      const query=url.split('/').at(-1);
      calls.resolve.push(query);
      duringResolve?.(ctx, query);
      return query === 'unavailable' ? {loadType:'empty'} : {loadType:'track',data:{
        encoded:'synthetic',info:{title:query,author:'Synthetic artist',uri:url,sourceName:'soundcloud',identifier:query,length:1000}
      }};
  }} };
  player.node=node;
  const client = { riffy: {
    players, initiated:true, leastUsedNodes:[node],
    createPlayer(chosen, options) { assert.equal(chosen,node); calls.connect.push(options); players.set(options.guildId,player); return player; },
  } };
  const interaction = {
    guildId: 'guild', channelId: 'text', member: { voice }, user: { id: 'user' },
    options: { getSubcommand: () => 'load', getString: () => 'favorite' },
    async deferReply() { this.deferred = true; },
    async editReply(payload) { calls.edits.push(payload); },
    async reply(payload) { calls.replies.push(payload); }
  };
  const module = { exports: {} };
  const code = fs.readFileSync(path.resolve(__dirname, '../commands/queue/playlist.js'), 'utf8');
  vm.runInNewContext('(function(require,module){' + code + '\n})', { console })((name) => {
    if (name === 'discord.js') return {
      EmbedBuilder, escapeMarkdown: value => value, MessageFlags: { Ephemeral: 64 },
      PermissionFlagsBits: { SendMessages: 1 }, ApplicationCommandOptionType: { String: 3, Subcommand: 1 },
    };
    if (name.endsWith('/config.js')) return { embedColor: 0xaa83ff };
    if (name.endsWith('/playlistStore')) return { getPlaylistStore: () => ({
      async get() { calls.get++; duringGet?.(ctx); return tracks.map(t=>t.includes('://')?t:'https://soundcloud.com/synthetic/'+t); }
    }) };
    if (name.endsWith('/musicSearch')) return require('../util/musicSearch');
    if (name.endsWith('/musicSources')) return require('../util/musicSources');
    throw Error('Unexpected dependency: ' + name);
  }, module);
  return { ...ctx, run: () => module.exports.run(client, interaction) };
}

function assertNoMutation(f) {
  assert.equal(f.calls.connect.length, 0);
  assert.equal(f.player.queue.length, 0);
  assert.equal(f.player.playCalls, 0);
}

test('/playlist load rejects a caller already in a different active channel', async () => {
  const f = fixture({ existingVoice: 'room-b' });
  await f.run();
  assertNoMutation(f);
  assert.equal(f.calls.get, 0);
});

test('/playlist load refuses a caller who leaves while fetching the playlist', async () => {
  const f = fixture({ duringGet: ({ voice }) => { voice.channelId = null; } });
  await f.run();
  assertNoMutation(f);
  assert.equal(f.calls.resolve.length, 0);
  assert.match(f.calls.edits[0].content, /voice channel/i);
});

test('/playlist load refuses a newly conflicting player while fetching the playlist', async () => {
  const f = fixture({ duringGet: ({ players, player }) => {
    player.voiceChannel = 'room-b';
    players.set('guild', player);
  } });
  await f.run();
  assertNoMutation(f);
  assert.equal(f.calls.resolve.length, 0);
  assert.match(f.calls.edits[0].content, /voice channel/i);
});

test('/playlist load makes no partial queue changes when caller moves during second resolve', async () => {
  const f = fixture({ duringResolve: ({ voice }, query) => {
    if (query === 'second') voice.channelId = 'room-b';
  } });
  await f.run();
  assertNoMutation(f);
  assert.equal(f.calls.resolve.length, 2);
  assert.match(f.calls.edits[0].content, /voice channel/i);
});

test('/playlist load does not alter a new conflicting player during track resolution', async () => {
  const f = fixture({ duringResolve: ({ players, player }, query) => {
    if (query === 'second') {
      player.voiceChannel = 'room-b';
      players.set('guild', player);
    }
  } });
  await f.run();
  assertNoMutation(f);
  assert.match(f.calls.edits[0].content, /voice channel/i);
});

test('/playlist load preserves order and requester and starts unchanged voice session once', async () => {
  const f = fixture({ existingVoice: 'room-a', tracks: ['first', 'unavailable', 'second'] });
  await f.run();
  assert.deepEqual(f.player.queue.map(track => track.info.title), ['first','second']);
  assert.deepEqual(f.player.queue.map(track => track.info.requester), ['user','user']);
  assert.equal(f.calls.connect.length, 0); // reuse the active player
  assert.equal(f.player.playCalls, 1);
  assert.match(f.calls.edits[0].embeds[0].data.description, /Loaded \*\*2\*\*/);
});

test('/playlist load skips connection creation if every track is unavailable', async () => {
  const f = fixture({ tracks: ['unavailable'] });
  await f.run();
  assertNoMutation(f);
  assert.match(f.calls.edits[0].content, /no playable tracks/i);
});


test('/playlist load never sends stored unapproved URLs to a node', async () => {
  const f = fixture({ tracks: ['https://127.0.0.1/private','https://evil.invalid/track','first'] });
  await f.run();
  assert.deepEqual(f.calls.resolve,['first']);
  assert.equal(f.player.queue.length,1);
  assert.equal(f.calls.connect[0].voiceChannel,'room-a');
});
