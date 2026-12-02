'use strict';
let chessAudio;
const soundToggle=document.getElementById('gameSound');
try { soundToggle.checked=localStorage.getItem('r64-sound')!=='off'; } catch {}
function unlockAudio(){
  if(!soundToggle.checked)return;
  try {
    chessAudio??=new (window.AudioContext||window.webkitAudioContext)();
    if(chessAudio.state==='suspended')chessAudio.resume().catch(()=>{});
  } catch {}
}
for(const event of ['pointerdown','keydown'])window.addEventListener(event,unlockAudio,{passive:true});
soundToggle.onchange=()=>{
  try {localStorage.setItem('r64-sound',soundToggle.checked?'on':'off');} catch {}
  if(soundToggle.checked){unlockAudio();chessCue('move');}
};
function chessCue(kind){
  if(!soundToggle.checked||chessAudio?.state!=='running')return;
  const patterns={move:[520],capture:[330,175],check:[620,835],mate:[523,659,784,1046],draw:[494,392,392],finish:[392,523,659]};
  const notes=patterns[kind]||patterns.move;
  notes.forEach((frequency,index)=>{
    const start=chessAudio.currentTime+index*.095;
    const oscillator=chessAudio.createOscillator(),gain=chessAudio.createGain();
    const length=kind==='move'||kind==='capture'?.085:.19;
    oscillator.type=kind==='capture'?'triangle':'sine';
    oscillator.frequency.setValueAtTime(frequency,start);
    oscillator.frequency.exponentialRampToValueAtTime(frequency*(kind==='move'?.46:.93),start+length);
    gain.gain.setValueAtTime(.001,start);gain.gain.exponentialRampToValueAtTime(.16,start+.006);
    gain.gain.exponentialRampToValueAtTime(.001,start+length);
    oscillator.connect(gain);gain.connect(chessAudio.destination);oscillator.start(start);oscillator.stop(start+length+.01);
  });
}
function moveCue(san){
  if(san&&!san.includes('#'))chessCue(san.includes('+')?'check':san.includes('x')?'capture':'move');
}
function resultInfo(position,serverResult,color){
  let reason=serverResult||'Draw';
  if(position.in_checkmate())reason=(position.turn()==='w'?'Black':'White')+' wins by checkmate';
  else if(position.in_stalemate())reason='Draw by stalemate';
  else if(position.insufficient_material())reason='Draw by insufficient material';
  else if(position.in_threefold_repetition())reason='Draw by threefold repetition';
  else if(Number(position.fen().split(' ')[4])>=100)reason='Draw by the fifty-move rule';
  const winner=/^(White|Black) wins/.exec(reason)?.[1];
  const title=winner&&color?((winner==='White')===(color==='w')?'You won':'You lost'):winner?winner+' wins':reason;
  const score=winner==='White'?'1 – 0':winner==='Black'?'0 – 1':'½ – ½';
  const detail=winner?reason:reason.includes('stalemate')?'The player to move has no legal move and is not in check.':reason.includes('material')?'Neither side has enough material to deliver checkmate.':reason.includes('repetition')?'The same position occurred three times.':reason.includes('fifty')?'Fifty moves passed without a capture or pawn move.':'The game ended level.';
  return {title,detail,score,reason};
}
let announcedResult='';
function showGameResult(position,result,color,stamp,audible){
  const summary=resultInfo(position,result,color);
  if(stamp!==announcedResult){
    announcedResult=stamp;
    $('resultTitle').textContent=summary.title;$('resultDetail').textContent=summary.detail;$('resultScore').textContent=summary.score;
    $('playAgain').hidden=online()&&!game.color;$('playAgain').textContent=online()?'Rematch options':'New game';
    if(!$('gameResult').open)$('gameResult').showModal();
    if(audible)chessCue(summary.reason.includes('checkmate')?'mate':summary.reason.startsWith('Draw')?'draw':'finish');
  }
  return summary.reason;
}
document.getElementById('seeBoard').onclick=()=>document.getElementById('gameResult').close();
document.getElementById('playAgain').onclick=()=>{
  $('gameResult').close();
  if(online()){$('rematch').focus();return;}
  $('restart').click();
};
