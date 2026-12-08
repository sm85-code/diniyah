import {test,expect} from "@playwright/test";
const base="http://127.0.0.1:3100";
const periode={nama:"QA Ujian",jenjang_id:"ula"};
const jadwal=[{id:"j",kelas_id:"c",kelas:"QA A",mapel:"Fiqih",tanggal:"2099-11-01",mulai:"08:00",selesai:"09:00",peserta:1,hadir:1,tercatat:1}];
const peserta=[{id:"p",status:"Terdaftar",santri:"QA Santri",nama:"QA Santri",nomor:"QA-001",kelas_id:"c",kelas:"QA A",mapel:[{id:"m",akhir:80}],rerata:80,peringkat:1}];
const data={kartu:{peserta,jadwal},rekap:{periode,jadwal},leger:{periode,peserta,mapel:[{id:"m",nama:"Fiqih"}],total_bobot:100},naskah:{naskah:{judul:"QA Naskah",waktu_menit:60,status:"Final",petunjuk:"QA Petunjuk"},soal:[{nomor:1,pertanyaan:"الحمد لله",pilihan:["A","B"]}]},rapor:{signed:true,versi:1,rapor:{peserta:peserta[0],periode,komponen:[{id:"c",nama:"Ujian",bobot:100}],mata_pelajaran:[{id:"m",nama:"Fiqih",nilai:{c:80},akhir:80}],rerata:80,kkm:75}}};
for(const [name,viewport] of [["desktop",{width:1366,height:768}],["mobile",{width:320,height:800}]]){
 test("Populated print document audit "+name,async({browser},info)=>{
  const ctx=await browser.newContext({viewport});await ctx.addCookies([{name:"diniyah_session",value:"fixture-admin",url:base}]);const page=await ctx.newPage();
  try{
   await page.route("**/api/ujian/**",route=>{const p=new URL(route.request().url()).pathname.split("/")[3];const key=p==="naskah-soal"?"naskah":p;return data[key]?route.fulfill({json:data[key]}):route.continue()});
   for(const kind of Object.keys(data)){
    const path=kind==="rapor"?"/rapor/cetak?periode_id=qa&peserta_id=qa":"/ujian/cetak/"+kind+"?periode_id=qa&uid=qa";
    expect((await page.goto(base+path))?.status()).toBe(200);await expect(page.locator(".exam-print h1")).toBeVisible();await expect(page.getByRole("button",{name:"Cetak / Simpan PDF"})).toBeEnabled();
    await page.screenshot({path:info.outputPath(kind+"-screen.png"),fullPage:true,animations:"disabled"});
    await page.emulateMedia({media:"print"});await expect(page.locator(".exam-print-toolbar")).toBeHidden();
    await page.screenshot({path:info.outputPath(kind+"-print.png"),fullPage:true,animations:"disabled"});
    if(name==="desktop"){const pdf=await page.pdf({path:info.outputPath(kind+"-A4.pdf"),format:"A4",printBackground:true,preferCSSPageSize:false});expect(pdf.subarray(0,5).toString()).toBe("%PDF-");expect(pdf.length).toBeGreaterThan(1000);expect((pdf.toString("latin1").match(/\/Type\s*\/Page\b/g)??[]).length,kind+" synthetic single-page A4").toBe(1);}
    await page.emulateMedia({media:"screen"});
   }
  }finally{await ctx.close()}
 });
}
