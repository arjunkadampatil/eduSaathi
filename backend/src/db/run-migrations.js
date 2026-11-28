const { migrate } = require('./migrate');
const { pool } = require('./pool');

migrate()
  .then((applied) => console.log(applied.length ? `Done (${applied.length} applied).` : 'Database is up to date.'))
  .catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
