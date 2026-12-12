import http from 'node:http';
import {readFile,appendFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
const root=path.resolve('out');
const dataDir=path.resolve(process.env.WEDDING_DATA_DIR||'data');
await mkdir(dataDir,{recursive:true,mode:0o700});
const types={'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css','.json':'application/json','.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp','.mp4':'video/mp4','.ico':'image/x-icon','.woff2':'font/woff2'};
const attempts=new Map();
function json(res,status,body){res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(body));}
const server=http.createServer(async(req,res)=>{try{const url=new URL(req.url,'http://localhost');
 if(url.pathname==='/api/capabilities'&&req.method==='GET')return json(res,200,{rsvp:true});
 if(url.pathname==='/api/rsvp'&&req.method==='POST'){
  if(req.headers.origin&&new URL(req.headers.origin).host!==req.headers.host)return json(res,403,{error:'Invalid origin'});
  if(!req.headers['content-type']?.includes('application/json'))return json(res,415,{error:'JSON required'});
  const ip=req.socket.remoteAddress,now=Date.now();for(const [key,v]of attempts)if(now-v.start>60000)attempts.delete(key);const a=attempts.get(ip)||{start:now,count:0};if(++a.count>20)return json(res,429,{error:'Please try again later'});attempts.set(ip,a);
  let raw='';for await(const chunk of req){raw+=chunk;if(Buffer.byteLength(raw)>10000)return json(res,413,{error:'Response too large'});}
  let d;try{d=JSON.parse(raw)}catch{return json(res,400,{error:'Invalid JSON'})}
  const name=String(d.name||'').trim(),email=String(d.email||'').trim(),note=String(d.note||'').trim();const guests=d.attendance==='no'?0:Number(d.guests);
  if(!name||name.length>120||!/^\S+@\S+\.\S+$/.test(email)||email.length>254||!['yes','no'].includes(d.attendance)||!Number.isInteger(guests)||guests<0||guests>4||(d.attendance==='yes'&&guests<1)||note.length>2000)return json(res,400,{error:'Please check your details'});
  const celebration=d.attendance==='no'?null:d.celebration;if(celebration!==null&&!['Both celebrations','Traditional wedding only','Court wedding & reception only'].includes(celebration))return json(res,400,{error:'Invalid celebration'});
  await appendFile(path.join(dataDir,'rsvps.jsonl'),JSON.stringify({id:randomUUID(),name,email,attendance:d.attendance,guests,celebration,note,receivedAt:new Date().toISOString()})+'\n',{mode:0o600});return json(res,201,{received:true});
 }
 if(url.pathname.startsWith('/api/'))return json(res,404,{error:'Not found'});
 if(!['GET','HEAD'].includes(req.method))return json(res,405,{error:'Method not allowed'});
 const decoded=decodeURIComponent(url.pathname);let file=path.resolve(root,'.'+decoded);if(file!==root&&!file.startsWith(root+path.sep))return json(res,403,{error:'Forbidden'});if(path.extname(file)==='')file=path.join(file,'index.html');
 let bytes;try{bytes=await readFile(file)}catch{res.writeHead(404,{'Content-Type':'text/html'});return res.end(await readFile(path.join(root,'404.html')))}
 res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Content-Length':bytes.length,'X-Content-Type-Options':'nosniff'});res.end(req.method==='HEAD'?undefined:bytes);
 }catch{json(res,500,{error:'Unable to process request'})}});
const port=Number(process.env.PORT||3000);server.listen(port,'127.0.0.1',()=>console.log(`Wedding website: http://127.0.0.1:${port}`));
