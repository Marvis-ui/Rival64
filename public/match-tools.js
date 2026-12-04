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
function canQueue(){
 if(!$('premoves').checked||review!==null)return false;
 return game?game.phase==='playing'&&!!game.color&&game.color!==game.turn:
  playMode==='bot'&&botStarted&&!finishedLocal()&&playerSide()!==local.turn();
}
function cancelQueuedMove(){pendingMove=null;selected=null;draw();}
function queuedMoves(){
 const list=[];for(let m=pendingMove;m;m=m.next)list.push(m);return list;
}
function projectedPiece(square){
 let piece=displayed.get(square);
 for(const m of queuedMoves()){
  if(m.from===square)piece=null;
  if(m.to===square)piece={color:playerSide(),type:m.type};
 }
 return piece;
}
async function queuePremove(square){
 const piece=projectedPiece(square);
 if(piece?.color===playerSide()){selected=selected===square?null:square;draw();return;}
 if(!selected)return;
 const from=selected,position=displayed.fen();selected=null;
 const type=projectedPiece(from)?.type;if(!type)return;
 const promotes=type==='p'&&/[18]$/.test(square);
 const promotion=promotes?await promote():'q';
 if(!promotion||!canQueue()||position!==displayed.fen())return;
 const move={from,to:square,promotion,type:promotes?promotion:type};
 const tail=queuedMoves().at(-1);if(tail)tail.next=move;else pendingMove=move;draw();
}
async function runPremove(){
 if(!pendingMove||changing||!$('premoves').checked||displayed.turn()!==playerSide())return;
 const {from,to,promotion,next}=pendingMove,move={from,to,promotion};pendingMove=next||null;selected=null;
 if(!displayed.moves({square:move.from,verbose:true}).some(m=>m.to===move.to&&(!m.promotion||m.promotion===move.promotion))){pendingMove=null;draw();note('Premove cancelled. The position changed.');return;}
 if(game)await action('move',{...move,ply:game.moves.length});
 else if(!finishedLocal()){const played=playLocalMove(move);draw();glide(played);scheduleBot();}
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
 banner.replaceChildren();banner.hidden=!pendingMove;
 if(first){
  announcedMatch=stamp;
  if(!moves){document.querySelector('.startFlash')?.remove();const flash=document.createElement('div');flash.className='startFlash';flash.setAttribute('aria-hidden','true');flash.textContent='Game started';document.body.append(flash);setTimeout(()=>flash.remove(),1400);}
  if(!moves&&$('startSound').checked)chessCue('finish');
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches)banner.animate([{backgroundColor:'#ffbd94',color:'#181818'},{backgroundColor:'#254338',color:'#e5fff3'}],{duration:1100});
  requestAnimationFrame(()=>{if(banner.getBoundingClientRect().top<0)$('match').scrollIntoView({block:'start'});});
 }
 if(pendingMove){
  const list=queuedMoves();
  list.forEach((m,i)=>{
   const cancel=document.createElement('button');cancel.textContent=(i+1)+'. '+m.from+' → '+m.to+' ×';
   cancel.title='Cancel this and later premoves';
   cancel.onclick=()=>{if(i)delete list[i-1].next;else pendingMove=null;selected=null;draw();};
   banner.append(cancel);
  });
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
   const cell=e.target.closest('[data-square]');if(!cell||e.button!==0||review!==null)return;
   const square=cell.dataset.square,piece=displayed.get(square);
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
   if(!drag||drag.pointer!==e.pointerId)return;
   if(drag.ghost){const square=document.elementFromPoint(e.clientX,e.clientY)?.closest('#board [data-square]')?.dataset.square;
     suppress=true;setTimeout(()=>{suppress=false;},0);
     if(square&&square!==drag.square)choose(square);else {selected=null;draw();}
   }reset();
 });
 board.addEventListener('pointerleave',()=>{if(!drag?.ghost)reset();});
 board.addEventListener('pointercancel',()=>{reset();selected=null;draw();});
 board.addEventListener('click',e=>{if(suppress){e.preventDefault();e.stopImmediatePropagation();}},true);
});



