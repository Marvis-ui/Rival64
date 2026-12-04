'use strict';
function readLocalArchive(){try{return JSON.parse(localStorage.getItem('r64-finished')||'[]');}catch{return [];}}
function rememberFinishedLocal(){
 if(flagResult==='Game aborted')return;
 const games=readLocalArchive();if(games.some(g=>g.id===localKey))return;
 const result=resultInfo(local,flagResult,null).reason;
 const bot=playMode==='bot'?$('difficulty').selectedOptions[0].textContent.split(' · ')[0]:null;
 games.unshift({side:bot?botColor:null,bot,clock:bot&&botClock?$('botClock').selectedOptions[0].textContent:'Untimed',count:Math.ceil(local.history().length/2),id:localKey,pgn:local.pgn(),result,at:Date.now(),title:playMode==='bot'?'Bot match':'Pass and play'});
 localStorage.setItem('r64-finished',JSON.stringify(games));
}
function playerSide(){
 return game?game.color:playMode==='bot'?(botColor):local.turn();
}
let sendingMove=null;
function canQueue(){
 if(!$('premoves').checked||review!==null)return false;
 return game?game.phase==='playing'&&!!game.color&&(game.color!==game.turn||!!sendingMove):
  playMode==='bot'&&botStarted&&!finishedLocal()&&playerSide()!==local.turn();
}
function cancelQueuedMove(){pendingMove=null;selected=null;draw();}
function queuedMoves(){
 const list=[];for(let m=pendingMove;m;m=m.next)list.push(m);return list;
}
function projectedPiece(square){
 let piece=displayed.get(square);
 for(const m of sendingMove?[sendingMove,...queuedMoves()]:queuedMoves()){
  if(m.type==='k'&&m.from[0]==='e'&&['c','g'].includes(m.to[0])&&m.from[1]===m.to[1]){
   const short=m.to[0]==='g',rank=m.from[1];
   if(square===(short?'h':'a')+rank)piece=null;
   if(square===(short?'f':'d')+rank)piece={color:playerSide(),type:'r'};
  }
  if(m.from===square)piece=null;
  if(m.to===square)piece={color:playerSide(),type:m.type};
 }
 return piece;
}
function possiblePremove(from,to){
 const piece=projectedPiece(from);
 if(!piece||piece.color!==playerSide()||from===to||projectedPiece(to)?.type==="k")return false;
 const dx=Math.abs(from.charCodeAt(0)-to.charCodeAt(0)),dy=Number(to[1])-Number(from[1]),y=Math.abs(dy);
 switch(piece.type){
  case 'p':{const forward=piece.color==='w'?dy:-dy;return forward===1&&dx<=1||forward===2&&!dx&&from[1]===(piece.color==='w'?'2':'7');}
  case 'n':return dx*y===2;
  case 'k':return Math.max(dx,y)===1||from[0]==='e'&&dx===2&&!y;
  case 'r':return !dx||!y;
  case 'b':return dx===y;
  case 'q':return !dx||!y||dx===y;
 }
 return false;
}
// Keep tap targets mounted. Queue edits don't change game history.
function paintQueue(){
 const moves=queuedMoves();
 for(const b of $('board').querySelectorAll('[data-square]')){
  const sq=b.dataset.square,p=projectedPiece(sq);
  b.classList.toggle('selected',sq===selected);
  b.classList.toggle('target',!!selected&&possiblePremove(selected,sq));
  b.classList.toggle('premoved',moves.some(m=>m.from===sq||m.to===sq));
  b.classList.toggle('occupied',!!p);
  const label=sq+(p?' '+(p.color==='w'?'white ':'black ')+labels[p.type]:' empty');
  const order=moves.flatMap((m,i)=>m.to===sq?[i+1]:[]).join(',');
  const desc=label+(order?', premove '+order:'');
  if(b.getAttribute('aria-label')===desc)continue;
  b.querySelectorAll('.pieceArt,.queueOrder').forEach(el=>el.remove());
  if(p)b.prepend(pieceArt(p.type,p.color));
  if(order){const badge=document.createElement('span');badge.className='queueOrder';badge.textContent=order;b.append(badge);}
  b.setAttribute('aria-label',desc);
 }
 saveQueue();$('clearPending').hidden=!pendingMove;
 $('prev').disabled=false;$('prev').title=pendingMove?'Cancel last premove':'Previous position';
}
async function queuePremove(square){
 const piece=projectedPiece(square);
 if(piece?.color===playerSide()&&(!selected||!possiblePremove(selected,square))){selected=selected===square?null:square;paintQueue();return;}
 if(!selected)return;
 if(!possiblePremove(selected,square)){note('Choose a reachable square for this piece.');return;}
 const from=selected,position=displayed.fen();selected=null;
 const type=projectedPiece(from)?.type;if(!type)return;
 const promotes=type==='p'&&/[18]$/.test(square);
 const promotion=promotes?await promote():'q';
 if(!promotion)return;
 if(position!==displayed.fen()&&displayed.turn()===playerSide()&&!pendingMove){
  const legal=displayed.moves({square:from,verbose:true}).find(m=>m.to===square&&m.promotion===promotion);
  if(legal){if(game)await action('move',{from,to:square,promotion,ply:game.moves.length});else if(playLocalMove({from,to:square,promotion})){draw();scheduleBot();}}
  return;
 }
 if(!canQueue()||position!==displayed.fen())return;
 const move={from,to:square,promotion,recapture:piece?.color===playerSide(),type:promotes?promotion:type};
 const tail=queuedMoves().at(-1);if(tail)tail.next=move;else pendingMove=move;paintQueue();
}
async function runPremove(){
 if(!pendingMove||review!==null||changing||!$('premoves').checked||displayed.turn()!==playerSide())return;
 const {from,to,promotion,next,recapture}=pendingMove,move={from,to,promotion};pendingMove=next||null;selected=null;
 if((recapture&&displayed.get(to)?.color===playerSide())|| (recapture&&!displayed.get(to)) || !displayed.moves({square:move.from,verbose:true}).some(m=>m.to===move.to&&(!recapture||m.captured)&&(!m.promotion||m.promotion===move.promotion))){pendingMove=null;draw();note('Premove cancelled. The position changed.');return;}
 if(game)await action('move',{...move,ply:game.moves.length});
 else if(!finishedLocal()){const played=playLocalMove(move);draw();if(played)glide(played);scheduleBot();}
}
let announcedMatch='';
function showTurn(){
 const banner=$('turnBanner');
 const active=game?game.phase==='playing':(playMode==='pass'||playMode==='bot'&&botStarted)&&!finishedLocal();
 banner.hidden=!active;
 if(!active){banner.replaceChildren();return;}
 const turn=game?.turn||local.turn(),side=turn==='w'?'White':'Black',mine=playerSide();
 const stamp=game?.id||localKey;
 const first=stamp!==announcedMatch;
 const moves=game?.moves.length??local.history().length;
 banner.replaceChildren();banner.hidden=true;
 if(first){
  announcedMatch=stamp;
  if(!moves){document.querySelector('.startFlash')?.remove();const flash=document.createElement('div');flash.className='startFlash';flash.setAttribute('aria-hidden','true');flash.textContent='Game started';document.body.append(flash);setTimeout(()=>flash.remove(),1400);}
  if(!moves&&$('startSound').checked)chessCue('finish');
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches)banner.animate([{backgroundColor:'#ffbd94',color:'#181818'},{backgroundColor:'#254338',color:'#e5fff3'}],{duration:1100});
  requestAnimationFrame(()=>{if(banner.getBoundingClientRect().top<0)$('match').scrollIntoView({block:'start'});});
 }
}
addEventListener('keydown',e=>{if(e.key==='Escape'&&pendingMove)cancelQueuedMove();});
addEventListener('DOMContentLoaded',()=>{
 $('customClock').onchange=()=>{$('customFields').hidden=!$('customClock').checked;};
 $('matchSettings').onclick=()=>$('preferences').click();
 $('clearPending').onclick=()=>{pendingMove=null;selected=null;draw();};
 const board=$('board');board.addEventListener('contextmenu',e=>{if(pendingMove){e.preventDefault();cancelQueuedMove();}});let drag=null,suppress=false;
 function reset(){drag?.ghost?.remove();drag=null;}
 board.addEventListener('pointerdown',e=>{
   suppress=false;const cell=e.target.closest('[data-square]');if(!cell||e.button!==0||review!==null)return;
   const square=cell.dataset.square,piece=canQueue()?projectedPiece(square):displayed.get(square);
   if(!piece||piece.color!==playerSide()||piece.color!==displayed.turn()&&!canQueue()||game&&game.phase!=='playing')return;
   reset();suppress=false;drag={pointer:e.pointerId,x:e.clientX,y:e.clientY,square,cell};
 });
 board.addEventListener('pointermove',e=>{
   if(!drag||e.pointerId!==drag.pointer)return;
   if(!drag.ghost){
     if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<6)return;
     const art=drag.cell.querySelector('.pieceArt');if(!art){reset();return;}
     drag.ghost=art.cloneNode(true);drag.ghost.classList.add('dragGhost');drag.ghost.style.width=drag.cell.offsetWidth+'px';drag.ghost.style.height=drag.cell.offsetHeight+'px';document.body.append(drag.ghost);
     board.setPointerCapture(e.pointerId);selected=drag.square;draw();
   }
   drag.ghost.style.left=e.clientX+'px';drag.ghost.style.top=e.clientY+'px';
 });
 board.addEventListener('pointerup',e=>{
   if(canQueue()&&!drag?.ghost&&e.button===0){
     const cell=e.target.closest('[data-square]');
     if(cell){reset();suppress=true;choose(cell.dataset.square);return;}
   }
   if(!drag||drag.pointer!==e.pointerId)return;
   if(drag.ghost){const square=document.elementFromPoint(e.clientX,e.clientY)?.closest('#board [data-square]')?.dataset.square;
     suppress=true;setTimeout(()=>{suppress=false;},0);
     if(square&&square!==drag.square&&(canQueue()?projectedPiece(drag.square):displayed.get(drag.square))?.color===playerSide()){selected=drag.square;choose(square);}else {selected=null;draw();}
   }reset();
 });
 board.addEventListener('pointerleave',()=>{if(!drag?.ghost)reset();});
 board.addEventListener('pointercancel',()=>{reset();selected=null;draw();});
 board.addEventListener('click',e=>{if(suppress&&e.detail){suppress=false;e.preventDefault();e.stopImmediatePropagation();}},true);
});




function saveQueue(){
 if(!game?.color)return;
 try{
  const key='r64-queue:'+game.id;
  if(!pendingMove||game.phase!=='playing')sessionStorage.removeItem(key);
  else sessionStorage.setItem(key,JSON.stringify({side:game.color,moves:game.moves,queue:pendingMove}));
 }catch{}
}
function restoreQueue(g){
 if(!g.color||g.phase!=='playing'||!$('premoves').checked)return;
 try{
  const saved=JSON.parse(sessionStorage.getItem('r64-queue:'+g.id));
  if(saved?.side===g.color&&g.moves.length-saved.moves.length===(g.turn===g.color?1:0)&&saved.moves.every((m,i)=>g.moves[i]===m))pendingMove=saved.queue;
 }catch{}
}
