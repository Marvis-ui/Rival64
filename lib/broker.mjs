// Sends only invalidations. Keep storage authoritative on failures or missed events.
function config(){
 const url=process.env.UPSTASH_REDIS_REST_URL,token=process.env.UPSTASH_REDIS_REST_TOKEN;
 return url&&token&&/^https:\/\/[\w.-]+\/?$/.test(url)?{url:url.replace(/\/$/,''),token}:null;
}
export async function publish(id){
 const cfg=config();if(!cfg)return;
 try{
  const response=await fetch(cfg.url+'/publish/r64-'+id+'/refresh',{method:'POST',headers:{Authorization:'Bearer '+cfg.token},signal:AbortSignal.timeout(350)});
  await response.text();
 }catch{/* Periodic reconciliation recovers missed publications. */}
}
export async function subscribe(id,notify,signal){
 const cfg=config();if(!cfg)return;
 const channel='r64-'+id;
 const response=await fetch(cfg.url+'/subscribe/'+channel,{method:'POST',headers:{Authorization:'Bearer '+cfg.token,Accept:'text/event-stream'},signal});
 if(!response.ok)throw Error('Broker subscription unavailable');
 const decoder=new TextDecoder();let buffer='';
 for await(const part of response.body){
  buffer+=decoder.decode(part,{stream:true});
  const lines=buffer.split('\n');buffer=lines.pop();
  for(const line of lines)if(line.startsWith('data:')){
   const [type,key,value]=line.slice(5).trim().split(',');
   if(key===channel&&(type==='subscribe'||type==='message'&&value==='refresh'))notify();
  }
 }
}
