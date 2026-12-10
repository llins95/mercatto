const bytes=s=>new TextEncoder().encode(s)
const encode=a=>btoa(String.fromCharCode(...new Uint8Array(a))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
const decode=s=>Uint8Array.from(atob(s.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0))
const unpack=s=>JSON.parse(new TextDecoder().decode(decode(s)))
const allowed=(env,email)=>typeof email==='string'&&email.includes('@')&&String(env.GOOGLE_EMAILS||'').toLowerCase().split(',').map(x=>x.trim()).includes(email.toLowerCase())
const now=()=>Math.floor(Date.now()/1000)
const secret=env=>crypto.subtle.importKey('raw',bytes('mercatto-session:'+env.FAMILIA),{name:'HMAC',hash:'SHA-256'},false,['sign','verify'])
export async function login(token,env){
 let parts=token.split('.')
 if(parts.length!==3||!env.GOOGLE_CLIENT_ID)throw Error()
 let [a,b,c]=parts,h=unpack(a),p=unpack(b)
 if(h.alg!=='RS256'||!h.kid||!['accounts.google.com','https://accounts.google.com'].includes(p.iss)||p.aud!==env.GOOGLE_CLIENT_ID||!p.sub||!Number.isFinite(p.exp)||p.exp<=now()||!Number.isFinite(p.iat)||p.iat>now()+60||p.email_verified!==true||!allowed(env,p.email))throw Error()
 let r=await fetch('https://www.googleapis.com/oauth2/v3/certs')
 if(!r.ok)throw Error()
 let jwk=(await r.json()).keys.find(k=>k.kid===h.kid&&k.kty==='RSA')
 let key=await crypto.subtle.importKey('jwk',jwk,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify'])
 if(!await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,decode(c),bytes(a+'.'+b)))throw Error()
 let payload=encode(bytes(JSON.stringify({email:p.email,aud:p.aud,exp:now()+604800})))
 let sig=encode(await crypto.subtle.sign('HMAC',await secret(env),bytes(payload)))
 return {code:'G.'+payload+'.'+sig,name:p.name||p.email.split('@')[0]}
}
export async function authorized(code,env){
 if(!env.FAMILIA||env.FAMILIA.length<20)return false
 if(code===env.FAMILIA)return env.GOOGLE_ONLY!=='true'
 try{
 let [prefix,p,s,...extra]=code.split('.')
 if(prefix!=='G'||extra.length||!await crypto.subtle.verify('HMAC',await secret(env),decode(s),bytes(p)))return false
 let info=unpack(p)
 return !!env.GOOGLE_CLIENT_ID&&info.aud===env.GOOGLE_CLIENT_ID&&info.exp>now()&&allowed(env,info.email)
 }catch{return false}
}
