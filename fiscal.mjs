const plain=s=>s.replace(/<[^>]*>/g,' ').replace(/&nbsp;|&#160;/gi,' ').replace(/&amp;/g,'&').replace(/\s+/g,' ').trim()
const number=s=>Number(s.includes(',')?s.replaceAll('.','').replace(',','.'):s)
export function parse(html,key){
 if(!plain(html).replace(/\s/g,'').includes(key))throw Error('Chave ausente')
 const items=[]
 const rows=html.match(/<tr\b[^>]*>[\s\S]*?<\/tr>/gi)||[]
 for(const row of rows){
 const raw=plain(row.match(/class=["'][^"']*\btxtTit\b[^"']*["'][^>]*>([\s\S]*?)<\//i)?.[1]||'')
 if(!raw)continue
 const text=plain(row),q=number(text.match(/Qt(?:de|d)\.?\s*:?\s*([\d.,]+)/i)?.[1]||''),u=text.match(/UN\s*:\s*([\w]+)/i)?.[1],last=text.match(/([\d.,]+)\s*$/)?.[1]
 if(!u||!q||!last||!Number.isFinite(number(last)))throw Error('Linha incompleta')
 items.push({raw,q,u,t:number(last)})
 }
 const t=plain(html),count=t.match(/Qtd\.?\s*total de itens\s*:?\s*(\d+)/i)?.[1]
 if(!items.length||count&&+count!==items.length)throw Error('Itens incompletos')
 const date=t.match(/Emiss[aã]o\s*:?\s*(\d\d)\/(\d\d)\/(\d{4})/i)
 const final=t.match(/Valor\s+(?:a\s+pagar|total\s+da\s+nota)\s*(?:R\$)?\s*:?\s*(?:R\$)?\s*([\d.,]+)/i)
 return {key,items,expected:final?String(number(final[1])):'',date:date?date.slice(1).reverse().join('-'):'',shop:plain(html.match(/id=["']u20["'][^>]*>([\s\S]*?)<\//i)?.[1]||'')}
}
export async function consult(link,key){
 const url=new URL(link)
 if(url.protocol!=='https:'||!url.hostname.endsWith('.gov.br')||url.port||url.username||url.password||!/^\d{44}$/.test(key)||!decodeURIComponent(link).includes(key))throw Error()
 const r=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(12000)})
 if(!r.ok)throw Error()
 const buf=await r.arrayBuffer()
 if(buf.byteLength>3000000)throw Error()
 return parse(new TextDecoder(/8859|1252/i.test(r.headers.get('content-type'))?'windows-1252':'utf-8').decode(buf),key)
}
