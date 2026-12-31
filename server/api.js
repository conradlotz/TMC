'use strict';
const path = require('path');
const { DatabaseSync } = require('node:sqlite');

let db;
function database() {
  if (!db) {
    db = new DatabaseSync(path.join(__dirname, '..', 'data', 'trackmycricket.sqlite'), { readOnly: true });
    db.exec('PRAGMA query_only = ON;');
  }
  return db;
}
const all = (sql, ...args) => database().prepare(sql).all(...args).map(r => ({...r}));
const tables = {
  player: { table:'player', key:'player_id' },
  batting: { table:'batting', key:'batting_id' },
  bowling: { table:'bowling', key:'bowling_id' },
  type: { table:'type', key:'type_id' }
};

function send(res, status, body, head=false) {
  res.statusCode=status;
  res.setHeader('Content-Type','application/json; charset=utf-8');
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.end(head ? undefined : JSON.stringify(body));
}
const ok=(data,message)=>({status:'success',data,message});
const fail=(message)=>({status:'error',message});

function combined(where='', args=[]) {
  return all(
    "SELECT p.player_id,p.player_name,p.player_surname,p.country,p.cid,p.is_demo," +
    "t1.type_id,t1.type_name AS BatType,t1.type_name AS BowlType," +
    "b.matches,b.innings,b.no,b.runs,b.hs,b.hsnotout,b.average,b.ballsfaced,b.strikerate," +
    "b.hundres,b.fifties,b.fours,b.sixes,b.catches,b.stumpings," +
    "bo.innings AS inn,bo.balls,bo.runs AS bowlruns,bo.wickers,bo.bbi,bo.bbm," +
    "bo.average AS ave,bo.economy,bo.strikerate AS bowlstrikerate,bo.four,bo.five,bo.ten " +
    "FROM player p JOIN batting b ON b.player_id=p.player_id " +
    "JOIN type t1 ON t1.type_id=b.type_id " +
    "LEFT JOIN bowling bo ON bo.player_id=b.player_id AND bo.type_id=b.type_id " +
    where + " ORDER BY p.player_id,t1.type_id", ...args);
}

function route(method, rawUrl) {
  const url=new URL(rawUrl,'http://localhost');
  let pathname=url.pathname;
  // Vercel rewrites nested legacy API paths to /api/handler with an explicit route.
  if(pathname==='/api/handler' && url.searchParams.has('__route')) {
    pathname=url.searchParams.get('__route');
  }
  pathname=pathname.replace(/\/+$/,'') || '/';
  if(pathname==='/etl' || pathname.startsWith('/etl/')) {
    return [403,fail('Imports and scraping are disabled in this read-only demo.')];
  }
  if(method!=='GET' && method!=='HEAD') {
    return [405,fail('This is a read-only demo. Creating, editing, and deleting records are disabled.')];
  }
  if(pathname==='/api/health' || pathname==='/api/handler' && !url.searchParams.has('__route')) {
    return [200,ok({readOnly:true,storage:'SQLite'},'Track My Cricket demo API')];
  }
  if(pathname==='/api/tracker') {
    const fs=require('fs');
    const source=JSON.parse(fs.readFileSync(path.join(__dirname,'..','data','output.json'),'utf8'));
    return [200,ok({
      players:all('SELECT * FROM player ORDER BY player_id'),
      batting:all('SELECT * FROM batting ORDER BY batting_id'),
      bowling:all('SELECT * FROM bowling ORDER BY bowling_id'),
      types:all('SELECT * FROM type ORDER BY type_id'),
      provenance:{sourceRecords:source.length,readOnly:true,storage:'SQLite'}
    },'Retrieved tracker data')];
  }
  // The original Angular admin app requested /api/players.
  if(pathname==='/api/players') {
    let players=all('SELECT * FROM player ORDER BY player_id');
    const q=(url.searchParams.get('q')||'').trim().toLowerCase();
    const country=url.searchParams.get('country');
    if(q) players=players.filter(p=>(p.player_name+' '+p.player_surname+' '+p.country).toLowerCase().includes(q));
    if(country) players=players.filter(p=>p.country.toLowerCase()===country.toLowerCase());
    return [200,ok(players,'Retrieved players')];
  }
  const parts=pathname.split('/').filter(Boolean);
  if(parts[0]!=='api') return [404,fail('Not found')];
  const resource=parts[1];
  if(resource==='players' && parts.length===4 && parts[2]==='type') {
    let value;
    try {value=decodeURIComponent(parts[3]);} catch{return [400,fail('Invalid format')];}
    const type=all('SELECT * FROM type').find(t=>String(t.type_id)===value || t.type_name.toLowerCase()===value.toLowerCase());
    if(!type)return [404,fail('Format not found')];
    return [200,ok(combined('WHERE t1.type_id=?',[type.type_id]),'Retrieved player stats by type')];
  }
  if(resource==='players' && parts.length===3) {
    if(!/^\d+$/.test(parts[2]))return [400,fail('Invalid player id')];
    const id=Number(parts[2]);
    const rows=id===0?combined():combined('WHERE p.player_id=?',[id]);
    if(id!==0 && !rows.length)return [404,fail('Player not found')];
    return [200,ok(rows,'Retrieved player stats')];
  }
  if(Object.hasOwn(tables,resource) && (parts.length===2 || parts.length===3)) {
    const {table,key}=tables[resource];
    if(parts.length===2)return [200,ok(all('SELECT * FROM '+table+' ORDER BY '+key),'Retrieved '+table)];
    if(!/^\d+$/.test(parts[2]))return [400,fail('Invalid id')];
    const rows=all('SELECT * FROM '+table+' WHERE '+key+'=?',Number(parts[2]));
    return rows.length?[200,ok(rows,'Retrieved '+table)]:[404,fail('Record not found')];
  }
  return [404,fail('Not found')];
}

function handler(req,res) {
  let result;
  try {result=route(req.method||'GET',req.url||'/');}
  catch(err) {
    console.error(err);
    result=[500,fail('Unable to read demo data.')];
  }
  if(result[0]===405)res.setHeader('Allow','GET, HEAD');
  send(res,result[0],result[1],req.method==='HEAD');
}
module.exports=handler;
