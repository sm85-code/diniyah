import {beforeAll,beforeEach,describe,expect,it,vi} from "vitest";
import {inactiveAccountMessage,MSG_INACTIVE,MSG_PENDING,MSG_REJECTED} from "./login-status";

describe("inactiveAccountMessage",()=>{
 it("maps registration status to a clear message",()=>{
  expect(inactiveAccountMessage("pending")).toBe("Pendaftaran masih menunggu persetujuan Admin.");
  expect(inactiveAccountMessage("rejected")).toBe("Pendaftaran ditolak. Hubungi Admin madrasah.");
 });
 it("keeps the generic message for other inactive accounts",()=>{
  expect(inactiveAccountMessage(null)).toBe(MSG_INACTIVE);
  expect(inactiveAccountMessage(undefined)).toBe(MSG_INACTIVE);
  expect(inactiveAccountMessage("approved")).toBe("Akun ini tidak aktif.");
  expect(inactiveAccountMessage("")).toBe("Akun ini tidak aktif.");
 });
});

type Scenario={user:{id:string;username:string;display_name:string;role:string;password_hash:string}|null;active:boolean;registration:string|null};
let scenario:Scenario;
let failedAttempts:number;
let activeLookups:number;

vi.mock("server-only",()=>({}));
vi.mock("./school-auth",()=>({getActor:async()=>null}));
vi.mock("./db",()=>{
 const statement=(sql:string)=>({bind:()=>({
  first:async()=>{
   if(sql.includes("COUNT(*) AS n FROM login_attempts"))return {n:0};
   if(sql.includes("FROM users WHERE username"))return scenario.user;
   if(sql.includes("registration_status")){activeLookups+=1;return {active:scenario.active,registration_status:scenario.registration};}
   return null;
  },
  all:async()=>({results:[]}),
  run:async()=>{if(sql.includes("INSERT INTO login_attempts"))failedAttempts+=1;return {meta:{changes:1}};},
 })});
 return {db:{prepare:statement},pool:{query:async()=>({rows:[],rowCount:0}),connect:async()=>({query:async()=>({rows:[],rowCount:0}),release(){}})}};
});

describe("POST /api/masuk with inactive accounts",()=>{
 let hash:string;
 let handleDiniyah:(r:Request)=>Promise<Response>;
 beforeAll(async()=>{
  const {hashPassword}=await import("./password");
  hash=await hashPassword("password-benar-123");
  ({handleDiniyah}=await import("./server-api"));
 });
 beforeEach(()=>{failedAttempts=0;activeLookups=0;});
 const login=async(username:string,password:string)=>{
  const res=await handleDiniyah(new Request("https://diniyah.banihusen.web.id/api/masuk",{method:"POST",headers:{Origin:"https://diniyah.banihusen.web.id","Content-Type":"application/json"},body:JSON.stringify({username,password})}));
  return {status:res.status,body:await res.json() as {error?:string},cookie:res.headers.get("set-cookie")};
 };
 const account=(registration:string|null,active=false):Scenario=>({user:{id:"u1",username:"uji_guru",display_name:"Uji",role:"asatidz",password_hash:hash},active,registration});

 it("tells a pending applicant that approval is awaited",async()=>{
  scenario=account("pending");
  const r=await login("uji_guru","password-benar-123");
  expect(r.status).toBe(403);expect(r.body.error).toBe(MSG_PENDING);expect(r.cookie).toBeNull();
 });
 it("tells a rejected applicant to contact the Admin",async()=>{
  scenario=account("rejected");
  const r=await login("uji_guru","password-benar-123");
  expect(r.status).toBe(403);expect(r.body.error).toBe(MSG_REJECTED);expect(r.cookie).toBeNull();
 });
 it("keeps the generic message for other inactive accounts",async()=>{
  scenario=account(null);
  expect((await login("uji_guru","password-benar-123")).body.error).toBe("Akun ini tidak aktif.");
  scenario=account("approved");
  expect((await login("uji_guru","password-benar-123")).body.error).toBe("Akun ini tidak aktif.");
 });
 it("does not reveal pending or rejected status when the password is wrong",async()=>{
  for(const registration of ["pending","rejected",null]){
   scenario=account(registration);
   const wrong=await login("uji_guru","password-salah-123");
   expect(wrong.status).toBe(401);expect(wrong.body.error).toBe("Nama pengguna atau kata sandi salah.");
  }
  expect(activeLookups).toBe(0);
  expect(failedAttempts).toBe(3);
 });
 it("answers an unknown username exactly like a wrong password",async()=>{
  scenario={user:null,active:false,registration:null};
  const unknown=await login("tidak_ada","password-benar-123");
  scenario=account("pending");
  const wrong=await login("uji_guru","salah-sekali-123");
  expect(unknown).toEqual(wrong);
  expect(activeLookups).toBe(0);
 });
 it("still signs in an active account",async()=>{
  scenario=account("approved",true);
  const r=await login("uji_guru","password-benar-123");
  expect(r.status).toBe(200);expect(r.cookie).toContain("diniyah_session=");
 });
});
