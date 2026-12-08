import {test,expect} from "@playwright/test";
const base="http://127.0.0.1:3100";
const period="QA Semester Ganjil Tahun Ajaran 2099/2100";
const row={nama:"QA Santri",periode:period,jenjang:"ula",kelas:"QA A",mapel:"Fiqih",nilai:80};
const privateRow={...row,tanggal:"2099-11-01",mulai:"08:00",selesai:"09:00",tahun_ajaran:"2099/2100",komponen:[{nama:"Ujian",nilai:80}],koreksi:{pg_benar:8,pg_salah:2,pg_kosong:0,esai:null,catatan:"QA catatan"},report:{paket:"QA",materi:"Fiqih",bagian:[{judul:"Uraian",soal:[{no:1,nilai:4,maks:5,catatan:"QA koreksi bacaan"},{no:2,nilai:5,maks:5,catatan:"الحمد لله"}]}],pembetulan:["QA pembetulan"],kesimpulan:"QA kesimpulan"}};
const viewports=[["desktop",{width:1366,height:768}],["mobile",{width:320,height:800}],["tablet",{width:768,height:1024}]];
async function capture(page,info,name){
 await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(2);
 await page.screenshot({path:info.outputPath(name+".png"),fullPage:true,animations:"disabled"});
}
for(const [name,viewport] of viewports){
 test("Public state audit "+name,async({browser},info)=>{
  const context=await browser.newContext({viewport});const page=await context.newPage();const errors=[];page.on("pageerror",e=>errors.push(e.message));
  let mode="loading",release;
  const pending=new Promise(resolve=>{release=resolve});
  try{
   await page.route("**/api/hasil-ujian",async route=>{
    if(route.request().method()==="POST"){
     if(mode==="bad-code")return route.fulfill({status:404,json:{error:"Kode akses tidak ditemukan"}});
     return route.fulfill({json:{items:[privateRow,{...privateRow,mapel:"Hadits",nilai:0,report:null,koreksi:null}]}});
    }
    if(mode==="loading")await pending;
    if(mode==="error")return route.fulfill({status:503,json:{error:"QA layanan tidak tersedia"}});
    return route.fulfill({json:{items:mode==="empty"?[]:[row],activePeriods:[period]}});
   });
   await page.goto(base+"/hasil-ujian",{waitUntil:"domcontentloaded"});
   await expect(page.getByText("Memuat hasil…")).toBeVisible();await capture(page,info,"loading-"+name);
   mode="empty";release();await expect(page.getByText("Belum ada hasil ujian yang dipublikasikan.")).toBeVisible();await capture(page,info,"empty-"+name);
   mode="error";await page.reload();await expect(page.locator(".exam-portal").getByRole("alert")).toContainText("QA layanan tidak tersedia");await capture(page,info,"error-"+name);
   mode="bad-code";await page.reload();await expect(page.getByLabel("Periode ujian")).toHaveValue(period);
   await page.getByLabel("Kode akses santri").fill("qa-invalid");await page.getByRole("button",{name:"Lihat detail nilai"}).click();
   await expect(page.locator(".exam-portal").getByRole("alert")).toHaveText("Kode akses tidak ditemukan");await capture(page,info,"invalid-code-"+name);
   mode="valid";await page.getByLabel("Kode akses santri").fill("qa-fixture");await page.getByRole("button",{name:"Lihat detail nilai"}).click();
   await expect(page.getByText("HASIL UJIAN PRIBADI",{exact:true})).toBeVisible();await expect(page.getByText("Detail koreksi belum tersedia")).toBeVisible();await capture(page,info,"private-summary-"+name);
   await page.getByRole("button",{name:/Fiqih/}).click();await expect(page.getByRole("heading",{name:"Rincian hasil koreksi"})).toBeVisible();await capture(page,info,"private-correction-"+name);
   await page.getByRole("button",{name:"Tutup rincian"}).click();await expect(page.getByRole("heading",{name:"Rincian hasil koreksi"})).toHaveCount(0);
   await page.getByRole("button",{name:"Keluar",exact:true}).click();await expect(page.getByLabel("Kode akses santri")).toBeVisible();
   expect(errors).toEqual([]);
  }finally{release();await context.close()}
 });
}
