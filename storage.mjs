// Immutable, content-addressed blocks. Old rows remain readable until their
// next edit. A single D1 transaction publishes the version and retains backups.
const hash=async text=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))),b=>b.toString(16).padStart(2,'0')).join('')
async function pack(data){
 const blocks=new Map(),refs=[]
 async function split(value,type){
  const text=JSON.stringify(value),ids=[]
  for(let start=0;start<text.length;){
   let end=Math.min(start+240000,text.length)
   if(end<text.length&&/[\uD800-\uDBFF]/.test(text[end-1]))end--
   const chunk=text.slice(start,end),id=await hash(type+'|'+chunk)
   blocks.set(id,[id,type,chunk]);refs.push(id);ids.push(id);start=end
  }
  return ids
 }
 const fields=[]
 for(const [key,value] of Object.entries(data)){
  if(key==='photos'){
   const photos=[]
   for(const [name,image] of Object.entries(value||{}))photos.push([name,await split(image,'foto')])
   fields.push([key,photos])
  }else fields.push([key,await split(value,'dados')])
 }
 return {blocks,manifest:JSON.stringify({format:'mercatto9',fields,refs:[...new Set(refs)]})}
}
export async function unpack(db,text){
 const manifest=JSON.parse(text)
 if(manifest.format!=='mercatto9')return manifest
 const chunks=new Map()
 for(let i=0;i<manifest.refs.length;i+=12){
  const ids=manifest.refs.slice(i,i+12)
  const rows=await db.prepare('SELECT id,conteudo FROM partes WHERE id IN (SELECT value FROM json_each(?))').bind(JSON.stringify(ids)).all()
  for(const r of rows.results)chunks.set(r.id,r.conteudo)
 }
 function read(ids){return JSON.parse(ids.map(id=>{
  if(!chunks.has(id))throw Error('Bloco ausente')
  return chunks.get(id)
 }).join(''))}
 return Object.fromEntries(manifest.fields.map(([k,v])=>[k,k==='photos'?Object.fromEntries(v.map(([name,ids])=>[name,read(ids)])):read(v)]))
}
export async function commit(db,version,data){
 const {blocks,manifest}=await pack(data)
 const writes=[]
 // Group small photos in one statement. Keep each bound value below D1 row limits.
 let group=[],length=0
 function flush(){
  if(!group.length)return
  writes.push(db.prepare("INSERT OR IGNORE INTO partes(id,tipo,conteudo) SELECT json_extract(value,'$[0]'),json_extract(value,'$[1]'),json_extract(value,'$[2]') FROM json_each(?)").bind(JSON.stringify(group)))
  group=[];length=0
 }
 for(const block of blocks.values()){
  const n=new TextEncoder().encode(JSON.stringify(block)).length+1
  if(length+n>950000)flush()
  group.push(block);length+=n
 }
 flush()
 const index=writes.length
 writes.push(db.prepare('UPDATE casa SET v=v+1,d=? WHERE id=1 AND v=?').bind(manifest,version))
 writes.push(db.prepare("DELETE FROM partes WHERE id NOT IN (SELECT j.value FROM (SELECT d FROM casa UNION ALL SELECT d FROM copias) s,json_each(s.d,'$.refs') j WHERE json_extract(s.d,'$.format')='mercatto9')"))
 const result=await db.batch(writes)
 return !!result[index].meta.changes
}
