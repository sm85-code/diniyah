const { Client } = require('pg');

async function check() {
  const response = await fetch(`http://127.0.0.1:${process.env.PORT || 3000}/`, { redirect: 'follow', signal: AbortSignal.timeout(2000) });
  await response.body?.cancel();
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const client = new Client({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 1500, query_timeout: 1500 });
  try {
    await client.connect();
    await client.query('SELECT 1');
  } finally {
    await client.end();
  }
}
check().then(() => process.exit(0), () => { console.error('Application or database health check failed'); process.exit(1); });
