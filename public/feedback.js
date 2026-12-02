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

function chessCue(kind){
  if(!soundToggle.checked)return;
  const pack=document.getElementById('soundSet').value;
  const volume=Number(document.getElementById('volume').value)/100;
  if(!volume)return;
  if(['piano','nes','futuristic'].includes(pack)){
    const file={move:'Move',capture:'Capture',check:'Check',mate:'Victory',finish:'Victory',loss:'Defeat',draw:'Draw'}[kind]||'Move';
    const sound=new Audio('/sound/'+pack+'/'+file+'.mp3');sound.volume=volume;sound.play().catch(()=>{});return;
  }
  const soft=document.getElementById('soundSet').value==='felt';
  if(chessAudio?.state!=='running')return;
  const hits={move:[[0,1]],capture:[[0,.55],[.055,1.3]],check:[[0,1],[.12,.66]],mate:[[0,1.3],[.13,.77],[.31,.53]],draw:[[0,.8],[.17,.8]],finish:[[0,1],[.14,.6]]};
  for(const [delay,weight] of hits[kind]||hits.move){
    const rate=chessAudio.sampleRate,buffer=chessAudio.createBuffer(1,Math.ceil(rate*.15),rate);
    const samples=buffer.getChannelData(0),pitch=(soft?310:500)*(1+Math.random()*.09)/Math.sqrt(weight);
    let woodNoise=0;
    for(let i=0;i<samples.length;i++){
      const t=i/rate,phase=t*2*Math.PI*pitch;
      woodNoise=.52*woodNoise+.48*(Math.random()*2-1);
      const body=Math.sin(phase)*.34*Math.exp(-t*(soft?115:88))+Math.sin(phase*2.71)*.14*Math.exp(-t*142);
      const contact=woodNoise*Math.exp(-t*(soft?440:295))*(soft?.35:.85);
      samples[i]=volume*Math.min(1,t*rate/7)*(body+contact)*weight*(soft?.55:.83);
    }
    const source=chessAudio.createBufferSource();source.buffer=buffer;source.connect(chessAudio.destination);source.start(chessAudio.currentTime+delay);
  }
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
    if(audible)chessCue(summary.title==='You lost'?'loss':summary.reason.includes('checkmate')?'mate':summary.reason.startsWith('Draw')?'draw':'finish');
  }
  return summary.reason;
}
document.getElementById('seeBoard').onclick=()=>document.getElementById('gameResult').close();
document.getElementById('playAgain').onclick=()=>{
  $('gameResult').close();
  if(online()){$('rematch').focus();return;}
  $('restart').click();
};
