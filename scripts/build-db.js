'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');
const { DatabaseSync } = require('node:sqlite');

const root = path.resolve(__dirname, '..');
const dbPath = path.join(root, 'data', 'trackmycricket.sqlite');
const formats = [[1,'Tests'],[2,'ODIs'],[3,'T20Is'],[4,'First-class'],[5,'List A'],[6,'Twenty20']];

const battingMap = {
  matches:'batmatches', innings:'batinnings', no:'batno', runs:'batruns',
  average:'batave', ballsfaced:'batbf', strikerate:'batsr', hundres:'bathundreds',
  fifties:'batfifties', fours:'batfours', sixes:'batsixes', catches:'batcatches', stumpings:'batstumpings'
};
const bowlingMap = {
  matches:'bowlmatches', innings:'bowlinnings', balls:'bowlballs', runs:'bowlruns',
  wickers:'bowlwickets', bbi:'bowlbbi', bbm:'bowlbbm', average:'bowlave',
  economy:'bowlecon', strikerate:'bowlsr', four:'bowlfour', five:'bowlfive', ten:'bowlten'
};

function num(v) {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error('Invalid numeric value: ' + v);
  return n;
}
const round = (n, d) => d ? Number((n / d).toFixed(2)) : null;

function build() {
  const source = JSON.parse(fs.readFileSync(path.join(root,'data','output.json'),'utf8'));
  const demo = JSON.parse(fs.readFileSync(path.join(root,'data','demo-data.json'),'utf8'));
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(),'tmc-build-'));
  const temp = path.join(tempDir,'db.sqlite');
  const db = new DatabaseSync(temp);
  try {
    db.exec('PRAGMA foreign_keys=ON;');
    db.exec(
      'CREATE TABLE type (type_id INTEGER PRIMARY KEY, type_name TEXT NOT NULL UNIQUE);' +
      'CREATE TABLE player (player_id INTEGER PRIMARY KEY, player_name TEXT NOT NULL, player_surname TEXT NOT NULL, country TEXT NOT NULL, cid TEXT, is_demo INTEGER NOT NULL DEFAULT 0);' +
      'CREATE TABLE batting (batting_id INTEGER PRIMARY KEY, player_id INTEGER NOT NULL REFERENCES player(player_id), type_id INTEGER NOT NULL REFERENCES type(type_id), matches INTEGER, innings INTEGER, no INTEGER, runs INTEGER, hs INTEGER, hsnotout INTEGER, average REAL, ballsfaced INTEGER, strikerate REAL, hundres INTEGER, fifties INTEGER, fours INTEGER, sixes INTEGER, catches INTEGER, stumpings INTEGER, date_created TEXT, UNIQUE(player_id,type_id));' +
      'CREATE TABLE bowling (bowling_id INTEGER PRIMARY KEY, player_id INTEGER NOT NULL REFERENCES player(player_id), type_id INTEGER NOT NULL REFERENCES type(type_id), matches INTEGER, innings INTEGER, balls INTEGER, runs INTEGER, wickers INTEGER, bbi TEXT, bbm TEXT, average REAL, economy REAL, strikerate REAL, four INTEGER, five INTEGER, ten INTEGER, date_created TEXT, UNIQUE(player_id,type_id));'
    );
    function insert(table, row) {
      const keys=Object.keys(row);
      db.prepare('INSERT INTO '+table+' ('+keys.join(',')+') VALUES ('+keys.map(()=>'?').join(',')+')').run(...keys.map(k=>row[k]));
    }
    function typeId(name) {
      const f=formats.find(x=>x[1]===name);
      if(!f) throw new Error('Unknown format: '+name);
      return f[0];
    }
    db.exec('BEGIN');
    for(const [id,name] of formats) insert('type',{type_id:id,type_name:name});
    let playerId=0;
    function addPlayer(name,country,cid,isDemo) {
      const parts=name.trim().split(/\s+/);
      insert('player',{player_id:++playerId,player_name:parts[0],player_surname:parts.slice(1).join(' '),country,cid:cid||null,is_demo:isDemo?1:0});
      return playerId;
    }
    const seen=new Map();
    for(const item of source) {
      const key=item.player.urlId;
      if(seen.has(key)) {
        if(seen.get(key)!==JSON.stringify(item)) throw new Error('Conflicting duplicate player: '+key);
        continue;
      }
      seen.set(key,JSON.stringify(item));
      const id=addPlayer(item.player.name,item.player.country,item.player.urlId,false);
      for(const b of item.batting) {
        const row={player_id:id,type_id:typeId(b.battype)};
        for(const [k,v] of Object.entries(battingMap)) row[k]=num(b[v]);
        row.hs=num(b.baths==null?null:String(b.baths).replace('*',''));
        row.hsnotout=String(b.baths||'').endsWith('*')?1:0;
        row.date_created=null;
        insert('batting',row);
      }
      for(const b of item.bowling) {
        const row={player_id:id,type_id:typeId(b.bowltype)};
        for(const [k,v] of Object.entries(bowlingMap)) row[k]=k==='bbi'||k==='bbm'?(b[v]==null?null:String(b[v])):num(b[v]);
        row.date_created=null;
        insert('bowling',row);
      }
    }
    for(const p of demo.players) {
      const id=addPlayer(p.name,p.country,null,true);
      for(const r of p.records) {
        const s=r.batting.innings, no=r.batting.notOutIndexes;
        const runs=s.reduce((a,b)=>a+b,0);
        let high=0;
        s.forEach((v,i)=>{if(v>s[high])high=i;});
        insert('batting',{
          player_id:id,type_id:typeId(r.format),matches:s.length,innings:s.length,no:no.length,
          runs,hs:s[high],hsnotout:no.includes(high)?1:0,average:round(runs,s.length-no.length),
          ballsfaced:null,strikerate:null,
          hundres:s.filter(v=>v>=100).length,fifties:s.filter(v=>v>=50&&v<100).length,
          fours:null,sixes:null,catches:null,stumpings:null,date_created:null
        });
        if(r.bowling) {
          const b=r.bowling;
          const balls=b.reduce((a,x)=>a+x.balls,0), conceded=b.reduce((a,x)=>a+x.runs,0), wickets=b.reduce((a,x)=>a+x.wickets,0);
          const best=[...b].sort((a,c)=>c.wickets-a.wickets||a.runs-c.runs)[0];
          insert('bowling',{
            player_id:id,type_id:typeId(r.format),matches:b.length,innings:b.length,balls,runs:conceded,wickers:wickets,
            bbi:best.wickets+'/'+best.runs,bbm:null,average:round(conceded,wickets),
            economy:round(conceded*6,balls),strikerate:round(balls,wickets),
            four:b.filter(x=>x.wickets===4).length,five:b.filter(x=>x.wickets>=5).length,ten:null,date_created:null
          });
        }
      }
    }
    db.exec('COMMIT');
    db.exec('VACUUM');
    db.close();
    fs.copyFileSync(temp,dbPath);
    return dbPath;
  } finally {
    try { db.close(); } catch {}
    fs.rmSync(tempDir,{recursive:true,force:true});
  }
}
module.exports={build,dbPath,formats};
if(require.main===module) console.log('Built '+path.relative(root,build()));
