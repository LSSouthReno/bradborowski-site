/* Strength profile for the Health tab workout card (Dec 28 2026, Brad: "keep track of my 1rm and then give recommended weights for
   everything. Model it exactly after the whoop app"). Loaded after index.html's own script and layered on its wl* / wk* functions:
   - 1RM per lift, estimated from every logged set (Epley + Brzycki blend), editable by hand (saved in the food-tracker worker, KV 'onerm')
   - recommended weight on every item from the 1RM, the prescribed reps, last time's result and the recovery color
   - Whoop-style header (strain ring, big numbers, muscle map), 1RM trend per lift, PR flags + celebration, history list.
   Runs entirely on the page + Cloudflare worker; nothing here needs Atlas. */
(function(){
if(typeof wlSuggest!=='function'||typeof wkCard!=='function') return;
var WS_MAN={}, WS_OPEN='', WS_SHOW=false, WS_RM_LOADED=0;
try{ WS_MAN=JSON.parse(localStorage.getItem('lifeos_onerm')||'{}')||{}; }catch(e){}

/* ---- math ---- */
function e1rm(w,r){ if(!(w>0)||!(r>0)) return 0; if(r===1) return w; var ep=w*(1+r/30); if(r>10) return ep; return (ep+w*36/(37-r))/2; }
function pctFor(r){ if(r<=1) return 1; var ep=1/(1+r/30); if(r>10) return ep; return (ep+(37-r)/36)/2; }   // share of 1RM you can lift r times
function meta(id){ return (typeof WL_META!=='undefined'&&WL_META[id])||{}; }
function eff(id,w){ var M=meta(id); if(M.assist) return Math.max(0,wlBW()-(+w||0)); return +w||0; }   // assisted: the load is body weight minus the help
function rnd(id,w,down){ var M=meta(id), st=M.pair?(w<=25?2.5:5):5, f=down?Math.floor:Math.round; return Math.max(0,f(w/st)*st); }
function label(n){ return String(n||'').replace(/\s*\([^)]*\)/g,'').replace(/\s*\d+\s*×\s*\d+(?:\/side)?\s*$/,'').replace(/\s+/g,' ').trim(); }
function keyOf(n){ return wlNk(n); }
function js(v){ return esc(String(v).replace(/\\/g,'\\\\').replace(/'/g,"\\'")); }   // safe inside onclick='...' in a double-quoted attribute

/* ---- profile: every lift's sessions, estimated 1RM, PRs ---- */
var PC=null, PT=0, BUSY=false;
function profile(){
  if(PC&&Date.now()-PT<800) return PC;
  var out=build(); if(!BUSY){ PC=out; PT=Date.now(); } return out;
}
function build(){
  var L=WL_CLOUD||{}, today=ymd(), days={}, P={};
  Object.keys(L).forEach(function(d){ if(d!==today) days[d]={sets:L[d].sets||{},names:L[d].names||{}}; });
  if(BUSY){ if(L[today]) days[today]={sets:L[today].sets||{},names:L[today].names||{}}; }
  else try{ BUSY=true; var S=wlSession(); BUSY=false; if(Object.keys(S.sets).length) days[today]={sets:S.sets,names:S.names}; else if(L[today]) days[today]={sets:L[today].sets||{},names:L[today].names||{}}; }catch(e){ BUSY=false; if(L[today]) days[today]={sets:L[today].sets||{},names:L[today].names||{}}; }
  Object.keys(days).sort().forEach(function(d){ var D=days[d];
    Object.keys(D.sets).forEach(function(id){ var n=D.names[id]||id, k=keyOf(n), M=meta(id), sets=D.sets[id]||[];
      var p=P[k]=P[k]||{key:k,name:label(n),id:id,kind:'w',pair:!!M.pair,assist:!!M.assist,ses:[],best:0,bestReps:0};
      var top=0, tset=null, reps=0;
      sets.forEach(function(q){ var r=+q.r||0, w=+q.w||0; reps=Math.max(reps,r); var e=(w>0||M.assist)?e1rm(eff(id,w),r):0; if(e>top){ top=e; tset=q; } });
      if(!top&&reps) p.kind=p.ses.some(function(x){return x.e;})?p.kind:'r';
      var pr=top>0&&p.best>0&&top>p.best+0.5, rpr=!top&&p.bestReps>0&&reps>p.bestReps;
      p.ses.push({d:d,e:Math.round(top),set:tset,reps:reps,pr:pr||rpr,sets:sets});
      if(top>0){ p.kind='w'; p.best=Math.max(p.best,top); } p.bestReps=Math.max(p.bestReps,reps); p.last=d; p.id=id;
    }); });
  Object.keys(P).forEach(function(k){ var p=P[k], cut=ymd(new Date(Date.now()-90*864e5)), rec=p.ses.filter(function(x){return x.e&&x.d>=cut;});
    p.est=Math.round(rec.length?Math.max.apply(null,rec.map(function(x){return x.e;})):p.best);
    var m=WS_MAN[k]; p.rm=p.est; p.src='est';
    if(m&&m.rm>0){ var lastTs=p.last?new Date(p.last+'T00:00:00').getTime():0; if(m.at>=lastTs||!p.est){ p.rm=Math.round(m.rm); p.src='you'; } }
    if(p.rm>0) p.kind='w'; });
  Object.keys(WS_MAN).forEach(function(k){ if(!P[k]&&WS_MAN[k].rm>0) P[k]={key:k,name:WS_MAN[k].name||k,kind:'w',ses:[],best:0,bestReps:0,est:0,rm:Math.round(WS_MAN[k].rm),src:'you',pair:!!WS_MAN[k].pair,assist:!!WS_MAN[k].assist}; });
  return P;
}
window.wsProfile=profile;
var origSave=wkSave; window.wkSave=function(s){ PC=null; origSave(s); };

/* ---- recommended weights (replaces the plain "last time + 10 lb" suggestion; same {w,why,p} shape every caller expects) ---- */
var origSuggest=wlSuggest;
window.wlSuggest=function(x){
  var o=origSuggest(x), P=profile(), p=P[keyOf(x.n)], M=meta(x.id), tgt=wlTarget(x)||(+x.r)||5, Z=wlZone().z;
  if(!p||p.kind!=='w'||!p.rm){   // bodyweight / reps-only movement: rep suggestion from the best last time
    if(!o) return o;
    var best=Math.max.apply(null,[0].concat(o.p.sets.map(function(q){return +q.r||0;}))), add=Z==='red'?-2:(Z==='yellow'?0:1);
    if(!o.w&&best){ o.reps=Math.max(1,best+add); o.why=(Z==='red'?'Low recovery: ':Z==='yellow'?'Yellow recovery: ':'Best last time '+best+': ')+'aim for '+o.reps+' reps a set.'; }
    return o;
  }
  var cap=p.rm*pctFor(tgt), work=p.rm*pctFor(tgt+1), w, why;   // leave about one rep in the tank
  if(M.assist){
    var target=work*(Z==='red'?0.9:1), aw=rnd(x.id,Math.max(0,wlBW()-target));
    if(o&&o.w!=null&&o.p&&!o.p.fake){ aw=p.src==='you'?Math.max(o.w,rnd(x.id,Math.max(0,wlBW()-cap))):o.w; why=o.why; } else why='From your 1RM: '+aw+' lb of help for '+tgt+' reps.';
    return {w:aw,why:why+' · 1RM '+p.rm+' (body weight less help)',p:o?o.p:fake(x,aw),rm:p.rm,pct:Math.round(100*target/p.rm)};
  }
  if(o&&o.w>0){ w=o.w; why=o.why; if(p.src==='you'&&w>cap*1.05){ /* logged sets beat the formula (275×5 every rep → 285 next); the cap only reins in a lower hand-set 1RM */ w=Math.max(rnd(x.id,cap*1.05,true),Math.max.apply(null,[0].concat(o.p.sets.map(function(q){return +q.w||0;})))); why='Capped near your '+tgt+'-rep max from your 1RM.'; } }
  else { w=work; if(Z==='yellow') w*=0.97; if(Z==='red') w*=0.9; w=rnd(x.id,w); why=(Z==='red'?'Low recovery: 10% lighter. ':Z==='yellow'?'Yellow recovery: a touch lighter. ':'')+Math.round(100*pctFor(tgt+1))+'% of your 1RM for '+tgt+' reps.'; }
  return {w:w,why:why,p:o?o.p:fake(x,w),rm:p.rm,pct:Math.round(100*w/p.rm),per:M.pair?' each':''};
};
function fake(x,w){ var n=x.sets||3, a=[]; for(var i=0;i<n;i++) a.push({r:wlTarget(x)||5,w:w||1}); return {date:'',sets:a,fake:1}; }

/* ---- coach line on an open item: Whoop-style big recommended number ---- */
window.wlCoach=function(x){
  var S=wlSuggest(x), p=profile()[keyOf(x.n)];
  var rmBtn='<button type="button" class="ebtn ws-chip" onclick="wsEdit(\''+js(keyOf(x.n))+'\',\''+js(label(x.n))+'\',\''+x.id+'\')">1RM '+(p&&p.rm?p.rm+' lb'+(p.src==='you'?' (yours)':''):'set it')+' ✎</button>';
  if(!S) return '<div class="ws-coach"><div class="foot" style="margin:0">First time logging this one: set your weights below, then tap Set done.</div><div style="margin-top:6px">'+rmBtn+'</div></div>';
  var last=S.p&&!S.p.fake&&S.p.date?'<div class="ws-last">Last time ('+wlShortDay(S.p.date)+'): '+esc(wlFmt(S.p.sets))+'</div>':'';
  var big=S.w?'<span class="ws-big">'+S.w+'</span><span class="ws-unit">lb'+(S.per||'')+(meta(x.id).assist?' help':'')+'</span>':(S.reps?'<span class="ws-big">'+S.reps+'</span><span class="ws-unit">reps</span>':'<span class="ws-unit">match last time</span>');
  return '<div class="ws-coach"><div class="ws-k">Recommended</div><div style="display:flex;align-items:baseline;gap:8px;flex-wrap:wrap">'+big
    +(S.pct&&!meta(x.id).assist?'<span class="ws-pct">'+S.pct+'% 1RM</span>':'')+'<span style="margin-left:auto">'+rmBtn+'</span></div>'
    +'<div class="ws-why">'+esc(S.why)+'</div>'+last
    +(S.w?'<button type="button" class="ebtn pri" style="min-height:44px;margin-top:6px" onclick="wlUse(\''+x.id+'\','+S.w+')">Use '+S.w+' lb for my sets</button>':'')+'</div>';
};

/* ---- manual 1RM edit (saved online so every device agrees) ---- */
window.wsEdit=function(k,name,id){
  var p=profile()[k], cur=p&&p.rm?p.rm:'', v=prompt((name||'Lift')+' 1RM in lb'+(meta(id).pair?' (per dumbbell)':'')+(meta(id).assist?' (body weight minus help)':'')+'. Leave blank to go back to the estimate from your sets.',cur);
  if(v===null) return; v=parseFloat(v);
  if(v>0) WS_MAN[k]={rm:v,at:Date.now(),name:name,pair:!!meta(id).pair,assist:!!meta(id).assist}; else delete WS_MAN[k];
  PC=null; try{ localStorage.setItem('lifeos_onerm',JSON.stringify(WS_MAN)); }catch(e){}
  foodCall({action:'rmsave',manual:WS_MAN}).then(function(r){ if(r.manual){ WS_MAN=r.manual; PC=null; } }).catch(function(){ toast('1RM saved on this device; it will sync when online.'); });
  wkRefresh(true);
};
var origLoad=wlLoad;
window.wlLoad=function(force){ origLoad(force); if(force||Date.now()-WS_RM_LOADED>5*60000){ WS_RM_LOADED=Date.now();
  foodCall({action:'rm'}).then(function(r){ if(r.manual){ WS_MAN=r.manual; PC=null; try{ localStorage.setItem('lifeos_onerm',JSON.stringify(WS_MAN)); }catch(e){} wkRefresh(true); } }).catch(function(){ WS_RM_LOADED=0; }); } };

/* ---- PR celebration ---- */
function prKey(){ return 'lifeos_pr_seen_'+ymd(); }
function checkPR(){
  var P=profile(), today=ymd(), seen={}; try{ seen=JSON.parse(localStorage.getItem(prKey())||'{}'); }catch(e){}
  Object.keys(P).forEach(function(k){ var p=P[k], s=p.ses[p.ses.length-1]; if(!s||s.d!==today||!s.pr) return; var tag=s.e||('r'+s.reps); if(seen[k]===tag) return; seen[k]=tag;
    celebrate(p.name+(s.e?': new est. 1RM '+s.e+' lb':': new best, '+s.reps+' reps')); });
  try{ localStorage.setItem(prKey(),JSON.stringify(seen)); }catch(e){}
}
function celebrate(msg){
  try{ if(navigator.vibrate) navigator.vibrate([80,60,80,60,160]); }catch(e){}
  var o=document.createElement('div'); o.className='ws-pr-pop'; o.innerHTML='<div class="ws-pr-card"><div class="ws-pr-t">🏆 NEW PR</div><div class="ws-pr-m">'+esc(msg)+'</div></div>';
  var cols=['#16EC06','#FFDE00','#0093E7','#ffffff','#FF0026'];
  for(var i=0;i<60;i++){ var c=document.createElement('i'); c.style.left=(Math.random()*100)+'%'; c.style.background=cols[i%cols.length]; c.style.animationDelay=(Math.random()*0.6)+'s'; c.style.animationDuration=(1.6+Math.random()*1.4)+'s'; o.appendChild(c); }
  o.onclick=function(){ o.remove(); }; document.body.appendChild(o); setTimeout(function(){ if(o.parentNode) o.remove(); },4200);
}
window.wsCelebrate=celebrate;
var origDone=wlSetDone;
window.wlSetDone=function(id){ origDone(id); try{ checkPR(); }catch(e){} };

/* ---- Whoop-style header: strain ring, big numbers, muscle map ---- */
function ring(v){ var r=42, c=2*Math.PI*r, f=Math.max(0,Math.min(1,v/21));
  return '<svg viewBox="0 0 100 100" class="ws-ring"><circle cx="50" cy="50" r="'+r+'" fill="none" stroke="#1f2a33" stroke-width="9"/>'
    +'<circle cx="50" cy="50" r="'+r+'" fill="none" stroke="#0093E7" stroke-width="9" stroke-linecap="round" stroke-dasharray="'+(c*f).toFixed(1)+' '+c.toFixed(1)+'" transform="rotate(-90 50 50)"/>'
    +'<text x="50" y="52" text-anchor="middle" class="ws-ring-n">'+v.toFixed(1)+'</text><text x="50" y="68" text-anchor="middle" class="ws-ring-l">STRAIN</text></svg>'; }
function muscleMap(m){
  var mx=Math.max.apply(null,[1].concat(Object.keys(m).map(function(k){return m[k];})));
  var f=function(g){ var v=(m[g]||0)/mx; return v>0?'rgba(0,147,231,'+(0.25+0.75*v).toFixed(2)+')':'#2a3138'; };
  var E=function(g,cx,cy,rx,ry){ return '<ellipse cx="'+cx+'" cy="'+cy+'" rx="'+rx+'" ry="'+ry+'" fill="'+f(g)+'"><title>'+g+'</title></ellipse>'; };
  var R=function(g,x,y,w,h){ return '<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="5" fill="'+f(g)+'"><title>'+g+'</title></rect>'; };
  var base=function(cx){ return '<circle cx="'+cx+'" cy="14" r="9" fill="#2a3138"/><rect x="'+(cx-4)+'" y="22" width="8" height="6" fill="#2a3138"/>'
    +'<ellipse cx="'+(cx-27)+'" cy="88" rx="4" ry="10" fill="#2a3138"/><ellipse cx="'+(cx+27)+'" cy="88" rx="4" ry="10" fill="#2a3138"/>'; };
  return '<svg viewBox="0 0 200 190" class="ws-map">'
    +base(50)+E('Shoulders',33,36,9,7)+E('Shoulders',67,36,9,7)+R('Chest',38,32,24,20)+E('Biceps',26,58,5,12)+E('Biceps',74,58,5,12)
    +R('Core',41,54,18,32)+E('Quads',43,114,7,22)+E('Quads',57,114,7,22)+E('Calves',43,160,5,15)+E('Calves',57,160,5,15)
    +base(150)+R('Upper back',137,30,26,18)+'<path d="M137 48 L163 48 L158 80 L142 80 Z" fill="'+f('Lats')+'"><title>Lats</title></path>'
    +E('Triceps',126,58,5,12)+E('Triceps',174,58,5,12)+R('Lower back',142,80,16,12)+E('Glutes',143,99,8,9)+E('Glutes',157,99,8,9)
    +E('Hamstrings',143,126,7,17)+E('Hamstrings',157,126,7,17)+E('Calves',143,162,5,14)+E('Calves',157,162,5,14)
    +'<text x="50" y="188" text-anchor="middle" class="ws-ring-l">FRONT</text><text x="150" y="188" text-anchor="middle" class="ws-ring-l">BACK</text></svg>';
}
function spark(pts){ pts=pts.filter(function(x){return x.e;}); if(pts.length<2) return '';
  var lo=Math.min.apply(null,pts.map(function(x){return x.e;})), hi=Math.max.apply(null,pts.map(function(x){return x.e;})), W=110, H=30, span=Math.max(1,hi-lo);
  var xy=pts.map(function(x,i){ return [(i*(W-6)/(pts.length-1)+3).toFixed(1),(H-4-(x.e-lo)*(H-8)/span).toFixed(1)]; });
  return '<svg viewBox="0 0 '+W+' '+H+'" class="ws-spark"><polyline fill="none" stroke="#0093E7" stroke-width="2" points="'+xy.map(function(p){return p.join(',');}).join(' ')+'"/>'
    +pts.map(function(x,i){ return x.pr?'<circle cx="'+xy[i][0]+'" cy="'+xy[i][1]+'" r="3" fill="#FFDE00"/>':''; }).join('')+'</svg>'; }
function progressHtml(){
  var P=profile(), ks=Object.keys(P).sort(function(a,b){ return String(P[b].last||'').localeCompare(String(P[a].last||''))||(P[b].rm||0)-(P[a].rm||0); });
  if(!ks.length) return '<div class="ws-sec"><div class="ws-k">Strength progress</div><div class="foot" style="margin:4px 0 0">Log a set and your 1RM shows up here.</div></div>';
  var wk=ymd(new Date(Date.now()-7*864e5)), m30=ymd(new Date(Date.now()-30*864e5));
  var rows=ks.map(function(k){ var p=P[k], recentPR=p.ses.some(function(s){return s.pr&&s.d>=wk;}), open=WS_OPEN===k;
    var old=p.ses.filter(function(s){return s.e&&s.d<m30;}).pop(), d30=old&&p.rm?p.rm-old.e:null;
    var big=p.kind==='w'&&p.rm?'<span class="ws-big2">'+p.rm+'</span><span class="ws-unit">lb'+(p.pair?' each':'')+'</span>':'<span class="ws-big2">'+p.bestReps+'</span><span class="ws-unit">reps best</span>';
    var hist=open?'<div class="ws-hist">'+p.ses.slice().reverse().map(function(s){ return '<div class="ws-hrow"><span>'+wlShortDay(s.d)+'</span><span>'+esc(wlFmt(s.sets))+'</span><span class="mono">'+(s.e?'1RM '+s.e:'')+(s.pr?' 🏆':'')+'</span></div>'; }).join('')+'</div>':'';
    return '<div class="ws-lift"><div class="ws-lrow" onclick="wsOpen(\''+js(k)+'\')"><div style="min-width:0;flex:1"><div class="ws-lname">'+esc(p.name)+(recentPR?' <span class="ws-prb">PR</span>':'')+'</div>'
      +'<div class="ws-lsub">'+(p.kind==='w'?(p.src==='you'?'your 1RM':'est. 1RM')+(p.assist?' (body weight less help)':'')+(d30!=null?' · '+(d30>=0?'+':'')+d30+' in 30 days':''):'bodyweight')+' · '+p.ses.length+' session'+(p.ses.length===1?'':'s')+'</div></div>'
      +spark(p.ses)+'<div style="text-align:right;white-space:nowrap">'+big+'</div></div>'
      +(open?'<div style="display:flex;gap:8px;margin:6px 0"><button type="button" class="ebtn ws-chip" onclick="event.stopPropagation();wsEdit(\''+js(k)+'\',\''+js(p.name)+'\',\''+(p.id||'')+'\')">Edit 1RM ✎</button></div>':'')+hist+'</div>'; }).join('');
  return '<div class="ws-sec"><div class="ws-k">Strength progress · 1RM</div>'+rows+'<div class="foot" style="margin:6px 0 0">1RM is estimated from your best set (Epley and Brzycki averaged) over the last 90 days, or the number you set. Tap a lift for its history; 🏆 marks a PR.</div></div>';
}
window.wsOpen=function(k){ WS_OPEN=WS_OPEN===k?'':k; wkRefresh(true); };
window.wsToggle=function(){ WS_SHOW=!WS_SHOW; wkRefresh(true); };
var origSummary=wlSummary;
window.wlSummary=function(){
  var S=wlSession(), n=0; Object.keys(S.sets).forEach(function(k){ n+=S.sets[k].length; });
  var T=(WL_CLOUD||{})[ymd()]; if(!n&&T&&T.sets){ Object.keys(T.sets).forEach(function(k){ n+=(T.sets[k]||[]).length; }); S={sets:T.sets,muscles:T.muscles||{},load:+T.load||0,strain:+T.strain||0}; }   // logged on another device today: show that session
  var mus=S.muscles; if(!Object.keys(mus).length){ var L=WL_CLOUD||{}, cut=ymd(new Date(Date.now()-6*864e5)); mus={}; Object.keys(L).forEach(function(d){ if(d>=cut){ var m=L[d].muscles||{}; Object.keys(m).forEach(function(g){ mus[g]=(mus[g]||0)+m[g]; }); } }); }
  var Z=wlZone(); if(!Z.z&&T&&T.rec) Z={z:T.rec,pct:null}; var zc={green:'#16EC06',yellow:'#FFDE00',red:'#FF0026'}[Z.z]||'#8a929e';
  var head='<div class="ws-head"><div class="ws-hl">'+ring(S.strain)+'<div class="ws-stats">'
    +'<div><div class="ws-big2">'+S.load.toLocaleString()+'</div><div class="ws-k">LB MOVED</div></div>'
    +'<div><div class="ws-big2">'+n+'</div><div class="ws-k">SETS</div></div>'
    +'<div><div class="ws-big2" style="color:'+zc+'">'+(Z.pct!=null?Math.round(Z.pct)+'%':(Z.z?Z.z.toUpperCase():'—'))+'</div><div class="ws-k">RECOVERY</div></div></div></div>'
    +'<div class="ws-mm"><div class="ws-k" style="text-align:center">'+(Object.keys(S.muscles).length?'MUSCLES TODAY':'MUSCLES · LAST 7 DAYS')+'</div>'+muscleMap(mus)+'</div></div>';
  return head+progressHtml()+origSummary();
};

/* ---- the card itself: dark Whoop panel ---- */
var origCard=wkCard;
window.wkCard=function(){ return origCard().replace('<div id="wkBody">','<div id="wkBody" class="whoop">'); };

var css=document.createElement('style'); css.textContent=
 '.whoop{background:#0b0e11;color:#f2f4f6;border-radius:14px;padding:14px;margin:4px -4px 0;font-variant-numeric:tabular-nums}'
+'.whoop .foot{color:#8f99a3}.whoop .kv-row{border-color:#1c232a}.whoop .chip{background:#1c232a;color:#cfd6dc}'
+'.whoop .ebtn{background:#1a2128;color:#f2f4f6;border:1px solid #2a333c;border-radius:22px}.whoop .ebtn.pri{background:#0093E7 !important;border-color:#0093E7 !important;color:#fff !important;font-weight:700}'
+'.whoop details.bud-more{border-color:#1c232a}.whoop .mono{font-variant-numeric:tabular-nums}'
+'.ws-head{display:flex;gap:12px;flex-wrap:wrap;align-items:center;background:#12181d;border-radius:14px;padding:12px;margin:10px 0}'
+'.ws-hl{display:flex;align-items:center;gap:14px;flex:1 1 260px}.ws-ring{width:112px;height:112px;flex:none}'
+'.ws-ring-n{fill:#fff;font-size:22px;font-weight:800}.ws-ring-l{fill:#8f99a3;font-size:8.5px;letter-spacing:.12em;font-weight:700}'
+'.ws-stats{display:grid;grid-template-columns:1fr;gap:6px}.ws-mm{flex:1 1 200px;max-width:300px;margin:0 auto}.ws-map{width:100%;height:auto;display:block}'
+'.ws-k{font-size:11px;letter-spacing:.12em;color:#8f99a3;font-weight:700;text-transform:uppercase}'
+'.ws-big{font-size:40px;font-weight:800;line-height:1;color:#fff}.ws-big2{font-size:26px;font-weight:800;line-height:1.05;color:#fff}.ws-unit{font-size:13px;color:#8f99a3;margin-left:3px;font-weight:600}'
+'.ws-pct{font-size:12px;color:#0093E7;font-weight:700;border:1px solid #0093E7;border-radius:10px;padding:1px 7px}'
+'.ws-coach{background:#12181d;border-radius:12px;padding:10px 12px;margin:0 0 10px}.ws-why{font-size:13px;color:#cfd6dc;margin-top:4px}.ws-last{font-size:12.5px;color:#8f99a3;margin-top:3px}'
+'.ws-chip{min-height:36px;font-size:12.5px;padding:4px 12px}'
+'.ws-sec{background:#12181d;border-radius:14px;padding:12px;margin:10px 0}.ws-lift{border-top:1px solid #1c232a;padding:8px 0}.ws-lift:first-of-type{border-top:0}'
+'.ws-lrow{display:flex;align-items:center;gap:10px;cursor:pointer;min-height:44px}.ws-lname{font-weight:700;font-size:14.5px}.ws-lsub{font-size:12px;color:#8f99a3}'
+'.ws-spark{width:110px;height:30px;flex:none}.ws-prb{background:#FFDE00;color:#000;font-size:10.5px;font-weight:800;border-radius:8px;padding:1px 6px;vertical-align:1px}'
+'.ws-hist{margin:4px 0 0}.ws-hrow{display:grid;grid-template-columns:92px 1fr auto;gap:8px;font-size:12.5px;padding:4px 0;color:#cfd6dc;border-top:1px dashed #1c232a}'
+'.ws-pr-pop{position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.55);overflow:hidden}'
+'.ws-pr-card{background:#0b0e11;border:2px solid #FFDE00;border-radius:18px;padding:22px 28px;text-align:center;color:#fff;animation:wsPop .45s cubic-bezier(.2,1.6,.4,1)}'
+'.ws-pr-t{font-size:30px;font-weight:900;color:#FFDE00;letter-spacing:.06em}.ws-pr-m{font-size:16px;margin-top:6px}'
+'.ws-pr-pop i{position:absolute;top:-12px;width:8px;height:14px;border-radius:2px;animation:wsFall linear forwards}'
+'@keyframes wsFall{to{transform:translateY(110vh) rotate(720deg)}}@keyframes wsPop{from{transform:scale(.4);opacity:0}to{transform:scale(1);opacity:1}}';
document.head.appendChild(css);
})();

/* Circuits (AMRAP/EMOM blocks): each weighted movement inside gets its recommended weight prefilled, like set logging does.
   Only until Brad edits that block's movements himself (s.cm), so his own numbers always win. */
(function(){
if(typeof wcBuild!=='function') return;
var origWc=wcBuild;
window.wcBuild=function(x,s){
  origWc(x,s); if(s.cm[x.id]||!x.mv) return;
  var any=false, mv=x.mv.map(function(m){ var c={}; for(var k in m) c[k]=m[k];
    if(!c.w&&WL_META[c.id]&&!/^rest$/i.test(c.n)){ var S=null, ot=wlTarget; wlTarget=function(y){ return y&&y._r?y._r:ot(y); }; try{ S=wlSuggest({id:c.id,n:c.n,r:c.r,_r:+c.r||0,sets:0}); }catch(e){} wlTarget=ot; if(S&&S.w>0){ c.w=S.w; any=true; } } return c; });
  if(!any) return; s.cm[x.id]=mv; try{ origWc(x,s); } finally{ delete s.cm[x.id]; }
};
})();
(function(){ var c=document.createElement('style'); c.textContent='.whoop .kv-row .k,.whoop .kv-row .k span{color:#eef2f5}.whoop .ebtn{max-width:100%;white-space:normal;box-sizing:border-box}.whoop .ws-coach{box-sizing:border-box;max-width:100%}'; document.head.appendChild(c); })();   /* phone: readable item names, buttons stay inside the card */
