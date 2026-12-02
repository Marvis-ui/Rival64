// Render original mono PCM percussion samples during the build.
import {mkdirSync,writeFileSync} from 'node:fs';
const rate=24000;
const materials={
 walnut:{modes:[[540,.45,62],[1220,.25,94],[2340,.14,180]],noise:.62,decay:410},
 stone:{modes:[[230,.42,26],[648,.36,42],[1575,.19,80]],noise:.25,decay:170},
 glass:{modes:[[1080,.34,13],[2850,.25,27],[4420,.12,46]],noise:.11,decay:360}
};
// Each stroke specifies onset, resonance pitch and impact strength.
const events={move:[[0,1,.75]],capture:[[0,1.3,.5],[.045,.72,1]],castle:[[0,.87,.8],[.13,1.08,.8]],check:[[0,1.42,.95],[.10,1.7,.58]],promotion:[[0,.85,.7],[.09,1.15,.7],[.18,1.5,.9]],low:[[0,1.85,.85],[.16,1.85,.85]],mate:[[0,1,.9],[.16,1.25,.84],[.32,1.5,.94]],finish:[[0,.9,.8],[.2,1.3,.8]],loss:[[0,1,.9],[.17,.71,.9]],draw:[[0,1,.78],[.22,1,.6]]};
for(const [pack,material] of Object.entries(materials)){
 const dir='public/audio/'+pack;mkdirSync(dir,{recursive:true});
 for(const [event,hits] of Object.entries(events)){
  const frames=Math.ceil((hits.at(-1)[0]+.48)*rate),data=Buffer.alloc(44+frames*2);
  data.write('RIFF');data.writeUInt32LE(data.length-8,4);data.write('WAVEfmt ',8);data.writeUInt32LE(16,16);
  data.writeUInt16LE(1,20);data.writeUInt16LE(1,22);data.writeUInt32LE(rate,24);data.writeUInt32LE(rate*2,28);data.writeUInt16LE(2,32);data.writeUInt16LE(16,34);data.write('data',36);data.writeUInt32LE(frames*2,40);
  let seed=8123;
  for(let i=0;i<frames;i++){let sample=0;
   for(const [at,pitch,strength] of hits){const t=i/rate-at;if(t<0)continue;
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    let impact=(seed/2147483648-1)*Math.exp(-material.decay*t)*material.noise;
    for(const [hz,amp,damping] of material.modes)impact+=amp*Math.cos(2*Math.PI*hz*pitch*t)*Math.exp(-damping*t);
    sample+=strength*impact*Math.min(1,t*2800);
   }
   data.writeInt16LE(Math.round(26500*Math.tanh(sample)),44+i*2);
  }
  writeFileSync(dir+'/'+event+'.wav',data);
 }
}
