'use strict';
const lobbyQuery=new URLSearchParams(location.search);
const current=lobbyQuery.get('tab');const nav=current?document.querySelector('[data-nav="'+({learn:'learn',review:'review',profile:'profile',puzzles:'puzzles',clubs:'clubs'}[current]||'profile')+'"]'):$('homeButton');nav?.setAttribute('aria-current','page');
function diagram(node,chess){node.replaceChildren();for(const [r,row] of chess.board().entries())for(const [f,piece] of row.entries()){const cell=document.createElement('span');cell.className='diagramTile'+((r+f)%2?' dark':'');if(piece)cell.append(pieceArt(piece.type,piece.color));node.append(cell);}}
const displayPosition=new Chess();for(const m of ['e4','e5','Nf3','Nc6','Bc4','Bc5','c3','Nf6'])displayPosition.move(m);diagram($('heroDiagram'),displayPosition);
if(!current&&!id&&lobbyQuery.get('play')==='online')openClockPicker(lobbyQuery);
if(!current&&!id&&lobbyQuery.get('play')==='friend'){
 enter('friend');selectClock(lobbyQuery.get('clock')||'5,0');
 $('variant').value=['hill','960'].includes(lobbyQuery.get('variant'))?lobbyQuery.get('variant'):'standard';$('variant').onchange();
}
if(!current&&!id&&!lobbyQuery.has("play")){fetch('/puzzles.json').then(r=>r.json()).then(rows=>{const p=rows[Math.floor(Math.random()*rows.length)],c=new Chess(p[1]);uci(c,p[2].split(' ')[0]);diagram($('dailyDiagram'),c);$('dailySide').textContent='Open a fresh puzzle';}).catch(()=>{});}
const accountLabel=document.querySelector('.profileLink');new MutationObserver(()=>{$('lobbyName').textContent=accountLabel.textContent==='Account'?'Player account':accountLabel.textContent;}).observe(accountLabel,{childList:true});
