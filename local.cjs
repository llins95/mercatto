const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),crypto=require('node:crypto'),cp=require('node:child_process'),{DatabaseSync}=require('node:sqlite')
process.chdir(__dirname)
function adapter(db){
 return {prepare(sql){
  const q=db.prepare(sql)
  const bind=(...a)=>({bind,all:()=>({results:q.all(...a)}),first:()=>q.get(...a),run:()=>({meta:q.run(...a)})})
  return bind()
 },batch(steps){
  db.exec('BEGIN IMMEDIATE')
  try{const results=steps.map(s=>s.run());db.exec('COMMIT');return results}
  catch(e){db.exec('ROLLBACK');throw e}
 }}
}
async function start(){
 const worker=(await import('./worker.mjs')).default
 const folder=process.env.MERCATTO_TEST_DIR||path.join(process.env.LOCALAPPDATA||require('os').homedir(),'Mercatto','TesteLocal')
 fs.mkdirSync(folder,{recursive:true})
 const db=new DatabaseSync(path.join(folder,'teste.sqlite'))
 db.exec('PRAGMA busy_timeout=5000;');db.exec(fs.readFileSync('schema.sql','utf8'))
 const file=path.join(folder,'chave.txt')
 if(!fs.existsSync(file))fs.writeFileSync(file,crypto.randomBytes(32).toString('hex'),{mode:0o600})
 const env={DB:adapter(db),FAMILIA:fs.readFileSync(file,'utf8').trim(),GEMINI_API_KEY:process.env.GEMINI_API_KEY,MODELO:process.env.MODELO}
 const ticket=crypto.randomBytes(32).toString('hex')
 const port=Number(process.env.MERCATTO_TEST_PORT||18765),origin='http://127.0.0.1:'+port
 const files={'/':'index.html','/192.png':'192.png','/512.png':'512.png','/app.webmanifest':'app.webmanifest','/sw.js':'sw.js'}
 const server=http.createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store');res.setHeader('X-Frame-Options','DENY');res.setHeader('Referrer-Policy','no-referrer')
  try{
   if(req.headers.host!==new URL(origin).host||req.headers.origin&&req.headers.origin!==origin){res.writeHead(403);return res.end()}
   const url=new URL(req.url,origin)
   if(req.method==='GET'&&url.pathname==='/abrir'&&url.searchParams.get('t')===ticket){
    res.setHeader('Content-Type','text/html; charset=utf-8')
    return res.end('<script>localStorage.code='+JSON.stringify(env.FAMILIA)+';localStorage.localTest="1";location.replace("/")</script>')
   }
   if(req.method==='GET'&&Object.hasOwn(files,url.pathname)){
    let f=files[url.pathname]
    res.setHeader('Content-Type',f.endsWith('.png')?'image/png':f.endsWith('.js')?'text/javascript':f.endsWith('.webmanifest')?'application/manifest+json':'text/html; charset=utf-8')
    return res.end(fs.readFileSync('public/'+f))
   }
   if(req.method!=='POST'){res.writeHead(404);return res.end()}
   const parts=[];let size=0
   for await(const chunk of req){size+=chunk.length;if(size>60000000)throw Error();parts.push(chunk)}
   let r=await worker.fetch(new Request(origin+url.pathname,{method:'POST',headers:{Authorization:req.headers.authorization||''},body:Buffer.concat(parts)}),env)
   res.writeHead(r.status,{'Content-Type':'application/json'});res.end(await r.text())
  }catch{res.writeHead(400);res.end('"Falha no servidor local."')}
 })
 server.on('error',err=>{console.error(err.code==='EADDRINUSE'?'O teste já está aberto ou a porta 18765 está ocupada. Feche a janela anterior.':err.message);process.exitCode=1})
 server.listen(port,'127.0.0.1',()=>{
  let url=origin+'/abrir?t='+ticket
  console.log('MERCATTO | TESTE PRIVADO NO PC\nMantenha esta janela aberta. Para sair, feche a janela ou pressione Ctrl+C.\nSe o navegador não abrir, copie este endereço privado no mesmo PC:\n'+url+'\nDados locais em '+folder)
  if(process.platform==='win32')cp.exec('start "" "'+url+'"')
 })
}
start().catch(e=>{console.error(e.message);process.exitCode=1})
