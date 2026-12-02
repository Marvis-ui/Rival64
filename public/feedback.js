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

const samples=new Map();
let cueNumber=0,activeSound=null;
function sample(url){
 if(!samples.has(url)){
  samples.set(url,fetch(url).then(r=>{if(!r.ok)throw Error('Missing sound');return r.arrayBuffer();}).then(bytes=>chessAudio.decodeAudioData(bytes)).catch(e=>{samples.delete(url);throw e;}));
 }
 return samples.get(url);
}
async function chessCue(kind){
 const ticket=++cueNumber,pack=document.getElementById('soundSet').value;
 const volume=Number(document.getElementById('volume').value)/100;
 if(!soundToggle.checked||!volume)return;
 const url='/audio/'+pack+'/'+kind+'.wav';
 unlockAudio();
 if(!chessAudio){const clip=new Audio(url);clip.volume=volume;clip.play().catch(()=>{});return;}
 try{
  const audio=await sample(url);
  if(ticket!==cueNumber||chessAudio.state!=='running'||!soundToggle.checked)return;
  if(activeSound)activeSound.stop();
  const voice=chessAudio.createBufferSource(),gain=chessAudio.createGain();
  voice.buffer=audio;gain.gain.value=volume;voice.connect(gain);gain.connect(chessAudio.destination);
  activeSound=voice;voice.onended=()=>{if(activeSound===voice)activeSound=null;};voice.start();
 }catch{}
}
function moveCue(san){
 if(!san||san.includes('#'))return;
 const event=san.includes('+')?'check':san.includes('=')?'promotion':san.startsWith('O-O')?'castle':san.includes('x')?'capture':'move';
 chessCue(event);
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
    $('playAgain').hidden=online()&&!game.color;$('playAgain').textContent=online()&&game.offer?'Accept rematch':'Rematch';$('playAgain').disabled=!!game?.offer&&game.offer===game.color;$('resultReview').disabled=!position.history().length;
    if(!$('gameResult').open)$('gameResult').showModal();
    if(audible)chessCue(summary.title==='You lost'?'loss':summary.reason.includes('checkmate')?'mate':summary.reason.startsWith('Draw')?'draw':'finish');
  }
  return summary.reason;
}
document.getElementById('seeBoard').onclick=()=>document.getElementById('gameResult').close();
document.getElementById('playAgain').onclick=()=>{
  $('gameResult').close();
  if(online()){$('rematch').click();return;}
  const fen=local.header().FEN;enter(playMode,{fen,level:$('difficulty').value,rotated:!rotated});saveLocal();
};

document.getElementById('resultReview').onclick=()=>{if(!online()){rememberFinishedLocal();}location.assign(online()?'/?tab=review&gameId='+id:'/?tab=review&localId='+localKey);};
document.getElementById('newMatch').onclick=()=>location.assign('/');
