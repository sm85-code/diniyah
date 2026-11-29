import {readFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {dirname,join} from "node:path";
import pg from "pg";
const {Pool}=pg;
const url=process.env.DATABASE_URL;
if(!url) {console.error("DATABASE_URL is required");process.exit(1);}
const pool=new Pool({connectionString:url,max:1});
const client=await pool.connect();
try {
  await client.query("BEGIN");
  const sql=readFileSync(join(dirname(fileURLToPath(import.meta.url)),"../migrations/0001_diniyah_postgres.sql"),"utf8");
  await client.query(sql);
  await client.query("COMMIT");
  console.log("Diniyah PostgreSQL schema ready");
} catch(error) {
  await client.query("ROLLBACK");
  console.error("Diniyah migration failed",error);
  process.exitCode=1;
} finally {client.release();await pool.end();}
