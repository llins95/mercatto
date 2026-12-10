import worker from './worker.mjs'
import {DatabaseSync} from 'node:sqlite'
import fs from 'node:fs'
import vm from 'node:vm'
import assert from 'node:assert/strict'
const db=new DatabaseSync(':memory:')
db.exec(fs.readFileSync('schema.sql','utf8'))
function adapter(db){
 return {prepare(sql){
  let q=db.prepare(sql)
  const bind=(...a)=>({bind,all:()=>({results:q.all(...a)}),first:()=>q.get(...a),run:()=>({meta:q.run(...a)})})
  return bind()
 },batch(steps){
  db.exec('BEGIN')
  try{let out=steps.map(s=>s.run());db.exec('COMMIT');return out}
  catch(e){db.exec('ROLLBACK');throw e}
 }}
}
const env={FAMILIA:'a'.repeat(32),DB:adapter(db)}
const send=(x,key=env.FAMILIA)=>worker.fetch(new Request('https://example.org/data',{method:'POST',headers:{Authorization:key},body:JSON.stringify(x)}),env)
assert.equal((await send({},'wrong')).status,401)
let a=await (await send({})).json()
a.d.l.push({name:'Leite',q:1,u:'un',price:5})
assert.equal((await send(a)).status,200)
assert.equal((await send(a)).status,409)
let b=await (await send({})).json()
assert.equal(b.d.l[0].name,'Leite')
let ctx=vm.createContext({stateData:b,sessionStorage:{},localStorage:{},document:{querySelector:()=>({}),addEventListener(){}},setInterval(){},scrollTo(){},URL,alert(){throw Error('QR')}})
ctx.window=ctx;ctx.confirm=()=>false
vm.runInContext(fs.readFileSync('public/index.html','utf8').split('<script>')[1].split('</script>')[0],ctx)
vm.runInContext('state=stateData;for(let i=0;i<5;i++)go(i)',ctx)
let k='1'.repeat(20)+'65'+'1'.repeat(21)
let total=0;for(let i=42;i>=0;i--)total+=Number(k[i])*(2+(42-i)%8)
k+=(11-total%11)%11
ctx.readKey('https://teste.gov.br/?p='+k+'%7C2')
assert.equal(ctx.sessionStorage.fiscal,k)
assert.throws(()=>ctx.readKey(k.slice(0,43)+(Number(k[43])+1)%10))
console.log('OK')
import {parse} from './fiscal.mjs'
const html='<div id="u20">Loja</div>'+k+' Emissão: 05/12/2026 <tr><td><span class="txtTit">ARR 5KG</span> Qtde.: 2 UN: UN</td><td>59,90</td></tr> Qtd. total de itens: 1'
assert.equal(parse(html,k).items[0].t,59.90)
assert.throws(()=>parse(html.replace('itens: 1','itens: 2'),k))
assert.throws(()=>parse(html,'000'))
ctx.structuredClone=structuredClone
ctx.fetch=async()=>{throw Error('offline')}
await vm.runInContext('save(d=>d.stock={})',ctx)
assert.equal(JSON.parse(ctx.localStorage.snapshot).pending,true)
ctx.fetch=async(_,opts)=>send(JSON.parse(opts.body))
await vm.runInContext('sync()',ctx)
assert.equal(JSON.parse(ctx.localStorage.snapshot).pending,undefined)
const remote=await (await send({})).json()
remote.d.l[0].done=true
await send(remote)
await vm.runInContext('save(d=>d.l[0].q=3)',ctx)
assert.equal(JSON.parse(ctx.localStorage.snapshot).pending,true)
assert.equal((await (await send({})).json()).d.l[0].done,true)
assert.equal(vm.runInContext("state.d.stock[stockKey({name:'Arroz',u:'un'})]={q:1};forecast([{date:today(),name:'Arroz',u:'un',q:4,t:20}]).q",ctx),3)
console.log('Migração, consulta simulada, estoque, reconexão e conflito OK')
ctx.TextEncoder=TextEncoder
const rice={name:'Arroz 400 g',cat:'Grãos',date:'2026-10-02',shop:'A & B',u:'un',q:1,t:22.39}
const big={...rice,name:'Arroz 1,2 kg',date:'2026-11-01',t:60.59}
assert.equal(ctx.measure(big).price.toFixed(2),'50.49')
assert.equal(ctx.measure(rice).price.toFixed(2),'55.98')
assert.equal(ctx.measure({...rice,name:'Leite 6 x 200 ml'}).size,1.2)
assert.equal(ctx.basket([rice,big],'2026-11').rate.toFixed(1),'-9.8')
assert.match(ctx.prices([{...rice,date:'2026-12-01'},big]),/→/)
let list=[{...rice,q:2,done:false}]
ctx.settle(list,[rice]);assert.equal(list[0].q,1)
ctx.settle(list,[rice]);assert.equal(list[0].done,true)
if(process.env.TEST_XLSX)fs.writeFileSync(process.env.TEST_XLSX,ctx.workbook([rice,big],'2026'))
console.log('Preços, cesta, redução e baixa parcial OK')
const item=(name,q=1)=>({name,q,u:'un',price:5,done:false})
let milk=item('Leite'),bread=item('Pão')
assert.deepEqual(ctx.mergeList([], [milk],[bread]).map(x=>x.name).join(','),'Pão,Leite')
assert.equal(ctx.mergeList([milk],[item('Leite',2)],[item('Leite',3)]),null)
let pantry={},note=q=>({tracked:true,items:[item('Leite',q)]})
ctx.stockDelta(pantry,null,note(3))
ctx.stockDelta(pantry,note(3),note(5))
assert.equal(Object.values(pantry.stock)[0].q,5)
ctx.stockDelta(pantry,note(5),null)
assert.equal(Object.values(pantry.stock)[0].q,0)
ctx.stockDelta(pantry,null,{items:[milk]})
assert.equal(Object.values(pantry.stock)[0].q,0)
for(let i=0;i<23;i++){
 let latest=await (await send({})).json()
 latest.d.b.test=i
 assert.equal((await send(latest)).status,200)
}
let hist=await (await send({history:true})).json()
assert.equal(hist.length,20)
assert.equal((await (await send({copy:hist[0].v})).json()).b.test,21)
assert.equal((await send({history:true},'bad')).status,401)
ctx.catalog([{...rice,t:36}, {...rice,date:'2026-08-01',t:30}])
assert.match(ctx.window.alertsHTML,/20%/)
let current=await (await send({})).json()
ctx.stateData=current;ctx.localStorage.snapshot=JSON.stringify(current)
vm.runInContext('state=stateData',ctx)
let other=structuredClone(current);other.d.l.push(item('Banana'));await send(other)
await vm.runInContext("save(d=>d.l.push({name:'Maçã',u:'un',q:1,price:3,done:false}))",ctx)
assert.equal((await (await send({})).json()).d.l.length,current.d.l.length+2)
console.log('Cópias, autenticação, despensa, alertas e mesclagem entre aparelhos OK')
ctx.confirm=()=>true
ctx.scrollTo=()=>{}
ctx.document.querySelector=()=>({checked:true})
ctx.sample={shop:'Mercado',date:'2026-12-01',key:'',items:[{...rice,raw:'ARR'}]}
vm.runInContext('draft=structuredClone(sample);receipt()',ctx)
await new Promise(r=>setTimeout(r,20))
assert.equal(vm.runInContext('state.d.n.length',ctx),1)
vm.runInContext('editNote(0);draft.items[0].q=4;receipt()',ctx)
await new Promise(r=>setTimeout(r,20))
assert.equal(vm.runInContext('state.d.n.length',ctx),1)
assert.equal(vm.runInContext('state.d.stock[stockKey(sample.items[0])].q',ctx),4)
vm.runInContext('erase(0)',ctx)
await new Promise(r=>setTimeout(r,20))
assert.equal((await (await send({})).json()).d.n.length,0)
console.log('Inclusão, edição e exclusão de nota OK')
let d={b:{'2028-02':1000},goals:{'2028-02':200},n:[{shop:'Loja',items:[{...rice,raw:'ARR'}]}],l:[{...rice}],a:{},stock:{[ctx.stockKey(rice)]:{...rice}}}
assert.equal(ctx.goalStats(d,'2028-02',450).left,350)
assert.equal(ctx.goalStats(d,'2028-02',850).left,-50)
ctx.reviseProduct(d,rice,'Arroz branco 400 g','Grãos')
assert.equal(d.a['loja|arr'].name,d.l[0].name)
assert.equal(d.stock[ctx.stockKey(d.l[0])].name,d.n[0].items[0].name)
assert.equal(d.n[0].items[0].raw,'ARR')
d.n[0].date='2028-02-29'
ctx.stateData=d
vm.runInContext("state={d:stateData};m='2028-02';chooseDay(29)",ctx)
assert.match(ctx.calendar(),/29\/02\/2028/)
assert.match(ctx.calendar(),/Loja/)
assert.doesNotMatch(ctx.calendar(),/2028-02-30/)
vm.runInContext('shiftMonth(-2)',ctx)
assert.equal(vm.runInContext('m',ctx),'2027-12')
console.log('Calendário bissexto, virada do ano, metas e alteração do catálogo OK')
assert.equal(ctx.gtin('7894900011517'),true)
assert.equal(ctx.gtin('7894900011518'),false)
assert.equal(ctx.sameCode('036000291452','0036000291452'),true)
let food=item('Café',2)
let supplies={n:['2026-11-01','2026-11-21'].map(date=>({date,items:[food]})),stock:{[ctx.stockKey(food)]:{...food,q:1,asOf:'2026-11-21'}}}
assert.equal(ctx.coverage(supplies,'2026-11-25')[0].days,6)
assert.equal(ctx.coverage(supplies,'2026-12-05')[0].days,0)
ctx.stateData={...d,members:['Ana'],n:[{...d.n[0],buyer:'Ana'}]}
vm.runInContext("state={d:stateData};m='2028-02';annual=true;for(let i=0;i<5;i++)go(i)",ctx)
assert.match(ctx.yearPanel([{...rice,buyer:'Ana',month:'2026-10'}],'2026'),/Ana/)
const {login,authorized}=await import('./auth.mjs')
let keys=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify'])
let pub=await crypto.subtle.exportKey('jwk',keys.publicKey)
let realFetch=globalThis.fetch
globalThis.fetch=async()=>Response.json({keys:[{...pub,kid:'test'}]})
let settings={...env,GOOGLE_CLIENT_ID:'client',GOOGLE_EMAILS:'ana@example.com, joao@example.com'}
let now=Math.floor(Date.now()/1000)
async function jwt(extra={}){
 let data=[{alg:'RS256',kid:'test'},{iss:'https://accounts.google.com',aud:'client',iat:now,exp:now+900,email:'ana@example.com',email_verified:true,sub:'abc',...extra}].map(v=>Buffer.from(JSON.stringify(v)).toString('base64url')).join('.')
 let sig=await crypto.subtle.sign('RSASSA-PKCS1-v1_5',keys.privateKey,Buffer.from(data))
 return data+'.'+Buffer.from(sig).toString('base64url')
}
let session=await login(await jwt(),settings)
assert.equal(await authorized(session.code,settings),true)
assert.equal(await authorized(session.code,{...settings,GOOGLE_EMAILS:'outro@example.com'}),false)
assert.equal(await authorized(settings.FAMILIA,{...settings,GOOGLE_ONLY:'true'}),false)
assert.equal(await authorized(session.code+'x',settings),false)
for(let extra of [{email:'outra@example.com'},{email_verified:false},{aud:'other'},{exp:now-1},{iss:'fake'}])await assert.rejects(login(await jwt(extra),settings))
await assert.rejects(login((await jwt())+'x',settings))
globalThis.fetch=realFetch
console.log('GTIN, previsão, comprador, relatório anual e autenticação simulada OK')
assert.match(ctx.reminderFile([{name:'Arroz',days:10}],'2026-12-10').replaceAll('\r\n ',''),/20261213T090000/)
const day8='2026-12-10',milk8=item('Leite',2),bread8=item('Pão',1)
const receipt8=(shop,date,items)=>({shop,date,items})
let household={l:[milk8,bread8],n:[
 receipt8('Parcial',day8,[{...bread8,t:1}]),
 receipt8('Completo',day8,[{...bread8,t:3},{...milk8,t:10}]),
 receipt8('Antigo','2026-01-01',[{...bread8,t:1},{...milk8,t:1}]),
 receipt8('Maior',day8,[{...bread8,t:4},{...milk8,t:12}])
]}
let quotes=ctx.storeQuotes(household,day8)
assert.equal(quotes.length,3)
assert.equal(quotes[0].name,'Completo')
assert.equal(quotes[0].total,13)
assert.equal(quotes[2].missing.length,1)
let savings8=ctx.savings([{...rice,date:'2026-11-01',t:24},{...big,date:'2026-12-01',t:60},{...big,date:'2026-12-02',t:62}],'2026-12')
assert.equal(savings8.down,12)
assert.equal(savings8.up,2)
assert.equal(savings8.net,10)
assert.equal(ctx.expiryRows({lots:[{date:'2026-12-11'},{date:'2026-12-09'}]},day8)[0].days,-1)
let k8=ctx.stockKey(milk8)
household.photos={[k8]:'foto'};household.aisles={[k8]:'12'};household.lots=[milk8];household.a={}
assert.equal(ctx.corridor(milk8,household),'12')
ctx.reviseProduct(household,milk8,'Leite integral','Laticínios')
assert.equal(household.photos[ctx.stockKey(household.lots[0])],'foto')
let info8=await (await send({diagnostic:true})).json()
assert.equal(info8.backups,20)
assert.equal((await send({diagnostic:true},'bad')).status,401)
assert.equal((await (await send({known:info8.version})).json()).unchanged,true)
assert.ok((await (await send({known:info8.version-1})).json()).d)
console.log('Cesta completa, preços parciais, economia, lotes, corredores, diagnóstico e sincronização OK')

// Upgrade from the actual 0.8 row format, including its backup trigger.
const legacy=new DatabaseSync(':memory:')
let schema=fs.readFileSync('schema.sql','utf8')
legacy.exec(schema.split('CREATE TABLE IF NOT EXISTS partes')[0])
let oldData={n:[{shop:'Mercado',date:'2026-12-01',items:[rice]}],l:[],a:{},b:{},photos:{rice:'data:image/jpeg;base64,AAAA'}}
legacy.prepare('UPDATE casa SET v=5,d=?').run(JSON.stringify(oldData))
legacy.exec(schema);legacy.exec(schema)
let service={...env,DB:adapter(legacy)}
const request=async x=>worker.fetch(new Request('https://example.org/data',{method:'POST',headers:{Authorization:service.FAMILIA},body:JSON.stringify(x)}),service)
assert.deepEqual((await (await request({})).json()).d,oldData)
let large=structuredClone(oldData)
large.notesTest='a'.repeat(239997)+'🛒'.repeat(20000)+'ç'.repeat(1000000)
large.photos.copy=large.photos.rice
assert(Buffer.byteLength(JSON.stringify(large))>1800000)
assert.equal((await request({v:5,d:large})).status,200)
assert.equal((await request({v:5,d:oldData})).status,409)
assert.deepEqual((await (await request({})).json()).d,large)
assert.deepEqual(await (await request({copy:5})).json(),oldData)
assert.equal(legacy.prepare("SELECT count(*) AS n FROM partes WHERE tipo='foto'").get().n,1)
assert.equal((await request({v:6,d:oldData})).status,200)
assert.deepEqual(await (await request({copy:6})).json(),large)
let beforeCount=legacy.prepare('SELECT COUNT(*) n FROM partes').get().n
legacy.exec("CREATE TRIGGER fail BEFORE UPDATE ON casa BEGIN SELECT RAISE(ABORT,'test rollback'); END;")
assert.equal((await request({v:7,d:{...oldData,extra:'rollback'}})).status,500)
assert.equal(legacy.prepare('SELECT COUNT(*) n FROM partes').get().n,beforeCount)
legacy.exec('DROP TRIGGER fail')
for(let v=7;v<28;v++)assert.equal((await request({v,d:oldData})).status,200)
assert((legacy.prepare('SELECT COUNT(*) n FROM partes').get().n)<beforeCount)
assert.deepEqual((await (await request({})).json()).d,oldData)
assert.equal((await request({copy:6})).status,404)
assert.equal(ctx.audit({expected:'10,00',items:[{t:2.20},{t:8}]}).delta,-20)
assert.deepEqual(Array.from(ctx.allocate([{t:1},{t:1},{t:1}],100)),[.34,.33,.33])
assert.throws(()=>ctx.cents('1.999'))
assert.equal(ctx.audit({items:[{t:2}]}).expected,null)
console.log('Migração 0.8, Unicode, volume acima de 2 MB, fotos, retenção, rollback e centavos OK')
