import {read,change,fail,uuid} from './store.mjs';
import {remember,score,profile,eloDelta} from './accounts.mjs';
import {Chess} from './rules.mjs';
export const roomKey=id=>'rooms/'+id;
export function fresh(seconds,inc,white,black=null){return {white,black,seconds,increment:inc,since:Date.now(),moves:[],turn:'w',clocks:{w:seconds*1000,b:seconds*1000},phase:black?'playing':'waiting',result:'',next:null,names:{w:null,b:null}};}
function seat(g,key,name){return name&&g.names?.w===name?'w':name&&g.names?.b===name?'b':key&&key===g.white?'w':key&&key===g.black?'b':null;}
function clocks(g){const c={...g.clocks};if(g.phase==='playing')c[g.turn]=Math.max(0,c[g.turn]-(Date.now()-g.since));return c;}
export function publicGame(id,g,key,name){const {white,black,...view}=g;
 const side=seat(g,key,name),r=g.startRatings;
 const forecast=g.rated&&side&&r&&g.phase==='playing'?[1,.5,0].map(x=>side==='w'?eloDelta(r.w,r.b,x):-eloDelta(r.w,r.b,1-x)||0):null;
 return {...view,id,forecast,openingMs:opening(g)?Math.max(0,10000-Date.now()+g.since):null,clocks:clocks(g),color:seat(g,key,name)};}
function opening(g){return g.phase==='playing'&&g.seconds>0&&g.moves.length<2;}
function expire(g){
 if(g.direct&&g.phase==='waiting'&&Date.now()-g.since>86400000){g.phase='finished';g.result='Search expired';return true;}
 if(opening(g)&&Date.now()-g.since>=10000){
  g.clocks[g.turn]=Math.max(0,g.clocks[g.turn]-10000);
  g.phase='finished';g.result='Game aborted';g.abortReason=(g.turn==='w'?'White':'Black')+' missed the first move deadline. No rating change.';delete g.drawOffer;return true;
 }
 if(g.queue&&g.phase==='waiting'&&Date.now()-g.since>120000){g.phase='finished';g.result='Search expired';return true;}
 if(g.phase==='playing'&&clocks(g)[g.turn]===0){g.clocks=clocks(g);g.phase='finished';g.result=(g.turn==='w'?'Black':'White')+' wins on time';return true;}
 return false;
}
async function restrictedPlayers(){
 const cases=(await read('moderation/cases'))?.value||[];
 return new Set(cases.filter(x=>x.reason==='Fair play'&&x.status==='Upheld'&&Date.now()-(x.history?.at(-1)?.time||0)<86400000).map(x=>x.subject));
}
export async function newRoom(b,name){
 const {minutes,increment}=b;if(!Number.isInteger(minutes)||minutes<1||minutes>180||!Number.isInteger(increment)||increment<0||increment>60)fail('Unsupported clock.');
 if(b.rated&&(!name||!b.queue))fail('Sign in for rated matchmaking.',401);
 const restricted=b.rated?await restrictedPlayers():new Set();
 if(b.rated){
  if(restricted.has(name))fail('Rated play paused for 24 hours after a fair-play decision. See Reports and appeals.',403);
 }
 const key=uuid(),id=uuid(),g=fresh(minutes*60,increment,key);g.names.w=name;g.rated=!!b.rated;g.queue=!!b.queue;
 const pref=g.preference=['w','b'].includes(b.preference)?b.preference:'auto';
 await change(roomKey(id),()=>g);
 if(g.queue){
  const pool='queues/'+[minutes,increment,g.rated?'rated':'casual'].join('-');
  const rating=g.rated?(await profile(name)).ratings[minutes<3?'bullet':minutes<10?'blitz':'rapid']:0;
  let joinedGame=null;
  for(let retry=0;retry<5&&!joinedGame;retry++){
   let chosen=null,otherRating;
   await change(pool,slot=>{
    chosen=null;const now=Date.now();
    const entries=(slot?.entries||[]).filter(e=>e.room!==id&&now-e.at<115000);
    const candidates=entries.filter(e=>!restricted.has(e.name)&&(pref==='auto'||e.pref!==pref)&&(!name||e.name!==name)&&(!g.rated||Math.abs(e.rating-rating)<=150+6*((now-e.at)/1000)));
    candidates.sort((a,b)=>Math.abs(a.rating-rating)-Math.abs(b.rating-rating)||a.at-b.at);chosen=candidates[0]?.room;otherRating=candidates[0]?.rating;
    if(chosen)return {entries:entries.filter(e=>e.room!==chosen)};
    return {entries:[...entries,{room:id,name,rating,pref,at:now}]};
   });
   if(!chosen)break;
   let joined=false;
   const other=await change(roomKey(chosen),o=>{
    joined=false;if(!o||o.phase!=='waiting'||expire(o))return;
    joined=true;o.black=key;o.names??={};o.names.b=name;
    if(pref==='w'||(pref==='auto'&&(o.preference==='b'||(o.preference!=='w'&&Math.random()<.5)))){
     [o.white,o.black]=[o.black,o.white];[o.names.w,o.names.b]=[o.names.b,o.names.w];
    }
    if(o.rated&&Number.isFinite(otherRating))o.startRatings=o.white===key?{w:rating,b:otherRating}:{w:otherRating,b:rating};
    o.phase='playing';o.since=Date.now();return o;
   });
   if(joined){await remember(name,'games',chosen);joinedGame={...publicGame(chosen,other,key,name),key};}
  }
  if(joinedGame)return joinedGame;
 }
 await remember(name,'games',id);return {...publicGame(id,g,key,name),key};
}
export async function roomAction(id,action,b,key,name){
 if(!/^[a-f0-9-]{36}$/.test(id))fail('Room not found.',404);
 const restricted=action==='rematch'?await restrictedPlayers():new Set();
 const newToken=uuid();let joined=false;
 const g=await change(roomKey(id),room=>{
  joined=false;if(!room)fail('Room not found.',404);
  if(expire(room))return room;
  if(!action)return;
  room.names??={w:null,b:null};const color=seat(room,key,name);
  if(action==='join'&&!room.queue&&room.phase==='waiting'){
   if(color)return;if(room.expected&&room.expected.b!==name)fail('This match is for the assigned players.',403);
   room.black=newToken;room.names.b=name;room.phase='playing';room.since=Date.now();joined=true;return room;
  }
  if(!color)fail('Player seat required.',403);
  if(action==='cancel'&&room.phase==='waiting'){room.phase='finished';room.result='Search cancelled';return room;}
  if(action==='rematch'&&room.phase==='finished'&&room.black){
   if(room.rated&&Object.values(room.names).some(n=>restricted.has(n)))fail('Rated rematch unavailable during a fair-play restriction.',403);
   if(!room.offer)room.offer=color;else if(room.offer!==color)room.next??=uuid();return room;
  }
  if(room.phase!=='playing')fail('Game is not active.',409);
  const remaining=clocks(room);
  if(action==='abort')action='resign';
  if(action==='offerDraw'&&!room.drawOffer){room.drawOffer=color;return room;}
  if(action==='withdrawDraw'&&room.drawOffer===color){delete room.drawOffer;return room;}
  if(room.drawOffer&&room.drawOffer!==color){
   if(action==='declineDraw'){delete room.drawOffer;return room;}
   if(action==='acceptDraw'){room.phase='finished';room.result='Draw by agreement';room.clocks=remaining;delete room.drawOffer;return room;}
  }
  if(action==='resign'){room.clocks=remaining;room.phase='finished';room.result=(color==='w'?'Black':'White')+' wins by resignation';return room;}
  if(action!=='move'||room.turn!==color||room.moves.length!==b.ply)fail('Position changed. Please retry.',409);
  const chess=new Chess(room.startFen||undefined);for(const san of room.moves)chess.move(san);
  const move=chess.move({from:b.from,to:b.to,promotion:b.promotion||'q'});if(!move)fail('Illegal move.');
  if(room.drawOffer!==color)delete room.drawOffer;
  room.moves.push(move.san);room.clocks=remaining;room.clocks[color]+=room.increment*1000;room.turn=chess.turn();room.since=Date.now();
  if(chess.game_over()){room.phase='finished';room.result=chess.in_checkmate()?(color==='w'?'White':'Black')+' wins by checkmate':'Draw';}
  return room;
 });
 if(g.rated&&g.queue&&action==='move'&&g.moves.length===1){
  await change('competition/live',rows=>[{id,at:Date.now()},...(rows||[]).filter(x=>x.id!==id&&Date.now()-x.at<21600000)].slice(0,40)).catch(()=>{});
 }
 if(joined)await remember(name,'games',id);
 if(g.phase==='finished'&&!g.finishedAt)await change(roomKey(id),r=>r.finishedAt?undefined:{...r,finishedAt:Date.now()});
 const rating=g.phase==='finished'?await score(id,g):undefined;
 if(g.next){
  await change(roomKey(g.next),existing=>{if(existing)return;const next=fresh(g.seconds,g.increment,g.black,g.white);next.names={w:g.names?.b,b:g.names?.w};next.rated=!!g.rated;if(rating)next.startRatings={w:rating.b,b:rating.w};else if(g.startRatings)next.startRatings={w:g.startRatings.b,b:g.startRatings.w};if(g.startFen){next.startFen=g.startFen;next.turn=new Chess(g.startFen).turn();next.series=(g.series||1)+1;}return next;});
  await Promise.all([remember(g.names?.w,'games',g.next),remember(g.names?.b,'games',g.next)]);
 }
 return {...publicGame(id,g,joined?newToken:key,name),rating,...(joined?{key:newToken}:{})};
}



