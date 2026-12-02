'use strict';
const lobbyQuery=new URLSearchParams(location.search);
const current=lobbyQuery.get('tab');const nav=current?document.querySelector('[data-nav="'+({review:'review',profile:'profile',puzzles:'puzzles',clubs:'clubs'}[current]||'profile')+'"]'):$('homeButton');nav?.setAttribute('aria-current','page');
function diagram(node,chess){node.replaceChildren();for(const [r,row] of chess.board().entries())for(const [f,piece] of row.entries()){const cell=document.createElement('span');cell.className='diagramTile'+((r+f)%2?' dark':'');if(piece)cell.append(pieceArt(piece.type,piece.color));node.append(cell);}}
const displayPosition=new Chess();for(const m of ['e4','e5','Nf3','Nc6','Bc4','Bc5','c3','Nf6'])displayPosition.move(m);diagram($('heroDiagram'),displayPosition);
let quick='5,0';for(const btn of document.querySelectorAll('[data-quick]'))btn.onclick=()=>{quick=btn.dataset.quick;for(const b of document.querySelectorAll('[data-quick]'))b.setAttribute('aria-pressed',String(b===btn));};
$('quickStart').onclick=()=>{document.querySelector('[data-start="queue"]').click();document.querySelector('[data-clock="'+quick+'"]').click();$('rated').checked=false;$('create').click();};
if(!current&&!id){fetch('/puzzles.json').then(r=>r.json()).then(rows=>{const p=rows[Math.floor(Date.now()/86400000)%rows.length],c=new Chess(p[1]);uci(c,p[2].split(' ')[0]);diagram($('dailyDiagram'),c);$('dailySide').textContent=(c.turn()==='w'?'White':'Black')+' to move · '+p[3];}).catch(()=>{});}
const accountLabel=document.querySelector('.profileLink');new MutationObserver(()=>{$('lobbyName').textContent=accountLabel.textContent==='Account'?'Player account':accountLabel.textContent;}).observe(accountLabel,{childList:true});
