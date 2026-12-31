'use strict';
const fs=require('fs');
const path=require('path');
const {execFileSync}=require('child_process');
const root=path.resolve(__dirname,'..');
let count=0;
function walk(dir) {
 for(const entry of fs.readdirSync(dir,{withFileTypes:true})) {
   const file=path.join(dir,entry.name);
   if(entry.isDirectory())walk(file);
   else if(file.endsWith('.js')) {
     execFileSync(process.execPath,['--check',file],{stdio:'inherit'});
     count++;
     const text=fs.readFileSync(file,'utf8');
   } else if(file.endsWith('.json'))JSON.parse(fs.readFileSync(file,'utf8'));
 }
}
for(const dir of ['api','server','scripts','public','test','data'])walk(path.join(root,dir));
JSON.parse(fs.readFileSync(path.join(root,'vercel.json'),'utf8'));
JSON.parse(fs.readFileSync(path.join(root,'package.json'),'utf8'));
console.log('Lint passed: '+count+' JavaScript files and JSON configuration.');
