import {pool} from "@/lib/db";
import {registrationSameOrigin} from "@/lib/registration-origin";
import {getActor} from "@/lib/school-auth";
import {randomBytes,createHash} from "node:crypto";
import {EXTRA_ROLES} from "@/lib/rbac";
export const dynamic="force-dynamic";
const J=(v:unknown,s=200)=>Response.json(v,{status:s,headers:{"Cache-Control":"no-store"}});
class Failure extends Error{constructor(public status:number,message:string){super(message)}}
const fail=(s:number,m:string):never=>{throw new Failure(s,m)};
export async function GET(r:Request){
 const a=await getActor(r.headers.get("cookie")??"");if(a?.role!=="admin")return J({error:"Akses ditolak"},403);
 const [inv,reg,teachers,grants]=await Promise.all([
 pool.query("SELECT id,label,expires_at,max_uses,uses,active FROM asatidz_undangan ORDER BY created_at DESC"),
 pool.query("SELECT p.id,p.nama,p.jenis_kelamin,p.tempat_lahir,to_char(p.tanggal_lahir,'YYYY-MM-DD') AS tanggal_lahir,p.telepon,p.alamat,p.status,u.username FROM asatidz_pendaftaran p JOIN users u ON u.id=p.user_id ORDER BY p.created_at DESC"),
 pool.query("SELECT a.id,a.nama,a.telepon, m.user_id FROM asatidz a LEFT JOIN asatidz_akun m ON m.asatidz_id=a.id WHERE a.aktif ORDER BY a.nama"),
 pool.query("SELECT u.id,u.display_name,u.active,coalesce(array_agg(g.role) FILTER(WHERE g.role IS NOT NULL),ARRAY[]::text[]) AS roles,k.jenjang_id FROM users u LEFT JOIN user_role_grants g ON g.user_id=u.id LEFT JOIN kepala_jenjang k ON k.user_id=u.id AND k.aktif WHERE u.role='asatidz' GROUP BY u.id,k.jenjang_id ORDER BY u.display_name")
 ]);return J({invitations:inv.rows,registrations:reg.rows,teachers:teachers.rows,grants:grants.rows});
}
export async function POST(r:Request){
 if(!registrationSameOrigin(r))return J({error:"Permintaan ditolak"},403);
 const a=await getActor(r.headers.get("cookie")??"");if(a?.role!=="admin")return J({error:"Akses ditolak"},403);
 const raw=await r.text();if(raw.length>12000)return J({error:"Isian terlalu besar"},413);
 let b;try{b=JSON.parse(raw)}catch{return J({error:"Format tidak valid"},400)}
 if(!b||typeof b!=="object")return J({error:"Format tidak valid"},400);
 const c=await pool.connect();
 try{
 await c.query("BEGIN");let result:Record<string,unknown>={ok:true};let target:string;
 if(b.action==="invite"){
 const days=Number(b.days),max=Number(b.maxUses);if(!Number.isInteger(days)||days<1||days>90||!Number.isInteger(max)||max<1||max>500||typeof b.label!=="string"||!b.label.trim()||b.label.length>120)fail(400,"Undangan tidak valid");
 const token=randomBytes(32).toString("hex");
 const q=await c.query("INSERT INTO asatidz_undangan(token_hash,label,expires_at,max_uses,created_by) VALUES($1,$2,now()+$3*interval '1 day',$4,$5) RETURNING id",[createHash("sha256").update(token).digest("hex"),b.label.trim(),days,max,a.id]);
 target=q.rows[0].id;result={ok:true,link:"/daftar?token="+token};
 }else if(b.action==="revoke"){
 const q=await c.query("UPDATE asatidz_undangan SET active=false WHERE id=$1 RETURNING id",[b.id]);if(!q.rowCount)fail(404,"Undangan tidak ditemukan");target=b.id;
 }else if(b.action==="approve"||b.action==="reject"){
 const q=await c.query("SELECT * FROM asatidz_pendaftaran WHERE id=$1 AND status='pending' FOR UPDATE",[b.id]);if(!q.rowCount)fail(409,"Pendaftaran tidak tersedia");const p=q.rows[0];target=p.id;
 await c.query("SELECT pg_advisory_xact_lock(927601)");
 if(b.action==="approve"){
 let teacher=b.teacherId;
 if(teacher){const t=await c.query("SELECT id FROM asatidz WHERE id=$1 AND aktif FOR UPDATE",[teacher]);if(!t.rowCount)fail(400,"Asatidz tidak tersedia");}
 else {
 const existing=await c.query("SELECT id FROM asatidz WHERE lower(nama)=lower($1) OR (telepon<>'' AND telepon=$2)",[p.nama,p.telepon]);if(existing.rowCount)fail(409,"Data guru serupa sudah ada. Pilih master Asatidz yang sesuai.");
 const t=await c.query("INSERT INTO asatidz(nama,jenis_kelamin,tempat_lahir,tanggal_lahir,telepon,alamat) VALUES($1,$2,$3,$4,$5,$6) RETURNING id",[p.nama,p.jenis_kelamin,p.tempat_lahir,p.tanggal_lahir,p.telepon,p.alamat]);teacher=t.rows[0].id;
 }
 await c.query("INSERT INTO asatidz_akun(user_id,asatidz_id) VALUES($1,$2)",[p.user_id,teacher]);
 await c.query("UPDATE users SET active=true WHERE id=$1 AND role='asatidz'",[p.user_id]);
 }
 await c.query("UPDATE asatidz_pendaftaran SET status=$2,reviewed_by=$3,reviewed_at=now() WHERE id=$1",[p.id,b.action==="approve"?"approved":"rejected",a.id]);
 }else if(b.action==="grants"){
 target=b.userId;const roles=b.roles;if(!Array.isArray(roles)||roles.some((v:unknown)=>!(EXTRA_ROLES as readonly unknown[]).includes(v))||new Set(roles).size!==roles.length)fail(400,"Role tidak valid");
 const u=await c.query("SELECT u.id,m.asatidz_id FROM users u JOIN asatidz_akun m ON m.user_id=u.id WHERE u.id=$1 AND u.role='asatidz' AND u.active FOR UPDATE OF u",[target]);if(!u.rowCount)fail(400,"Akun Asatidz belum aktif atau belum dipetakan");
 if(roles.includes("kepala_madrasah")){
 if(!["ula","wustho"].includes(b.jenjang))fail(400,"Pilih jenjang kepala");
 const h=await c.query("SELECT id,user_id,asatidz_id FROM kepala_jenjang WHERE jenjang_id=$1 AND aktif FOR UPDATE",[b.jenjang]);if(!h.rowCount||h.rows[0].asatidz_id!==u.rows[0].asatidz_id||(h.rows[0].user_id&&h.rows[0].user_id!==target))fail(409,"Tetapkan guru sebagai kepala jenjang pada Profil Madrasah dahulu");
 await c.query("UPDATE kepala_jenjang SET user_id=NULL WHERE user_id=$1 AND aktif",[target]);await c.query("UPDATE kepala_jenjang SET user_id=$1 WHERE id=$2",[target,h.rows[0].id]);
 }else await c.query("UPDATE kepala_jenjang SET user_id=NULL WHERE user_id=$1 AND aktif",[target]);
 await c.query("DELETE FROM user_role_grants WHERE user_id=$1",[target]);for(const role of roles)await c.query("INSERT INTO user_role_grants(user_id,role,granted_by) VALUES($1,$2,$3)",[target,role,a.id]);
 await c.query("UPDATE sessions SET active_role=NULL WHERE user_id=$1",[target]);
 }else return await (async()=>{await c.query("ROLLBACK");return J({error:"Tindakan tidak valid"},400)})();
 await c.query("INSERT INTO aktivitas_log(actor_id,aksi,entitas,entitas_id,rincian) VALUES($1,$2,'registrasi-asatidz',$3,$4)",[a.id,b.action,target,JSON.stringify(b.action==="grants"?{roles:b.roles,jenjang:b.jenjang}:{})]);
 await c.query("COMMIT");return J(result);
 }catch(e){await c.query("ROLLBACK");if(e instanceof Failure)return J({error:e.message},e.status);if((e as {code?:string}).code==="23505")return J({error:"Data atau akun sudah terhubung"},409);return J({error:"Operasi gagal"},500)}finally{c.release()}
}
