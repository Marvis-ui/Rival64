import {battle} from '../lib/battles.mjs';
import {googleClient,googleStart,googleLogin} from '../lib/google.mjs';
import {wrapper,read,change,fail,uuid} from '../lib/store.mjs';
import {user,auth,profile,remember,logout,findPlayer,setUsername,displayName,reservePuzzle} from '../lib/accounts.mjs';
import {clubs} from '../lib/clubs.mjs';
import {Chess} from '../lib/rules.mjs';
import {fresh,roomKey} from '../lib/rooms.mjs';
const gameId=s=>typeof s==='string'&&/^[a-f0-9-]{36}$/.test(s);
function parse(pgn){if(typeof pgn!=='string'||pgn.length>95000)fail('Invalid PGN.');const c=new Chess();if(!c.load_pgn(pgn,{sloppy:true})||!c.history().length)fail('No legal game was found in that PGN.');return c;}
export default wrapper(async(req,res,b)=>{
 const action=b.action||req.query.action||'profile';
 if(req.method!=='POST'&&action!=='profile')fail('Use POST.',405);
 if(['register','login'].includes(action))return auth(action,b,res);
 if(action==='logout')return logout(req,res);
 const name=await user(req);
 if(action.startsWith('class-')){
  if(!name)fail('Sign in to join a classroom.',401);
  if(action==='class-new'){
   const c=new Chess();if(!c.load(b.fen)||c.game_over())fail('Choose a playable position.');
   const id=uuid();await change('class/'+id,()=>({host:name,fen:c.fen(),lines:{},open:false}));return {id};
  }
  if(!gameId(b.id))fail('Invalid classroom link.');
  const key='class/'+b.id;
  const room=action==='class-get'?(await read(key))?.value:await change(key,r=>{
   if(!r)fail('Classroom unavailable.');
   if(action==='class-reveal'&&name===r.host)r.open=true;
   else if(action==='class-submit'&&!r.open){
    if(!Array.isArray(b.line)||!b.line.length||b.line.length>12)fail('Choose 1–12 moves.');
    const c=new Chess(r.fen);for(const m of b.line)if(typeof m!=='string'||!c.move(m))fail('Invalid continuation.');
    r.lines[name]=c.history();
   }else fail('This action is unavailable.');
   return r;
  });
  if(!room)fail('Classroom unavailable.');
  const lines=Object.entries(room.lines);
  return {fen:room.fen,host:name===room.host,open:room.open,count:lines.length,lines:await Promise.all(lines.filter(([n])=>room.open||n===name).map(async ([n,line])=>({player:await displayName(n),line})))};
 }
 if(action.startsWith('battle-'))return battle(action,b,name);
 if(action==='collection'){
  if(!name)fail('Sign in first.',401);
  const data=await change('collection/'+name,old=>{
   const state=old||{stars:[],best:0};
   const ids=new Set(state.stars);
   for(const id of b.importIds||[])if(gameId(id))ids.add(id);
   if(gameId(b.id)){if(b.favorite)ids.add(b.id);else ids.delete(b.id);}
   const best=Math.max(state.best,Number.isInteger(b.best)&&b.best<10000?b.best:0);
   if(old&&best===old.best&&!b.id&&!b.importIds?.length)return;
   return {stars:[...ids],best};
  });return data;
 }
 if(['visibility','directory','heartbeat'].includes(action)){
  if(!name)fail('Sign in first.',401);
  const me=await profile(name);
  if(action==='directory'){
   const term=String(b.term||'').trim().toLowerCase();
   if(term.length<2)fail('Enter at least two characters.');
   const list=Object.values((await read('directory/players'))?.value||{}).filter(x=>x.username.toLowerCase().includes(term)).slice(0,20).map(x=>x.username);
   try{const exact=await displayName(await findPlayer(term));if(!list.includes(exact))list.unshift(exact);}catch{}
   return {list};
  }
  if(action==='heartbeat'){
   if((await read('visibility/'+name))?.value?.presence)await change('presence/'+name,()=>({at:Date.now()}));
   return {};
  }
  if(!me.username)fail('Choose a username first.');
  const settings={broadcast:!!b.broadcast,listed:!!b.listed,presence:!!b.presence,alerts:!!b.alerts};
  await change('visibility/'+name,()=>settings);
  await change('directory/players',d=>{d??={};if(settings.listed)d[name]={username:me.username,broadcast:settings.broadcast};else delete d[name];return d;});
  return settings;
 }
 if(['edit-profile','preferences','player','friends','friend','challenge','invites'].includes(action)){
  if(!name)fail('Sign in first.',401);
  const me=await profile(name);if(me.needsName)fail('Choose your username first.');
  if(action==='preferences'){
   const prefs=Object.fromEntries(Object.entries(b.prefs||{}).filter(([k,v])=>/^[a-z][a-zA-Z]{1,30}$/.test(k)&&(['boolean','number'].includes(typeof v)||typeof v==='string'&&/^[a-zA-Z0-9#%_. -]{1,50}$/.test(v))));
   await change('users/'+name,a=>({...a,prefs}));return {};
  }
  if(action==='edit-profile'){
   const card={bio:String(b.bio||'').trim().slice(0,100),status:String(b.status||'').trim().slice(0,50),avatar:['Knight','Pawn','Queen','King','Bishop','Rook'].includes(b.avatar)?b.avatar:'Knight',flag:/^[A-Z]{2}$/.test(b.flag)?b.flag:'',flair:['🔥','⭐','🏆','⚡','💎'].includes(b.flair)?b.flair:''};
   await change('users/'+name,a=>({...a,card}));return {};
  }
  const pair=id=>'friends/'+[name,id].sort().join('-');
  const relation=r=>r?.blocked?(r.blocked===name?'blocked':'unavailable'):r?.accepted?'friends':r?.from===name?'sent':r?.from?'received':'none';
  if(action==='friends')return {list:(await Promise.all(me.contacts.map(async id=>({username:await displayName(id),state:relation((await read(pair(id)))?.value)})))).filter(x=>x.state!=='none')};
  if(action==='invites'){
   const ids=(await read('invites/'+name))?.value?.ids||[];
   const list=await Promise.all(ids.slice(0,24).map(async id=>{
    const g=(await read(roomKey(id)))?.value;
    if(!g||g.phase!=='waiting'||Date.now()-g.since>86400000)return null;
    return {id,from:await displayName(g.names.w),minutes:g.seconds/60};
   }));return {list:list.filter(Boolean)};
  }
  const id=await findPlayer(b.username);
  if(action==='challenge'){
   if(relation((await read(pair(id)))?.value)!=='friends')fail('Add this player as a friend first.');
   const minutes=Number(b.minutes);if(![1,3,5,10,15,30].includes(minutes))fail('Choose a clock.');
   const room=uuid(),g=fresh(minutes*60,0,uuid());g.names.w=name;g.expected={w:name,b:id};g.direct=true;
   await change(roomKey(room),()=>g);await remember(name,'games',room);
   for(const owner of [name,id])await change('invites/'+owner,x=>({ids:[room,...(x?.ids||[])].slice(0,24)}));
   return {room};
  }
  if(action==='player'){const a=await profile(id),visible=(await read('visibility/'+id))?.value?.presence;return {online:!!visible&&Date.now()-((await read('presence/'+id))?.value?.at||0)<120000,username:a.username,card:a.card,ratings:a.ratings,joined:a.joined,state:id===name?'self':relation((await read(pair(id)))?.value)};}
  if(id===name)fail('Choose another player.');
  await Promise.all([remember(name,'contacts',id),remember(id,'contacts',name)]);
  await change(pair(id),r=>{
   if(r?.blocked&&r.blocked!==name)fail('Contact unavailable.');
   if(b.op==='block')return {blocked:name};
   if(b.op==='remove')return {};
   if(b.op==='accept'&&relation(r)==='received')return {accepted:true};
   if(b.op==='request'&&relation(r)==='none')return {from:name};
   fail('Request changed. Refresh the profile.',409);
  });return {};
 }
 if(action==='training'){
  if(!name)fail('Sign in first.',401);
  const key='progress/'+name;
  const state=await change(key,old=>{
   const data=old||{rating:1200,results:{},retries:{},themes:{}};
   let dirty=false;
   for(const [id,v] of Object.entries(b.retries||{})){
    if(!/^[a-zA-Z0-9_]{3,32}$/.test(id)||Object.hasOwn(Object.prototype,id)||!Array.isArray(v?.row)||v.row[0]!==id||typeof v.row[1]!=='string'||typeof v.row[2]!=='string'||!Number.isFinite(v.due)||!Number.isInteger(v.level))continue;
    if(!data.retries[id]||Number(v.updated||0)>Number(data.retries[id].updated||0)){data.retries[id]=v;dirty=true;}
   }
   const r=b.result;
   if(r&&/^[a-zA-Z0-9]{3,16}$/.test(r.id)&&!data.results[r.id]&&Number.isInteger(r.rating)&&r.rating>0&&r.rating<5000){
    const expected=1/(1+10**((r.rating-data.rating)/400));
    data.rating=Math.max(100,data.rating+Math.round(32*((r.solved?1:0)-expected)));
    data.results[r.id]={solved:!!r.solved};
    if(Number.isFinite(r.seconds)&&r.seconds>=0&&r.seconds<86400){
     data.recent??=[];data.recent.unshift({time:Date.now(),seconds:Math.round(r.seconds),solved:!!r.solved,rating:r.rating});data.recent.length=Math.min(100,data.recent.length);
    }
    const theme=['Mate','Promotion','Capture','Check'].includes(r.theme)?r.theme:'Other';
    const t=data.themes[theme]??={attempts:0,solved:0};t.attempts++;if(r.solved)t.solved++;dirty=true;
   }
   if(dirty)return data;
  });
  return {recent:state?.recent||[],rating:state?.rating||1200,retries:state?.retries||{},themes:state?.themes||{}};
 }
 if(action==='username')return setUsername(name,b.username);
 if(action==='next-puzzle')return name?reservePuzzle(name,b.choices):{guest:true};
 if(action==='labels'){
  const names=[...new Set((b.names||[]).filter(x=>typeof x==='string'))].slice(0,100);
  return {labels:Object.fromEntries(await Promise.all(names.map(async n=>[n,await displayName(n)])))};
 }
 if(action==='history'){
  if(!name)fail('Sign in first.',401);
  const ids=(await profile(name)).games,offset=Math.max(0,Number(b.offset)||0);
  const rows=await Promise.all(ids.slice(offset,offset+24).map(async id=>{
   const g=(await read(roomKey(id)))?.value;
   if(!g||g.phase!=='finished'||(!g.moves.length&&!g.result.includes('resignation'))||!Object.values(g.names||{}).includes(name)||/^(Search|Game aborted)/.test(g.result))return null;
   const [w,black]=await Promise.all([displayName(g.names.w),displayName(g.names.b)]);
   return {id,w:w||'White',b:black||'Black',side:g.names.w===name?'w':'b',result:g.result,ratings:g.startRatings,minutes:g.seconds/60,inc:g.increment,count:Math.ceil(g.moves.length/2),at:g.finishedAt||g.since};
  }));
  return {rows:rows.filter(Boolean),next:offset+24<ids.length?offset+24:null};
 }
 if(action==='google-start')return googleStart(req,res);
 if(action==='google-login')return googleLogin(req,res,b,name);
 if(action==='profile')return {...await profile(name),visibility:name?(await read('visibility/'+name))?.value||{}:{},googleClientId:googleClient()};
 if(action.startsWith('club-')||action.startsWith('event-'))return clubs(action,b,name);
 if(action==='style'){
  if(!name)fail('Sign in to train against your style.',401);
  const ids=(await profile(name)).games||[];
  const rows=await Promise.all(ids.slice(0,16).map(async id=>(await read(roomKey(id)))?.value));
  const samples=[];
  for(const g of rows){
   if(!g||g.phase!=='finished'||!g.moves?.length||g.startFen)continue;
   const color=g.names.w===name?'w':g.names.b===name?'b':null;
   if(!color)continue;
   const chess=new Chess();
   for(const san of g.moves.slice(0,60)){
    const fen=chess.fen().split(' ').slice(0,4).join(' '),m=chess.move(san);
    if(!m)break;
    if(m.color===color)samples.push({fen,san:m.san,piece:m.piece,capture:!!m.captured,check:/[+#]/.test(m.san)});
   }
  }
  return {samples};
 }
 if(action==='standings'){
  const ladder=(await read('competition/ratings'))?.value||{},players=ladder.players||{},weekly=ladder.week?.id===Math.floor((Date.now()+259200000)/604800000)?ladder.week.points:{};
  const listed=(await read('directory/players'))?.value||{};
  return {players:Object.entries(players).filter(([id])=>Object.hasOwn(listed,id)).map(([id,r])=>({username:listed[id].username,bullet:r.bullet,blitz:r.blitz,rapid:r.rapid,weekly:weekly[id]??null,medals:Object.values(ladder.badges?.[id]||{})}))};
 }
 if(action==='watch'){
  const listed=(await read('directory/players'))?.value||{};
  const ids=(await read('competition/live'))?.value||[];
  const games=await Promise.all(ids.slice(0,20).map(async ({id})=>{
   const g=(await read(roomKey(id)))?.value;
   if(!g?.rated||!g.queue||g.phase!=='playing'||!listed[g.names.w]?.broadcast||!listed[g.names.b]?.broadcast||Date.now()-g.since>=g.clocks[g.turn]||g.moves.length<2&&Date.now()-g.since>=10000)return null;
   return {id,w:listed[g.names.w].username,b:listed[g.names.b].username,ply:g.moves.length};
  }));
  return {games:games.filter(Boolean)};
 }
 if(action==='learning'){
  if(!name)fail('Sign in first.',401);
  const state=await change('learning/'+name,old=>{
   const data=old||{};let dirty=false;
   for(const [k,v] of Object.entries(b.changes||{})){
    if(!/^(learn|repertoire):[0-9]{1,3}[wb]$/.test(k)||!['complete','mastered','1','removed'].includes(v))continue;
    if(b.seed&&Object.hasOwn(data,k)||data[k]==='mastered'&&v==='complete')continue;
    if(data[k]!==v){data[k]=v;dirty=true;}
   }
   if(dirty)return data;
  });
  return {values:state||{}};
 }
 if(action==='cases'||action==='case-update'){
  if(!name)fail('Sign in first.',401);
  const staff=(process.env.RIVAL64_MODERATORS||'').split(',').map(x=>x.trim()).includes(name);
  const key='moderation/cases';
  if(action==='case-update')await change(key,rows=>{
   const item=rows?.find(x=>x.id===b.id);
   if(!item)fail('Case unavailable.',404);
   const message=String(b.message||'').trim().slice(0,600);
   if(!message)fail('Add a reason.');
   if(b.status==='Appealed'){
    if(![item.from,item.subject].includes(name)||!['Dismissed','Upheld'].includes(item.status)||item.appealed)fail('Appeal unavailable.',403);
    item.appealed=true;
   }else if(!staff||item.history?.some(step=>step.by===name)||[item.from,item.subject].includes(name)||!['Dismissed','Upheld'].includes(b.status)||!['Open','Appealed'].includes(item.status))fail('Review unavailable.',403);
   item.status=b.status;item.message=message;
   (item.history??=[]).push({by:name,status:b.status,message,time:Date.now()});return rows;
  });
  const rows=(await read(key))?.value||[];
  return {staff,items:rows.filter(x=>staff||x.from===name||x.subject===name&&x.status!=='Open').map(x=>({
   id:x.id,room:x.room,reason:x.reason,status:x.status,message:x.message,
   review:staff&&!x.history?.some(step=>step.by===name)&&![x.from,x.subject].includes(name)&&['Open','Appealed'].includes(x.status),
   appeal:[x.from,x.subject].includes(name)&&!x.appealed&&['Dismissed','Upheld'].includes(x.status),
   ...(staff?{subject:x.subject,history:x.history}: {})
  }))};
 }
 if(action==='report'){
  if(!name||!gameId(b.id)||!['Fair play','Abuse','Game issue'].includes(b.reason))fail('Sign in and select a reason.');
  const room=(await read(roomKey(b.id)))?.value;if(!room||![room.names?.b,room.names?.w].includes(name))fail('You must have played in this match.',403);
  await change('moderation/cases',rows=>{
   rows??=[];if(rows.some(x=>x.room===b.id&&x.from===name))return rows;
   rows.unshift({id:uuid(),room:b.id,from:name,subject:room.names.w===name?room.names.b:room.names.w,reason:b.reason,time:Date.now(),status:'Open'});return rows;
  });
  await change('reports/'+b.id+'-'+name,()=>({room:b.id,from:name,reason:b.reason,time:Date.now()}));return {};
 }
 if(action==='practice'){
  if(!name)fail('Sign in to save personal puzzles.',401);const c=new Chess();if(!c.load(b.fen)||!c.move(b.san))fail('Invalid training position.');
  await change('users/'+name,a=>{a.practice??=[];if(a.practice.some(p=>p.fen===b.fen))return;a.practice.unshift({fen:b.fen,san:b.san});return a;});return {};
 }
 if(action==='archive'){
  if(!name)fail('Sign in to archive a game.',401);const c=parse(b.pgn),id=uuid();await change('archive/'+id,()=>({pgn:c.pgn(),name,title:String(b.title||'Imported game').slice(0,64)}));await remember(name,'imported',id);return {id};
 }
 if(action==='archived'){if(!gameId(b.id))fail('Invalid game.');const r=(await read('archive/'+b.id))?.value;if(!r||r.name!==name)fail('Game not found.',404);return r;}
 if(action==='review-new'){
  const c=parse(b.pgn),id=uuid();await change('review/'+id,()=>({pgn:c.pgn(),ply:0,fen:new Chess(c.header().FEN||undefined).fen(),last:Date.now()}));return {id};
 }
 if(action==='review-get'||action==='review-set'){
  if(!gameId(b.id))fail('Invalid review.');return change('review/'+b.id,r=>{if(!r)fail('Unknown review.',404);if(action==='review-get')return;
   const c=parse(r.pgn);if(!Number.isInteger(b.ply)||b.ply<0||b.ply>c.history().length||!new Chess().validate_fen(b.fen||'').valid)fail('Invalid variation.');
   r.ply=b.ply;r.fen=b.fen;r.marks=(b.marks||[]).slice(0,8).filter(x=>/^[a-h][1-8]$/.test(x));r.last=Date.now();return r;});
 }
 if(action==='position'){
  if(!new Chess().validate_fen(b.fen||'').valid)fail('Invalid position.');const c=new Chess(b.fen);if(c.game_over()||!['k','K'].every(x=>b.fen.split(' ')[0].includes(x)))fail('Select a playable position.');
  const id=uuid(),key=uuid(),g=fresh(600,0,key);g.startFen=c.fen();g.turn=c.turn();g.series=1;g.names.w=name;await change(roomKey(id),()=>g);await remember(name,'games',id);return {id,key};
 }
 if(action==='import'){
  let u;try{u=new URL(b.url);}catch{fail('Paste a Chess.com game URL.');}
  const match=/^\/(?:analysis\/)?game\/(live|daily)\/(\d{1,15})(?:\/|$)/.exec(u.pathname);
  if(!['www.chess.com','chess.com'].includes(u.hostname)||!match)fail('Use the share link from a finished Chess.com game.');
  const headers={'User-Agent':'Rival64 chess app (https://rival64.vercel.app/)'};
  let html='';
  if(!b.month||!b.player){try{const page=await fetch('https://www.chess.com/game/'+match[1]+'/'+match[2],{headers,signal:AbortSignal.timeout(6000)});if(page.ok)html=await page.text();}catch{return {details:true};}}
  const date=b.month||html.match(/(?:datePublished|endDate|startDate)["' :]+(20\d\d-\d\d)/i)?.[1];
  const player=b.player||html.match(/\/member\/([a-z0-9_-]+)/i)?.[1];
  if(!/^[-\w]{2,40}$/.test(player||'')||!/^20\d\d-(0[1-9]|1[0-2])$/.test(date||''))return {details:true};
  const url='https://api.chess.com/pub/player/'+encodeURIComponent(player.toLowerCase())+'/games/'+date.replace('-','/');
  const response=await fetch(url,{headers,signal:AbortSignal.timeout(8000)});if(!response.ok)fail('Archive unavailable. Try a PGN export.');
  const result=(await response.json()).games?.find(g=>g.url?.split('/').pop()===match[2]);if(!result?.pgn)fail('Finished game not found in that archive. Try PGN.');
  return {pgn:result.pgn};
 }
 fail('Unknown action.',404);
});
