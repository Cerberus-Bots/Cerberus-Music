const assert = require('node:assert/strict');
const { test } = require('node:test');
const { mkdtemp, readFile, rm, writeFile } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { databaseConfig, fileStore, makeDatabaseStore } = require('../util/playlistStore');

const first = ['https://example.com/one', 'https://example.com/two'];
const second = ['https://example.com/three'];

async function exercise(store) {
  await store.put('100', '__proto__', first);
  await store.put('200', '__proto__', second);
  assert.deepEqual(await store.get('100', '__proto__'), first);
  assert.deepEqual(await store.get('200', '__proto__'), second);
  assert.equal(await store.get('300', '__proto__'), null);
  assert.equal(await store.remove('300', '__proto__'), false);
  assert.deepEqual(await store.list('100'), [{ name: '__proto__', count: 2 }]);
  await store.put('100', '__proto__', second);
  assert.deepEqual(await store.get('100', '__proto__'), second);
  assert.equal(await store.remove('100', '__proto__'), true);
  assert.deepEqual(await store.get('200', '__proto__'), second);
}

test('file storage preserves playlist data and isolates users', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'cerberus-playlists-'));
  t.after(async () => rm(dir, { recursive: true, force: true }));
  const file = join(dir, 'playlists.json');
  await exercise(fileStore(file));
  assert.deepEqual(await fileStore(file).get('200', '__proto__'), second);
});

test('MariaDB settings are opt-in and default to validated TLS', () => {
  assert.equal(databaseConfig({}), null);
  assert.throws(() => databaseConfig({ MARIADB_HOST: 'database.example' }), {
    code: 'ERR_PLAYLIST_DB_CONFIG',
  });
  const config = databaseConfig({
    MARIADB_HOST: 'database.example',
    MARIADB_DATABASE: 'cerberus',
    MARIADB_USER: 'bot',
    MARIADB_PASSWORD: 'fixture-password',
  });
  assert.equal(config.port, 3306);
  assert.equal(config.ssl, true);
});

test('MariaDB round trip and non-overwriting migration', {
  skip: process.env.CERBERUS_TEST_MARIADB !== '1',
}, async (t) => {
  const config = databaseConfig();
  assert.equal(config.host, '127.0.0.1');
  assert.equal(config.database, 'cerberus_test');
  const dir = await mkdtemp(join(tmpdir(), 'cerberus-migration-'));
  const database = makeDatabaseStore(config);
  t.after(async () => {
    await database.close();
    await rm(dir, { recursive: true, force: true });
  });
  await exercise(database);
  const file = join(dir, 'playlists.json');
  const backup = JSON.stringify({
    200: { ['__proto__']: first, 'rock 🎸': first },
    300: { invalid: [null] },
  });
  await writeFile(file, backup);
  assert.deepEqual(await database.importFile(file), { processed: 2, skipped: 1 });
  assert.deepEqual(await database.importFile(file), { processed: 2, skipped: 1 });
  assert.deepEqual(await database.get('200', '__proto__'), second);
  assert.deepEqual(await database.get('200', 'rock 🎸'), first);
  assert.equal(await readFile(file, 'utf8'), backup);
});
