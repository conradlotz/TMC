const main = document.getElementById('main');
const state = {data:null,q:'',format:'',country:'',source:'',sort:'name',compare:[],compareFormat:4,admin:'player',adminQ:'',fallback:false};
const esc = value => String(value ?? '—').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const show = value => value === null || value === undefined || value === '' ? '—' : esc(value);
const name = p => p.player_name + (p.player_surname ? ' ' + p.player_surname : '');
const initials = p => name(p).split(' ').map(x=>x[0]).filter((_,i,a)=>i===0||i===a.length-1).join('');
const badge = p => p.is_demo ? '<span class="badge demo">Fictional demo data</span>' : '<span class="badge source">Original sample</span>';
const formatName = id => state.data.types.find(t=>t.type_id===Number(id))?.type_name || 'Unknown';
const player = id => state.data.players.find(p=>p.player_id===Number(id));
const bat = (id,type) => state.data.batting.find(r=>r.player_id===Number(id)&&r.type_id===Number(type));
const bowl = (id,type) => state.data.bowling.find(r=>r.player_id===Number(id)&&r.type_id===Number(type));
const high = b => b ? (b.hs===null?'—':String(b.hs)+(b.hsnotout?'*':'')) : null;
const overs = balls => balls===null||balls===undefined ? null : Math.floor(balls/6)+'.'+(balls%6);
const options = (items,selected) => items.map(([v,l])=>'<option value="'+esc(v)+'"'+(String(v)===String(selected)?' selected':'')+'>'+esc(l)+'</option>').join('');
const formatOptions = () => state.data.types.map(t=>[t.type_id,t.type_name]);

function table(headers, rows, caption='') {
 if(!rows.length)return '<div class="empty">No records match this selection.</div>';
 return '<div class="table-scroll"><table>'+(caption?'<caption class="sr-only">'+esc(caption)+'</caption>':'')+
 '<thead><tr>'+headers.map(h=>'<th scope="col">'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+
 rows.map(r=>'<tr>'+r.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
}
function playerLink(p) {
 return '<a class="person" href="/players/'+p.player_id+'" data-link><span class="avatar '+(p.is_demo?'alt':'')+'" aria-hidden="true">'+esc(initials(p))+'</span><span><strong>'+esc(name(p))+'</strong><small>'+esc(p.country)+'</small></span></a>';
}
function heading(kicker,title,text) {
 return '<section class="page-heading"><p class="eyebrow">'+kicker+'</p><h1>'+title+'</h1><p>'+text+'</p></section>';
}
function dataNote() {
 return '<p class="note">“Original sample” comes from the archived firstclass.api sample output. Records marked “Fictional demo data” were created for this portfolio demo. A dash means the value was not recorded.</p>';
}

function home() {
 const d=state.data;
 const countries=[...new Set(d.players.map(p=>p.country))].sort();
 main.innerHTML=
 '<section class="hero"><div><p class="eyebrow">Player statistics</p><h1>Every innings.<br><em>Every player.</em></h1>'+
 '<p class="hero-copy">Browse cricket players, explore their batting and bowling by format, and compare records side by side.</p></div>'+
 '<div class="hero-side"><div class="stats-summary">'+
 '<div><strong>'+d.players.length+'</strong><span>Players in this demo</span></div>'+
 '<div><strong>'+new Set(d.batting.map(b=>b.type_id)).size+'</strong><span>Formats represented</span></div>'+
 '<div><strong>'+countries.length+'</strong><span>Countries represented</span></div>'+
 '</div><small>Includes original sample and fictional demo data</small></div></section>'+
 '<section class="panel"><div class="section-head"><div><p class="eyebrow">Directory</p><h2>Players</h2></div><span id="result-count" class="muted" aria-live="polite"></span></div>'+
 '<div class="filters">'+
 '<label class="search">Search players<input id="search" type="search" placeholder="Search by name or country" value="'+esc(state.q)+'"></label>'+
 '<label>Format<select id="format">'+options([['','All formats'],...formatOptions()],state.format)+'</select></label>'+
 '<label>Country<select id="country">'+options([['','All countries'],...countries.map(c=>[c,c])],state.country)+'</select></label>'+
 '<label>Data source<select id="source">'+options([['','All sources'],['0','Original sample'],['1','Fictional demo data']],state.source)+'</select></label>'+
 '<label>Sort by<select id="sort">'+options([['name','Name (A–Z)'],['runs','Runs (high to low)'],['wickets','Wickets (high to low)']],state.sort)+'</select></label>'+
 '</div><div id="directory"></div></section>'+dataNote();
 for(const [id,key] of [['search','q'],['format','format'],['country','country'],['source','source'],['sort','sort']]) {
   document.getElementById(id).addEventListener(id==='search'?'input':'change',e=>{state[key]=e.target.value;renderDirectory();});
 }
 renderDirectory();
}
function renderDirectory() {
 const d=state.data,q=state.q.trim().toLowerCase();
 const rows=[];
 for(const p of d.players) {
   if(q && !(name(p)+' '+p.country).toLowerCase().includes(q))continue;
   if(state.country && p.country!==state.country)continue;
   if(state.source!=='' && String(p.is_demo)!==state.source)continue;
   for(const b of d.batting.filter(b=>b.player_id===p.player_id)) {
     if(state.format && b.type_id!==Number(state.format))continue;
     rows.push({p,b,w:bowl(p.player_id,b.type_id)});
   }
 }
 rows.sort((a,b)=>{
   if(state.sort==='runs')return (b.b.runs??-1)-(a.b.runs??-1);
   if(state.sort==='wickets')return (b.w?.wickers??-1)-(a.w?.wickers??-1);
   return name(a.p).localeCompare(name(b.p))||a.b.type_id-b.b.type_id;
 });
 const count=new Set(rows.map(r=>r.p.player_id)).size;
 document.getElementById('result-count').textContent=count+(count===1?' player':' players')+' · '+rows.length+(rows.length===1?' format record':' format records');
 document.getElementById('directory').innerHTML=table(
   ['Player','Format','Matches','Runs','Average','Wickets','Source'],
   rows.map(({p,b,w})=>[playerLink(p),show(formatName(b.type_id)),show(b.matches),show(b.runs),show(b.average),w?show(w.wickers):'—',badge(p)]),
   'Player statistics listed separately for each format'
 )+'<p class="table-note">Each row is one player in one format. Statistics from different formats are not combined.</p>';
}

function profile(id) {
 const p=player(id);
 if(!p)return notFound('Player not found');
 const batting=state.data.batting.filter(b=>b.player_id===p.player_id);
 const bowling=state.data.bowling.filter(b=>b.player_id===p.player_id);
 main.innerHTML='<a class="back" href="/" data-link>← All players</a>'+
 '<section class="profile-head"><span class="avatar large" aria-hidden="true">'+esc(initials(p))+'</span><div><div class="inline">'+badge(p)+'</div><h1>'+esc(name(p))+'</h1><p>'+esc(p.country)+
 (p.cid?' · Source player ID '+esc(p.cid):'')+'</p></div><a class="button light" href="/compare?player='+p.player_id+'" data-link>Compare player</a></section>'+
 (p.is_demo?'<div class="callout">This is a fictional player. All statistics on this page are fabricated demo data.</div>':'<div class="callout">Historical sample preserved in the original API repository. These statistics are not live or current.</div>')+
 '<section class="panel"><div class="section-head"><h2>Batting</h2></div>'+
 table(['Format','Matches','Innings','Not outs','Runs','Highest','Average','Balls faced','Strike rate','100s','50s'],
 batting.map(b=>[show(formatName(b.type_id)),show(b.matches),show(b.innings),show(b.no),show(b.runs),show(high(b)),show(b.average),show(b.ballsfaced),show(b.strikerate),show(b.hundres),show(b.fifties)]),'Batting statistics')+
 '</section><section class="panel"><div class="section-head"><h2>Bowling</h2></div>'+
 (bowling.length?table(['Format','Matches','Innings','Overs','Runs','Wickets','Best innings','Best match','Average','Economy','Strike rate','4 wickets','5 wickets'],
 bowling.map(b=>[show(formatName(b.type_id)),show(b.matches),show(b.innings),show(overs(b.balls)),show(b.runs),show(b.wickers),
 show(b.innings===0&&(b.bbi==='0'||b.bbi===0)?null:b.bbi),show(b.innings===0&&(b.bbm==='0'||b.bbm===0)?null:b.bbm),
 show(b.average),show(b.economy),show(b.strikerate),show(b.four),show(b.five)]),'Bowling statistics'):
 '<div class="empty">No bowling records for this player.</div>')+
 '</section><section class="panel"><div class="section-head"><h2>Boundaries and fielding</h2></div>'+
 table(['Format','Fours','Sixes','Catches','Stumpings'],batting.map(b=>[show(formatName(b.type_id)),show(b.fours),show(b.sixes),show(b.catches),show(b.stumpings)]),'Boundaries and fielding')+
 '</section>'+dataNote();
}

function compare() {
 const params=new URLSearchParams(location.search);
 if(params.has('player')) {
   const p=player(params.get('player'));
   if(p) {
     state.compare=[p.player_id,...state.data.players.filter(x=>x.player_id!==p.player_id).slice(0,1).map(x=>x.player_id)];
     const record=state.data.batting.find(b=>b.player_id===p.player_id);
     state.compareFormat=record?record.type_id:4;
   }
   history.replaceState(null,'','/compare');
 }
 if(!state.compare.length)state.compare=state.data.players.slice(0,2).map(p=>p.player_id);
 main.innerHTML=heading('Side by side','Compare players','Choose up to three players and compare their statistics within the same format.')+
 '<section class="panel"><div class="compare-controls"><fieldset><legend>Players</legend><div class="checks">'+
 state.data.players.map(p=>'<label class="check"><input type="checkbox" name="compare-player" value="'+p.player_id+'"'+(state.compare.includes(p.player_id)?' checked':'')+'> '+esc(name(p))+'</label>').join('')+
 '</div></fieldset><label class="compare-format">Format<select id="compare-format">'+options(formatOptions(),state.compareFormat)+'</select></label></div>'+
 '<p id="compare-message" class="muted" aria-live="polite"></p><div id="comparison"></div></section>'+dataNote();
 document.querySelectorAll('[name=compare-player]').forEach(input=>input.addEventListener('change',()=>{
   const id=Number(input.value);
   if(input.checked) {
     if(state.compare.length>=3){input.checked=false;document.getElementById('compare-message').textContent='You can compare up to three players. Deselect a player first.';return;}
     state.compare.push(id);
   } else state.compare=state.compare.filter(x=>x!==id);
   document.getElementById('compare-message').textContent='';
   renderCompare();
 }));
 document.getElementById('compare-format').addEventListener('change',e=>{state.compareFormat=Number(e.target.value);renderCompare();});
 renderCompare();
}
function renderCompare() {
 const ps=state.compare.map(player).filter(Boolean);
 const target=document.getElementById('comparison');
 if(ps.length<2){target.innerHTML='<div class="empty">Select at least two players to compare.</div>';return;}
 const f=state.compareFormat;
 const rows=[
 ['Data source',p=>badge(p)],
 ['Country',p=>show(p.country)],
 ['Batting matches',p=>show(bat(p.player_id,f)?.matches)],
 ['Runs',p=>show(bat(p.player_id,f)?.runs)],
 ['Highest score',p=>show(high(bat(p.player_id,f)))],
 ['Batting average',p=>show(bat(p.player_id,f)?.average)],
 ['Centuries',p=>show(bat(p.player_id,f)?.hundres)],
 ['Fifties',p=>show(bat(p.player_id,f)?.fifties)],
 ['Bowling innings',p=>show(bowl(p.player_id,f)?.innings)],
 ['Wickets',p=>show(bowl(p.player_id,f)?.wickers)],
 ['Bowling average',p=>show(bowl(p.player_id,f)?.average)],
 ['Economy',p=>show(bowl(p.player_id,f)?.economy)]
 ];
 target.innerHTML='<h2 class="compare-title">'+esc(formatName(f))+'</h2>'+table(
 ['Statistic',...ps.map(name)],
 [['Profile',...ps.map(p=>playerLink(p))],...rows.map(([label,fn])=>['<strong>'+esc(label)+'</strong>',...ps.map(fn)])],
 'Player comparison'
 );
}

const adminTabs=[['player','Players'],['batting','Batting'],['bowling','Bowling'],['type','Formats']];
function admin() {
 main.innerHTML=heading('Administration','Admin console','Review the records behind the public tracker. This console replaces the original admin app’s player listing.')+
 '<div class="callout"><strong>Read-only mode.</strong> You can inspect and filter records. Adding, editing, deleting, and importing records are disabled.</div>'+
 '<section class="panel"><div class="admin-top"><div class="tabs" role="tablist" aria-label="Admin data tables">'+
 adminTabs.map(([id,label])=>'<button role="tab" id="tab-'+id+'" aria-controls="admin-records" aria-selected="'+(state.admin===id)+'" data-tab="'+id+'">'+label+'</button>').join('')+
 '</div><div class="actions"><button class="button" disabled title="Disabled in read-only demo">Add record</button><button class="button light" disabled title="Disabled in read-only demo">Import players</button></div></div>'+
 '<div class="filters admin-filter"><label class="search">Filter records<input id="admin-search" type="search" placeholder="Filter this table" value="'+esc(state.adminQ)+'"></label><button class="button light" id="export">Download current table (JSON)</button></div>'+
 '<div id="admin-records" role="tabpanel" aria-labelledby="tab-'+state.admin+'"></div></section>'+
 '<section class="panel"><div class="section-head"><h2>Data source</h2></div><dl class="details">'+
 '<div><dt>Storage</dt><dd>'+esc(state.data.provenance.storage)+'</dd></div>'+
 '<div><dt>Original sample entries</dt><dd>'+state.data.provenance.sourceRecords+' (identical duplicate entries merged)</dd></div>'+
 '<div><dt>Original sample players</dt><dd>'+state.data.players.filter(p=>!p.is_demo).length+'</dd></div>'+
 '<div><dt>Fictional demo players</dt><dd>'+state.data.players.filter(p=>p.is_demo).length+'</dd></div>'+
 '<div><dt>Write access</dt><dd>Disabled</dd></div>'+
 '</dl></section>'+dataNote();
 document.querySelectorAll('[data-tab]').forEach(b=>b.addEventListener('click',()=>{state.admin=b.dataset.tab;renderAdmin();}));
 document.querySelector('[role=tablist]').addEventListener('keydown',e=>{
   if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
   e.preventDefault();
   let i=adminTabs.findIndex(t=>t[0]===state.admin);
   if(e.key==='ArrowRight')i=(i+1)%adminTabs.length;
   if(e.key==='ArrowLeft')i=(i+adminTabs.length-1)%adminTabs.length;
   if(e.key==='Home')i=0;
   if(e.key==='End')i=adminTabs.length-1;
   state.admin=adminTabs[i][0];renderAdmin();document.getElementById('tab-'+state.admin).focus();
 });
 document.getElementById('admin-search').addEventListener('input',e=>{state.adminQ=e.target.value;renderAdmin();});
 document.getElementById('export').addEventListener('click',()=>{
   const blob=new Blob([JSON.stringify({readOnly:true,table:state.admin,records:adminRows().rows},null,2)],{type:'application/json'});
   const url=URL.createObjectURL(blob);
   const a=document.createElement('a');a.href=url;a.download='trackmycricket-'+state.admin+'.json';a.click();
   setTimeout(()=>URL.revokeObjectURL(url),1000);
 });
 renderAdmin();
}
function adminRows() {
 const d=state.data,t=state.admin;
 let rows=d[t==='player'?'players':t==='type'?'types':t].map(r=>{
   if(t==='player'||t==='type')return {...r};
   return {...r};
 });
 let columns;
 if(t==='player')columns=[['player_id','ID'],['full_name','Player'],['country','Country'],['cid','Source ID'],['source','Data source']];
 if(t==='batting')columns=[['batting_id','ID'],['full_name','Player'],['format','Format'],['matches','Matches'],['innings','Innings'],['no','Not outs'],['runs','Runs'],['hs','Highest'],['average','Average'],['ballsfaced','Balls faced'],['strikerate','Strike rate'],['hundres','100s'],['fifties','50s'],['fours','Fours'],['sixes','Sixes'],['catches','Catches'],['stumpings','Stumpings'],['source','Data source']];
 if(t==='bowling')columns=[['bowling_id','ID'],['full_name','Player'],['format','Format'],['matches','Matches'],['innings','Innings'],['balls','Balls'],['runs','Runs'],['wickers','Wickets'],['bbi','Best innings'],['bbm','Best match'],['average','Average'],['economy','Economy'],['strikerate','Strike rate'],['four','4 wickets'],['five','5 wickets'],['ten','10 wickets'],['source','Data source']];
 if(t==='type')columns=[['type_id','ID'],['type_name','Format']];
 rows=rows.map(r=>{
   const p=t==='player'?r:player(r.player_id);
   return p?{...r,full_name:name(p),source:p.is_demo?'Fictional demo data':'Original sample',...(r.type_id?{format:formatName(r.type_id)}:{})}:r;
 });
 const q=state.adminQ.trim().toLowerCase();
 if(q)rows=rows.filter(r=>columns.some(([k])=>String(r[k]??'').toLowerCase().includes(q)));
 return {rows,columns};
}
function renderAdmin() {
 const {rows,columns}=adminRows();
 document.querySelectorAll('[data-tab]').forEach(b=>{
   const active=b.dataset.tab===state.admin;
   b.setAttribute('aria-selected',String(active));b.tabIndex=active?0:-1;
 });
 const target=document.getElementById('admin-records');
 target.setAttribute('aria-labelledby','tab-'+state.admin);
 target.innerHTML=table([...columns.map(c=>c[1]),'Actions'],rows.map(r=>[
 ...columns.map(([k])=>k==='source'?'<span class="badge '+(r.is_demo||r.source==='Fictional demo data'?'demo':'source')+'">'+esc(r[k])+'</span>':show(r[k])),
 '<div class="row-actions"><button class="small-button" disabled>Edit</button><button class="small-button" disabled>Delete</button></div>'
 ]),'Admin '+state.admin+' records')+'<p class="table-note">'+rows.length+(rows.length===1?' record':' records')+'</p>';
}

function about() {
 main.innerHTML=heading('About the project','One home for Track My Cricket','This portfolio demo brings together three earlier repositories into a single application.')+
 '<div class="about-grid">'+
 '<article class="panel"><p class="eyebrow">TMC · 2015</p><h2>Mobile directory</h2><p>The original TMC repository contains a PhoneGap tutorial directory and a redirect to the former Track My Cricket website. Its searchable player-directory concept informs the public interface. The tutorial’s fictional employee data is not used here.</p><a href="https://github.com/conradlotz/TMC">View TMC on GitHub →</a></article>'+
 '<article class="panel"><p class="eyebrow">trackmycricket.admin · 2017</p><h2>Administration</h2><p>The Angular admin app retrieved a player list from a remote server. The consolidated admin console provides that listing along with batting, bowling, and format tables, without write access.</p><a href="https://github.com/conradlotz/trackmycricket.admin">View admin on GitHub →</a></article>'+
 '<article class="panel"><p class="eyebrow">firstclass.api · 2018</p><h2>Statistics API</h2><p>The Express API stored batting and bowling statistics by format in PostgreSQL. This demo serves the same kinds of records from a bundled, read-only SQLite database and does not connect to the original server.</p><a href="https://github.com/conradlotz/firstclass.api">View API on GitHub →</a></article>'+
 '</div>'+dataNote();
}
function notFound(title='Page not found') {
 main.innerHTML=heading('404',esc(title),'The requested page does not exist.')+'<a class="button" href="/" data-link>Back to players</a>';
}
function render() {
 if(!state.data)return;
 const path=location.pathname.replace(/\/+$/,'')||'/';
 let nav='';
 if(path==='/'){home();nav='players';}
 else if(/^\/players\/[^/]+$/.test(path)){profile(path.split('/')[2]);nav='players';}
 else if(path==='/compare'){compare();nav='compare';}
 else if(path==='/admin'){admin();nav='admin';}
 else if(path==='/about'){about();nav='about';}
 else notFound();
 document.querySelectorAll('[data-nav]').forEach(a=>{
   if(a.dataset.nav===nav)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
 });
 const h=main.querySelector('h1');
 document.title=(h?h.textContent.replace(/\s+/g,' ').trim():'Track My Cricket')+' | Track My Cricket';
 if(state.fallback) {
   const notice=document.createElement('div');notice.className='callout';notice.textContent='The API is unavailable. Showing the bundled static snapshot of the same data.';
   main.prepend(notice);
 }
}
document.addEventListener('click',e=>{
 const a=e.target.closest('a[data-link]');
 if(!a||e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||a.target)return;
 e.preventDefault();
 history.pushState(null,'',a.getAttribute('href'));
 render();window.scrollTo(0,0);main.focus({preventScroll:true});
});
window.addEventListener('popstate',render);

async function getJSON(url) {
 const response=await fetch(url);
 if(!response.ok)throw new Error('Request failed: '+response.status);
 const body=await response.json();
 if(body.status!=='success'||!body.data)throw new Error('Invalid response');
 return body.data;
}
async function init() {
 try {
   try {state.data=await getJSON('/api/tracker');}
   catch {state.data=await getJSON('/tracker-data.json');state.fallback=true;}
   render();
 } catch {
   main.innerHTML='<div class="callout" role="alert">Unable to load the demo data. Please reload the page.</div>';
 }
}
document.querySelector('.skip').addEventListener('click',e=>{e.preventDefault();main.focus();});
init();
