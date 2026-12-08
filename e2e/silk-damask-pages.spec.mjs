import {test,expect} from "@playwright/test";
const base="http://127.0.0.1:3100";
const period="Ujian Semester Ganjil Tahun Ajaran 2099/2100";
for(const [name,viewport] of [["desktop",{width:1366,height:768}],["tablet",{width:768,height:1024}],["mobile",{width:320,height:800}]]){
 test("Stage 4 page refinements "+name,async({browser},info)=>{
  const ctx=await browser.newContext({viewport});const page=await ctx.newPage();const errors=[];page.on("pageerror",e=>errors.push(e.message));
  const check=async label=>{expect(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth),label).toBeLessThanOrEqual(2);await page.screenshot({path:info.outputPath(label+".png"),animations:"disabled"})};
  try{
   await page.goto(base+"/daftar");await expect(page.getByRole("heading",{name:"Pendaftaran Asatidz"})).toBeVisible();await expect(page.locator(".silk-registration-page input[name=nama]")).toBeVisible();await check("registration");
   await page.route("**/api/hasil-ujian",r=>r.fulfill({json:{items:[{nama:"QA Santri",periode:period,jenjang:"ula",kelas:"QA A",mapel:"Fiqih",nilai:80}],activePeriods:[period]}}));
   await page.goto(base+"/hasil-ujian");await page.getByLabel("Periode ujian").selectOption(period);await expect(page.locator(".silk-period-current")).toHaveText("Periode: "+period);await check("public-period");
   await ctx.addCookies([{name:"diniyah_session",value:"fixture-admin",url:base}]);await page.goto(base+"/master/santri");await expect(page.getByLabel("Filter jenjang",{exact:true})).toBeVisible();await check("student-filters");
   if(name!=="desktop"){await page.getByRole("button",{name:"Lainnya: buka semua menu"}).click();await expect(page.locator(".diniyah-sidebar")).toHaveCSS("background-color","rgb(255, 255, 255)");await check("drawer");await page.getByRole("button",{name:"Tutup menu",exact:true}).last().click();}
   await page.goto(base+"/pengguna");await expect(page.getByRole("tab",{name:"Undangan",exact:true})).toHaveCount(0);await expect(page.locator(".silk-users-page")).toBeVisible();await check("users");
   await page.goto(base+"/akademik/kurikulum");await page.getByRole("button",{name:"Rincian & Riwayat",exact:true}).first().click();await expect(page.getByRole("dialog").locator(".silk-curriculum-actions")).toBeVisible();await check("curriculum");await page.keyboard.press("Escape");
   expect(errors).toEqual([]);
  }finally{await ctx.close()}
 });
}
