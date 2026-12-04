import {createPublicKey,verify,randomBytes,createHash} from 'node:crypto';
import {change,fail} from './store.mjs';
let certs,expires=0;
export const googleClient=()=>process.env.GOOGLE_CLIENT_ID||'';
export function googleStart(req,res){
  if(!googleClient())fail('Google sign-in is unavailable.',503);
  const nonce=randomBytes(24).toString('hex');
  res.setHeader('Set-Cookie','r64_google='+nonce+'; Path=/api/hub; HttpOnly; Secure; SameSite=Strict; Max-Age=600');
  return {nonce};
}
async function identity(token,nonce){
  if(typeof token!=='string'||token.length>12000||!nonce)fail('Start Google sign-in again.',401);
  const parts=token.split('.');
  let header,claims;
  try {
    if(parts.length!==3)throw Error();
    [header,claims]=parts.slice(0,2).map(p=>JSON.parse(Buffer.from(p,'base64url')));
  } catch {fail('Invalid Google credential.',401);}
  if(header?.alg!=='RS256'||typeof header.kid!=='string')fail('Invalid Google signature.',401);
  if(!certs||Date.now()>=expires){
    const res=await fetch('https://www.googleapis.com/oauth2/v3/certs',{signal:AbortSignal.timeout(6000)});
    if(!res.ok)fail('Google verification unavailable.',503);
    certs=(await res.json()).keys;
    expires=Date.now()+1000*Math.min(3600,Number(res.headers.get('cache-control')?.match(/max-age=(\d+)/)?.[1]||300));
  }
  const key=certs.find(k=>k.kid===header.kid&&k.kty==='RSA');
  if(!key||!verify('RSA-SHA256',Buffer.from(parts[0]+'.'+parts[1]),createPublicKey({key,format:'jwk'}),Buffer.from(parts[2],'base64url')))fail('Invalid Google signature.',401);
  if(!googleClient()||claims.aud!==googleClient()||!['accounts.google.com','https://accounts.google.com'].includes(claims.iss)||!Number.isFinite(claims.exp)||claims.exp<=Date.now()/1000||claims.nonce!==nonce||typeof claims.sub!=='string'||!claims.sub.length)fail('Google sign-in expired or invalid.',401);
  return createHash('sha256').update(claims.sub).digest('hex');
}
export async function googleLogin(req,res,body,current){
  if(req.headers['content-type']?.split(';')[0]!=='application/json')fail('Use JSON.',415);
  const nonce=req.headers.cookie?.match(/(?:^|; *)r64_google=([a-f0-9]{48})(?:;|$)/)?.[1];
  const subject=await identity(body.credential,nonce);
  const mapping=await change('google-links/'+subject,record=>{
    if(record&&current&&record.name!==current)fail('This Google account already belongs to another Rival64 player.',409);
    return record||{name:current||'player_'+randomBytes(8).toString('hex'),newPlayer:!current};
  });
  const token=randomBytes(32).toString('hex');
  await change('users/'+mapping.name,a=>{
    if(!a&&mapping.newPlayer)a={joined:Date.now(),secret:randomBytes(32).toString('hex'),sessions:[],games:[],clubs:[],imported:[],google:subject};
    if(!a||(!current&&a.google!==subject)||(a.google&&a.google!==subject))fail('Sign in with your original account to link Google.',409);
    a.google=subject;a.sessions=[...a.sessions.slice(-7),createHash('sha256').update(token).digest('hex')];return a;
  });
  res.setHeader('Set-Cookie',['r64='+mapping.name+'.'+token+'; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=2592000','r64_google=; Path=/api/hub; HttpOnly; Secure; SameSite=Strict; Max-Age=0']);
  return {name:mapping.name};
}
