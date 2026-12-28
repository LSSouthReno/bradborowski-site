/* ---------- Today's workout: "+ Add movement" picker + always-visible circuit moves + restore removed items (Dec 28 2026).
   Searchable library (DB, barbell, machine, bodyweight, kettlebell, cardio) or free text. Added lifts get WL_META, so set logging,
   rest timer, 1RM, recommended weights and swap all work on them. Loaded after strength.js; pure page code. ---------- */
(function(){
if(typeof wkBody!=='function') return;
function q(v){ return esc(String(v).replace(/\\/g,'\\\\').replace(/'/g,"\\'")); }
var CAT={db:'Dumbbell',bb:'Barbell',mc:'Machine',bw:'Bodyweight',kb:'Kettlebell',cd:'Cardio'};
var LIB=[   // [name, category, muscles (first = main)]
 ['DB bench','db','Chest Triceps Shoulders'],['Incline DB press','db','Chest Shoulders Triceps'],['DB shoulder press','db','Shoulders Triceps'],['DB Romanian deadlifts','db','Hamstrings Glutes Lower-back'],
 ['Single-arm DB rows','db','Lats Upper-back Biceps'],['DB walking lunges','db','Quads Glutes Hamstrings'],['DB Bulgarian split squats','db','Quads Glutes'],['Goblet squat','db','Quads Glutes Core'],
 ['DB step-ups','db','Quads Glutes'],['DB curls','db','Biceps'],['DB hammer curls','db','Biceps'],['DB lateral raises','db','Shoulders'],['DB skull crushers','db','Triceps'],
 ['DB flyes','db','Chest Shoulders'],['DB thrusters','db','Quads Shoulders Glutes'],['DB snatch','db','Shoulders Glutes Hamstrings'],['DB shrugs','db','Upper-back'],['DB farmer carry','db','Core Upper-back'],
 ['Back squat','bb','Quads Glutes Hamstrings Core'],['Front squat','bb','Quads Glutes Core'],['Bench press','bb','Chest Triceps Shoulders'],['Deadlift','bb','Hamstrings Glutes Lower-back'],
 ['Romanian deadlift','bb','Hamstrings Glutes Lower-back'],['Overhead press','bb','Shoulders Triceps'],['Barbell row','bb','Upper-back Lats Biceps'],['Hip thrusts','bb','Glutes Hamstrings'],
 ['Power clean','bb','Glutes Hamstrings Upper-back'],['Smith squat','bb','Quads Glutes Hamstrings'],['Smith Romanian deadlift','bb','Hamstrings Glutes Lower-back'],['Close-grip bench press','bb','Triceps Chest'],
 ['Leg press','mc','Quads Glutes'],['Lat pulldown','mc','Lats Biceps'],['Seated row','mc','Upper-back Lats Biceps'],['Cable row','mc','Upper-back Lats'],['Machine chest press','mc','Chest Triceps'],
 ['Leg extension','mc','Quads'],['Hamstring curls','mc','Hamstrings'],['Assisted pull-ups','mc','Lats Biceps Upper-back'],['Assisted dips','mc','Triceps Chest Shoulders'],['Tricep pushdowns','mc','Triceps'],
 ['Cable face pulls','mc','Upper-back Shoulders'],['Calf raises','mc','Calves'],['Pec deck','mc','Chest'],['Hack squat','mc','Quads Glutes'],
 ['Pull-ups','bw','Lats Biceps Upper-back'],['Push-ups','bw','Chest Triceps Shoulders Core'],['Dips','bw','Triceps Chest'],['Air squats','bw','Quads Glutes'],['Burpees','bw','Quads Chest Core'],
 ['Lunges','bw','Quads Glutes'],['Sit-ups','bw','Core'],['Plank','bw','Core'],['Box jumps','bw','Quads Glutes Calves'],['Broad jumps','bw','Quads Glutes'],['Hanging knee raises','bw','Core'],
 ['Inverted rows','bw','Upper-back Lats'],['Glute bridges','bw','Glutes Hamstrings'],['Dead bugs','bw','Core'],['Hip extensions','bw','Lower-back Glutes'],
 ['Kettlebell swings','kb','Glutes Hamstrings Lower-back'],['KB goblet squat','kb','Quads Glutes'],['KB clean','kb','Glutes Hamstrings'],['Turkish get-up','kb','Core Shoulders'],['Medicine ball throws','kb','Chest Shoulders Core'],
 ['Treadmill run','cd',''],['Incline treadmill walk','cd',''],['Bike','cd',''],['Rower','cd',''],['Stair climber','cd',''],['Elliptical','cd',''],['Jump rope','cd',''],['Sled push','cd','']
];
function lib(n){ var k=String(n||'').toLowerCase().trim(); for(var i=0;i<LIB.length;i++) if(LIB[i][0].toLowerCase()===k) return LIB[i]; return null; }
function guess(n){   // free text: guess the category from the words
  var k=String(n).toLowerCase();
  if(/farmer|carry/.test(k)) return 'db';
  if(/run|walk|bike|row(er|ing)\b|elliptical|stair|rope|sled|treadmill|cardio|swim/.test(k)) return 'cd';
  if(/\bdb\b|dumbbell/.test(k)) return 'db'; if(/\bkb\b|kettlebell/.test(k)) return 'kb';
  if(/machine|cable|pulldown|leg press|assisted|smith/.test(k)) return 'mc';
  if(/barbell|squat|bench|deadlift|press|clean/.test(k)) return 'bb'; return 'bw';
}
function metaFor(n,inCirc){
  var L=lib(wlCore(n))||lib(n), c=L?L[1]:guess(n), mus=L&&L[2]?L[2].split(' ').map(function(g){return g.replace('-',' ');}):(c==='cd'?[]:['Core']);
  if(c==='cd') return null;
  var M={m:mus.length?mus:['Core'],rest:inCirc?0:(c==='bb'?120:c==='bw'?60:90)};
  if(/assisted/i.test(n)) M.assist=1; else if(c==='bw') M.bw=.6; else M.inc=(c==='bb'&&/squat|deadlift|thrust|leg press|clean/i.test(n))?10:5;
  if(c==='db'&&!/goblet|single-arm/i.test(n)) M.pair=1;
  return M;
}
window.WK_MOVE_LIB=LIB;
/* swap list: top up thin lists (curls, carries, added moves) with same-main-muscle moves from the library */
var origAlts=wlAlts;
window.wlAlts=function(x){ var out=origAlts(x); if(out.length>=4) return out;
  var M=WL_META[x.id]||metaFor(x.on||x.n,false), g=M&&M.m&&M.m[0], cur=wlCore(x.n).toLowerCase(), seen={}; out.forEach(function(a){ seen[a.toLowerCase()]=1; });
  if(g) LIB.forEach(function(L){ var k=L[0].toLowerCase(); if(out.length<8&&L[2].split(' ')[0].replace('-',' ')===g&&k!==cur&&!seen[k]){ seen[k]=1; out.push(L[0]); } });
  return out; };
/* register meta for added items and circuit moves so logging, 1RM and suggestions treat them like the plan's own lifts */
var origItems=wkItems;
window.wkItems=function(){
  var s=wkState();
  s.custom.forEach(function(c){ if(!WL_META[c.id]&&c.lib) WL_META[c.id]=metaFor(c.n.replace(/\s*\d+\s*×\s*\d+\s*$/,''),false)||undefined; });
  Object.keys(s.cm).forEach(function(cid){ (s.cm[cid]||[]).forEach(function(m){ if(!WL_META[m.id]&&!/^rest$/i.test(m.n)){ var M=metaFor(m.n,true); if(M) WL_META[m.id]=M; } }); });
  return origItems();
};
/* ---- the picker ---- */
var PICK='', PCAT='', PQ='';
window.wmOpen=function(target){ PICK=(PICK===target?'':target); PQ=''; PCAT=''; wkRefresh(true); setTimeout(function(){ var e=document.getElementById('wmQ'); if(e) e.focus(); },30); };
window.wmCat=function(c){ PCAT=(PCAT===c?'':c); var e=document.getElementById('wmList'); if(e) e.innerHTML=list(); document.querySelectorAll('[data-wmcat]').forEach(function(b){ b.style.outline=b.getAttribute('data-wmcat')===PCAT?'2px solid var(--accent,#ff7a45)':''; }); };
window.wmQ=function(v){ PQ=String(v||''); var e=document.getElementById('wmList'); if(e) e.innerHTML=list(); };
function list(){
  var k=PQ.toLowerCase().trim(), hits=LIB.filter(function(x){ return (!PCAT||x[1]===PCAT)&&(!k||x[0].toLowerCase().indexOf(k)>=0||CAT[x[1]].toLowerCase().indexOf(k)>=0); }).slice(0,40);
  var h=hits.map(function(x){ return '<button type="button" class="ebtn" style="min-height:44px;padding:6px 12px" onclick="wmPick(\''+q(x[0])+'\')">'+esc(x[0])+'</button>'; }).join('');
  if(k) h='<button type="button" class="ebtn pri" style="min-height:44px;padding:6px 12px" onclick="wmPick(document.getElementById(\'wmQ\').value)">+ Add “'+esc(PQ.trim())+'”</button>'+h;
  return h||'<span class="foot">No match. Type the name and tap + Add.</span>';
}
function picker(target){
  var inp='flex:1;min-width:0;min-height:48px;font:inherit;font-size:16px;padding:0 12px;border-radius:10px;border:1px solid var(--card-border-2,rgba(127,127,127,.4));background:transparent;color:inherit';
  return '<div id="wmPicker" style="margin:6px 0 10px;padding:10px;border:1px solid var(--card-border-2,rgba(127,127,127,.4));border-radius:12px">'
    +'<div style="display:flex;align-items:center;gap:8px;margin:0 0 8px"><b style="flex:1">'+(target==='top'?'Add a movement to today':'Add a movement to this block')+'</b><button type="button" class="ebtn" style="min-height:44px" onclick="wmOpen(\''+target+'\')">Close</button></div>'
    +'<input id="wmQ" type="text" autocomplete="off" placeholder="Search or type any movement" enterkeyhint="done" oninput="wmQ(this.value)" onkeydown="if(event.key===\'Enter\'&&this.value.trim())wmPick(this.value)" style="'+inp+';width:100%;box-sizing:border-box">'
    +'<div style="display:flex;flex-wrap:wrap;gap:6px;margin:8px 0">'+Object.keys(CAT).map(function(c){ return '<button type="button" data-wmcat="'+c+'" class="ebtn" style="min-height:40px;padding:4px 12px;font-size:13px" onclick="wmCat(\''+c+'\')">'+CAT[c]+'</button>'; }).join('')+'</div>'
    +'<div id="wmList" style="display:flex;flex-wrap:wrap;gap:6px;max-height:260px;overflow:auto">'+list()+'</div></div>';
}
window.wmPick=function(name){
  name=String(name||'').trim(); if(!name) return toast('Type a movement'); var target=PICK; PICK=''; PQ=''; PCAT='';
  var mr=name.match(/^(\d+)\s+(.+)$/), nm=mr?mr[2]:name, L=lib(nm), c=L?L[1]:guess(nm); if(L) nm=L[0];
  if(target&&target!=='top'){   // into an AMRAP / EMOM block
    wcEdit(target,function(mv,x){ mv.push({id:target+'m'+Date.now(),n:nm,on:nm,r:mr?+mr[1]:(c==='cd'?0:10),u:c==='cd'?' cal':'',w:0}); });
    return toast(nm+' added to the block');
  }
  var s=wkState(), id='wkc'+Date.now(), sets=c==='cd'?0:(c==='bb'?5:3), reps=c==='bb'?5:(mr?+mr[1]:10);
  var full=sets?nm+' '+sets+' × '+reps:nm+' · 10 min';
  s.custom.push({id:id,n:full,dur:sets?Math.max(4,sets*2+2):10,lib:1});
  if(sets){ var a=[]; for(var i=0;i<sets;i++) a.push({r:reps,w:0}); s.sd[id]=a; }
  var M=metaFor(nm,false); if(M) WL_META[id]=M;
  wkSave(s);
  var ids=wkItems().map(function(x){return x.id;}).filter(function(x){return x!==id;}), j=ids.indexOf('wk_tan'); if(j<0) j=ids.indexOf('wk_shower'); if(j<0) j=ids.length;
  ids.splice(j,0,id); s.order=ids; s.open=sets?id:''; wkSave(s); wkRefresh(true); toast(nm+' added');
};
/* ---- circuits: every movement shown under the block, with its weight, swap and + Add movement ---- */
window.wmSwap=function(id,k){ var s=wkState(); s.open=id; wkSave(s); WC_SWAP=id+':'+k; wkRefresh(true); };
var origCtl=wcCtl;
window.wcCtl=function(x,r,ck,s){
  var bt='min-height:40px;padding:4px 10px;font-size:13px', qi="'"+x.id+"'";
  var rows=x.mv.map(function(m,k){ var rest=/^rest$/i.test(m.n);
    return '<div style="display:flex;align-items:center;gap:8px;padding:4px 0;border-top:1px solid rgba(127,127,127,.15)">'
      +'<span class="mono" style="min-width:34px;font-weight:700">'+(x.circ.k==='EMOM'?'M'+(k+1):(m.r?m.r:''))+'</span>'
      +'<span style="flex:1;min-width:0">'+(x.circ.k==='EMOM'&&m.r?m.r+' ':'')+esc(m.n)+esc(m.u||'')+(m.w?' <b class="mono">'+m.w+' lb</b>':'')+'</span>'
      +(rest||ck?'':'<button type="button" class="ebtn" style="'+bt+'" aria-label="Swap '+esc(m.n)+'" onclick="wmSwap('+qi+','+k+')">⇄</button>')+'</div>'; }).join('');
  var h='<div style="margin:2px 0 6px 40px;font-size:14px">'+rows
    +(ck?'':'<div style="padding:6px 0 0"><button type="button" class="ebtn" style="min-height:44px;width:100%" onclick="wmOpen('+qi+')">+ Add movement to this '+x.circ.k+'</button></div>')+'</div>';
  if(PICK===x.id) h+='<div style="margin-left:40px">'+picker(x.id)+'</div>';
  return h+origCtl(x,r,ck,s);
};
/* ---- card top: big + Add movement, and a way back for anything removed today ---- */
var origBody=wkBody;
window.wkBody=function(){
  var h=origBody(); if(wkDay()===undefined) return h;
  var s=wkState(), gone=wkBaseItems().filter(function(x){ return s.del[x.circ?x.id+'_blk':x.id]; });
  var top='<div style="margin:0 0 10px"><button type="button" class="ebtn pri" style="min-height:52px;width:100%;font-size:17px;font-weight:700" onclick="wmOpen(\'top\')">+ Add movement</button></div>'
    +(PICK==='top'?picker('top'):'')
    +(gone.length?'<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:0 0 10px;font-size:13px"><span style="color:var(--text-muted)">Removed today:</span>'+gone.map(function(x){ return '<button type="button" class="ebtn" style="min-height:40px;padding:4px 10px;font-size:13px" onclick="wmRestore(\''+x.id+'\')">↩ '+esc(x.circ?x.circ.k+' block':x.n)+'</button>'; }).join('')+'</div>':'');
  var at=h.indexOf('<div id="wlRest">'); return at<0?top+h:h.slice(0,at)+top+h.slice(at);
};
window.wmRestore=function(id){ var s=wkState(); delete s.del[id]; delete s.del[id+'_blk']; wkSave(s); wkRefresh(true); toast('Back on today\'s list'); };
})();
