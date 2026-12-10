import {commit,unpack} from './storage.mjs'
import {login,authorized} from './auth.mjs'
import {consult} from './fiscal.mjs'
const reply=(x,status=200)=>Response.json(x,{status,headers:{'Cache-Control':'no-store'}})
export default {async fetch(req,env){
 const path=new URL(req.url).pathname
 if(req.method!=='POST'||!['/ia','/data','/fiscal','/google'].includes(path))return reply('Rota inválida',404)
 if(path==='/google'){
  try{
   const {token}=await req.json()
   if(!token)return reply({client:env.GOOGLE_CLIENT_ID||''})
   if(!env.FAMILIA||env.FAMILIA.length<20)throw Error()
   return reply(await login(token,env))
  }catch{return reply('Conta não autorizada ou credencial inválida.',401)}
 }
 if(!await authorized(req.headers.get('Authorization'),env))return reply('Confira o código ou renove o login Google em Mais.',401)
 try{
 const x=await req.json()
 if(path==='/fiscal'){try{return reply(await consult(x.link,x.key))}catch{return reply('Consulta automática indisponível. Abra o portal e importe XML, foto ou PDF.',422)}}
 if(path==='/ia'){
 if(!env.GEMINI_API_KEY)return reply('Configure GEMINI_API_KEY no Worker.',400)
 const parts=[{text:x.prompt}]
 if(x.file)parts.push({inlineData:x.file})
 const r=await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+(env.MODELO||'gemini-2.5-flash')+':generateContent',{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':env.GEMINI_API_KEY},body:JSON.stringify({contents:[{parts}],tools:x.google?[{google_search:{}}]:undefined})})
 const result=await r.json()
 return result.candidates?.[0]?.content?reply(result.candidates[0]):reply('Gemini indisponível. Confira modelo, chave e cota.',502)
 }
 const db=env.DB
 if(x.diagnostic){const row=await db.prepare("SELECT v,(SELECT COUNT(*) FROM copias) AS backups FROM casa WHERE id=1").first();return reply({version:row.v,backups:row.backups,ai:!!env.GEMINI_API_KEY,google:!!(env.GOOGLE_CLIENT_ID&&env.GOOGLE_EMAILS)})}
 if(!x.d&&Number.isInteger(x.known)){
 const current=await db.prepare('SELECT v FROM casa WHERE id=1').first()
 if(current.v===x.known)return reply({unchanged:true,v:current.v})
 }
 if(x.history)return reply((await db.prepare("SELECT v,instante FROM copias ORDER BY v DESC").all()).results)
 if(Number.isInteger(x.copy)){const c=await db.prepare("SELECT d FROM copias WHERE v=?").bind(x.copy).first();return c?reply(await unpack(db,c.d)):reply("Cópia indisponível",404)}
 if(x.d){
 if(!Array.isArray(x.d.n)||!Array.isArray(x.d.l)||!x.d.b||!x.d.a)return reply('Formato inválido',400)
 if(!Number.isSafeInteger(x.v))return reply('Versão inválida',400)
 const current=await db.prepare('SELECT v FROM casa WHERE id=1').first()
 if(current.v!==x.v||!await commit(db,x.v,x.d)){const row=await db.prepare('SELECT v,d FROM casa WHERE id=1').first();return reply({conflict:true,v:row.v,d:await unpack(db,row.d)},409)}
 return reply(x.ack?{saved:true,v:x.v+1}:{v:x.v+1,d:x.d})
 }
 const row=await db.prepare('SELECT v,d FROM casa WHERE id=1').first()
 return reply({v:row.v,d:await unpack(db,row.d)})
 }catch{return reply('Falha no serviço. Confira a configuração e sincronize novamente.',500)}
}}
