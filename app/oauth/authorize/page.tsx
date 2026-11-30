import {cookies} from "next/headers";
import Link from "next/link";
import {oauthClientValid,oauthOwner} from "@/lib/diniyah-oauth";
import {oauthPkceChallenge,oauthScopes,oauthResourceAllowed} from "@/lib/diniyah-oauth-rules";
export const dynamic="force-dynamic";
type Search={ [key:string]:string|string[]|undefined };
export default async function Authorize({searchParams}:{searchParams:Promise<Search>}){
 const raw=await searchParams;
 const item=(key:string)=>typeof raw[key]==="string"?raw[key] as string:"";
 const clientId=item("client_id"),redirectUri=item("redirect_uri"),challenge=item("code_challenge"),state=item("state"),scope=oauthScopes(item("scope")),resource=item("resource");
 const valid=item("response_type")==="code"&&item("code_challenge_method")==="S256"&&oauthPkceChallenge(challenge)&&scope!==null&&oauthResourceAllowed(resource||undefined)&&await oauthClientValid(clientId,redirectUri);
 if(!valid)return <main className="page"><h1>Koneksi tidak valid</h1><p>Permintaan OAuth ditolak. Periksa pengaturan koneksi ChatGPT.</p></main>;
 const actor=await oauthOwner((await cookies()).toString());
 const back=new URLSearchParams();
 for(const key of ["client_id","redirect_uri","response_type","code_challenge","code_challenge_method","scope","resource","state"])if(item(key))back.set(key,item(key));
 const next="/oauth/authorize?"+back.toString();
 if(!actor)return <main className="page"><section className="panel" style={{padding:"1.5rem",maxWidth:600,margin:"2rem auto"}}><h1>Hubungkan AI Diniyah Agent</h1><p>Masuk menggunakan akun administrator pemilik Madrasah Diniyah terlebih dahulu.</p><Link className="btn" href={"/masuk?next="+encodeURIComponent(next)}>Masuk sebagai Administrator</Link><p>Setelah masuk, permintaan ini ditampilkan kembali untuk persetujuan.</p></section></main>;
 return <main className="page"><section className="panel" style={{padding:"1.5rem",maxWidth:600,margin:"2rem auto"}}><h1>Hubungkan AI Diniyah Agent</h1><p>ChatGPT meminta akses ke data Madrasah Diniyah Bani Husen atas nama administrator.</p><p>Hak yang diminta: <strong>{scope}</strong>. Perubahan sensitif tetap memerlukan persetujuan di aplikasi.</p><p>Tujuan koneksi: <strong>chatgpt.com</strong></p><form action="/oauth/consent" method="post">{["client_id","redirect_uri","code_challenge","state","resource"].map(k=><input key={k} type="hidden" name={k} value={item(k)}/>)}<input type="hidden" name="scope" value={scope??""}/><button type="submit" className="btn">Izinkan koneksi privat</button></form></section></main>;
}
