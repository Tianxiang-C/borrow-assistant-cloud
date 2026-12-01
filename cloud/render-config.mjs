import {writeFileSync} from "node:fs";
import {productionConfig} from "./deploy-config.mjs";
const config=productionConfig(process.env);
// Never log the generated config. Refuse to overwrite an existing config.
writeFileSync(new URL("./wrangler.production.jsonc",import.meta.url),JSON.stringify(config,null,2)+"\n",{flag:"wx",mode:0o600});
console.log("Private deployment configuration generated.");
