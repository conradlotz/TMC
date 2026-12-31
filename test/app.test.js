'use strict';
const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('fs');
const path=require('path');
const {DatabaseSync}=require('node:sqlite');
const {createServer}=require('../scripts/serve');
const dbPath=path.join(__dirname,'..','data','trackmycricket.sqlite');
let server,origin,initial;
before(async()=>{
 initial=fs.readFileSync(dbPath);
 server=createServer();
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 origin='http://127.0.0.1:'+server.address().port;
});
after(async()=>{await new Promise(r=>server.close(r));});
const get=p=>fetch(origin+p);

test('main pages and assets render',async()=>{
 for(const p of ['/','/players/1','/players/2','/compare','/admin','/about']) {
   const r=await get(p);assert.equal(r.status,200,p);assert.match(await r.text(),/<title>Track My Cricket<\/title>/);
 }
 for(const p of ['/app.js','/styles.css','/favicon.svg','/tracker-data.json'])assert.equal((await get(p)).status,200,p);
});
test('original sample is preserved, deduplicated, and separated from fictional data',async()=>{
 const body=await (await get('/api/tracker')).json();
 const d=body.data;
 const source=JSON.parse(fs.readFileSync(path.join(__dirname,'..','data','output.json'),'utf8'));
 const original=d.players.filter(p=>!p.is_demo);
 assert.equal(original.length,1);
 assert.equal(original[0].cid,source[0].player.urlId);
 const b=d.batting.find(x=>x.player_id===original[0].player_id);
 assert.equal(b.runs,3);assert.equal(b.average,1.5);assert.equal(b.ballsfaced,null);assert.equal(b.strikerate,null);
 assert.ok(d.players.filter(p=>p.is_demo).every(p=>p.player_name==='Demo'));
 const snapshot=await (await get('/tracker-data.json')).json();
 for(const k of ['players','batting','bowling','types'])assert.deepEqual(snapshot.data[k],d[k]);
});
test('legacy read endpoints and search work',async()=>{
 for(const p of ['/api/health','/api/players','/api/player','/api/player/1','/api/players/0','/api/players/1','/api/players/type/First-class','/api/batting','/api/batting/1','/api/bowling','/api/bowling/1','/api/type','/api/type/1','/api/handler?__route=/api/player/1']) {
   const r=await get(p);assert.equal(r.status,200,p);assert.equal((await r.json()).status,'success');
 }
 const found=await (await get('/api/players?q=henry')).json();
 assert.equal(found.data.length,1);
 const injected=await (await get('/api/players?q='+encodeURIComponent("' OR 1=1 --"))).json();
 assert.equal(injected.data.length,0);
 assert.equal((await get('/api/player/999')).status,404);
 assert.equal((await get('/api/player/abc')).status,400);
 assert.equal((await get('/api/unknown')).status,404);
 assert.equal((await get('/legacy/index.html')).status,404);
 assert.equal((await get('/data/trackmycricket.sqlite')).status,404);
});
test('all write and import paths are rejected and database remains unchanged',async()=>{
 for(const method of ['POST','PUT','PATCH','DELETE']) {
   for(const p of ['/api/player','/api/player/1','/api/batting','/api/bowling/1','/api/type','/api/tracker','/api/handler?__route=/api/player']) {
     const r=await fetch(origin+p,{method});assert.equal(r.status,405,method+' '+p);
     assert.equal(r.headers.get('allow'),'GET, HEAD');
   }
 }
 assert.equal((await get('/etl/load')).status,403);
 assert.equal((await get('/api/handler?__route=/etl/load')).status,403);
 const db=new DatabaseSync(dbPath,{readOnly:true});
 try {assert.throws(()=>db.exec('DELETE FROM player'),/readonly/i);}finally{db.close();}
 assert.deepEqual(fs.readFileSync(dbPath),initial);
});
