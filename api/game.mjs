import {publish,subscribe} from '../lib/broker.mjs';
import {wrapper,fail,read} from '../lib/store.mjs';
import {user} from '../lib/accounts.mjs';
import {newRoom,roomAction,roomKey} from '../lib/rooms.mjs';
const handle=wrapper(async(req,res,b)=>{
 const name=await user(req),route=req.query.route||'';
 if(!route&&req.method==='POST'){const room=await newRoom(b,name);if(room.phase==='playing')await publish(room.id);return room;}
 const [id,action,extra]=route.split('/');if(extra||!!action!==(req.method==='POST'))fail('Unknown action.',404);
 const state=await roomAction(id,action,b,req.headers.authorization?.replace(/^Bearer /,''),name);
 if(action){for(const notify of listeners.get(id)||[])notify();await publish(id);}
 return state;
});

// Send invalidations only. Clients always retrieve the authoritative room separately.
// Each instance watches the shared room revision once per room, regardless of viewer count.
async function watch(id,group){
 group.controller=new AbortController();
 try{await subscribe(id,()=>{for(const notify of group)notify();},group.controller.signal);}catch{/* Fall back to room revisions. */}
 let version;
 while(listeners.get(id)===group){
  try{
   const row=await read(roomKey(id));
   if(row&&version!==row.version){version=row.version;for(const notify of group)notify();}
  }catch{/* Client reconciliation remains active on storage failures. */}
  await new Promise(resolve=>setTimeout(resolve,220));
 }
}
const listeners=new Map();
export default async function game(req,res){
 const route=req.query.route||'';
 if(req.method!=='GET'||req.query.events!=='1'||!/^[-a-f0-9]{36}$/.test(route))return handle(req,res);
 res.setHeader('Content-Type','text/event-stream');
 res.setHeader('Cache-Control','private, no-store, no-transform');
 res.write('retry: 1000\nevent: ready\ndata: connected\n\n');
 const group=listeners.get(route)||new Set();listeners.set(route,group);
 const notify=()=>{if(!res.destroyed&&!res.writableEnded)res.write('data: refresh\n\n');};
 group.add(notify);if(group.size===1)void watch(route,group);
 await new Promise(resolve=>{
  const timer=setTimeout(()=>res.end(),22000);
  res.once('close',()=>{clearTimeout(timer);group.delete(notify);if(!group.size){group.controller?.abort();listeners.delete(route);}resolve();});
 });
}

