import {wrapper,fail} from '../lib/store.mjs';
import {user} from '../lib/accounts.mjs';
import {newRoom,roomAction} from '../lib/rooms.mjs';
export default wrapper(async(req,res,b)=>{
 const name=await user(req),route=req.query.route||'';
 if(!route&&req.method==='POST')return newRoom(b,name);
 const [id,action,extra]=route.split('/');if(extra||!!action!==(req.method==='POST'))fail('Unknown action.',404);
 return roomAction(id,action,b,req.headers.authorization?.replace(/^Bearer /,''),name);
});
