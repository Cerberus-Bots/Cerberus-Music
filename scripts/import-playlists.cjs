require('dotenv').config();
const fs = require('node:fs');
const path = require('node:path');
const { databaseConfig, makeDatabaseStore } = require('../util/playlistStore');

async function main() {
  const file = path.resolve(process.argv[2] || path.join(__dirname, '..', 'playlists.json'));
  if (!fs.existsSync(file)) throw Object.assign(new Error(), { code: 'PLAYLIST_FILE_NOT_FOUND' });
  const settings = databaseConfig();
  if (!settings) throw Object.assign(new Error(), { code: 'MARIADB_NOT_CONFIGURED' });
  const store = makeDatabaseStore(settings);
  try {
    const { processed, skipped } = await store.importFile(file);
    console.log(`Processed ${processed} playlist entries; skipped ${skipped} invalid entries. Existing database playlists and the source file were not changed.`);
  } finally {
    await store.close();
  }
}

main().catch((error) => {
  console.error('[Playlist import failed]', /^[A-Z0-9_]+$/.test(error.code || '') ? error.code : 'UNKNOWN');
  process.exitCode = 1;
});
