import {dbErrorReply} from "./db-errors";
import {isSameOrigin,ORIGIN_REJECTED} from "./same-origin";
import { db, pool, type DiniyahDatabase } from "./db";
import { getActor } from "./school-auth";
import { isSchoolRole } from "./rbac";
import { validHeadAssignment, parseHeadJenjang } from "./jenjang-permissions";
import { hitungIuran, type JenisKelamin } from "./iuran";
import { hitungNonKhataman } from "./non-khataman";
import { hashPassword, verifyPassword } from "./password";
import { inactiveAccountMessage } from "./login-status";
import {
  canEditKhataman,
  parseDisplayName,
  parseJenisKelamin,
  parseJumlah,
  parseNama,
  parsePassword,
  parseRole,
  parseTanggal,
  parseTingkat,
  parseUsername,
  uppercaseNama,
  type Role,
  type Tingkat,
} from "./validate";

const SESSION_COOKIE = "diniyah_session";
const SESSION_SECONDS = 60 * 60 * 24 * 14;
const LOGIN_WINDOW_SECONDS = 60 * 15;
const LOGIN_LIMIT_USER = 8;
const LOGIN_LIMIT_IP = 30;

type Env = {
  DB: DiniyahDatabase;
  DINIYAH_SERVICE_TOKENS?: string;
};

type UserRow = {
  id: string;
  username: string;
  display_name: string;
  role: Role;
  jenjangId?: "ula"|"wustho"|null;
  password_hash?: string;
  active?: boolean;
};

class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export async function handleDiniyah(request: Request): Promise<Response> {
  const env: Env = {DB: db, DINIYAH_SERVICE_TOKENS: process.env.DINIYAH_SERVICE_TOKENS};
  const url = new URL(request.url);
  const started = Date.now();
  try {
    let response: Response;
    if (isSetupPath(url.pathname)) response = await handleSetup(request, env);
    else if (url.pathname.startsWith("/api/")) response = await handleApi(request, env, url);
    else response = json({error: "Tidak ditemukan."},404);
    logRequest(request,url,response.status,started);
    return response;
  } catch (error) {
    const mapped = error instanceof HttpError ? null : dbErrorReply(error);
    const status = error instanceof HttpError ? error.status : mapped ? mapped.status : 500;
    const message = error instanceof HttpError ? error.message : mapped ? mapped.error : "Terjadi kesalahan. Silakan coba lagi.";
    if (!(error instanceof HttpError) && !mapped) console.error(JSON.stringify({message:"request failed",path:url.pathname,error:error instanceof Error?error.message:String(error)}));
    logRequest(request,url,status,started);
    return json({error:message},status);
  }
}

function logRequest(request: Request, url: URL, status: number, started: number): void {
  console.log(
    JSON.stringify({
      message: "request",
      method: request.method,
      path: url.pathname,
      status,
      ms: Date.now() - started,
    }),
  );
}

async function handleApi(request: Request, env: Env, url: URL): Promise<Response> {
  const path = url.pathname.replace(/\/+$/, "") || "/";
  const method = request.method.toUpperCase();

  if (method === "GET" && path === "/api/saya") return json({ user: await publicUser(request, env) });
  if (method === "POST" && path === "/api/masuk") return login(request, env);
  if (method === "POST" && path === "/api/keluar") return logout(request, env);
  if (/^\/api\/(santri|non-khataman|cicilan)(\/|$)/.test(path)) return json({error:"Fitur iuran lama telah dipensiunkan. Gunakan modul Diniyah."},410);

  if (path.startsWith("/api/santri") || path.startsWith("/api/cicilan") || path.startsWith("/api/pengguna") || path.startsWith("/api/non-khataman")) {
    // Bearer service tokens are not sent automatically by browsers, so CSRF origin checks do not apply.
    if (!(await serviceUser(request, env))) assertSameOrigin(request);
  }

  // New rows use crypto.randomUUID(); migration 0002 seeded santri as seed-01 .. seed-26.
  const santriIdPattern = "([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|seed-\\d+)";
  const santriCicilan = path.match(new RegExp(`^/api/santri/${santriIdPattern}/cicilan$`));
  const santriId = path.match(new RegExp(`^/api/santri/${santriIdPattern}$`));
  const cicilanId = path.match(/^\/api\/cicilan\/([0-9a-f-]{36})$/);
  const penggunaId = path.match(/^\/api\/pengguna\/([0-9a-f-]{36})$/);
  const nonId = path.match(/^\/api\/non-khataman\/(non-slot-\d+|[0-9a-f-]{36})$/);
  const nonPaymentRoute = path.match(/^\/api\/non-khataman\/(non-slot-\d+|[0-9a-f-]{36})\/cicilan$/);
  const nonPaymentId = path.match(/^\/api\/non-khataman\/cicilan\/([0-9a-f-]{36})$/);

  if (method === "POST" && path === "/api/non-khataman") return createNonKhatamanRow(request, env);
  if (nonId && method === "PATCH") return updateNonKhatamanName(request, env, nonId[1]);
  if (nonId && method === "DELETE") return clearNonKhatamanRow(request, env, nonId[1]);
  if (nonPaymentRoute && method === "POST") return createNonKhatamanPayment(request, env, nonPaymentRoute[1]);
  if (nonPaymentId && method === "PATCH") return updateNonKhatamanPayment(request, env, nonPaymentId[1]);
  if (nonPaymentId && method === "DELETE") return deleteNonKhatamanPayment(request, env, nonPaymentId[1]);

  if (method === "POST" && path === "/api/santri") return createSantri(request, env);
  if (santriId && method === "PATCH") return updateSantri(request, env, santriId[1]);
  if (santriId && method === "DELETE") return deleteSantri(request, env, santriId[1]);
  if (santriCicilan && method === "POST") return createCicilan(request, env, santriCicilan[1]);
  if (cicilanId && method === "PATCH") return updateCicilan(request, env, cicilanId[1]);
  if (cicilanId && method === "DELETE") return deleteCicilan(request, env, cicilanId[1]);

  if (method === "GET" && path === "/api/pengguna") return listUsers(request, env);
  if (method === "POST" && path === "/api/pengguna") return createUser(request, env);
  if (penggunaId && method === "PATCH") return updateUser(request, env, penggunaId[1]);
  if (penggunaId && method === "DELETE") return deleteUser(request, env, penggunaId[1]);

  throw new HttpError(404, "Tidak ditemukan.");
}

async function listNonKhataman(env: Env) {
  const students = await env.DB.prepare(
    "SELECT id, nama, urutan FROM non_khataman_santri ORDER BY urutan, id",
  ).all<{ id: string; nama: string | null; urutan: number }>();
  const payments = await env.DB.prepare(
    "SELECT id, santri_id, tanggal, jumlah FROM non_khataman_cicilan ORDER BY tanggal, created_at, id",
  ).all<{ id: string; santri_id: string; tanggal: string; jumlah: number }>();
  const bySantri = new Map<string, { id: string; tanggal: string; jumlah: number }[]>();
  for (const payment of payments.results) {
    const list = bySantri.get(payment.santri_id) ?? [];
    list.push({ id: payment.id, tanggal: payment.tanggal, jumlah: payment.jumlah });
    bySantri.set(payment.santri_id, list);
  }
  return students.results.map((row) => {
    const cicilan = bySantri.get(row.id) ?? [];
    return { id: row.id, urutan: row.urutan, nama: row.nama == null ? null : uppercaseNama(row.nama), ...hitungNonKhataman(row.nama, cicilan.map((item) => item.jumlah)), cicilan };
  });
}

async function requireNonKhatamanEditor(request: Request, env: Env): Promise<UserRow> {
  const user = await currentUser(request, env);
  if (!user) throw new HttpError(401, "Masuk terlebih dahulu.");
  if (user.role !== "admin" && user.role !== "bendahara_non_khataman") {
    throw new HttpError(403, "Anda tidak memiliki izin untuk mengubah data Non-Khataman.");
  }
  return user;
}

async function assertNonKhatamanRow(env: Env, id: string, requireName = false) {
  const row = await env.DB.prepare("SELECT id, nama FROM non_khataman_santri WHERE id = ?")
    .bind(id).first<{ id: string; nama: string | null }>();
  if (!row) throw new HttpError(404, "Baris Non-Khataman tidak ditemukan.");
  if (requireName && !row.nama) throw new HttpError(400, "Isi nama santri terlebih dahulu.");
  return row;
}

async function createNonKhatamanRow(request: Request, env: Env): Promise<Response> {
  await requireNonKhatamanEditor(request, env);
  const id = crypto.randomUUID();
  // Atomic slot allocation prevents concurrent editors from assigning the same number.
  await env.DB.prepare(
    "INSERT INTO non_khataman_santri (id, urutan, nama, created_at) VALUES (?, (SELECT COALESCE(MAX(urutan), 0) + 1 FROM non_khataman_santri), NULL, ?)",
  ).bind(id, now()).run();
  return json({ ok: true, id }, 201);
}

async function updateNonKhatamanName(request: Request, env: Env, id: string): Promise<Response> {
  await requireNonKhatamanEditor(request, env);
  await assertNonKhatamanRow(env, id);
  const nama = parseNama(asRecord(await readJson(request)).nama);
  if (!nama) throw new HttpError(400, "Nama wajib diisi.");
  await env.DB.prepare("UPDATE non_khataman_santri SET nama = ? WHERE id = ?").bind(nama, id).run();
  return json({ ok: true });
}

async function clearNonKhatamanRow(request: Request, env: Env, id: string): Promise<Response> {
  await requireNonKhatamanEditor(request, env);
  await assertNonKhatamanRow(env, id);
  // Keep row number stable; clear both name and its payments.
  await env.DB.batch([
    env.DB.prepare("DELETE FROM non_khataman_cicilan WHERE santri_id = ?").bind(id),
    env.DB.prepare("UPDATE non_khataman_santri SET nama = NULL WHERE id = ?").bind(id),
  ]);
  return json({ ok: true });
}

async function createNonKhatamanPayment(request: Request, env: Env, santriId: string): Promise<Response> {
  await requireNonKhatamanEditor(request, env);
  await assertNonKhatamanRow(env, santriId, true);
  const payment = cicilanInput(await readJson(request));
  const id = crypto.randomUUID();
  await env.DB.prepare("INSERT INTO non_khataman_cicilan (id, santri_id, tanggal, jumlah, created_at) VALUES (?, ?, ?, ?, ?)")
    .bind(id, santriId, payment.tanggal, payment.jumlah, now()).run();
  return json({ ok: true, id }, 201);
}

async function assertNonKhatamanPayment(env: Env, id: string): Promise<void> {
  const row = await env.DB.prepare("SELECT id FROM non_khataman_cicilan WHERE id = ?").bind(id).first();
  if (!row) throw new HttpError(404, "Cicilan Non-Khataman tidak ditemukan.");
}

async function updateNonKhatamanPayment(request: Request, env: Env, id: string): Promise<Response> {
  await requireNonKhatamanEditor(request, env);
  await assertNonKhatamanPayment(env, id);
  const payment = cicilanInput(await readJson(request));
  await env.DB.prepare("UPDATE non_khataman_cicilan SET tanggal = ?, jumlah = ? WHERE id = ?")
    .bind(payment.tanggal, payment.jumlah, id).run();
  return json({ ok: true });
}

async function deleteNonKhatamanPayment(request: Request, env: Env, id: string): Promise<Response> {
  await requireNonKhatamanEditor(request, env);
  await assertNonKhatamanPayment(env, id);
  await env.DB.prepare("DELETE FROM non_khataman_cicilan WHERE id = ?").bind(id).run();
  return json({ ok: true });
}

async function listSantri(env: Env) {
  const santri = await env.DB.prepare(
    "SELECT id, nama, jenis_kelamin, tingkat FROM santri ORDER BY urutan, id",
  ).all<{ id: string; nama: string; jenis_kelamin: JenisKelamin | null; tingkat: Tingkat | null }>();
  const cicilan = await env.DB.prepare(
    "SELECT id, santri_id, tanggal, jumlah FROM cicilan ORDER BY tanggal, created_at, id",
  ).all<{ id: string; santri_id: string; tanggal: string; jumlah: number }>();
  const bySantri = new Map<string, { id: string; tanggal: string; jumlah: number }[]>();
  for (const row of cicilan.results) {
    const list = bySantri.get(row.santri_id) ?? [];
    list.push({ id: row.id, tanggal: row.tanggal, jumlah: row.jumlah });
    bySantri.set(row.santri_id, list);
  }
  return santri.results.map((row) => {
    const payments = bySantri.get(row.id) ?? [];
    const hasil = hitungIuran(
      row.jenis_kelamin,
      payments.map((item) => item.jumlah),
    );
    return {
      id: row.id,
      nama: uppercaseNama(row.nama),
      jenisKelamin: row.jenis_kelamin,
      tingkat: row.tingkat,
      bayar: hasil.bayar,
      sisa: hasil.sisa,
      keterangan: hasil.keterangan,
      cicilan: payments,
    };
  });
}

async function createSantri(request: Request, env: Env): Promise<Response> {
  await requireEditor(request, env);
  const body = await readJson(request);
  const record = santriInput(body);
  const id = crypto.randomUUID();
  await env.DB.prepare(
    "INSERT INTO santri (id, nama, jenis_kelamin, tingkat, urutan, created_at) VALUES (?, ?, ?, ?, ?, ?)",
  )
    .bind(id, record.nama, record.jenisKelamin, record.tingkat, await nextUrutan(env), now())
    .run();
  return json({ ok: true, id }, 201);
}

async function updateSantri(request: Request, env: Env, id: string): Promise<Response> {
  await requireEditor(request, env);
  await assertSantri(env, id);
  const record = santriInput(await readJson(request));
  await env.DB.prepare("UPDATE santri SET nama = ?, jenis_kelamin = ?, tingkat = ? WHERE id = ?")
    .bind(record.nama, record.jenisKelamin, record.tingkat, id)
    .run();
  return json({ ok: true });
}

async function deleteSantri(request: Request, env: Env, id: string): Promise<Response> {
  await requireEditor(request, env);
  await assertSantri(env, id);
  await env.DB.prepare("DELETE FROM santri WHERE id = ?").bind(id).run();
  return json({ ok: true });
}

async function createCicilan(request: Request, env: Env, santriId: string): Promise<Response> {
  await requireEditor(request, env);
  await assertSantri(env, santriId);
  const payment = cicilanInput(await readJson(request));
  const id = crypto.randomUUID();
  await env.DB.prepare(
    "INSERT INTO cicilan (id, santri_id, tanggal, jumlah, created_at) VALUES (?, ?, ?, ?, ?)",
  )
    .bind(id, santriId, payment.tanggal, payment.jumlah, now())
    .run();
  return json({ ok: true, id }, 201);
}

async function updateCicilan(request: Request, env: Env, id: string): Promise<Response> {
  await requireEditor(request, env);
  await assertCicilan(env, id);
  const payment = cicilanInput(await readJson(request));
  await env.DB.prepare("UPDATE cicilan SET tanggal = ?, jumlah = ? WHERE id = ?")
    .bind(payment.tanggal, payment.jumlah, id)
    .run();
  return json({ ok: true });
}

async function deleteCicilan(request: Request, env: Env, id: string): Promise<Response> {
  await requireEditor(request, env);
  await assertCicilan(env, id);
  await env.DB.prepare("DELETE FROM cicilan WHERE id = ?").bind(id).run();
  return json({ ok: true });
}

function santriInput(body: unknown): { nama: string; jenisKelamin: JenisKelamin | null; tingkat: Tingkat | null } {
  const record = asRecord(body);
  const nama = parseNama(record.nama);
  if (!nama) throw new HttpError(400, "Nama wajib diisi.");
  return { nama, jenisKelamin: optionalChoice(record.jenisKelamin, parseJenisKelamin, "Pilih L atau P."), tingkat: optionalChoice(record.tingkat, parseTingkat, "Pilih tingkat.") };
}

function optionalChoice<T extends string>(value: unknown, parse: (value: unknown) => T | null, message: string): T | null {
  if (value == null || value === "") return null;
  const parsed = parse(value);
  if (!parsed) throw new HttpError(400, message);
  return parsed;
}

async function nextUrutan(env: Env): Promise<number> {
  const row = await env.DB.prepare("SELECT COALESCE(MAX(urutan), 0) AS n FROM santri").first<{ n: number }>();
  return Number(row?.n ?? 0) + 1;
}

function cicilanInput(body: unknown): { tanggal: string; jumlah: number } {
  const record = asRecord(body);
  const tanggal = parseTanggal(record.tanggal);
  const jumlah = parseJumlah(record.jumlah);
  if (!tanggal) throw new HttpError(400, "Tanggal transaksi tidak valid.");
  if (jumlah == null) throw new HttpError(400, "Jumlah cicilan harus lebih dari nol.");
  return { tanggal, jumlah };
}

async function assertSantri(env: Env, id: string): Promise<void> {
  const row = await env.DB.prepare("SELECT id FROM santri WHERE id = ?").bind(id).first();
  if (!row) throw new HttpError(404, "Santri tidak ditemukan.");
}

async function assertCicilan(env: Env, id: string): Promise<void> {
  const row = await env.DB.prepare("SELECT id FROM cicilan WHERE id = ?").bind(id).first();
  if (!row) throw new HttpError(404, "Cicilan tidak ditemukan.");
}

async function listUsers(request: Request, env: Env): Promise<Response> {
  await requireAdmin(request, env);
  const rows=await env.DB.prepare(
    "SELECT u.id,u.username,u.display_name,u.role,u.active,k.jenjang_id FROM users u LEFT JOIN kepala_jenjang k ON k.user_id=u.id AND k.aktif ORDER BY LOWER(u.display_name),u.username"
  ).all<UserRow & {jenjang_id:string|null}>();
  return json({items:rows.results.map(row=>({
    id:row.id,username:row.username,displayName:row.display_name,role:row.role,
    jenjangId:row.role==="kepala_madrasah"?row.jenjang_id:null,active:row.active!==false
  }))});
}

async function bindHeadAccount(client:import("pg").PoolClient,id:string,jenjangId:"ula"|"wustho"|null):Promise<void>{
  if(jenjangId){
    const head=await client.query<{id:string;user_id:string|null}>(
      "SELECT id,user_id FROM kepala_jenjang WHERE jenjang_id=$1 AND aktif FOR UPDATE",[jenjangId]
    );
    if(!head.rowCount)throw new HttpError(409,"Kepala madrasah jenjang ini belum ditetapkan pada Profil Madrasah.");
    if(head.rows[0].user_id && head.rows[0].user_id!==id)
      throw new HttpError(409,"Jenjang ini sudah terhubung dengan akun kepala madrasah lain. Lepaskan dahulu melalui Profil Madrasah.");
    await client.query("UPDATE kepala_jenjang SET user_id=NULL WHERE user_id=$1 AND aktif",[id]);
    await client.query("UPDATE kepala_jenjang SET user_id=$1 WHERE id=$2",[id,head.rows[0].id]);
  }else{
    await client.query("UPDATE kepala_jenjang SET user_id=NULL WHERE user_id=$1 AND aktif",[id]);
  }
}

async function createUser(request:Request,env:Env):Promise<Response>{
  const actor=await requireAdmin(request,env),input=await userInput(await readJson(request),true);
  if(!input.password)throw new HttpError(400,"Kata sandi minimal 8 karakter.");
  const id=crypto.randomUUID(),passwordHash=await hashPassword(input.password);
  const client=await pool.connect();
  try{
    await client.query("BEGIN");
    await client.query("INSERT INTO users(id,username,password_hash,display_name,role,active,created_at) VALUES($1,$2,$3,$4,$5,$6,$7)",[id,input.username,passwordHash,input.displayName,input.role,input.active,now()]);
    await bindHeadAccount(client,id,input.jenjangId);
    await client.query("INSERT INTO aktivitas_log(actor_id,aksi,entitas,entitas_id,rincian) VALUES($1,'tambah','pengguna',$2,$3::jsonb)",[actor.id,id,JSON.stringify({username:input.username,role:input.role,jenjangId:input.jenjangId})]);
    await client.query("COMMIT");
  }catch(error){
    await client.query("ROLLBACK");
    if(isUniqueError(error))throw new HttpError(409,"Nama pengguna sudah dipakai atau akun kepala jenjang sudah terhubung.");
    throw error;
  }finally{client.release();}
  return json({ok:true,id},201);
}

async function updateUser(request:Request,env:Env,id:string):Promise<Response>{
  const actor=await requireAdmin(request,env),input=await userInput(await readJson(request),false);
  if(actor.id===id&&!input.active)throw new HttpError(400,"Akun sendiri tidak dapat dinonaktifkan.");
  const passwordHash=input.password?await hashPassword(input.password):null;
  const client=await pool.connect();
  try{
    await client.query("BEGIN");
    const old=await client.query<{role:Role;active:boolean}>("SELECT role,active FROM users WHERE id=$1 FOR UPDATE",[id]);
    if(!old.rowCount)throw new HttpError(404,"Pengguna tidak ditemukan.");
    const previous=old.rows[0];
    if(previous.role==="admin"&&previous.active&&(input.role!=="admin"||!input.active)){
      const admins=await client.query<{n:string}>("SELECT COUNT(*)::text AS n FROM users WHERE role='admin' AND active");
      if(Number(admins.rows[0].n)<=1)throw new HttpError(400,"Tidak dapat menghapus atau menurunkan admin terakhir.");
    }
    await client.query("UPDATE users SET username=$2,display_name=$3,role=$4,active=$5,password_hash=coalesce($6,password_hash) WHERE id=$1",[id,input.username,input.displayName,input.role,input.active,passwordHash]);
    await bindHeadAccount(client,id,input.jenjangId);
    if(passwordHash||!input.active||input.role!==previous.role)
      await client.query("DELETE FROM sessions WHERE user_id=$1",[id]);
    await client.query("INSERT INTO aktivitas_log(actor_id,aksi,entitas,entitas_id,rincian) VALUES($1,'ubah','pengguna',$2,$3::jsonb)",[actor.id,id,JSON.stringify({username:input.username,role:input.role,jenjangId:input.jenjangId,active:input.active,passwordChanged:Boolean(passwordHash)})]);
    await client.query("COMMIT");
  }catch(error){
    await client.query("ROLLBACK");
    if(isUniqueError(error))throw new HttpError(409,"Nama pengguna sudah dipakai atau akun kepala jenjang sudah terhubung.");
    throw error;
  }finally{client.release();}
  if(actor.id===id && input.role!==actor.role)
    return json({ok:true,user:{id,username:input.username,displayName:input.displayName,role:input.role}});
  return json({ok:true});
}

async function deleteUser(request: Request, env: Env, id: string): Promise<Response> {
  const actor = await requireAdmin(request, env);
  if (actor.id === id) throw new HttpError(400, "Tidak dapat menghapus akun yang sedang dipakai.");
  const existing = await env.DB.prepare("SELECT id, role FROM users WHERE id = ?").bind(id).first<UserRow>();
  if (!existing) throw new HttpError(404, "Pengguna tidak ditemukan.");
  if (existing.role === "admin") await assertNotLastAdmin(env);
  // Deleting a user would blank actor_id on exam/publication rows (ON DELETE SET NULL). Keep that trail intact.
  const trail = await env.DB.prepare(
    "SELECT (SELECT count(*) FROM ujian_publikasi WHERE actor_id = ?) + (SELECT count(*) FROM ujian_riwayat_publikasi WHERE actor_id = ?) + (SELECT count(*) FROM penilaian_nilai WHERE diinput_oleh = ?) + (SELECT count(*) FROM ujian_detail_koreksi WHERE actor_id = ?) + (SELECT count(*) FROM rapor_pengesahan WHERE batal_oleh = ? OR disahkan_oleh = ?) AS n"
  ).bind(id, id, id, id, id, id).first<{ n: number | string }>();
  if (Number(trail?.n ?? 0) > 0) throw new HttpError(409, "Akun ini tercatat sebagai penginput nilai atau publikasi ujian. Nonaktifkan akun saja agar jejak nilai tetap utuh.");
  await env.DB.prepare("DELETE FROM users WHERE id = ?").bind(id).run();
  await env.DB.prepare("INSERT INTO aktivitas_log(actor_id,aksi,entitas,entitas_id,rincian) VALUES(?, 'hapus', 'pengguna', ?, '{}'::jsonb)").bind(actor.id,id).run();
  return json({ ok: true });
}

async function userInput(body: unknown, creating: boolean) {
  const record = asRecord(body);
  const username = parseUsername(record.username);
  const displayName = parseDisplayName(record.displayName);
  const role = parseRole(record.role);
  const passwordText = record.password;
  if (!username) throw new HttpError(400, "Nama pengguna 3–32 karakter: huruf, angka, titik, atau garis bawah.");
  if (!displayName) throw new HttpError(400, "Nama tampilan wajib diisi.");
  if (!role || !isSchoolRole(role)) throw new HttpError(400, "Pilih peran.");
  let password: string | null = null;
  if (typeof passwordText === "string" && passwordText.length > 0) {
    password = parsePassword(passwordText);
    if (!password) throw new HttpError(400, "Kata sandi minimal 8 karakter.");
  } else if (creating) {
    throw new HttpError(400, "Kata sandi minimal 8 karakter.");
  }
  const active = record.active === undefined ? true : record.active;
  if (typeof active !== "boolean") throw new HttpError(400,"Status pengguna harus aktif atau nonaktif.");
  const jenjangId=role==="kepala_madrasah"?parseHeadJenjang(record.jenjangId):null;
  if(role==="kepala_madrasah"&&!jenjangId)throw new HttpError(400,"Pilih Kepala Madrasah Ula atau Wustho.");
  if(role!=="kepala_madrasah"&&record.jenjangId!==null&&record.jenjangId!==undefined&&record.jenjangId!=="")throw new HttpError(400,"Jenjang hanya untuk Kepala Madrasah.");
  return { username, displayName, role, jenjangId, password, active };
}

async function assertNotLastAdmin(env: Env): Promise<void> {
  const row = await env.DB.prepare("SELECT COUNT(*) AS n FROM users WHERE role = 'admin' AND active=true").first<{ n: number }>();
  if (Number(row?.n ?? 0) <= 1) throw new HttpError(400, "Tidak dapat menghapus atau menurunkan admin terakhir.");
}

async function login(request: Request, env: Env): Promise<Response> {
  assertSameOrigin(request);
  const body = asRecord(await readJson(request));
  const username = parseUsername(body.username) ?? "";
  const password = typeof body.password === "string" ? body.password : "";
  if (password.length > 72) throw new HttpError(401, "Nama pengguna atau kata sandi salah.");
  const ip = request.headers.get("CF-Connecting-IP") ?? "local";
  const current = now();
  await env.DB.prepare("DELETE FROM login_attempts WHERE created_at < ?")
    .bind(current - 60 * 60 * 24)
    .run();
  if (username) {
    const byUser = await env.DB.prepare(
      "SELECT COUNT(*) AS n FROM login_attempts WHERE username = ? AND created_at > ?",
    )
      .bind(username, current - LOGIN_WINDOW_SECONDS)
      .first<{ n: number }>();
    const byIp = await env.DB.prepare(
      "SELECT COUNT(*) AS n FROM login_attempts WHERE ip = ? AND created_at > ?",
    )
      .bind(ip, current - LOGIN_WINDOW_SECONDS)
      .first<{ n: number }>();
    if (Number(byUser?.n ?? 0) >= LOGIN_LIMIT_USER || Number(byIp?.n ?? 0) >= LOGIN_LIMIT_IP) {
      throw new HttpError(429, "Terlalu banyak percobaan. Coba lagi nanti.");
    }
  }
  const user = username
    ? await env.DB.prepare(
        "SELECT id, username, display_name, role, password_hash FROM users WHERE username = ?",
      )
        .bind(username)
        .first<UserRow>()
    : null;
  const valid = user?.password_hash ? await verifyPassword(password, user.password_hash) : await burnHash(password);
  if (valid && user) {
    const status = await env.DB.prepare(
      "SELECT u.active, (SELECT p.status FROM asatidz_pendaftaran p WHERE p.user_id = u.id ORDER BY p.created_at DESC LIMIT 1) AS registration_status FROM users u WHERE u.id = ?",
    ).bind(user.id).first<{active:boolean;registration_status:string|null}>();
    // Reached only after the password matched, so these messages never reveal whether an account exists.
    if (!status?.active) throw new HttpError(403,inactiveAccountMessage(status?.registration_status));
  }
  if (!user || !valid) {
    if (username) {
      await env.DB.prepare("INSERT INTO login_attempts (username, ip, created_at) VALUES (?, ?, ?)")
        .bind(username, ip, current)
        .run();
    }
    throw new HttpError(401, "Nama pengguna atau kata sandi salah.");
  }
  if (user.role === "kepala_madrasah") {
    const linked = await env.DB.prepare("SELECT jenjang_id FROM kepala_jenjang WHERE user_id = ? AND aktif")
      .bind(user.id).first<{jenjang_id:string}>();
    if (!validHeadAssignment(user.role, linked?.jenjang_id)) throw new HttpError(403, "Akun kepala madrasah belum ditetapkan ke jenjang oleh Admin.");
  }
  await env.DB.prepare("DELETE FROM login_attempts WHERE username = ?").bind(username).run();
  await env.DB.prepare("DELETE FROM sessions WHERE user_id = ? AND expires_at <= ?").bind(user.id, current).run();
  return json({ user: toPublic(user) }, 200, await issueSession(env, user, request));
}

async function logout(request: Request, env: Env): Promise<Response> {
  assertSameOrigin(request);
  const token = readCookie(request, SESSION_COOKIE);
  if (token) {
    await env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(await sha256Hex(token)).run();
  }
  return json({ ok: true }, 200, sessionCookie("", request, 0));
}

async function burnHash(password: string): Promise<false> {
  await hashPassword(password || "kosong");
  return false;
}

async function requireEditor(request: Request, env: Env): Promise<UserRow> {
  const user = await currentUser(request, env);
  if (!user) throw new HttpError(401, "Masuk terlebih dahulu.");
  if (!canEditKhataman(user.role)) throw new HttpError(403, "Anda tidak memiliki izin untuk mengubah data Khataman.");
  return user;
}

async function requireAdmin(request: Request, env: Env): Promise<UserRow> {
  const user = await currentUser(request, env);
  if (!user) throw new HttpError(401, "Masuk terlebih dahulu.");
  if (user.role !== "admin") throw new HttpError(403, "Halaman ini hanya untuk Admin.");
  return user;
}

async function publicUser(request: Request, env: Env) {
  const user = await currentUser(request, env);
  return user ? toPublic(user) : null;
}

function toPublic(user: UserRow) {
  return { id: user.id, username: user.username, displayName: user.display_name, role: user.role, jenjangId: user.jenjangId??null };
}

const serviceCache = new WeakMap<Request, UserRow | null>();

/** Resolve `Authorization: Bearer <token>` against DINIYAH_SERVICE_TOKENS (constant-time compare). */
async function serviceUser(request: Request, env: Env): Promise<UserRow | null> {
  if (serviceCache.has(request)) return serviceCache.get(request) ?? null;
  let user: UserRow | null = null;
  const header = request.headers.get("Authorization");
  if (header?.startsWith("Bearer ")) {
    const presented = header.slice(7).trim();
    if (presented) {
      const presentedHash = await sha256Hex(presented);
      for (const [name, token] of serviceTokens(env)) {
        if (timingSafeEqual(presentedHash, await sha256Hex(token)) && !user) {
          user = { id: `service:${name}`, username: name, display_name: `Layanan ${name}`, role: "admin" };
        }
      }
      if (!user) throw new HttpError(401, "Token layanan tidak valid.");
      if (request.method !== "GET") {
        console.log(JSON.stringify({ message: "service write", actor: user.id, method: request.method, path: new URL(request.url).pathname }));
      }
    }
  }
  serviceCache.set(request, user);
  return user;
}

function serviceTokens(env: Env): [string, string][] {
  if (!env.DINIYAH_SERVICE_TOKENS) return [];
  try {
    const parsed = JSON.parse(env.DINIYAH_SERVICE_TOKENS) as unknown;
    return Object.entries(asRecord(parsed)).filter(
      (entry): entry is [string, string] =>
        /^[a-z0-9_-]{1,32}$/.test(entry[0]) && typeof entry[1] === "string" && entry[1].length >= 32,
    );
  } catch {
    console.error(JSON.stringify({ message: "DINIYAH_SERVICE_TOKENS is not valid JSON" }));
    return [];
  }
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function currentUser(request: Request, env: Env): Promise<UserRow | null> {
  const service = await serviceUser(request, env);
  if (service) return service;
  const token = readCookie(request, SESSION_COOKIE);
  if (!token) return null;
  const row = await env.DB.prepare(
    `SELECT u.id, u.username, u.display_name, u.role
     FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ? AND s.expires_at > ? AND u.active = true`,
  )
    .bind(await sha256Hex(token), now())
    .first<UserRow>();
  if (row?.role === "kepala_madrasah") {
    const linked = await env.DB.prepare("SELECT jenjang_id FROM kepala_jenjang WHERE user_id = ? AND aktif")
      .bind(row.id).first<{jenjang_id:string}>();
    if (!validHeadAssignment(row.role, linked?.jenjang_id)) return null;
  }
  if(!row)return null;
  const actor=await getActor(request.headers.get("cookie")??"");
  return actor?{...row,role:actor.role,jenjangId:parseHeadJenjang(actor.jenjangId)}:null;
}

function assertSameOrigin(request: Request): void {
  if (!isSameOrigin(request)) throw new HttpError(403, ORIGIN_REJECTED);
}

async function readJson(request: Request): Promise<unknown> {
  const text = await request.text();
  if (text.length > 20_000) throw new HttpError(413, "Isian terlalu besar.");
  if (!text) return {};
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new HttpError(400, "Format data tidak valid.");
  }
}

function asRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return value as Record<string, unknown>;
}

function readCookie(request: Request, name: string): string | null {
  const header = request.headers.get("Cookie");
  if (!header) return null;
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return decodeURIComponent(rest.join("="));
  }
  return null;
}

function sessionCookie(token: string, request: Request, maxAge: number): string {
  const secure = new URL(request.url).protocol === "https:";
  const parts = [
    `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
    "HttpOnly",
    "Path=/",
    "SameSite=Lax",
    `Max-Age=${maxAge}`,
  ];
  if (secure) parts.push("Secure");
  return parts.join("; ");
}

function newToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function now(): number {
  return Math.floor(Date.now() / 1000);
}

function isUniqueError(error: unknown): boolean {
  return error instanceof Error && /unique/i.test(error.message);
}

function isSetupPath(pathname: string): boolean {
  const path = pathname.replace(/\/+$/, "") || "/";
  return path === "/setup";
}

async function handleSetup(request: Request, env: Env): Promise<Response> {
  const method = request.method.toUpperCase();
  if (method !== "GET" && method !== "POST") return new Response(null, { status: 405, headers: { Allow: "GET, POST" } });
  if (await userCount(env) > 0) return Response.redirect(new URL("/masuk/", request.url), 302);
  if (method === "GET") return setupPage();
  assertSameOrigin(request);
  const form = await readForm(request);
  const setupKey = process.env.DINIYAH_SETUP_KEY || "";
  if (!setupKey || !form.setupKey || !timingSafeEqual(await sha256Hex(form.setupKey), await sha256Hex(setupKey))) {
    throw new HttpError(403, "Kode aktivasi Diniyah tidak valid.");
  }
  const username = parseUsername(form.username);
  const displayName = parseDisplayName(form.displayName);
  const password = parsePassword(form.password);
  let error = "";
  if (!username) error = "Nama pengguna 3–32 karakter: huruf, angka, titik, atau garis bawah.";
  else if (!displayName) error = "Nama tampilan wajib diisi.";
  else if (!password) error = "Kata sandi minimal 8 karakter.";
  else if (form.password !== form.confirm) error = "Konfirmasi kata sandi tidak sama.";
  if (error || !username || !displayName || !password) {
    return setupPage({ error, username: form.username, displayName: form.displayName });
  }
  const id = crypto.randomUUID();
  const inserted = await env.DB.prepare(
    `INSERT INTO users (id, username, password_hash, display_name, role, created_at)
     SELECT ?, ?, ?, ?, 'admin', ?
     WHERE (SELECT COUNT(*) FROM users) = 0`,
  )
    .bind(id, username, await hashPassword(password), displayName, now())
    .run();
  if (Number(inserted.meta.changes ?? 0) === 0) return Response.redirect(new URL("/masuk/", request.url), 302);
  const user = await env.DB.prepare(
    "SELECT id, username, display_name, role, active FROM users WHERE id = ?",
  )
    .bind(id)
    .first<UserRow>();
  if (!user) return Response.redirect(new URL("/masuk/", request.url), 302);
  const headers = new Headers({ Location: "/" });
  headers.set("Set-Cookie", await issueSession(env, user, request));
  return new Response(null, { status: 303, headers });
}

async function userCount(env: Env): Promise<number> {
  const row = await env.DB.prepare("SELECT COUNT(*) AS n FROM users").first<{ n: number }>();
  return Number(row?.n ?? 0);
}

async function issueSession(env: Env, user: UserRow, request: Request): Promise<string> {
  const current = now();
  const token = newToken();
  await env.DB.prepare(
    "INSERT INTO sessions (id, user_id, token_hash, expires_at, created_at) VALUES (?, ?, ?, ?, ?)",
  )
    .bind(crypto.randomUUID(), user.id, await sha256Hex(token), current + SESSION_SECONDS, current)
    .run();
  return sessionCookie(token, request, SESSION_SECONDS);
}

async function readForm(request: Request): Promise<{ username: string; displayName: string; password: string; confirm: string; setupKey: string }> {
  const text = await request.text();
  if (text.length > 20_000) throw new HttpError(413, "Isian terlalu besar.");
  const params = new URLSearchParams(text);
  return {
    username: params.get("username") ?? "",
    displayName: params.get("displayName") ?? "",
    password: params.get("password") ?? "",
    confirm: params.get("confirm") ?? "",
    setupKey: params.get("setupKey") ?? "",
  };
}

function setupPage(values?: { error?: string; username?: string; displayName?: string }): Response {
  const error = values?.error ? `<p class="alert" role="alert">${escapeHtml(values.error)}</p>` : "";
  const username = escapeHtml(values?.username ?? "");
  const displayName = escapeHtml(values?.displayName ?? "");
  const html = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Admin pertama — Diniyah</title>
  <style>
    body { margin: 0; font-family: "Segoe UI", sans-serif; background: #f3ecdf; color: #1c1914; }
    main { max-width: 28rem; margin: 2rem auto; padding: 1rem; }
    form { background: #fffdf8; border: 1px solid #e4d5b8; border-top: 4px solid #c6a15b; border-radius: 0.9rem; padding: 1.1rem; }
    h1 { font-family: Georgia, serif; color: #0c3328; margin: 0 0 0.4rem; }
    p { color: #5e564c; }
    label { display: grid; gap: 0.3rem; font-weight: 700; color: #0c3328; margin: 0.75rem 0; }
    input { font: inherit; font-size: 16px; min-height: 2.75rem; border: 1px solid #d9c7a0; border-radius: 0.55rem; padding: 0.4rem 0.65rem; }
    button { min-height: 2.75rem; border: 0; border-radius: 0.7rem; background: #144236; color: #f6edd8; font: inherit; font-weight: 700; padding: 0.4rem 1rem; }
    .alert { background: #f8e4e6; color: #8f1d2c; border-radius: 0.55rem; padding: 0.6rem 0.7rem; }
  </style>
</head>
<body>
  <main>
    <form method="post" action="/setup">
      <h1>Admin pertama</h1>
      <p>Gunakan kode aktivasi khusus aplikasi Diniyah.</p>
      <label>Kode aktivasi
        <input name="setupKey" type="password" autocomplete="off" required>
      </label>
      <p>Formulir ini hanya tersedia selama belum ada pengguna.</p>
      ${error}
      <label>Nama pengguna
        <input name="username" autocomplete="username" required value="${username}">
      </label>
      <label>Nama tampilan
        <input name="displayName" autocomplete="name" required value="${displayName}">
      </label>
      <label>Kata sandi
        <input name="password" type="password" autocomplete="new-password" required>
      </label>
      <label>Konfirmasi kata sandi
        <input name="confirm" type="password" autocomplete="new-password" required>
      </label>
      <button type="submit">Buat admin</button>
    </form>
  </main>
</body>
</html>`;
  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

function escapeHtml(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

function json(body: unknown, status = 200, setCookie?: string): Response {
  const headers = new Headers({
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  if (setCookie) headers.set("Set-Cookie", setCookie);
  return new Response(JSON.stringify(body), { status, headers });
}
