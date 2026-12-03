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
 const name=String(b.name||'').trim().toLowerCase();
 if(!valid(name))fail('Use 3–24 letters, numbers or underscores.');
 const signup=action==='register', recovery=signup?randomBytes(20).toString('hex'):String(b.code||'').trim(), token=randomBytes(32).toString('hex');
 await change('users/'+name,a=>{
  if(signup){if(a)fail('Name already taken.',409);a={secret:hash(recovery),sessions:[],games:[],clubs:[],imported:[]};}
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
 const a=record.value;return {name,googleLinked:!!a.google,ratings:ladder?.value?.players?.[name]||{bullet:1200,blitz:1200,rapid:1200},games:a.games,clubs:a.clubs,imported:a.imported||[],practice:a.practice||[]};
}
export function eloDelta(w,b,outcome){return Math.round(24*(outcome-1/(1+10**((b-w)/400))));}
export async function score(id,g){
 if(g.result==='Game aborted'||!g.rated||g.phase!=='finished'||!g.names?.w||!g.names.b)return;
 const ladder=await change('competition/ratings',ratings=>{
  ratings??={players:{},games:{}};if(ratings.games[id])return;
  const pool=g.seconds<180?'bullet':g.seconds<600?'blitz':'rapid';
  const base=()=>({bullet:1200,blitz:1200,rapid:1200});
  const w=ratings.players[g.names.w]??=base(),b=ratings.players[g.names.b]??=base();
  const outcome=g.result.startsWith('White')?1:g.result.startsWith('Black')?0:0.5;
  const delta=eloDelta(w[pool],b[pool],outcome);
  w[pool]+=delta;b[pool]-=delta;ratings.games[id]={delta,pool,w:w[pool],b:b[pool]};return ratings;
 });
 return ladder?.games?.[id];
}

export async function logout(req,res){
 const name=await user(req);
 if(name){const raw=/(?:^|; *)r64=[a-z0-9_]+\.([a-f0-9]{64})/.exec(req.headers.cookie||'');if(raw)await change('users/'+name,a=>{a.sessions=a.sessions.filter(s=>s!==hash(raw[1]));return a;});}
 res.setHeader('Set-Cookie','r64=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0');return {};
}
