// npm run seed            -> loads demo data into an empty database
// npm run seed -- --reset -> wipes app tables first (never touches Supabase Auth accounts
//                            other than re-creating the four demo logins)
const { migrate } = require('../db/migrate');
const { pool } = require('../db/pool');
const { seed } = require('./seed');

async function main() {
  await migrate();
  if (process.argv.includes('--reset')) {
    await pool.query('TRUNCATE users, resources, announcements, news_items, news_fetches RESTART IDENTITY CASCADE');
    console.log('Cleared app tables.');
  }
  const summary = await seed();
  console.log(summary.skipped ? 'Demo data already present; nothing to do (use --reset to reload).' : summary);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
