import {defineConfig} from "@playwright/test";
export default defineConfig({
 testDir:"./e2e",workers:1,fullyParallel:false,timeout:90000,
 reporter:[["list"],["html",{open:"never"}]],
 use:{baseURL:"http://127.0.0.1:3100",trace:"retain-on-failure",screenshot:"only-on-failure"},
 webServer:{command:"cp -R .next/static .next/standalone/.next/ && cp -R public .next/standalone/ && HOSTNAME=127.0.0.1 PORT=3100 node .next/standalone/server.js",url:"http://127.0.0.1:3100/masuk",timeout:90000,reuseExistingServer:false},
 projects:[{name:"chromium",use:{browserName:"chromium"}}]
});
