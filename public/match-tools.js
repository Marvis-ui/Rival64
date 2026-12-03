'use strict';
function readLocalArchive(){try{return JSON.parse(localStorage.getItem('r64-finished')||'[]');}catch{return [];}}
function rememberFinishedLocal(){
 const games=readLocalArchive();if(games.some(g=>g.id===localKey))return;
 const result=resultInfo(local,flagResult,null).reason;
 games.unshift({id:localKey,pgn:local.pgn(),result,at:Date.now(),title:playMode==='bot'?'Bot match':'Pass and play'});
 localStorage.setItem('r64-finished',JSON.stringify(games));
}
async function queuePremove(square){
 const piece=displayed.get(square);
 if(piece?.color===game.color){selected=selected===square?null:square;pendingMove=null;draw();return;}
 if(!selected)return;
 const from=selected,room=game.id,ply=game.moves.length;selected=null;
 const pawn=displayed.get(from)?.type==='p',promotes=pawn&&/[18]$/.test(square);
 const promotion=promotes?await promote():'q';
 if(!promotion||room!==game?.id||ply!==game.moves.length||game.phase!=='playing')return;
 pendingMove={from,to:square,promotion};draw();
}
async function runPremove(){
 if(!pendingMove||changing||!game||game.turn!==game.color)return;
 const move=pendingMove;pendingMove=null;
 if(!displayed.moves({square:move.from,verbose:true}).some(m=>m.to===move.to&&(!m.promotion||m.promotion===move.promotion))){draw();note('Premove cancelled: the position changed.');return;}
 await action('move',{...move,ply:game.moves.length});
}
addEventListener('DOMContentLoaded',()=>{
 $('customClock').onchange=()=>{$('customFields').hidden=!$('customClock').checked;};
 $('matchSettings').onclick=()=>$('preferences').click();
 $('clearPending').onclick=()=>{pendingMove=null;selected=null;draw();};
 const board=$('board');let drag=null,suppress=false;
 function reset(){drag?.ghost?.remove();drag=null;}
 board.addEventListener('pointerdown',e=>{
   const cell=e.target.closest('[data-square]');if(!cell||e.button!==0||review!==null)return;
   const square=cell.dataset.square,piece=displayed.get(square);
   if(!piece||piece.color!==(game?game.color:local.turn())||game&&game.phase!=='playing')return;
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


