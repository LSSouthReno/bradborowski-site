/* ---------- Today's workout: 45 / 60 / 75 / 90 minute sessions + Workout mode (Dec 28 2026).
   Each day's Bergeron program is the 45 minute base; every longer tier adds three preloaded items (an accessory superset + a finisher)
   after the AMRAP / EMOM. "+ Add next block" takes the next item from the next tier, one tap, undoable. Workout mode = one full-screen
   step at a time (supersets alternate A, B with rest between); big Done logs the set through wlSetDone, so 1RM, strain and history follow.
   Loaded after wk-move.js; pure page code, state in the day's wkState (s.xn = extra items in, s.gs = skipped sets). ---------- */
(function(){
if(typeof wkBaseItems!=='function') return;
var TIERS=[45,60,75,90];
// [id, name, minutes, min minutes, sets, tier, superset group, muscles, flags]
var X=[
 [ ['xa1','Bulgarian split squats 3 × 8',6,4,3,60,'A','Quads Glutes',{inc:5,pair:1,rest:60}], ['xa2','Lat pulldown 3 × 10',5,3,3,60,'A','Lats Biceps',{inc:5,rest:60}], ['xa3','DB shoulder press 3 × 10',4,3,3,60,'','Shoulders Triceps',{inc:5,pair:1,rest:60}],
   ['xa4','Hip thrusts 3 × 10',6,4,3,75,'B','Glutes Hamstrings',{inc:10,rest:60}], ['xa5','Hanging knee raises 3 × 12',5,3,3,75,'B','Core',{bw:.3,rest:45}], ['xa6','Cable face pulls 3 × 15',4,3,3,75,'','Upper-back Shoulders',{inc:5,rest:45}],
   ['xa7','Leg extension 3 × 12',5,3,3,90,'C','Quads',{inc:5,rest:45}], ['xa8','Hamstring curls 3 × 12',5,3,3,90,'C','Hamstrings',{inc:5,rest:45}], ['xa9','Incline treadmill walk',5,3,0,90,'','',null] ],
 [ ['xb1','Incline DB press 3 × 10',6,4,3,60,'A','Chest Shoulders Triceps',{inc:5,pair:1,rest:60}], ['xb2','Single-arm DB rows 3 × 10',5,3,3,60,'A','Lats Upper-back Biceps',{inc:5,rest:60}], ['xb3','DB lateral raises 3 × 12',4,3,3,60,'','Shoulders',{inc:5,pair:1,rest:45}],
   ['xb4','Goblet squat 3 × 10',6,4,3,75,'B','Quads Glutes Core',{inc:5,rest:60}], ['xb5','Assisted pull-ups 3 × 8',5,3,3,75,'B','Lats Biceps Upper-back',{assist:1,rest:60}], ['xb6','Tricep pushdowns 3 × 12',4,3,3,75,'','Triceps',{inc:5,rest:45}],
   ['xb7','DB curls 3 × 12',5,3,3,90,'C','Biceps',{inc:5,pair:1,rest:45}], ['xb8','DB skull crushers 3 × 12',5,3,3,90,'C','Triceps',{inc:5,pair:1,rest:45}], ['xb9','Rower, easy',5,3,0,90,'','',null] ],
 [ ['xc1','DB walking lunges 3 × 10',6,4,3,60,'A','Quads Glutes Hamstrings',{inc:5,pair:1,rest:60}], ['xc2','Machine chest press 3 × 10',5,3,3,60,'A','Chest Triceps',{inc:5,rest:60}], ['xc3','Cable face pulls 3 × 15',4,3,3,60,'','Upper-back Shoulders',{inc:5,rest:45}],
   ['xc4','Leg press 3 × 12',6,4,3,75,'B','Quads Glutes',{inc:10,rest:60}], ['xc5','Lat pulldown 3 × 10',5,3,3,75,'B','Lats Biceps',{inc:5,rest:60}], ['xc6','Dead bugs 3 × 10',4,3,3,75,'','Core',{bw:.2,rest:45}],
   ['xc7','Hamstring curls 3 × 12',5,3,3,90,'C','Hamstrings',{inc:5,rest:45}], ['xc8','DB hammer curls 3 × 12',5,3,3,90,'C','Biceps',{inc:5,pair:1,rest:45}], ['xc9','Bike, easy',5,3,0,90,'','',null] ],
 [ ['xd1','Zone 2 bike',10,6,0,60,'','',null], ['xd2','Dead bugs 3 × 10',5,3,3,60,'','Core',{bw:.2,rest:45}],
   ['xd3','Rower: 5 × 1 min hard, 1 min easy',10,6,0,75,'','',null], ['xd4','Pallof press 3 × 10',5,3,3,75,'','Core',{inc:5,rest:45}],
   ['xd5','Incline treadmill walk',10,6,0,90,'','',null], ['xd6','Hips + T-spine mobility',5,3,0,90,'','',null] ]
];
X.forEach(function(day){ day.forEach(function(e){ if(e[8]){ var M={m:e[7].split(' ').map(function(g){return g.replace('-',' ');})}; for(var k in e[8]) M[k]=e[8][k]; WL_META[e[0]]=M; } }); });
function extras(){ var d=wkDay(); return d===undefined?[]:(X[d]||[]); }
function countFor(t){ return extras().filter(function(e){ return e[5]<=t; }).length; }
function fixedMin(){ return (wkTan()?8:0)+12+15; }   // tanning, shower, get ready: never part of the session length
function baseMin(){ var s=0; origBase().forEach(function(x){ if(!/^(wk_tan|wk_shower|wk_ready|wk_add)/.test(x.id)) s+=x.dur; }); return s; }
function autoTier(){ var ho=wkHardOut(), t0=Date.now(); var room=(ho.ts-t0)/60000-3-fixedMin(), b=baseMin(), pick=45;
  if(room<0) return 45; TIERS.forEach(function(t){ var add=extras().filter(function(e){return e[5]<=t;}).reduce(function(a,e){return a+e[2];},0); if(b+add<=room) pick=t; }); return pick; }
function xn(s){ if(s.xn==null){ var n=countFor(autoTier()); if(s.start){ s.xn=n; try{ localStorage.setItem(WK_LS,JSON.stringify(s)); }catch(e){} } return n; } return Math.max(0,Math.min(s.xn,extras().length)); }
function tierOf(n){ var t=45; TIERS.forEach(function(T){ if(countFor(T)<=n) t=T; }); return t; }
var origBase=wkBaseItems;
window.wkBaseItems=function(){
  var out=origBase().filter(function(x){ return !/^wk_add/.test(x.id); });   // the generic "Bonus: extra 5 min" is replaced by real blocks
  if(wkDay()===undefined) return out;
  var s=wkState(), n=xn(s), add=extras().slice(0,n).map(function(e){ return {id:e[0],n:e[1],dur:e[2],min:e[3],tier:'acc',sets:e[4],ss:!!e[6],sg:e[6],xt:e[5]}; });
  if(wlZone().z==='red') add=add.filter(function(x){ return x.xt<=60; });
  var at=-1; out.forEach(function(x,i){ if(x.circ) at=i; }); if(at<0) at=out.length-1-(wkTan()?3:2);
  Array.prototype.splice.apply(out,[at+1,0].concat(add));
  return out;
};
window.wtTier=function(t){ var s=wkState(); s.xn=countFor(t); s.xh=[]; wkSave(s); wkRefresh(true); toast(t+' minute session'); };
function short(e){ return e[1].replace(/\s+\d+\s*×.*$/,''); }
function block(n){ var E=extras(), e=E[n]; if(!e) return []; var g=[e]; if(e[6]) for(var i=n+1;i<E.length&&E[i][6]===e[6]&&E[i][5]===e[5];i++) g.push(E[i]); return g; }   // a superset pair goes in together
window.wkAdd=window.wtNext=function(){ var s=wkState(), n=xn(s), g=block(n); if(!g.length) return toast('That is the full 90'); s.xn=n+g.length; s.xh=(s.xh||[]).concat([g.length]); wkSave(s); wkRefresh(true); toast(g.map(short).join(' + ')+' added · +'+g.reduce(function(a,e){return a+e[2];},0)+' min'); };
window.wtUndo=function(){ var s=wkState(), n=xn(s); if(!n) return; var k=(s.xh&&s.xh.length)?s.xh.pop():1; k=Math.min(k,n); var g=extras().slice(n-k,n); s.xn=n-k; g.forEach(function(e){ delete s.checks[e[0]]; delete s.sdone[e[0]]; }); wkSave(s); wkRefresh(true); toast('Removed '+g.map(short).join(' + ')); };
function tierBar(){
  var s=wkState(), n=xn(s), cur=tierOf(n), b=baseMin(), E=extras(), auto=s.xn==null;
  var tot=b+E.slice(0,n).reduce(function(a,e){return a+e[2];},0);
  var chip=function(t){ var on=t===cur&&countFor(t)===n; return '<button type="button" class="ebtn'+(on?' pri':'')+'" style="min-height:44px;flex:1;font-size:16px;font-weight:700" onclick="wtTier('+t+')">'+t+'</button>'; };
  var h='<div style="border:1px solid var(--card-border-2,rgba(127,127,127,.35));border-radius:12px;padding:8px 10px;margin:0 0 10px">'
    +'<div style="display:flex;align-items:center;gap:8px;margin:0 0 6px"><b>Session length</b><span style="font-size:12.5px;color:var(--text-muted)">'+Math.round(tot)+' min of training'+(auto?' · picked to fit before '+wkTime(wkHardOut().ts):'')+'</span></div>'
    +'<div style="display:flex;gap:6px">'+TIERS.map(chip).join('')+'</div>';
  var nx=E[n];
  if(nx){ var grp=block(n), gm=grp.reduce(function(a,e){return a+e[2];},0);
    h+='<div style="display:flex;gap:6px;margin:8px 0 0"><button type="button" class="ebtn" style="min-height:48px;flex:1;text-align:left;padding:6px 12px" onclick="wtNext()">+ Add next block · +'+gm+' min<span style="display:block;font-size:13px;font-weight:700">'+esc(grp.map(function(e){return e[1];}).join(' + '))+(grp.length>1?' (superset)':'')+'</span><span style="display:block;font-size:12px;color:var(--text-muted)">from the '+nx[5]+' min plan</span></button>'
      +(n?'<button type="button" class="ebtn" style="min-height:48px" aria-label="Undo last added block" onclick="wtUndo()">↩ Undo</button>':'')+'</div>'; }
  else if(n) h+='<div style="display:flex;gap:6px;margin:8px 0 0;align-items:center"><span class="foot" style="flex:1;margin:0">Full 90 minute session loaded.</span><button type="button" class="ebtn" style="min-height:44px" onclick="wtUndo()">↩ Undo</button></div>';
  return h+'</div>';
}
/* ---------- Workout mode ---------- */
var WG=false;
function steps(){
  var s=wkState(), items=wkItems(), out=[], i=0;
  while(i<items.length){ var x=items[i];
    if(x.circ){ out.push({k:'c',x:x}); i++; continue; }
    if(!x.sa||!x.sa.length){ out.push({k:'t',x:x}); i++; continue; }
    var grp=[x]; if(x.ss){ var j=i+1; while(j<items.length&&items[j].ss&&items[j].sa&&items[j].sa.length&&!items[j].circ&&(items[j].sg||'')===(x.sg||'')&&grp.length<3){ grp.push(items[j]); j++; } }
    var mx=Math.max.apply(null,grp.map(function(g){return g.sa.length;}));
    for(var k=0;k<mx;k++){ var row=grp.filter(function(g){ return k<g.sa.length; }), rest=Math.max.apply(null,row.map(function(g){ return (WL_META[g.id]||{}).rest||0; }));
      row.forEach(function(g,ri){ out.push({k:'s',x:g,set:k,of:g.sa.length,ss:grp.length>1?String.fromCharCode(65+grp.indexOf(g)):'',last:ri===row.length-1,grest:rest}); }); }
    i+=grp.length; }
  return out;
}
function done(st,s){ if(st.k==='s') return !!s.checks[st.x.id]||(s.sdone[st.x.id]||0)>st.set; return !!s.checks[st.x.id]; }
function planned(st){ var q=st.x.sa[st.set]||{r:0,w:0}, w=+q.w||0, rec=false; if(!w&&WL_META[st.x.id]){ var S=null; try{ S=wlSuggest(st.x); }catch(e){} if(S&&S.w>0){ w=S.w; rec=true; } } return {r:+q.r||wlTarget(st.x)||5,w:w,rec:rec}; }
window.wgOpen=function(){ WG=true; wlPrime(); var s=wkState(); if(!s.start){ s.start=Date.now(); s.stop=0; wkSave(s); } paint(); };
window.wgClose=function(){ WG=false; var e=document.getElementById('wgOv'); if(e) e.remove(); document.documentElement.style.overflow=''; wkRefresh(true); };
function cur(){ var s=wkState(), L=steps(), i=0; while(i<L.length&&done(L[i],s)) i++; return {s:s,L:L,i:i,st:L[i]}; }
function setSd(s,x){ if(!s.sd[x.id]) s.sd[x.id]=x.sa.map(function(q){return {r:q.r,w:q.w};}); return s.sd[x.id]; }
function wgApply(f,d){ var c=cur(), st=c.st; if(!st||st.k!=='s') return false; var s=c.s, a=setSd(s,st.x), p=planned(st);
  for(var k=st.set;k<a.length;k++){ if(f==='w'){ var base=(k===st.set?p.w:(+a[k].w||p.w)); a[k].w=Math.max(0,base+d); } else a[k].r=Math.max(1,(k===st.set?p.r:(+a[k].r||p.r))+d); }
  wkSave(s); return true; }
window.wgAdj=function(f,d){ wgCommit(); if(wgApply(f,d)) paint(); };
function wgVal(el){ var v=parseFloat(String(el.value).replace(',','.')); if(!isFinite(v)) return null; return el.dataset.f==='w'?Math.max(0,Math.round(v*10)/10):Math.max(1,Math.round(v)); }
function wgLabel(){ var d=document.getElementById('wgDoneBtn'); if(!d) return; var wi=document.querySelector('#wgOv input[data-f="w"]'), ri=document.querySelector('#wgOv input[data-f="r"]');
  var w=wi?wgVal(wi):null, r=ri?wgVal(ri):null, c=cur(), p=c.st&&c.st.k==='s'?planned(c.st):{r:0,w:0}; if(w===null) w=p.w; if(r===null) r=p.r;
  d.textContent='✓ Done · '+r+(w?' × '+w:''); }
function wgFit(el){ el.style.width=Math.max(2,String(el.value).length+0.3)+'ch'; }
/* typed values: commit without repainting so a tap on Done right after typing still lands */
function wgCommit(){ var c=cur(), st=c.st; if(!st||st.k!=='s') return; var p=planned(st);
  document.querySelectorAll('#wgOv input[data-f]').forEach(function(el){ var v=wgVal(el), f=el.dataset.f, o=f==='w'?p.w:p.r; if(v===null){ el.value=o; wgFit(el); return; } if(v!==o){ wgApply(f,v-o); p=planned(st); } el.value=v; wgFit(el); });
  wgLabel(); }
window.wgIn=function(el){ wgFit(el); wgLabel(); };
window.wgFocus=function(el){ var v0=el.value; try{ el.select(); }catch(e){} requestAnimationFrame(function(){ if(document.activeElement===el&&el.value===v0) try{ el.setSelectionRange(0,el.value.length); }catch(e){} }); };
window.wgKey=function(ev,el){ if(ev.key==='Enter'){ ev.preventDefault(); wgCommit(); el.blur(); } };
window.wgBlur=function(){ wgCommit(); };
window.wgDone=function(){ wgCommit(); var c=cur(), st=c.st; if(!st) return; var s=c.s;
  if(st.k==='s'){ var a=setSd(s,st.x), p=planned(st); a[st.set]={r:p.r,w:p.w}; s.sdone[st.x.id]=st.set; wkSave(s); wlSetDone(st.x.id);
    if(st.ss){ var t=wkState(); t.rest=(st.last&&st.grest&&c.L[c.i+1])?{end:Date.now()+st.grest*1000,total:st.grest,id:st.x.id}:null; wkSave(t); wkRefresh(true); } }   // superset: go straight from A to B, rest after the pair
  else if(st.k==='c') wcDone(st.x.id); else wkCheck(st.x.id,true);
  paint(); };
window.wgSkip=function(){ var c=cur(), st=c.st; if(!st) return; var s=c.s;
  if(st.k==='s'){ var a=setSd(s,st.x); s.gs=s.gs||{}; s.gs[st.x.id+':'+st.set]=a[st.set].r; a[st.set]={r:0,w:a[st.set].w}; s.sdone[st.x.id]=st.set+1; if(st.set+1>=a.length) s.checks[st.x.id]=Date.now(); s.rest=null; }
  else { s.gs=s.gs||{}; s.gs[st.x.id]=1; s.checks[st.x.id]=Date.now(); }
  wkSave(s); paint(); };
window.wgBack=function(){ var c=cur(); if(!c.i) return; var st=c.L[c.i-1], s=c.s, g=s.gs||{};
  if(st.k==='s'){ s.sdone[st.x.id]=st.set; delete s.checks[st.x.id]; var kk=st.x.id+':'+st.set; if(g[kk]!=null&&s.sd[st.x.id]){ s.sd[st.x.id][st.set].r=g[kk]; delete g[kk]; } }
  else { delete s.checks[st.x.id]; delete g[st.x.id]; }
  s.rest=null; wkSave(s); paint(); };
/* extra sets beyond the plan (Dec 29): copies the last set's weight and reps, counts in "X of N", logs like any set; s.xs[id] = how many were added */
window.wgMvW=function(id,k,v){ var n=parseFloat(String(v).replace(',','.')); if(!isFinite(n)||n<0) n=0; n=Math.round(n*10)/10; wcEdit(id,function(mv){ if(mv[k]) mv[k].w=n; }); paint(); };   // circuit movement weight, typed (Dec 29)
function wgFind(id){ return wkItems().filter(function(y){ return y.id===id; })[0]; }
window.wgAddSet=function(id){ wgCommit(); var s=wkState(), x=wgFind(id); if(!x||!x.sa) return; var a=setSd(s,x), l=a[a.length-1]||{r:wlTarget(x)||5,w:0};
  a.push({r:l.r,w:l.w}); s.xs=s.xs||{}; s.xs[id]=(s.xs[id]||0)+1; delete s.checks[id]; if(s.rest&&s.rest.id===id) s.rest=null; wkSave(s); wkHistSave(x,s); paint(); };
window.wgRmSet=function(id){ var s=wkState(), x=wgFind(id); if(!x||!s.xs||!(s.xs[id]>0)) return; var a=setSd(s,x); a.pop(); s.xs[id]--;
  if((s.sdone[id]||0)>a.length) s.sdone[id]=a.length; if(a.length&&(s.sdone[id]||0)>=a.length&&!s.checks[id]) s.checks[id]=Date.now(); wkSave(s); wkHistSave(x,s); paint(); };
function wgSetRow(x,btn){ var s=wkState(), n=(s.xs||{})[x.id]||0, nm=esc(wlCore(x.n));
  return '<div style="display:flex;gap:8px;margin:8px 0 0"><button type="button" style="'+btn+';flex:1" onclick="wgAddSet(\''+x.id+'\')">+ Add set'+(arguments[2]?' · '+nm:'')+'</button>'
    +(n?'<button type="button" style="'+btn+';flex:1" onclick="wgRmSet(\''+x.id+'\')">− Remove set</button>':'')+'</div>'; }
function wgPrevLift(c){ var p=c.L[c.i-1]; if(!p||p.k!=='s'||(c.st&&c.st.x.id===p.x.id)) return null; var s=c.s; return (s.checks[p.x.id]||(s.sdone[p.x.id]||0)>=p.x.sa.length)?p.x:null; }   // the movement just finished: extra sets after its last prescribed one
function big(v,u,f){ return '<input type="text" class="mono" data-f="'+f+'" inputmode="'+(f==='w'?'decimal':'numeric')+'" enterkeyhint="done" autocomplete="off" aria-label="'+(f==='w'?'Weight':'Reps')+'" value="'+v+'" onfocus="wgFocus(this)" oninput="wgIn(this)" onkeydown="wgKey(event,this)" onblur="wgBlur()" onchange="wgBlur()" style="font-size:64px!important;font-weight:800;line-height:1;height:auto!important;min-height:0!important;width:'+Math.max(2,String(v).length+0.3)+'ch;background:transparent!important;border:0!important;border-radius:0!important;box-shadow:none!important;outline:none!important;color:#fff!important;text-align:center;padding:0!important;margin:0;caret-color:#ff7a45;-webkit-appearance:none;appearance:none"><span style="font-size:18px;color:#9aa3ad;margin-left:6px">'+u+'</span>'; }
function adj(f,inc,v,u){ var b='min-width:64px;min-height:64px;font-size:30px;border-radius:16px;border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.06);color:#fff';
  return '<div style="display:flex;align-items:center;justify-content:center;gap:14px;margin:6px 0"><button type="button" style="'+b+'" aria-label="Less '+u+'" onclick="wgAdj(\''+f+'\',-'+inc+')">−</button><div style="min-width:150px;text-align:center">'+big(v,u,f)+'</div><button type="button" style="'+b+'" aria-label="More '+u+'" onclick="wgAdj(\''+f+'\','+inc+')">+</button></div>'; }
function wgRestHtml(s,btn){ var R=s.rest; if(!R) return ''; var left=Math.ceil((R.end-Date.now())/1000), over=left<=0, a=Math.abs(left);
  return '<div style="border-radius:16px;padding:12px 14px;margin:0 0 14px;background:'+(over?'rgba(22,236,6,.14)':'rgba(0,147,231,.16)')+';display:flex;align-items:center;gap:10px"><b>'+(over?'Rest done: go':'Rest')+'</b><span class="mono" style="font-size:34px;font-weight:800">'+(over?'+':'')+Math.floor(a/60)+':'+('0'+(a%60)).slice(-2)+'</span>'
    +'<span style="margin-left:auto;display:flex;gap:6px"><button type="button" style="'+btn+';min-height:44px" onclick="wlRestAdd(30)">+30s</button><button type="button" style="'+btn+';min-height:44px" onclick="wlRestSkip()">'+(over?'Close':'Skip')+'</button></span></div>'; }
function paint(){
  if(!WG) return; var ae=document.activeElement; if(ae&&ae.dataset&&(ae.dataset.f||ae.dataset.mw)&&ae.closest&&ae.closest('#wgOv')){ var rr=document.getElementById('wgRest'); if(rr) rr.innerHTML=wgRestHtml(wkState(),'min-height:52px;padding:0 18px;font-size:16px;border-radius:14px;border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.06);color:#fff'); return; } var e=document.getElementById('wgOv'); if(!e){ e=document.createElement('div'); e.id='wgOv'; e.style.cssText='position:fixed;inset:0;z-index:100000;background:#0b0f13;color:#fff;overflow:auto;-webkit-overflow-scrolling:touch;font-family:inherit'; document.body.appendChild(e); document.documentElement.style.overflow='hidden'; }
  var c=cur(), s=c.s, st=c.st, L=c.L, nd=L.filter(function(x){ return done(x,s); }).length, pct=L.length?Math.round(100*nd/L.length):100;
  var btn='min-height:52px;padding:0 18px;font-size:16px;border-radius:14px;border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.06);color:#fff';
  var h='<div style="max-width:560px;margin:0 auto;padding:max(14px,env(safe-area-inset-top)) 16px 28px">'
    +'<div style="display:flex;align-items:center;gap:10px"><b style="font-size:15px;letter-spacing:.08em">WORKOUT MODE</b><span class="mono" style="color:#9aa3ad;font-size:14px">'+nd+' of '+L.length+'</span><button type="button" style="'+btn+';margin-left:auto;min-height:44px" onclick="wgClose()">✕ Close</button></div>'
    +'<div style="height:8px;border-radius:4px;background:rgba(255,255,255,.12);margin:10px 0 16px"><div style="height:8px;border-radius:4px;width:'+pct+'%;background:#ff7a45"></div></div>';
  h+='<div id="wgRest">'+wgRestHtml(s,btn)+'</div>';
  var pv=wgPrevLift(c);
  if(!st){ h+='<div style="text-align:center;padding:40px 0"><div style="font-size:44px;font-weight:800">All done</div><div style="color:#9aa3ad;margin:8px 0 20px">'+nd+' steps finished.</div><button type="button" class="ebtn pri" style="min-height:56px;width:100%;font-size:18px" onclick="wgClose()">Back to the card</button>'+(pv?wgSetRow(pv,btn,1):'')+'</div>'; }
  else {
    var x=st.x, nm=st.k==='s'?wlCore(x.n):x.n, nx=L.slice(c.i+1).filter(function(y){ return !done(y,s); })[0];
    h+='<div style="color:#9aa3ad;font-size:14px;margin:0 0 4px">'+(st.ss?'Superset · '+st.ss+' · ':'')+(st.k==='s'?'Set '+(st.set+1)+' of '+st.of+(st.set>=st.of-((s.xs||{})[x.id]||0)?' · added':''):st.k==='c'?x.circ.k+' block':Math.round(x.dur)+' min')+'</div>'
      +'<div style="font-size:30px;font-weight:800;line-height:1.15;margin:0 0 14px">'+esc(nm)+'</div>';
    if(st.k==='s'){ var p=planned(st), M=WL_META[x.id]||{};
      h+=adj('w',M.pair?5:5,p.w,'lb'+(M.pair?' each':'')+(M.assist?' help':''))+(p.rec?'<div style="text-align:center;font-size:12.5px;color:#9aa3ad;margin:-2px 0 6px">recommended</div>':'')+adj('r',1,p.r,'reps'); }
    else if(st.k==='c'){ var Lft=wcLeft(x.id,s);
      h+=x.mv.map(function(m,k){ return '<div style="font-size:20px;padding:6px 0;border-bottom:1px solid rgba(255,255,255,.1)">'+(m.n&&!/^rest$/i.test(m.n)?'<span style="display:inline-flex;align-items:center;gap:6px;min-width:150px"><button type="button" style="min-width:40px;min-height:40px;border-radius:10px;border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.06);color:#fff;font-size:18px" aria-label="Fewer reps" onclick="wcRep(\''+x.id+'\','+k+',-1)">−</button><input type="text" class="mono" inputmode="numeric" aria-label="Reps" value="'+(m.r||0)+'" style="width:3ch;text-align:center;font-weight:800;font-size:20px;background:transparent;color:#fff;border:1px solid rgba(255,255,255,.2);border-radius:8px" onfocus="this.select()" onchange="wcRepSet(\''+x.id+'\','+k+',this.value)"><button type="button" style="min-width:40px;min-height:40px;border-radius:10px;border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.06);color:#fff;font-size:18px" aria-label="More reps" onclick="wcRep(\''+x.id+'\','+k+',1)">+</button></span> ':'')+esc(m.n)+(/^rest$/i.test(m.n)?'':'<span style="float:right;display:inline-flex;align-items:center;gap:4px"><input type="text" class="mono" data-mw="'+k+'" inputmode="decimal" enterkeyhint="done" autocomplete="off" aria-label="Weight for '+esc(m.n)+'" value="'+(+m.w||0)+'" onfocus="wgFocus(this)" onkeydown="if(event.key===\'Enter\'){event.preventDefault();this.blur();}" onchange="wgMvW(\''+x.id+'\','+k+',this.value)" style="width:3.2ch;font-size:20px;font-weight:800;text-align:right;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.25);border-radius:8px;color:#fff;padding:4px 6px;min-height:40px;box-sizing:content-box"><span style="font-size:13px;color:#9aa3ad">lb</span></span>')+'</div>'; }).join('')
        +'<div style="display:flex;align-items:center;gap:10px;margin:14px 0;flex-wrap:wrap">'+(Lft===null?'<button type="button" class="ebtn pri" style="min-height:52px;font-size:17px" onclick="wcGo(\''+x.id+'\','+Math.max(1,Math.round(x.dur))+')">▶ Start '+Math.round(x.dur)+' min</button>':'<b class="mono" style="font-size:34px">'+(Lft>0?Math.floor(Lft/60)+':'+('0'+Math.floor(Lft%60)).slice(-2):'Time!')+'</b>')
        +'<span style="margin-left:auto;display:flex;align-items:center;gap:8px"><b class="mono" style="font-size:22px">Round '+(s.rounds[x.id]||0)+'</b><button type="button" style="'+btn+'" onclick="wcRound(\''+x.id+'\',-1)">−</button><button type="button" class="ebtn pri" style="min-height:52px;font-size:17px" onclick="wcRound(\''+x.id+'\',1)">+1 round</button></span></div>'; }
    h+='<button type="button" class="ebtn pri" style="display:block;width:100%;min-height:76px;font-size:26px;font-weight:800;border-radius:18px;margin:14px 0 12px" id="wgDoneBtn" onclick="wgDone()">✓ Done'+(st.k==='s'?' · '+planned(st).r+(planned(st).w?' × '+planned(st).w:''):'')+'</button>'
      +'<div style="display:flex;gap:8px"><button type="button" style="'+btn+';flex:1" onclick="wgBack()"'+(c.i?'':' disabled')+'>← Back</button><button type="button" style="'+btn+';flex:1" onclick="wgSkip()">Skip →</button></div>'
      +(st.k==='s'?wgSetRow(x,btn):'')+(pv?wgSetRow(pv,btn,1):'')
      +(nx?'<div style="margin:18px 0 0;color:#9aa3ad;font-size:14px">Up next: <span style="color:#fff">'+esc(nx.k==='s'?wlCore(nx.x.n)+' · set '+(nx.set+1):nx.x.n)+'</span></div>':''); }
  e.innerHTML=h+'</div>';
}
var origRefresh=wkRefresh;
window.wkRefresh=function(force){ origRefresh(force); if(WG){ if(!document.getElementById('wkBody')) return wgClose(); paint(); } };
var origBody=wkBody;
window.wkBody=function(){
  var h=origBody(); if(wkDay()===undefined) return h;
  h=h.replace(/<div style="margin:0 0 8px"><button class="ebtn" onclick="wkAdd\(\)">[^<]*<\/button><\/div>/,'');
  var top='<div style="margin:0 0 10px"><button type="button" class="ebtn pri" style="min-height:56px;width:100%;font-size:18px;font-weight:800" onclick="wgOpen()">▶ Workout mode</button></div>'+tierBar();
  var at=h.indexOf('<div style="margin:0 0 10px"><button type="button" class="ebtn pri" style="min-height:52px'); if(at<0) at=h.indexOf('<div id="wlRest">'); return at<0?top+h:h.slice(0,at)+top+h.slice(at);
};
})();
