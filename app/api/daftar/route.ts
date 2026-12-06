import {pool} from "@/lib/db";
import {registrationSameOrigin} from "@/lib/registration-origin";
import {hashPassword} from "@/lib/password";
import {parseUsername,parsePassword,parseNama,parseTanggal,parseJenisKelamin} from "@/lib/validate";
import {createHash,randomUUID} from "node:crypto";
import {isIP} from "node:net";
export const dynamic="force-dynamic";
const J=(v:unknown,s=200)=>Response.json(v,{status:s,headers:{"Cache-Control":"no-store"}});
const sha=(s:string)=>createHash("sha256").update(s).digest("hex");
export async function POST(r:Request){
 if(!registrationSameOrigin(r))return J({error:"Permintaan ditolak"},403);
 const ip=(r.headers.get("x-forwarded-for")??"").trim();
 const window=Math.floor(Date.now()/600000);
 const bucket=sha(isIP(ip)?ip:"unknown")+":"+window;
 try{
 await pool.query("DELETE FROM asatidz_registration_limit WHERE expires_at<now()");
 const rate=await pool.query("INSERT INTO asatidz_registration_limit VALUES($1,1,now()+interval '20 minutes') ON CONFLICT(bucket) DO UPDATE SET hits=asatidz_registration_limit.hits+1 RETURNING hits",[bucket]);
 if(Number(rate.rows[0].hits)>10)return J({error:"Terlalu banyak percobaan. Coba lagi nanti."},429);
 const global=await pool.query("INSERT INTO asatidz_registration_limit VALUES($1,1,now()+interval '20 minutes') ON CONFLICT(bucket) DO UPDATE SET hits=asatidz_registration_limit.hits+1 RETURNING hits",["global:"+window]);
 if(Number(global.rows[0].hits)>150)return J({error:"Pendaftaran sedang sibuk. Coba lagi nanti."},429);
 const raw=await r.text();if(raw.length>12000)return J({error:"Isian terlalu besar"},413);
 let b;try{b=JSON.parse(raw)}catch{return J({error:"Format tidak valid"},400)}
 if(!b||typeof b!=="object")return J({error:"Format tidak valid"},400);
 const username=parseUsername(b.username),pw=parsePassword(b.password),nama=parseNama(b.nama),gender=parseJenisKelamin(b.jenis_kelamin),birth=parseTanggal(b.tanggal_lahir);
 const field=(v:unknown,n:number)=>typeof v==="string"&&v.trim().length>0&&v.trim().length<=n?v.trim():null;
 const place=field(b.tempat_lahir,120),phone=field(b.telepon,30),address=field(b.alamat,500);
 if(!username||!pw||pw!==b.confirmPassword||!nama||nama.length>80||!gender||!birth||birth>new Date().toISOString().slice(0,10)||!place||!phone||!address|| (b.website!==undefined&&b.website!=="") || (b.token!==undefined&&b.token!==""&&(typeof b.token!=="string"||!/^[a-f0-9]{64}$/.test(b.token))))return J({error:"Isian atau undangan tidak valid"},400);
 const hash=b.token?sha(b.token):null;
 if(hash){const valid=await pool.query("SELECT 1 FROM asatidz_undangan WHERE token_hash=$1 AND active AND expires_at>now() AND uses<max_uses",[hash]);
 if(!valid.rowCount)return J({error:"Undangan tidak berlaku. Buka /daftar untuk mendaftar tanpa undangan."},403);}
 const passwordHash=await hashPassword(pw),id=randomUUID();
 const c=await pool.connect();
 try{
 await c.query("BEGIN");
 let invitationId:string|null=null;
 if(hash){const invite=await c.query("UPDATE asatidz_undangan SET uses=uses+1 WHERE token_hash=$1 AND active AND expires_at>now() AND uses<max_uses RETURNING id",[hash]);
 if(!invite.rowCount){await c.query("ROLLBACK");return J({error:"Undangan tidak berlaku"},403)} invitationId=invite.rows[0].id;}
 await c.query("SELECT pg_advisory_xact_lock(927601)");
 const duplicate=await c.query("SELECT 1 FROM asatidz_pendaftaran WHERE status<>'rejected' AND lower(nama)=lower($1) AND tanggal_lahir=$2",[nama,birth]);
 if(duplicate.rowCount){await c.query("ROLLBACK");return J({error:"Pendaftaran sudah tercatat"},409)}
 await c.query("INSERT INTO users(id,username,password_hash,display_name,role,active,created_at) VALUES($1,$2,$3,$4,'asatidz',false,$5)",[id,username,passwordHash,nama,Math.floor(Date.now()/1000)]);
 await c.query("INSERT INTO asatidz_pendaftaran(invitation_id,user_id,nama,jenis_kelamin,tempat_lahir,tanggal_lahir,telepon,alamat) VALUES($1,$2,$3,$4,$5,$6,$7,$8)",[invitationId,id,nama,gender,place,birth,phone,address]);
 await c.query("COMMIT");return J({ok:true},201);
 }catch(e){await c.query("ROLLBACK");if((e as {code?:string}).code==="23505")return J({error:"Nama pengguna sudah dipakai"},409);throw e}finally{c.release()}
 }catch{return J({error:"Pendaftaran gagal"},500)}
}
