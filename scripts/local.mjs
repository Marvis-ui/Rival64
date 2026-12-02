import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import game from '../api/game.mjs';
import hub from '../api/hub.mjs';
import {useLocalStore} from '../lib/store.mjs';
useLocalStore(process.env.R64_DATA||'.data');
const types={'.html':'text/html','.wav':'audio/wav','.svg':'image/svg+xml','.js':'text/javascript','.css':'text/css','.json':'application/json','.apk':'application/vnd.android.package-archive','.zip':'application/zip'};
http.createServer(async(req,res)=>{try{
 const u=new URL(req.url,'http://localhost');if(u.pathname==='/api/hub'||u.pathname.startsWith('/api/rooms')){
  req.query=Object.fromEntries(u.searchParams);if(u.pathname.startsWith('/api/rooms'))req.query.route=u.pathname.slice(11);
  if(req.method==='POST'){let s='';for await(const part of req){s+=part;if(s.length>120000)throw Error('Too large');}req.body=JSON.parse(s||'{}');}
  res.status=n=>{res.statusCode=n;return res;};res.json=d=>{res.setHeader('content-type','application/json');res.end(JSON.stringify(d));};
  await (u.pathname==='/api/hub'?hub:game)(req,res);return;
 }
 const file=path.resolve('public','.'+(u.pathname==='/'?'/index.html':u.pathname));if(!file.startsWith(path.resolve('public')+path.sep))throw Error();
 const data=await fs.readFile(file);res.setHeader('content-type',types[path.extname(file)]||'application/octet-stream');res.end(data);
}catch{res.writeHead(404).end();}}).listen(Number(process.env.PORT||4164),'127.0.0.1');
