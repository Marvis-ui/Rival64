'use strict';
const lobbyQuery=new URLSearchParams(location.search);
const current=lobbyQuery.get('tab');const nav=current?document.querySelector('[data-nav="'+({review:'review',profile:'profile',puzzles:'puzzles',clubs:'clubs'}[current]||'profile')+'"]'):$('homeButton');nav?.setAttribute('aria-current','page');
function diagram(node,chess){node.replaceChildren();for(const [r,row] of chess.board().entries())for(const [f,piece] of row.entries()){const cell=document.createElement('span');cell.className='diagramTile'+((r+f)%2?' dark':'');if(piece)cell.append(pieceArt(piece.type,piece.color));node.append(cell);}}
const displayPosition=new Chess();for(const m of ['e4','e5','Nf3','Nc6','Bc4','Bc5','c3','Nf6'])displayPosition.move(m);diagram($('heroDiagram'),displayPosition);
let quick='5,0';for(const btn of document.querySelectorAll('[data-quick]'))btn.onclick=()=>{quick=btn.dataset.quick;for(const b of document.querySelectorAll('[data-quick]'))b.setAttribute('aria-pressed',String(b===btn));};
$('quickStart').onclick=()=>{document.querySelector('[data-start="queue"]').click();document.querySelector('[data-clock="'+quick+'"]').click();$('rated').checked=false;$('create').click();};
if(!current&&!id){fetch('/puzzles.json').then(r=>r.json()).then(rows=>{const p=rows[Math.floor(Date.now()/86400000)%rows.length],c=new Chess(p[1]);uci(c,p[2].split(' ')[0]);diagram($('dailyDiagram'),c);$('dailySide').textContent=(c.turn()==='w'?'White':'Black')+' to move · '+p[3];}).catch(()=>{});}
const accountLabel=document.querySelector('.profileLink');new MutationObserver(()=>{$('lobbyName').textContent=accountLabel.textContent==='Account'?'Player account':accountLabel.textContent;}).observe(accountLabel,{childList:true});
const prefKeys=['boardPalette','pieceSet','soundSet','showCoords','showLast'];let prefs={};try{prefs=JSON.parse(localStorage.getItem('rival64-board-prefs')||'{}');}catch{}
function applyPreferences(){document.documentElement.dataset.pieces=$('pieceSet').value;document.documentElement.dataset.palette=$('boardPalette').value;document.documentElement.classList.toggle('prefsOffCoords',!$('showCoords').checked);document.documentElement.classList.toggle('prefsOffLast',!$('showLast').checked);}
for(const k of prefKeys){const n=$(k);if(n.type==='checkbox')n.checked=prefs[k]!==false;else n.value=prefs[k]||n.options[0].value;n.onchange=()=>{prefs[k]=n.type==='checkbox'?n.checked:n.value;applyPreferences();try{localStorage.setItem('rival64-board-prefs',JSON.stringify(prefs));}catch{}};}applyPreferences();$('preferences').onclick=()=>$('boardPrefs').showModal();
for(const [i,t] of [...'knbqrp'].entries())$('setPreview').append(pieceArt(t,i%2?'b':'w'));
$('hearCapture').onclick=async()=>{unlockAudio();if(chessAudio?.state==='suspended')await chessAudio.resume();chessCue('capture');};
$('hearCapture').disabled=!soundToggle.checked;
soundToggle.addEventListener('change',()=>{$('hearCapture').disabled=!soundToggle.checked;});
