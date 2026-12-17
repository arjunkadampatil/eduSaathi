const path = require('node:path');
const fs = require('node:fs');

// Tests need a real Postgres. CI provides one through TEST_DATABASE_URL; locally an embedded
// Postgres is started in .tmp-pg so `npm test` works with no setup.
module.exports = async () => {
  let url = process.env.TEST_DATABASE_URL;
  if (!url) {
    const EmbeddedPostgres = require('embedded-postgres').default;
    const dir = path.join(__dirname, '..', '.tmp-pg');
    const port = 54329;
    const pg = new EmbeddedPostgres({ databaseDir: dir, user: 'postgres', password: 'postgres', port, persistent: false, initdbFlags: ['--encoding=UTF8', '--locale=C'], onLog: () => {} });
    if (fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });
    await pg.initialise();
    await pg.start();
    await pg.createDatabase('edusaathi_test');
    globalThis.__EMBEDDED_PG__ = pg;
    url = `postgresql://postgres:postgres@localhost:${port}/edusaathi_test`;
  }
  process.env.DATABASE_URL = url;
  process.env.NODE_ENV = 'test';

  const { migrate } = require('../src/db/migrate');
  const { pool } = require('../src/db/pool');
  await migrate({ log: () => {} });
  await pool.end();
};
