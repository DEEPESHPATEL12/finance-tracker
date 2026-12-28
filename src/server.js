import { app } from './app.js';
import { config } from './config.js';
import { pool } from './db/pool.js';
import { keepRatesFresh } from './lib/rates.js';

const server = app.listen(config.port, (err) => {
  if (err) throw err;
  console.log(`Finance Tracker is running at http://localhost:${config.port}`);
  keepRatesFresh();
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.close(() => pool.end().then(() => process.exit(0)));
    server.closeIdleConnections();
  });
}
