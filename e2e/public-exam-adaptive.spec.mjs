import {test,expect} from "@playwright/test";
test("tabel hasil publik adaptif pada HP",async({page})=>{
 await page.setViewportSize({width:360,height:800});
 const rows=[{nama:"MUHAMMAD FARHANUL HAKIM",periode:"Semester I",jenjang:"wustho",kelas:"Wustho 1",mapel:"Fiqih",nilai:29},{nama:"SANTRI LAIN",periode:"Semester I",jenjang:"wustho",kelas:"Wustho 1",mapel:"Hadits",nilai:0}];
 await page.route("**/api/hasil-ujian",r=>r.fulfill({json:{items:rows}}));
 await page.goto("http://127.0.0.1:3100/hasil-ujian");
 const table=page.locator(".exam-public-list");
 await expect(table.locator("thead th")).toHaveText(["No.","Santri","Mapel","Nilai"]);
 await page.getByLabel("Mata pelajaran").selectOption("Fiqih");
 await expect(table.locator("thead th")).toHaveText(["No.","Santri","Nilai"]);
 await expect(table.locator("tbody tr")).toHaveCount(1);
 await expect(table.getByText("29",{exact:true})).toBeVisible();
 await page.getByRole("button",{name:"Reset filter"}).click();
 await expect(table.locator("thead th")).toHaveText(["No.","Santri","Mapel","Nilai"]);
 await page.getByRole("button",{name:"Per mata pelajaran"}).click();
 await expect(table).toHaveCount(2);
 for(const t of await table.all())await expect(t.locator("thead th")).toHaveText(["No.","Santri","Nilai"]);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+2)).toBe(true);
});
