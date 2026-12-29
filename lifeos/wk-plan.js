/* ---------- Today's workout: plan editor, workout picker, saved workouts from history (Dec 29 2026).
   Brad: never locked into a rest day; edit everything in the plan; load any past session (its final movements and weights) as today's
   workout under a name. Plan model + storage live in index.html (wkPlanGet / wkPlanSave, food-tracker worker wkplan). Pure page code. ---------- */
(function(){
if(typeof wkPlanGet!=='function') return;
var DN=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
function q(v){ return esc(String(v).replace(/\\/g,'\\\\').replace(/'/g,"\\'")); }
function nid(p){ return (p||'p')+Date.now().toString(36).slice(-5)+Math.random().toString(36).slice(2,4); }
function setPick(v){ var s=wkState(); if(s.start&&!s.stop&&Object.keys(s.checks).length&&!confirm('Switch today\'s workout? What you logged stays in your history.')) return false;
  s.pick=v; s.checks={}; s.sd={}; s.sdone={}; s.order=[]; s.del={}; s.cm={}; s.rounds={}; s.cgo={}; s.open=''; s.xn=null; s.xh=[]; wkSave(s); return true; }
window.wpPick=function(v){ if(!setPick(v)) return; sheetClose(); wkRefresh(true); var T=wkToday(); toast(v==='rest'?'Rest day today':'Today: '+(T?T.name:'workout')); };
window.wpSetRest=function(v){ var P=wkPlanGet(), nw=+v, old=+P.rest;
  if(nw>=0&&nw!==old){ var i=wkPlanDayFor(nw); if(i!==undefined) P.days[i].wd=old>=0?old:-1; }   // the session on the new rest day moves to the old one
  P.rest=nw; wkPlanSave(); wkRefresh(true); toast(nw<0?'No set rest day':'Rest day is now '+DN[nw]); };

/* ---- bottom sheet shell ---- */
var SH=null;
function sheetClose(){ var o=document.getElementById('wpSheet'); if(o) o.remove(); SH=null; }
function sheet(title,html){
  var o=document.getElementById('wpSheet'), top=0;
  if(o){ var f=o.querySelector('.wp-in'); top=f?f.scrollTop:0; } else { o=document.createElement('div'); o.id='wpSheet'; document.body.appendChild(o);
    o.style.cssText='position:fixed;inset:0;z-index:5000;background:rgba(0,0,0,.6);display:flex;align-items:flex-end;justify-content:center';
    o.addEventListener('click',function(e){ if(e.target===o) sheetClose(); }); }
  o.innerHTML='<div class="wp-in" style="width:100%;max-width:560px;box-sizing:border-box;background:#0b0e11;color:#f2f4f6;border:1px solid #2a333c;border-radius:16px 16px 0 0;padding:14px 14px calc(18px + env(safe-area-inset-bottom));max-height:92vh;overflow:auto;-webkit-overflow-scrolling:touch">'
    +'<div style="display:flex;align-items:center;gap:8px;margin:0 0 10px"><b style="font-size:18px;flex:1">'+title+'</b><button type="button" class="wp-b pri" onclick="wpClose()">Done</button></div>'+html+'</div>';
  o.querySelector('.wp-in').scrollTop=top;
}
window.wpClose=function(){ sheetClose(); wkRefresh(true); if(typeof CURRENT!=='undefined'&&CURRENT==='health'&&WKP_DIRTY){ WKP_DIRTY=0; try{ render(CURRENT); }catch(e){} } };
var WKP_DIRTY=0;
var css=document.createElement('style'); css.textContent=
 '#wpSheet .wp-b{min-height:44px;min-width:44px;padding:0 12px;border-radius:12px;border:1px solid #2a333c;background:#1a2128;color:#f2f4f6;font:inherit;font-size:15px;cursor:pointer;touch-action:manipulation}'
+'#wpSheet .wp-b.pri{background:#0093E7;border-color:#0093E7;color:#fff;font-weight:700}#wpSheet .wp-b.on{outline:2px solid #0093E7}#wpSheet .wp-b.red{color:#ff7b72}'
+'#wpSheet .wp-i{min-height:44px;box-sizing:border-box;width:100%;padding:0 10px;border-radius:10px;border:1px solid #2a333c;background:#12181d;color:#f2f4f6;font:inherit;font-size:16px}'
+'#wpSheet select.wp-i{width:auto}#wpSheet .wp-card{background:#12181d;border-radius:12px;padding:10px;margin:0 0 10px}#wpSheet .wp-k{font-size:12px;color:#8f99a3}'
+'#wpSheet .wp-row{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin:6px 0 0}#wpSheet .wp-st{display:inline-flex;align-items:center;gap:4px}#wpSheet .wp-st b{min-width:30px;text-align:center;font-size:16px}'
+'#wpSheet .wp-tabs{display:flex;gap:6px;overflow-x:auto;margin:0 0 10px;padding-bottom:2px}#wpSheet .wp-tabs .wp-b{flex:none}'
+'#wpSheet .wp-li{display:flex;align-items:center;gap:8px;padding:8px 0;border-top:1px solid #1c232a}#wpSheet .wp-li:first-child{border-top:0}#wpSheet .wp-sub{font-size:12.5px;color:#8f99a3}';
document.head.appendChild(css);

/* ---- picker: plan days, saved workouts, past sessions ---- */
function sumOf(S){ var n=S.names||{}, st=S.sets||{}; return Object.keys(st).map(function(id){ return wlCore(n[id]||id); }).filter(Boolean); }
function pastList(){ var L=WL_CLOUD||{}, t=ymd(); return Object.keys(L).filter(function(d){ return d<t&&L[d].sets&&Object.keys(L[d].sets).length; }).sort().reverse().slice(0,40); }
window.wpPicker=function(){
  var P=wkPlanGet(), T=wkToday(), pk=wkPick(), today=new Date().getDay();
  var h='<div class="wp-k" style="margin:0 0 4px">YOUR PLAN</div><div class="wp-card">'+P.days.map(function(D,i){ var on=T===D;
      return '<div class="wp-li"><div style="flex:1;min-width:0"><b>'+esc(D.name)+'</b> · '+esc(D.title||'')+'<div class="wp-sub">'+(D.wd>=0&&D.wd!==''?DN[D.wd]:'Any day')+(+D.wd===today?' · today':'')+'</div></div><button type="button" class="wp-b'+(on?' on':' pri')+'" onclick="wpPick(\'d'+i+'\')">'+(on?'Today':'Load')+'</button></div>'; }).join('')+'</div>';
  h+='<div class="wp-k" style="margin:12px 0 4px">SAVED WORKOUTS</div><div class="wp-card">'+(P.saved.length?P.saved.map(function(t){ var on=pk==='t'+t.id;
      return '<div class="wp-li"><div style="flex:1;min-width:0"><b>'+esc(t.name)+'</b><div class="wp-sub">'+(t.from?'from '+esc(wlShortDay(t.from))+' · ':'')+esc(t.items.filter(function(x){return x.id!=='wk_cardio';}).map(function(x){return x.circ?x.circ.k:wlCore(x.n);}).join(', '))+'</div></div>'
        +'<button type="button" class="wp-b" aria-label="Rename" onclick="wpTplName(\''+q(t.id)+'\')">✎</button><button type="button" class="wp-b red" aria-label="Delete" onclick="wpTplDel(\''+q(t.id)+'\')">🗑</button>'
        +'<button type="button" class="wp-b'+(on?' on':' pri')+'" onclick="wpPick(\'t'+q(t.id)+'\')">'+(on?'Today':'Load')+'</button></div>'; }).join(''):'<div class="wp-sub">None yet. Pick a past workout below to save one with a name.</div>')+'</div>';
  var ds=pastList(), L=WL_CLOUD||{};
  h+='<div class="wp-k" style="margin:12px 0 4px">FROM A PAST WORKOUT · loads the moves and weights you finished with</div><div class="wp-card">'+(ds.length?ds.map(function(d){ var S=L[d];
      return '<div class="wp-li"><div style="flex:1;min-width:0"><b>'+esc(wlShortDay(d))+'</b><div class="wp-sub">'+esc(sumOf(S).join(', '))+'</div></div><button type="button" class="wp-b pri" onclick="wpFromPast(\''+d+'\')">Name + load</button></div>'; }).join(''):'<div class="wp-sub">No logged workouts yet.</div>')+'</div>';
  h+='<div class="wp-row" style="margin-top:4px"><button type="button" class="wp-b" style="flex:1" onclick="wpPick(\'rest\')">Rest today</button><button type="button" class="wp-b" style="flex:1" onclick="wpEdit()">✎ Edit plan</button></div>';
  sheet('Today\'s workout',h);
};
/* a past session → saved workout: every logged lift with the exact sets it finished on; circuit moves go back into their block with the last reps/weight */
function fromSession(S){
  var P=wkPlanGet(), byId={}, mvOf={}, items=[], seen={};
  var all=P.days.concat(P.saved).concat(wkDefaultPlan().days);
  all.forEach(function(D){ D.items.forEach(function(x){ if(!byId[x.id]) byId[x.id]=x; if(x.circ) x.circ.mv.forEach(function(m){ if(!mvOf[m.id]) mvOf[m.id]=x; }); }); });
  var cp=function(o){ return JSON.parse(JSON.stringify(o)); };
  items.push(cp(byId.wk_cardio||wkDefaultPlan().days[0].items[0]));
  var st=S.sets||{}, nm=S.names||{};
  Object.keys(st).forEach(function(id){ var sets=st[id]; if(!sets||!sets.length) return; var last=sets[sets.length-1];
    var C=mvOf[id];
    if(C){ if(seen[C.id]) { var b=seen[C.id]; b.circ.mv.forEach(function(m){ if(m.id===id){ m.r=last.r; m.w=+last.w||0; if(nm[id]) m.n=nm[id]; } }); return; }
      var c=cp(C); c.circ.mv.forEach(function(m){ var L=st[m.id]; if(L&&L.length){ var z=L[L.length-1]; m.r=z.r; m.w=+z.w||0; if(nm[m.id]) m.n=nm[m.id]; } }); seen[C.id]=c; items.push(c); return; }
    var B=byId[id], base=String(nm[id]||(B?B.n:id)).replace(/\s*\d+\s*×\s*\d+(?:\/side)?\s*$/,'').trim()||id, rs=sets.map(function(z){ return +z.r||0; });
    items.push({id:id,n:base,sets:sets.length,reps:rs[0],w:+last.w||0,dur:B?B.dur:Math.max(4,sets.length*2),min:B?B.min:Math.max(2,sets.length),tier:B?B.tier:'core',ss:B?B.ss:0,
      sa:sets.map(function(z){ return {r:+z.r||0,w:+z.w||0}; })}); });
  return items;
}
window.wpFromPast=function(d){ var S=(WL_CLOUD||{})[d]; if(!S) return;
  var guess=sumOf(S).slice(0,2).join(' + ')||'Workout', name=prompt('Name this workout (e.g. Heavy push)', guess); if(name==null) return; name=String(name).trim()||('Workout '+wlShortDay(d));
  var P=wkPlanGet(), t={id:nid('t'),name:name,title:'',from:d,items:fromSession(S)}; P.saved.unshift(t); wkPlanSave(); WKP_DIRTY=1;
  if(setPick('t'+t.id)){ sheetClose(); wkRefresh(true); toast('Loaded '+name+' as today\'s workout'); } else wpPicker(); };
window.wpTplName=function(id){ var t=wkTpl(id); if(!t) return; var n=prompt('Workout name',t.name); if(n==null||!String(n).trim()) return; t.name=String(n).trim(); wkPlanSave(); WKP_DIRTY=1; wpPicker(); };
window.wpTplDel=function(id,fromEd){ var t=wkTpl(id); if(!t||!confirm('Delete the saved workout "'+t.name+'"?')) return; var P=wkPlanGet(); P.saved=P.saved.filter(function(x){ return x.id!==id; }); if(wkPick()==='t'+id) setPick(''); wkPlanSave(); WKP_DIRTY=1; if(fromEd){ ED=0; paint(); } else wpPicker(); };

/* ---- plan editor: every day and saved workout; name, weekday, rest day, exercises (sets, reps, lb, minutes, order) ---- */
var ED=0;   // tab: 0..days-1 = plan days, then saved workouts
function edList(){ var P=wkPlanGet(); return P.days.concat(P.saved); }
function changed(id){ var s=wkState(); if(id&&!(s.sdone[id])&&!s.checks[id]){ delete s.sd[id]; delete s.cm[id]; try{ localStorage.setItem(WK_LS,JSON.stringify(s)); }catch(e){} } wkPlanSave(); WKP_DIRTY=1; }
function cur(){ var L=edList(); if(ED>=L.length) ED=0; return L[ED]; }
function it(k){ return cur().items[k]; }
window.wpEdit=function(tab){ if(tab!=null) ED=tab; else { var T=wkToday(); var i=edList().indexOf(T); if(i>=0) ED=i; } paint(); };
function stp(label,fn,val,inc){ return '<span class="wp-st"><span class="wp-k">'+label+'</span><button type="button" class="wp-b" onclick="'+fn+'(-'+inc+')">−</button><input type="text" inputmode="numeric" class="mono wp-v" aria-label="'+label+'" value="'+val+'" style="width:4ch;text-align:center;font-weight:700;background:transparent;color:inherit;border:1px solid #2a323a;border-radius:6px" onfocus="this.select()" onchange="var n=Math.round(parseFloat(this.value));if(isFinite(n))'+fn+'(n-'+val+')"><button type="button" class="wp-b" onclick="'+fn+'('+inc+')">+</button></span>'; }
function paint(){
  var P=wkPlanGet(), L=edList(), D=cur(), isDay=ED<P.days.length;
  var h='<div class="wp-row" style="margin:0 0 10px"><span class="wp-k">Rest day (a default, never a lock)</span><select class="wp-i" onchange="wpSetRest(this.value);wpEdit()">'+DN.map(function(n,w){ return '<option value="'+w+'"'+(+P.rest===w?' selected':'')+'>'+n+'</option>'; }).join('')+'<option value="-1"'+(+P.rest<0?' selected':'')+'>None</option></select></div>';
  h+='<div class="wp-tabs">'+L.map(function(x,i){ return '<button type="button" class="wp-b'+(i===ED?' pri':'')+'" onclick="wpEdit('+i+')">'+esc(x.name)+(i<P.days.length&&x.wd!==''&&x.wd>=0?' · '+DN[x.wd]:'')+'</button>'; }).join('')+'</div>';
  h+='<div class="wp-card"><div class="wp-row" style="margin:0"><input class="wp-i" style="flex:1 1 120px" value="'+esc(D.name)+'" aria-label="Name" onchange="wpDay(\'name\',this.value)">'
    +(isDay?'<select class="wp-i" aria-label="Weekday" onchange="wpDay(\'wd\',this.value)"><option value="-1"'+(!(D.wd>=0)?' selected':'')+'>Any day</option>'+DN.map(function(n,w){ return '<option value="'+w+'"'+(+D.wd===w?' selected':'')+'>'+n+'</option>'; }).join('')+'</select>':'')+'</div>'
    +'<input class="wp-i" style="margin-top:6px" placeholder="Short description (optional)" value="'+esc(D.title||'')+'" aria-label="Description" onchange="wpDay(\'title\',this.value)"></div>';
  h+=D.items.map(function(x,k){
    var top='<div class="wp-row" style="margin:0"><input class="wp-i" style="flex:1 1 160px" value="'+esc(x.circ?x.circ.k:x.n)+'" aria-label="Exercise name" '+(x.circ?'disabled':'onchange="wpIt('+k+',\'n\',this.value)"')+'>'
      +'<button type="button" class="wp-b" aria-label="Move up" onclick="wpMv('+k+',-1)">▲</button><button type="button" class="wp-b" aria-label="Move down" onclick="wpMv('+k+',1)">▼</button><button type="button" class="wp-b red" aria-label="Remove" onclick="wpDel('+k+')">🗑</button></div>';
    var body;
    if(x.circ){ body='<div class="wp-row"><select class="wp-i" onchange="wpCk('+k+',this.value)"><option'+(x.circ.k==='AMRAP'?' selected':'')+'>AMRAP</option><option'+(x.circ.k==='EMOM'?' selected':'')+'>EMOM</option></select>'+stp('min','wpN.bind(null,'+k+',\'dur\')',x.dur,1)+'</div>'
        +x.circ.mv.map(function(m,j){ return '<div class="wp-row" style="border-top:1px solid #1c232a;padding-top:6px"><input class="wp-i" style="flex:1 1 150px" value="'+esc(m.n)+'" aria-label="Movement" onchange="wpM('+k+','+j+',\'n\',this.value)">'
          +'<button type="button" class="wp-b red" aria-label="Remove movement" onclick="wpMDel('+k+','+j+')">🗑</button></div><div class="wp-row">'+stp('reps','wpMN.bind(null,'+k+','+j+',\'r\')',m.r||0,1)+stp('lb','wpMN.bind(null,'+k+','+j+',\'w\')',m.w||0,5)+'</div>'; }).join('')
        +'<div class="wp-row"><button type="button" class="wp-b" onclick="wpMAdd('+k+')">+ Movement</button></div>'; }
    else if(x.sets>0) body='<div class="wp-row">'+stp('sets','wpN.bind(null,'+k+',\'sets\')',x.sets,1)+stp('reps','wpN.bind(null,'+k+',\'reps\')',x.reps||0,1)+'</div><div class="wp-row">'+stp('lb','wpN.bind(null,'+k+',\'w\')',x.w||0,5)+stp('min','wpN.bind(null,'+k+',\'dur\')',x.dur,1)+'</div>'
        +(x.w?'':'<div class="wp-sub" style="margin-top:4px">0 lb = suggest from last time</div>');
    else body='<div class="wp-row">'+stp('min','wpN.bind(null,'+k+',\'dur\')',x.dur,1)+'<button type="button" class="wp-b" onclick="wpN('+k+',\'sets\',3)">Make it sets × reps</button></div>';
    return '<div class="wp-card">'+top+body+'</div>'; }).join('');
  h+='<div class="wp-row"><button type="button" class="wp-b pri" style="flex:1" onclick="wpAdd(\'lift\')">+ Exercise</button><button type="button" class="wp-b" style="flex:1" onclick="wpAdd(\'time\')">+ Timed / cardio</button><button type="button" class="wp-b" style="flex:1" onclick="wpAdd(\'circ\')">+ AMRAP / EMOM</button></div>';
  h+='<div class="wp-row" style="margin-top:14px">'+(isDay?'<button type="button" class="wp-b" style="flex:1" onclick="wpPick(\'d'+ED+'\')">Do this today</button>':'<button type="button" class="wp-b" style="flex:1" onclick="wpPick(\'t'+q(D.id)+'\')">Do this today</button><button type="button" class="wp-b red" onclick="wpTplDel(\''+q(D.id)+'\',1)">Delete</button>')
    +'<button type="button" class="wp-b red" onclick="wpReset()">Reset plan</button></div><div class="wp-sub" style="margin-top:8px">Changes save as you go and show on every device.</div>';
  sheet('Edit plan',h);
}
window.wpDay=function(f,v){ var D=cur(); if(f==='wd'){ v=+v; if(v>=0){ var P=wkPlanGet(), was=+D.wd; P.days.forEach(function(o){ if(o!==D&&+o.wd===v) o.wd=was>=0?was:-1; }); if(+P.rest===v) P.rest=was>=0?was:-1; } }   // swap with whatever was on that day (a session or the rest day)
  else v=String(v).trim()||(f==='name'?D.name:''); D[f]=v; changed(); paint(); };
window.wpIt=function(k,f,v){ var x=it(k); x[f]=String(v).trim()||x[f]; delete x.sa; changed(x.id); paint(); };
window.wpN=function(k,f,d){ var x=it(k), lo=f==='dur'?1:0; x[f]=Math.max(lo,(+x[f]||0)+d); if(f==='sets'&&x.sets>0&&!x.reps) x.reps=5; if(f==='sets'&&x.tier==='cardio'&&x.sets>0) x.tier='core'; if(x.min>x.dur||!x.min) x.min=Math.max(1,Math.ceil(x.dur/2)); delete x.sa; changed(x.id); paint(); };
window.wpMv=function(k,d){ var a=cur().items, j=k+d; if(j<0||j>=a.length) return; a.splice(j,0,a.splice(k,1)[0]); var s=wkState(); s.order=[]; try{ localStorage.setItem(WK_LS,JSON.stringify(s)); }catch(e){} changed(); paint(); };
window.wpDel=function(k){ var x=it(k); if(!confirm('Remove "'+(x.circ?x.circ.k:x.n)+'" from '+cur().name+'?')) return; cur().items.splice(k,1); changed(); paint(); };
window.wpAdd=function(kind){ var D=cur(), n;
  if(kind==='circ') D.items.push({id:nid('c'),n:'AMRAP 10',sets:0,reps:0,w:0,dur:10,min:6,tier:'acc',circ:{k:'AMRAP',mv:[{id:nid('m'),n:'Push-ups',r:10,u:'',w:0}]}});
  else { n=prompt(kind==='lift'?'Exercise name (e.g. Incline DB press)':'What is it (e.g. Incline treadmill walk)'); if(n==null||!String(n).trim()) return; n=String(n).trim();
    D.items.push(kind==='lift'?{id:nid('e'),n:n,sets:3,reps:10,w:0,dur:8,min:5,tier:'core'}:{id:nid('e'),n:n,sets:0,reps:0,w:0,dur:10,min:5,tier:'cardio'}); }
  changed(); paint(); setTimeout(function(){ var f=document.querySelector('#wpSheet .wp-in'); if(f) f.scrollTop=f.scrollHeight; },30); };
window.wpCk=function(k,v){ var x=it(k); x.circ.k=v; x.n=v+' '+x.dur; changed(x.id); paint(); };
window.wpM=function(k,j,f,v){ var x=it(k); x.circ.mv[j][f]=String(v).trim()||x.circ.mv[j][f]; changed(x.id); paint(); };
window.wpMN=function(k,j,f,d){ var x=it(k), m=x.circ.mv[j]; m[f]=Math.max(0,(+m[f]||0)+d); changed(x.id); paint(); };
window.wpMDel=function(k,j){ var x=it(k); if(x.circ.mv.length<2) return toast('Remove the whole block with 🗑 above'); x.circ.mv.splice(j,1); changed(x.id); paint(); };
window.wpMAdd=function(k){ var n=prompt('Movement (e.g. Burpees)'); if(n==null||!String(n).trim()) return; it(k).circ.mv.push({id:nid('m'),n:String(n).trim(),r:10,u:'',w:0}); changed(it(k).id); paint(); };
window.wpReset=function(){ if(!confirm('Reset the plan to the original 4 days? Saved workouts stay.')) return; var P=wkPlanGet(), D=wkDefaultPlan(); P.days=D.days; P.rest=D.rest; ED=0; changed(); paint(); };
})();
