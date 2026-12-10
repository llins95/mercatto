const fs=require('node:fs'),cp=require('node:child_process'),path=require('node:path')
process.chdir(__dirname)
const cfg=JSON.parse(fs.readFileSync('wrangler.jsonc')),db=cfg.d1_databases.find(x=>x.binding==='DB')
if(!db||!/^[a-f0-9-]{36}$/i.test(db.database_id))throw Error('Execute primeiro a instalação Cloudflare no PC e envie o wrangler.jsonc configurado.')
cp.execFileSync(process.execPath,['teste.mjs'],{stdio:'inherit'})
const npm=process.env.npm_execpath||path.join(path.dirname(process.execPath),'node_modules/npm/bin/npm-cli.js')
function run(...args){cp.execFileSync(process.execPath,[npm,'exec','--yes','--','wrangler@4',...args],{stdio:'inherit'})}
run('d1','execute',db.database_name,'--remote','--file=schema.sql','--yes')
run('deploy','--keep-vars')
