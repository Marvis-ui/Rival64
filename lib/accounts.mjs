import {createHash,randomBytes,timingSafeEqual} from 'node:crypto';
import {read,change,fail} from './store.mjs';
const hash=s=>createHash('sha256').update(s).digest('hex');
export const valid=s=>typeof s==='string'&&!Object.hasOwn(Object.prototype,s)&&/^[a-z0-9_]{3,24}$/.test(s);
export async function user(req){
 const raw=/(?:^|; *)r64=([a-z0-9_]+)\.([a-f0-9]{64})(?:;|$)/.exec(req.headers.cookie||'');
 if(!raw||!valid(raw[1]))return null;
 const acct=(await read('users/'+raw[1]))?.value;
 return acct?.sessions?.includes(hash(raw[2]))?raw[1]:null;
}
export async function auth(action,b,res){
 let name=String(b.name||'').trim().toLowerCase();
 if(!valid(name))fail('Use 3–24 letters, numbers or underscores.');
 const signup=action==='register', recovery=signup?randomBytes(20).toString('hex'):String(b.code||'').trim(), token=randomBytes(32).toString('hex');
 if(!signup)name=(await read('users/'+name))?.value?.aliasFor||name;
 await change('users/'+name,a=>{
  if(signup){if(a)fail('Name already taken.',409);a={username:String(b.name).trim(),joined:Date.now(),secret:hash(recovery),sessions:[],games:[],clubs:[],imported:[]};}
  if(!a||!timingSafeEqual(Buffer.from(a.secret,'hex'),Buffer.from(hash(recovery),'hex')))fail('Username or sign-in key is incorrect.',401);
  a.sessions=[...a.sessions.slice(-7),hash(token)];return a;
 });
 res.setHeader('Set-Cookie','r64='+name+'.'+token+'; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=2592000');
 return {name,...(signup?{code:recovery}:{})};
}
export function remember(name,field,id){
 if(!name)return;
 return change('users/'+name,a=>{if(!a||a[field]?.includes(id))return; a[field]=[id,...(a[field]||[])];return a;});
}
export async function profile(name){
 if(!name)return {name:null};
 const [record,ladder]=await Promise.all([read('users/'+name),read('competition/ratings')]);
 const a=record.value;return {name,league:ladder?.value?.leagues?.[name],needsName:needsName(name,a),username:needsName(name,a)?null:a.username||name,joined:a.joined,card:a.card||{},prefs:a.prefs,contacts:a.contacts||[],googleLinked:!!a.google,ratings:ladder?.value?.players?.[name]||{bullet:1200,blitz:1200,rapid:1200},games:a.games,clubs:a.clubs,imported:a.imported||[],practice:a.practice||[]};
}
export function eloDelta(w,b,outcome){return outcome===1?9:outcome===0?-9:0;}
export async function score(id,g){
 if(g.result==='Game aborted'||!g.rated||g.phase!=='finished'||!g.names?.w||!g.names.b)return;
 const ladder=await change('competition/ratings',ratings=>{
  ratings??={players:{},games:{}};if(ratings.games[id])return;
  const pool=g.seconds<180?'bullet':g.seconds<600?'blitz':'rapid';
  const base=()=>({bullet:1200,blitz:1200,rapid:1200});
  const w=ratings.players[g.names.w]??=base(),b=ratings.players[g.names.b]??=base();
  const outcome=g.result.startsWith('White')?1:g.result.startsWith('Black')?0:0.5;
  const delta=eloDelta(w[pool],b[pool],outcome);
  const week=Math.floor((Date.now()+259200000)/604800000);
  if(ratings.week?.id!==week){
   ratings.badges??={};
   for(const [player,points] of Object.entries(ratings.week?.points||{})){
    const medal=points>=30?'Diamond':points>=16?'Gold':points>=8?'Silver':points>=2?'Bronze':null;
    if(medal)(ratings.badges[player]??={})[ratings.week.id]=medal;
   }
   ratings.week={id:week,points:{}};
  }
  for(const [player,points] of [[g.names.w,outcome*2],[g.names.b,(1-outcome)*2]]){
   ratings.week.points[player]=(ratings.week.points[player]||0)+points;
   const league=(ratings.leagues??={})[player]??={tier:0,progress:0,history:[]};
   if(league.tier<4){
    if(league.progress>=8&&points===2){
     league.tier++;league.progress=0;league.history.push({game:id,tier:league.tier,at:Date.now()});
    }else league.progress=Math.min(8,league.progress+points);
   }
  }
  w[pool]+=delta;b[pool]-=delta;ratings.games[id]={delta,pool,w:w[pool],b:b[pool]};return ratings;
 });
 return ladder?.games?.[id];
}

export async function logout(req,res){
 const name=await user(req);
 if(name){const raw=/(?:^|; *)r64=[a-z0-9_]+\.([a-f0-9]{64})/.exec(req.headers.cookie||'');if(raw)await change('users/'+name,a=>{a.sessions=a.sessions.filter(s=>s!==hash(raw[1]));return a;});}
 res.setHeader('Set-Cookie','r64=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0');return {};
}

function needsName(name,a){return !a.username&&!!a.google&&/^player_[a-f0-9]{16}$/.test(name);}
export async function findPlayer(value){
 let id=String(value||'').trim().toLowerCase();
 if(!valid(id))fail('Enter a complete username.');
 let a=(await read('users/'+id))?.value;
 if(a?.aliasFor){id=a.aliasFor;a=(await read('users/'+id))?.value;}
 if(!a||needsName(id,a)||(a.username||id).toLowerCase()!==String(value).trim().toLowerCase())fail('Player not found.',404);
 return id;
}
export async function setUsername(owner,value){
 if(!owner)fail('Sign in first.',401);
 const label=String(value||'').trim(),key=label.toLowerCase();
 if(!valid(key))fail('Use 3–24 letters, numbers or underscores.');
 await change('users/'+owner,a=>{
  if(!a||!needsName(owner,a))fail('Your username is permanent.',409);
  if(a.claim&&a.claim!==label)fail('Finish choosing '+a.claim+' first.',409);
  return {...a,claim:label};
 });
 try{if(key!==owner)await change('users/'+key,a=>{
  if(a&&a.aliasFor!==owner)fail('Username unavailable. Try another name.',409);
  return {aliasFor:owner};
 });
 }catch(error){if(error.status===409)await change('users/'+owner,a=>a.claim===label?{...a,claim:null}:undefined);throw error;}
 await change('users/'+owner,a=>{if(a.claim!==label)fail('Reload your profile.',409);return {...a,claim:null,username:label};});
 return {username:label};
}
export async function displayName(name){
 return name&&valid(name)?(await read('users/'+name))?.value?.username||name:name;
}
export async function reservePuzzle(name,choices){
 if(!Array.isArray(choices)||choices.length>1600||choices.some(x=>typeof x!=='string'||!/^\w{1,30}$/.test(x)))fail('Invalid puzzle selection.');
 let pick;
 await change('training/'+name,a=>{
  const seen=new Set(a?.seen||[]);
  const id=choices.find(x=>!seen.has(x));
  let extra=a?.extra||0;
  if(id){seen.add(id);pick={id};}else pick={extra:extra++};
  return {seen:[...seen],extra};
 });
 return pick;
}

