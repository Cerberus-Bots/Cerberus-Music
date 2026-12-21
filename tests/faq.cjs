// Exercise the same slash handler and reply decoration used by Discord. All HTTP is mocked.
const assert = require('node:assert/strict');
const test = require('node:test');
const { MessageFlags } = require('discord.js');
const { execute } = require('../events/interactionCreate');
const faq = require('../commands/utility/faq');

const origin = 'https://support.example.com';
const heading = 'https://github.com/LowTideCoder/Cerberus-Music/tree/main#your-first-listening-session';
const question = 'How do I play a song in Cerberus Music?';

async function invoke(t, { value = 'music-playback', endpoint, respond } = {}) {
  const before = process.env.VEYRA_SUPPORT_ORIGIN;
  t.after(() => {
    if (before === undefined) delete process.env.VEYRA_SUPPORT_ORIGIN;
    else process.env.VEYRA_SUPPORT_ORIGIN = before;
  });
  if (endpoint === undefined) delete process.env.VEYRA_SUPPORT_ORIGIN;
  else process.env.VEYRA_SUPPORT_ORIGIN = endpoint;
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (...args) => {
    calls.push(args);
    if (!respond) throw new Error('network disabled');
    return respond();
  });
  const replies = {};
  const client = {
    commands: new Map([['faq', { ...faq, category: 'utility' }]]),
    user: { displayAvatarURL: () => 'https://example.com/avatar.png' },
    get riffy() { throw new Error('FAQ accessed playback data'); },
  };
  await execute(client, {
    client,
    commandName: 'faq',
    isChatInputCommand: () => true,
    options: { getString: () => value },
    get user() { throw new Error('FAQ accessed a Discord user'); },
    get guildId() { throw new Error('FAQ accessed a Discord server'); },
    get channelId() { throw new Error('FAQ accessed a Discord channel'); },
    reply: async (data) => { replies.reply = data; },
    deferReply: async (data) => { replies.defer = data; },
    editReply: async (data) => { replies.edit = data; },
  });
  return { calls, replies };
}

test('music FAQ has three fixed topics and performs no network access by default', async (t) => {
  assert.deepEqual(faq.options[0].choices.map((choice) => choice.value), [
    'music-playback', 'music-queue', 'music-lavalink',
  ]);
  const { calls, replies } = await invoke(t);
  assert.equal(calls.length, 0);
  assert.equal(replies.reply.flags, MessageFlags.Ephemeral);
  assert.match(replies.reply.embeds[0].toJSON().description, /online FAQ is unavailable/);
});

test('music FAQ rejects nonmusic topic without contacting Veyra', async (t) => {
  const { calls, replies } = await invoke(t, { value: 'open-ticket', endpoint: origin });
  assert.equal(calls.length, 0);
  assert.equal(replies.reply.flags, MessageFlags.Ephemeral);
});

test('music FAQ sends only the prewritten question and responds privately', async (t) => {
  const { calls, replies } = await invoke(t, {
    endpoint: origin,
    respond: () => Response.json({
      version: '1', matched: true, question, answer: 'Join voice and use /play.',
      sources: [{ url: heading }, { url: 'https://example.com/untrusted' }],
    }),
  });
  assert.equal(calls.length, 1);
  assert.equal(calls[0][0], origin + '/v1/lookup');
  assert.equal(calls[0][1].method, 'POST');
  assert.equal(calls[0][1].credentials, 'omit');
  assert.equal(calls[0][1].redirect, 'error');
  assert.deepEqual(JSON.parse(calls[0][1].body), { question });
  assert.equal(replies.defer.flags, MessageFlags.Ephemeral);
  assert.deepEqual(replies.edit.allowedMentions, { parse: [] });
  const embed = replies.edit.embeds[0].toJSON();
  assert.match(embed.description, /Join voice and use \/play/);
  assert.equal(embed.fields[0].value, '[Cerberus Music guide 1](' + heading + ')');
});

test('music FAQ falls back privately on a network error', async (t) => {
  const { calls, replies } = await invoke(t, { endpoint: origin });
  assert.equal(calls.length, 1);
  assert.equal(replies.defer.flags, MessageFlags.Ephemeral);
  assert.match(replies.edit.embeds[0].toJSON().description, /online FAQ is unavailable/);
});
