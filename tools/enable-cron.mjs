import {readFileSync,writeFileSync} from "node:fs"
const path=new URL("../vercel.json",import.meta.url)
const config=JSON.parse(readFileSync(path,"utf8"))
if(process.argv[2]!=="--minute-plan")throw Error("Use --minute-plan only if the hosting plan supports minute schedules.")
config.crons=[...(config.crons||[]).filter(x=>x.path!=="/api"),{path:"/api",schedule:"* * * * *"}]
writeFileSync(path,JSON.stringify(config,null,2)+"\n")
console.log("Minute schedule added to vercel.json. Set CRON_SECRET in Vercel and deploy.")
