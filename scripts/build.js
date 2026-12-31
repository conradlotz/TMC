'use strict';
const fs=require('fs');
const path=require('path');
const {build,dbPath}=require('./build-db');
const {DatabaseSync}=require('node:sqlite');
build();
const db=new DatabaseSync(dbPath,{readOnly:true});
try {
  const integrity=db.prepare('PRAGMA integrity_check').get();
  if(Object.values(integrity)[0]!=='ok')throw new Error('SQLite integrity check failed');
  const root=path.resolve(__dirname,'..');
  const source=JSON.parse(fs.readFileSync(path.join(root,'data','output.json'),'utf8'));
  const data={
    players:db.prepare('SELECT * FROM player ORDER BY player_id').all(),
    batting:db.prepare('SELECT * FROM batting ORDER BY batting_id').all(),
    bowling:db.prepare('SELECT * FROM bowling ORDER BY bowling_id').all(),
    types:db.prepare('SELECT * FROM type ORDER BY type_id').all(),
    provenance:{sourceRecords:source.length,readOnly:true,storage:'Static snapshot exported from SQLite'}
  };
  fs.writeFileSync(path.join(root,'public','tracker-data.json'),JSON.stringify({status:'success',data,message:'Retrieved tracker data'},null,2)+'\n');
  console.log('Built SQLite database and static snapshot: '+data.players.length+' players.');
} finally {db.close();}
