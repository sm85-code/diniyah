import {readFileSync,readdirSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {dirname,join} from "node:path";
import pg from "pg";
const {Pool}=pg;
if(!process.env.DATABASE_URL) {console.error("DATABASE_URL is required");process.exit(1);}
const pool=new Pool({connectionString:process.env.DATABASE_URL,max:1});
const client=await pool.connect();
try {
  await client.query("SELECT pg_advisory_lock(9837543)");
  await client.query("CREATE TABLE IF NOT EXISTS schema_migrations (filename text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())");
  const dir=join(dirname(fileURLToPath(import.meta.url)),"../migrations");
  const filenames=readdirSync(dir).filter(f=>/^\d+.*\.sql$/.test(f)).sort();
  for(const filename of filenames) {
    const prior=await client.query("SELECT 1 FROM schema_migrations WHERE filename=$1",[filename]);
    if(prior.rowCount) continue;
    await client.query("BEGIN");
    try {
      await client.query(readFileSync(join(dir,filename),"utf8"));
      await client.query("INSERT INTO schema_migrations(filename) VALUES ($1)",[filename]);
      await client.query("COMMIT");
      console.log("Migration applied:",filename);
    } catch(error) {await client.query("ROLLBACK");throw error;}
  }
  await client.query("SELECT pg_advisory_unlock(9837543)");
  console.log("Diniyah PostgreSQL schema ready");
} catch(error) {console.error("Diniyah migration failed",error);process.exitCode=1;}
finally {client.release();await pool.end();}
