import {test,expect} from "@playwright/test";
import {writeFile} from "node:fs/promises";
const base="http://127.0.0.1:3100";
const routes=["/","/master/santri","/master/asatidz","/master/wali","/master/kelas","/master/riwayat","/master/jabatan-organisasi","/akademik/mata-pelajaran","/akademik/kurikulum","/akademik/alokasi-mapel","/akademik/jadwal","/akademik/kalender","/akademik/tahun-ajaran","/akademik/semester","/ujian","/ujian/publikasi","/ujian/kode-akses","/ujian/periode","/ujian/ruang","/ujian/jadwal","/ujian/peserta","/ujian/pengawas","/ujian/absensi","/ujian/berita-acara","/ujian/soal","/ujian/naskah","/ujian/komponen","/ujian/catatan","/rapor","/pembelajaran","/pembelajaran/presensi","/pembelajaran/jurnal","/pembelajaran/capaian","/pembelajaran/catatan","/pembelajaran/rekap","/pembelajaran/penugasan","/keuangan","/keuangan/transaksi","/keuangan/tagihan","/keuangan/bisyarah","/keuangan/anggaran","/keuangan/akun","/keuangan/kegiatan","/administrasi","/administrasi/pendaftaran","/administrasi/surat","/administrasi/arsip","/pengaturan/jenjang","/pengaturan/profil","/pengguna","/aktivitas"];
const contrast=async page=>page.evaluate(()=>{
 const rgba=s=>{const a=s.match(/[\d.]+/g)?.map(Number);return a&&a.length>=3?[a[0],a[1],a[2],a[3]??1]:null};
 const lum=a=>a.slice(0,3).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4}).reduce((n,v,i)=>n+v*[.2126,.7152,.0722][i],0);
 const ratio=(a,b)=>(Math.max(lum(a),lum(b))+.05)/(Math.min(lum(a),lum(b))+.05);
 const findings=[],skipped=[];let checked=0;
 for(const e of document.querySelectorAll("main h1,main h2,main h3,main h4,main label,main p,main th,main td,main button,main a,.app-dialog button,.diniyah-sidebar a,.diniyah-sidebar h2")){
  const s=getComputedStyle(e),r=e.getBoundingClientRect();if(!r.width||!r.height||s.visibility==="hidden"||s.display==="none"||r.right<=0||r.left>=innerWidth||e.matches(":disabled")||e.closest("[aria-hidden=true]"))continue;
  const t=[...e.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join("").trim();if(!t)continue;
  const fg=rgba(s.color);if(!fg||fg[3]!==1||Number(s.opacity)!==1){skipped.push({text:t.slice(0,80),reason:"transparent text"});continue}
  let bg=null,complex=false;
  for(let p=e;p;p=p.parentElement){const a=getComputedStyle(p);if(a.backgroundImage!=="none"){complex=true;break}const c=rgba(a.backgroundColor);if(c&&c[3]===1){bg=c;break}if(c&&c[3]>0){complex=true;break}}
  if(complex||!bg){skipped.push({text:t.slice(0,80),reason:"complex background"});continue}
  const size=parseFloat(s.fontSize),weight=parseInt(s.fontWeight),threshold=size>=24||size>=18.66&&weight>=700?3:4.5;const value=ratio(fg,bg);checked++;
  if(value+0.005<threshold)findings.push({text:t.slice(0,80),tag:e.tagName,cls:String(e.className).slice(0,100),ratio:Number(value.toFixed(2)),required:threshold,foreground:s.color,background:bg});
 }
 return {checked,findings,skipped};
});
for(const width of [320,412,768,1366]){
 test("Final route quality audit "+width,async({browser},info)=>{
  test.setTimeout(300000);const ctx=await browser.newContext({viewport:{width,height:900}});const page=await ctx.newPage();await page.clock.setFixedTime(new Date("2099-11-01T08:00:00+07:00"));const report=[];let errors=[],network=[];
  page.on("pageerror",e=>errors.push(e.message));page.on("console",m=>{if(m.type()==="error")errors.push(m.text())});page.on("response",r=>{if(r.url().startsWith(base)&&r.status()>=400)network.push({status:r.status(),url:r.url()})});page.on("requestfailed",r=>{if(r.url().startsWith(base)&&r.failure()?.errorText!=="net::ERR_ABORTED")network.push({url:r.url(),error:r.failure()?.errorText})});
  try{
   await ctx.addCookies([{name:"diniyah_session",value:"fixture-admin",url:base}]);
   for(const path of routes){errors=[];network=[];const response=await page.goto(base+path);await expect(page.locator("h1").first()).toBeVisible();await page.waitForLoadState("networkidle");const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);report.push({path,status:response?.status(),overflow,errors:[...errors],network:[...network],contrast:await contrast(page)});}
   await ctx.clearCookies();
   for(const path of ["/masuk","/daftar","/hasil-ujian"]){errors=[];network=[];const response=await page.goto(base+path);await expect(page.locator("h1").first()).toBeVisible();await page.waitForLoadState("networkidle");report.push({path,status:response?.status(),overflow:await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth),errors:[...errors],network:[...network],contrast:await contrast(page)});}
  }finally{await writeFile(info.outputPath("quality-"+width+".json"),JSON.stringify(report,null,2));await ctx.close()}
  expect(report.filter(r=>r.status!==200||r.overflow>2||r.errors.length||r.network.length||r.contrast.findings.length)).toEqual([]);
 });
}
test("Access boundaries remain unchanged",async({browser})=>{
 for(const [role,forbidden] of [["wali","/pengguna"],["asatidz","/pengguna"],["bendahara","/pengguna"],["operator","/pengguna"],["kepala_madrasah","/pengguna"]]){
  const ctx=await browser.newContext();try{await ctx.addCookies([{name:"diniyah_session",value:"fixture-"+role,url:base}]);const page=await ctx.newPage();await page.goto(base+forbidden);await expect(page.locator("#diniyah-navigation").getByRole("link",{name:"Pengguna",exact:true})).toHaveCount(0);}finally{await ctx.close()}
 }
});
