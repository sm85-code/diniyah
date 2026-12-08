import {test,expect} from "@playwright/test";
const base="http://127.0.0.1:3100";
const longName="DEPI MAULANA AMALUL ARFI";
const longAddress="Dusun Wonoharjo RT 02 RW 11 Desa Wonoharjo Kecamatan Pangandaran Kabupaten Pangandaran";
for(const width of [320,393,412,768,1366]){
 test("User and Asatidz tables remain readable at "+width+"px",async({browser},info)=>{
  const ctx=await browser.newContext({viewport:{width,height:900}});
  await ctx.addCookies([{name:"diniyah_session",value:"fixture-admin",url:base}]);
  const page=await ctx.newPage();
  try{
   await page.route("**/api/pengguna",async route=>{
    if(route.request().method()!=="GET")return route.continue();
    return route.fulfill({json:{items:[
      {id:"fixture-admin",displayName:"Admin",username:"admin",role:"admin",jenjangId:null,active:true},
      {id:"synthetic-long-user",displayName:longName,username:"synthetic-long-username",role:"asatidz",jenjangId:null,active:true}
    ]}});
   });
   await page.route("**/api/pembelajaran/akun-asatidz",route=>route.fulfill({json:{items:[{user_id:"synthetic-long-user",nama:longName}]}}));
   await page.route("**/api/pembelajaran/akun-wali",route=>route.fulfill({json:{items:[]}}));
   await page.route("**/api/registrasi-admin",async route=>{
    if(route.request().method()!=="GET")return route.continue();
    return route.fulfill({json:{invitations:[],teachers:[],grants:[],registrations:[
      {id:"synthetic-registration",nama:longName,username:"synthetic-long-username",jenis_kelamin:"L",tempat_lahir:"Pangandaran",tanggal_lahir:"1993-07-10",telepon:"085312345678",alamat:longAddress,status:"approved"}
    ]}});
   });
   await page.goto(base+"/pengguna");
   const users=page.getByRole("region",{name:"Daftar pengguna"});
   await expect(users.locator(".pg-c-nama strong").filter({hasText:longName})).toBeVisible();
   await page.waitForLoadState("networkidle");
   await verifyTable(users,"pg-users",width);
   await page.screenshot({path:info.outputPath("pengguna-"+width+".png"),animations:"disabled"});
   await page.getByRole("tab",{name:"Pendaftaran",exact:true}).click();
   const reg=page.getByRole("region",{name:"Daftar pendaftaran Asatidz"});
   await expect(reg.locator(".pg-c-data")).toContainText([longAddress]);
   await verifyTable(reg,"pg-reg",width);
   await page.screenshot({path:info.outputPath("pendaftaran-"+width+".png"),animations:"disabled"});
   expect(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(2);
  }finally{await ctx.close();}
 });
}
async function verifyTable(region,type,width){
 const metrics=await region.evaluate((element,type)=>{
  const table=element.querySelector("table");
  const names=[...table.querySelectorAll("td.pg-c-nama strong")];
  const nameCell=names.find(e=>e.textContent?.includes("DEPI MAULANA"));
  const widthOf=selector=>Math.round(table.querySelector(selector)?.getBoundingClientRect().width||0);
  const measureName=()=>{
   const text=nameCell?.firstChild;if(!text)return {lines:0,splitWords:[]};
   const words=text.textContent.match(/\\S+/g)||[],splitWords=[];let lines=new Set();
   const value=text.textContent;
   for(const match of value.matchAll(/\\S+/g)){
    const positions=[];const offset=match.index;
    for(let i=0;i<match[0].length;i++){
     const range=document.createRange();range.setStart(text,offset+i);range.setEnd(text,offset+i+1);
     const rect=range.getBoundingClientRect();positions.push(Math.round(rect.top));lines.add(Math.round(rect.top));
    }
    if(new Set(positions).size>1)splitWords.push(match[0]);
   }
   return {lines:lines.size,splitWords};
  };
  return {regionClient:element.clientWidth,regionScroll:element.scrollWidth,tableWidth:Math.round(table.getBoundingClientRect().width),nameWidth:widthOf("td.pg-c-nama"),roleWidth:widthOf("td.pg-c-role"),dataWidth:widthOf("td.pg-c-data"),actions:widthOf("td.pg-c-aksi2"),noWidth:widthOf("td.col-no"),name:measureName(),buttons:[...table.querySelectorAll("td.pg-c-aksi2 .icon-btn")].map(e=>Math.round(e.getBoundingClientRect().width))};
 },type);
 expect(metrics.nameWidth,type+" name column").toBeGreaterThanOrEqual(width<=920?180:130);
 expect(metrics.name.splitWords,type+" mid-word splits").toEqual([]);
 expect(metrics.name.lines,type+" name wrapping").toBeLessThanOrEqual(3);
 if(width<=920){
  if(width<=600)expect(metrics.regionScroll-metrics.regionClient,type+" internal horizontal scrolling").toBeGreaterThan(30);
  expect(metrics.tableWidth,type+" table minimum width").toBeGreaterThanOrEqual(type==="pg-users"?720:780);
  if(type==="pg-users"){
   expect(metrics.roleWidth).toBeGreaterThanOrEqual(190);
   expect(metrics.actions).toBeGreaterThanOrEqual(110);
   expect(metrics.buttons.every(v=>v>=44)).toBe(true);
  }else expect(metrics.dataWidth).toBeGreaterThanOrEqual(280);
 }
}
