import fs from 'node:fs';
import path from 'node:path';
let local=null;
export function useLocalStore(directory){local=path.resolve(directory);fs.mkdirSync(local,{recursive:true});}
const filename=k=>path.join(local,encodeURIComponent(k)+'.json');
import {get,put} from '@vercel/blob';
export function fail(message,status=400){throw Object.assign(new Error(message),{status});}
export const uuid=()=>crypto.randomUUID();
export async function read(key){
 if(local){try{return JSON.parse(fs.readFileSync(filename(key),'utf8'));}catch(e){if(e.code==='ENOENT')return null;throw e;}}
 const result=await get(key+'.json',{access:'private',useCache:false});
 return result?{value:await new Response(result.stream).json(),version:result.blob.etag}:null;
}
export async function change(key,fn){
 for(let attempt=0;attempt<7;attempt++){
  const prev=await read(key), next=await fn(prev?.value??null);
  if(next===undefined)return prev?.value;
  if(local){const file=filename(key);const current=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):null;if(current?.version!==prev?.version)continue;fs.writeFileSync(file+'.part',JSON.stringify({value:next,version:uuid()}));fs.renameSync(file+'.part',file);return next;}
  try{
   await put(key+'.json',JSON.stringify(next),{access:'private',addRandomSuffix:false,allowOverwrite:!!prev,...(prev?{ifMatch:prev.version}:{}),contentType:'application/json'});
   return next;
  }catch(e){if(!/already exists|condition|conflict/i.test(e.name+' '+e.message))throw e;}
 }
 fail('Another player updated this. Try again.',409);
}
export function wrapper(fn){return async(req,res)=>{
 res.setHeader('Cache-Control','private, no-store');
 try{
  if(!['GET','POST'].includes(req.method))fail('Unsupported method',405);
  if(req.method==='POST' && req.headers.origin && new URL(req.headers.origin).host!==req.headers.host)fail('Origin mismatch',403);
  const body=req.method==='POST'?(typeof req.body==='string'?JSON.parse(req.body):req.body)||{}:{};
  if(JSON.stringify(body).length>110000)fail('Input too long',413);
  res.status(200).json(await fn(req,res,body));
 }catch(e){if(!e.status)console.error('Rival64 service:',e.name);res.status(e.status||503).json({error:e.status?e.message:'Service temporarily unavailable. Please retry.'});}
};}

export async function reportBatch(cursor){
 if(local){
  const paths=fs.readdirSync(local).map(decodeURIComponent).filter(k=>k.startsWith('reports/')&&k.endsWith('.json')).sort();
  const start=Number(cursor)||0;
  return {keys:paths.slice(start,start+25).map(s=>s.slice(0,-5)),next:paths.length>start+25?String(start+25):null};
 }
 const {list}=await import('@vercel/blob');
 const page=await list({prefix:'reports/',limit:25,cursor:cursor||undefined});
 return {keys:page.blobs.filter(x=>x.pathname.endsWith('.json')).map(x=>x.pathname.slice(0,-5)),next:page.hasMore?page.cursor:null};
}
