'use strict';
const http=require('http');
const fs=require('fs');
const path=require('path');
const api=require('../server/api');
const publicDir=path.resolve(__dirname,'..','public');
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json; charset=utf-8','.png':'image/png','.svg':'image/svg+xml','.ico':'image/x-icon'};

function createServer() {
 return http.createServer((req,res)=>{
   let pathname;
   try {pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);}
   catch {res.writeHead(400);return res.end('Bad request');}
   if(pathname==='/api'||pathname.startsWith('/api/')||pathname==='/etl'||pathname.startsWith('/etl/'))return api(req,res);
   if(req.method!=='GET'&&req.method!=='HEAD') {
     res.writeHead(405,{'Content-Type':'application/json','Allow':'GET, HEAD'});
     return res.end(JSON.stringify({status:'error',message:'This is a read-only demo.'}));
   }
   let file;
   if(pathname==='/'||/^\/(compare|admin|about)\/?$/.test(pathname)||/^\/players\/[^/]+\/?$/.test(pathname))file=path.join(publicDir,'index.html');
   else file=path.resolve(publicDir,'.'+pathname);
   if(!file.startsWith(publicDir+path.sep)){res.writeHead(404);return res.end('Not found');}
   fs.readFile(file,(err,content)=>{
     if(err){res.writeHead(404,{'Content-Type':'text/plain; charset=utf-8'});return res.end('Not found');}
     res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','X-Content-Type-Options':'nosniff'});
     res.end(req.method==='HEAD'?undefined:content);
   });
 });
}
module.exports={createServer};
if(require.main===module) {
 const port=Number(process.env.PORT||3000);
 createServer().listen(port,'127.0.0.1',()=>console.log('Track My Cricket listening on http://127.0.0.1:'+port));
}
