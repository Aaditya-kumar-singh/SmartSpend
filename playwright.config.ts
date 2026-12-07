import { defineConfig } from "@playwright/test";
import {randomUUID} from "node:crypto";
const testState=process.env.SMARTSPEND_TEST_STATE??".wrangler/test-"+randomUUID();
process.env.SMARTSPEND_TEST_STATE=testState;
const port=process.env.SMARTSPEND_TEST_PORT??"5175";
if(!/^[0-9]+$/.test(port)||Number(port)<1024||Number(port)>65535)throw Error("Invalid test port");
process.env.SMARTSPEND_TEST_PORT=port;
const baseURL="http://127.0.0.1:"+port;
export default defineConfig({
 testDir:"tests/e2e",timeout:120000,workers:1,
 use:{baseURL,channel:"chrome",headless:true},
 webServer:{command:"npx --no-install wrangler d1 migrations apply DB --local --persist-to "+testState+" && npm run dev",env:{SMARTSPEND_TEST_STATE:testState,CI:"true",WRANGLER_SEND_METRICS:"false"},url:baseURL+"/api/v1/health/ready",reuseExistingServer:false,timeout:60000}
});
