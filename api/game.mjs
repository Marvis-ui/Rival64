import {wrapper,fail} from '../lib/store.mjs';
import {user} from '../lib/accounts.mjs';
import {newRoom,roomAction} from '../lib/rooms.mjs';
const handle=wrapper(async(req,res,b)=>{
 const name=await user(req),route=req.query.route||'';
 if(!route&&req.method==='POST')return newRoom(b,name);
 const [id,action,extra]=route.split('/');if(extra||!!action!==(req.method==='POST'))fail('Unknown action.',404);
 const state=await roomAction(id,action,b,req.headers.authorization?.replace(/^Bearer /,''),name);
 if(action)for(const notify of listeners.get(id)||[])notify();
 return state;
});

// Send invalidations only. Clients always retrieve the authoritative room separately.
// Polling covers other server instances and proxies that buffer event streams.
const listeners=new Map();
export default async function game(req,res){
 const route=req.query.route||'';
 if(req.method!=='GET'||req.query.events!=='1'||!/^[-a-f0-9]{36}$/.test(route))return handle(req,res);
 res.setHeader('Content-Type','text/event-stream');
 res.setHeader('Cache-Control','private, no-store, no-transform');
 res.write('retry: 1000\n: connected\n\n');
 const group=listeners.get(route)||new Set();listeners.set(route,group);
 const notify=()=>{if(!res.destroyed&&!res.writableEnded)res.write('data: refresh\n\n');};
 group.add(notify);
 await new Promise(resolve=>{
  const timer=setTimeout(()=>res.end(),22000);
  res.once('close',()=>{clearTimeout(timer);group.delete(notify);if(!group.size)listeners.delete(route);resolve();});
 });
}
