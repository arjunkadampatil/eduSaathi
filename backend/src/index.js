const http = require('node:http');
const env = require('./config/env');
const { migrate } = require('./db/migrate');
const { createApp } = require('./app');
const { initRealtime } = require('./services/realtime');

async function main() {
  await migrate();
  if (env.DEMO_MODE) {
    // Render's free plan has no shell, so an empty demo database fills itself on first start.
    const { seed, syncDemoLogins } = require('./seed/seed');
    const summary = await seed();
    if (!summary.skipped) console.log('Empty database: loaded demo data', summary);
    else await syncDemoLogins().catch((err) => console.warn('Could not sync demo logins:', err.message));
  }

  const server = http.createServer(createApp());
  initRealtime(server);
  server.listen(env.PORT, () => console.log(`eduSaathi API on http://localhost:${env.PORT}/api/health`));

  const shutdown = () => server.close(() => process.exit(0));
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

main().catch((err) => {
  console.error('Failed to start:', err);
  process.exit(1);
});
