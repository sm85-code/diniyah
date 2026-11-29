import {cookies} from "next/headers";
import {redirect} from "next/navigation";
import {createHash} from "node:crypto";
import {pool} from "./db";
export async function requireSignedIn(): Promise<void> {
  const cookie=(await cookies()).get("diniyah_session")?.value;
  if(!cookie) redirect("/masuk?next=/menu-2");
  const hash=createHash("sha256").update(cookie).digest("hex");
  const result=await pool.query("SELECT 1 FROM sessions WHERE token_hash=$1 AND expires_at>$2", [hash,Math.floor(Date.now()/1000)]);
  if(!result.rowCount) redirect("/masuk?next=/menu-2");
}
