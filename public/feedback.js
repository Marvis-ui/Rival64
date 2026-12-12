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
let cueNumber=0;
const voices=new Set();
function stopCues(){
 cueNumber++;
 for(const voice of voices)voice.stop();
 voices.clear();
}
const boardPacks={
 board:{rate:1,cutoff:17000,gain:1},
 heavy:{rate:.76,cutoff:5300,gain:1.08},
 quiet:{rate:.93,cutoff:1300,gain:.68},
 fast:{rate:1.23,cutoff:14000,gain:.92}
};
// One event per move. The timing distinguishes special moves without overlapping alerts.
const strokes={
 move:[['place',0,1]],capture:[['take',0,1]],
 castle:[['place',0,.93],['place',.14,1.14]],
 check:[['take',0,1.18],['place',.19,1.4]],
 promotion:[['place',0,1],['place',.12,1.26],['place',.24,1.5]],
 low:[['place',0,1.8],['place',.18,1.8]],
 mate:[['take',0,.94],['place',.21,1.2],['place',.39,1.5]],
 loss:[['take',0,1],['place',.24,.73]],
 draw:[['place',0,.92],['place',.26,.92]],
 finish:[['take',0,1],['place',.24,1.25]]
};
function cuePlan(pack,kind){
 if(boardPacks[pack])return strokes[kind].map(([name,delay,rate])=>['/'+name+'.mp3',delay,rate]);
 if(['nes','piano','futuristic'].includes(pack)){
  const files={move:'Move',capture:'Capture',castle:'Move',check:'Check',promotion:'Victory',low:'Check',mate:'Victory',loss:'Defeat',draw:'Draw',finish:'Victory'};
  const url='/sound/'+pack+'/'+files[kind]+'.mp3';
  return kind==='castle'?[[url,0,1],[url,.14,1.15]]:[[url,0,kind==='low'?1.45:1]];
 }
 return [['/audio/'+pack+'/'+kind+'.wav',0,1]];
}
function sample(url){
 if(!samples.has(url)){
  samples.set(url,fetch(url).then(r=>{if(!r.ok)throw Error('Missing sound');return r.arrayBuffer();}).then(bytes=>chessAudio.decodeAudioData(bytes)).catch(e=>{samples.delete(url);throw e;}));
 }
 return samples.get(url);
}
function clockTick(seconds){
 const volume=Number(document.getElementById('volume').value)/100;
 if(!soundToggle.checked||!volume)return;
 unlockAudio();if(!chessAudio)return;
 const t=chessAudio.currentTime,osc=chessAudio.createOscillator(),gain=chessAudio.createGain();
 osc.type='triangle';osc.frequency.value=seconds===1?1550:seconds%2?1100:850;
 gain.gain.setValueAtTime(.001,t);gain.gain.exponentialRampToValueAtTime(volume*.55,t+.002);
 gain.gain.exponentialRampToValueAtTime(.001,t+.085);
 osc.connect(gain);gain.connect(chessAudio.destination);osc.start(t);osc.stop(t+.09);
}
async function chessCue(kind){
 stopCues();
 const ticket=cueNumber,pack=document.getElementById('soundSet').value;
 const volume=Number(document.getElementById('volume').value)/100;
 if(!soundToggle.checked||!volume)return;
 unlockAudio();
 const plan=cuePlan(pack,kind);
 try{
  if(!chessAudio)throw Error('Audio unavailable');
  await chessAudio.resume();
  const buffers=await Promise.all(plan.map(([url])=>sample(url)));
  if(ticket!==cueNumber||!soundToggle.checked)return;
  const settings=boardPacks[pack]||{rate:1,cutoff:20000,gain:1};
  const filter=chessAudio.createBiquadFilter(),gain=chessAudio.createGain();
  filter.type='lowpass';filter.frequency.value=settings.cutoff;filter.Q.value=.1;
  gain.gain.value=volume*settings.gain;filter.connect(gain);gain.connect(chessAudio.destination);
  const start=chessAudio.currentTime;
  plan.forEach(([,delay,rate],i)=>{
   const voice=chessAudio.createBufferSource();voice.buffer=buffers[i];
   voice.playbackRate.value=rate*settings.rate;
   const level=chessAudio.createGain();level.gain.value=plan[i][0]==='/place.mp3'?1.9:1;
   voice.connect(level);level.connect(filter);voices.add(voice);voice.onended=()=>voices.delete(voice);
   voice.start(start+delay);
  });
 }catch{
  const caption=document.getElementById('soundCaption');
  if(caption)caption.textContent='Could not play this sound. Try again.';
 }
}
function moveCue(san){
 if(!san||san.includes('#'))return;
 const event=san.includes('+')?'check':san.includes('=')?'promotion':san.startsWith('O-O')?'castle':san.includes('x')?'capture':'move';
 chessCue(event);
}
function resultInfo(position,serverResult,color){
  if(serverResult==='Game aborted')return {title:'Game aborted',reason:'Game aborted',score:'Unrated result',detail:'The first move was not played within ten seconds. No rating change.'};
  let reason=serverResult||'Draw';
  if(serverResult?.endsWith('on the hill'))reason=serverResult;
  else if(position.in_checkmate())reason=(position.turn()==='w'?'Black':'White')+' wins by checkmate';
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
    const rating=game?.rating;
    if(color&&rating?.[color]!=null){
      const change=color==='w'?rating.delta:-rating.delta;
      $('resultScore').textContent+=' · '+rating.pool+' '+rating[color]+' ('+(change>=0?'+':'')+change+')';
    }
    if(game?.variant==='960')$('highlights').textContent='Chess960 #'+game.seed+' · Replay every move from the starting array.';
    else if(result==='Game aborted')$('highlights').replaceChildren();else summarizePosition(position,color,stamp);
    if(!$('gameResult').open)$('gameResult').showModal();
    if(audible)chessCue(summary.title==='You lost'?'loss':summary.reason.includes('checkmate')?'mate':summary.reason.startsWith('Draw')?'draw':'finish');
  }
  return summary.reason;
}
document.getElementById('seeBoard').onclick=()=>document.getElementById('gameResult').close();
document.getElementById('playAgain').onclick=()=>{
  $('gameResult').close();
  if(online()){$('rematch').click();return;}
  const fen=local.header().FEN;enter(playMode,{fen,level:$('difficulty').value,rotated:playMode==='bot'?rotated:!rotated});if(playMode==='bot')startBotGame();else saveLocal();
};

document.getElementById('resultReview').onclick=()=>{if(!online()){rememberFinishedLocal();}location.assign(online()?'/?tab=review&gameId='+id:'/?tab=review&localId='+localKey);};
document.getElementById('newMatch').onclick=()=>location.assign('/');


