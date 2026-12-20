const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const defaultFile = path.join(__dirname, '..', 'playlists.json');

const schema = `CREATE TABLE IF NOT EXISTS cerberus_playlists (
  user_id VARCHAR(20) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  name VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_nopad_bin NOT NULL,
  tracks JSON NOT NULL,
  PRIMARY KEY (user_id, name)
) ENGINE=InnoDB`;

function readFile(file) {
  try {
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Invalid playlist file');
    return Object.assign(Object.create(null), data);
  } catch (error) {
    if (error.code === 'ENOENT') return Object.create(null);
    throw error;
  }
}

function writeFile(file, data) {
  const tmp = file + '.' + randomUUID() + '.tmp';
  try {
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2) + '\n', { mode: 0o600, flag: 'wx' });
    fs.renameSync(tmp, file);
  } finally {
    fs.rmSync(tmp, { force: true });
  }
}

function fileStore(file = defaultFile) {
  return {
    mode: 'file',
    async list(user) {
      return Object.entries(readFile(file)[user] || {}).map(([name, tracks]) => ({
        name, count: Array.isArray(tracks) ? tracks.length : 0,
      }));
    },
    async get(user, name) {
      const rows = readFile(file)[user] || {};
      return Object.hasOwn(rows, name) ? rows[name] : null;
    },
    async put(user, name, tracks) {
      const data = readFile(file);
      data[user] = Object.assign(Object.create(null), data[user]);
      data[user][name] = tracks;
      writeFile(file, data);
    },
    async remove(user, name) {
      const data = readFile(file);
      if (!data[user] || !Object.hasOwn(data[user], name)) return false;
      delete data[user][name];
      if (!Object.keys(data[user]).length) delete data[user];
      writeFile(file, data);
      return true;
    },
  };
}

function databaseConfig(env = process.env) {
  const host = env.MARIADB_HOST?.trim();
  const user = env.MARIADB_USER?.trim();
  const database = env.MARIADB_DATABASE?.trim();
  const password = env.MARIADB_PASSWORD;
  if (![host, user, database, password].some(Boolean)) return null;
  const port = Number(env.MARIADB_PORT || '3306');
  const tls = env.MARIADB_TLS?.trim().toLowerCase() || 'true';
  if (!host || !user || !database || !password || !Number.isInteger(port) ||
    port < 1 || port > 65535 || !['true', 'false'].includes(tls)) {
    throw Object.assign(new Error('Incomplete MariaDB playlist settings'), {
      code: 'ERR_PLAYLIST_DB_CONFIG',
    });
  }
  const caFile = env.MARIADB_CA_FILE?.trim();
  return {
    host, port, user, password, database,
    ssl: tls === 'true' ? (caFile ? { ca: fs.readFileSync(caFile) } : true) : false,
    connectionLimit: 4,
    connectTimeout: 4000,
    acquireTimeout: 6000,
    queryTimeout: 6000,
  };
}

function databaseStore(pool) {
  let ready;
  async function execute(sql, values) {
    ready ||= pool.query(schema).catch((error) => { ready = undefined; throw error; });
    await ready;
    const connection = await pool.getConnection();
    try {
      return await connection.execute(sql, values);
    } finally {
      await connection.release();
    }
  }
  return {
    mode: 'mariadb',
    async list(user) {
      return execute(
        'SELECT name, JSON_LENGTH(tracks) AS count FROM cerberus_playlists WHERE user_id = ? ORDER BY name',
        [user],
      );
    },
    async get(user, name) {
      const [row] = await execute(
        'SELECT tracks FROM cerberus_playlists WHERE user_id = ? AND name = ?', [user, name],
      );
      return row ? (typeof row.tracks === 'string' ? JSON.parse(row.tracks) : row.tracks) : null;
    },
    async put(user, name, tracks) {
      await execute(
        'INSERT INTO cerberus_playlists (user_id, name, tracks) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE tracks = VALUES(tracks)',
        [user, name, JSON.stringify(tracks)],
      );
    },
    async remove(user, name) {
      const result = await execute(
        'DELETE FROM cerberus_playlists WHERE user_id = ? AND name = ?', [user, name],
      );
      return result.affectedRows > 0;
    },
    async importFile(file = defaultFile) {
      const rows = [];
      let skipped = 0;
      for (const [user, playlists] of Object.entries(readFile(file))) {
        if (!/^\d{1,20}$/.test(user) || !playlists ||
          typeof playlists !== 'object' || Array.isArray(playlists)) {
          skipped++;
          continue;
        }
        for (const [name, tracks] of Object.entries(playlists)) {
          if (!name.trim() || [...name].length > 191 || !Array.isArray(tracks) ||
            !tracks.every((track) => typeof track === 'string' && track.trim())) {
            skipped++;
            continue;
          }
          rows.push([user, name, JSON.stringify(tracks)]);
        }
      }
      await pool.query(schema);
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        for (const row of rows) {
          await connection.execute(
            'INSERT INTO cerberus_playlists (user_id, name, tracks) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE name = name',
            row,
          );
        }
        await connection.commit();
        return { processed: rows.length, skipped };
      } catch (error) {
        await connection.rollback().catch(() => {});
        throw error;
      } finally {
        await connection.release();
      }
    },
    close: () => pool.end(),
  };
}

function makeDatabaseStore(settings) {
  return databaseStore(require('mariadb').createPool(settings));
}

let store;
function getPlaylistStore() {
  if (store) return store;
  const settings = databaseConfig();
  return (store = settings ? makeDatabaseStore(settings) : fileStore());
}

module.exports = { databaseConfig, databaseStore, fileStore, getPlaylistStore, makeDatabaseStore };
