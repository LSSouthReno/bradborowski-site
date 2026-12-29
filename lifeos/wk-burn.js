/* ---------- Live calorie burn on Today's workout (Dec 28 2026).
   "Burned so far" next to the clock, updated every second from what is actually done: logged sets (weight x reps, big-muscle moves
   count more), AMRAP / EMOM time and rounds, cardio items (a treadmill mile counts by distance), plus elapsed time and rest at a lower rate.
   "If you finish" adds every remaining planned item, so it follows the 45/60/75/90 length, added blocks and removed items.
   Active calories (above resting), so the Food log can show eaten minus burned. Body weight = newest HealthLog weight.
   Pure page code from the day's wkState (survives reloads); the numbers ride along in the lifts sync (food-tracker worker KV).
   Loaded after wk-tiers.js. ---------- */
(function(){
if(typeof wkBody!=='function'||typeof wlSession!=='function') return;
function bw(){ var w=0; try{ var L=arr('HealthLog').filter(function(r){ return /weight/i.test(String(r.Metric))&&num(r.Value)>80; }).sort(function(a,b){ return String(a.Date).localeCompare(String(b.Date)); }); if(L.length) w=num(L[L.length-1].Value); }catch(e){}
  return w>80?w:wlBW(); }
function kind(x){ var n=String(x.n||'');
  if(x.tier==='prot'||/^wk_tan/.test(x.id)) return {k:'0'};
  if(x.circ) return {k:'c',met:x.circ.k==='EMOM'?6:8};
  var mi=n.match(/(\d+(?:\.\d+)?)\s*mi(?:le|les)?\b/i);
  if(mi&&/run|treadmill|jog|mile/i.test(n)&&!/walk/i.test(n)) return {k:'d',mi:+mi[1],per:0.63};   // running: ~0.63 cal per lb per mile
  if(mi&&/walk/i.test(n)) return {k:'d',mi:+mi[1],per:0.3};
  if(/vo2|4\s*×\s*4/i.test(n)) return {k:'t',met:9};
  if(/rower|row:|erg/i.test(n)&&!/single-arm|seated|db|cable/i.test(n)) return {k:'t',met:/hard/i.test(n)?8:6.5};
  if(/bike|cycle/i.test(n)) return {k:'t',met:/zone 2/i.test(n)?5.5:5};
  if(/incline.*walk/i.test(n)) return {k:'t',met:5};
  if(/treadmill|walk|elliptical|cardio|run\b|jog/i.test(n)) return {k:'t',met:/run|jog/i.test(n)?8:4.3};
  if(/mobility|stretch|yoga|t-spine/i.test(n)) return {k:'t',met:2.3};
  if((x.sa&&x.sa.length)||x.sets>0) return {k:'s',met:3.5};   // lifting block: time between sets at a low rate, each set adds on top
  return {k:'t',met:4};
}
var LEGS=/quad|glute|hamstring|back|lat/i;
function setCal(id,q,B,perMin,circ){ var M=WL_META[id]||{m:[]}, big=(M.m||[]).some(function(g){ return LEGS.test(g); })?1.3:1;
  var load=wlSetLoad(id,q,B)*0.002*big;                 // weight x reps
  return load+(circ?0:(q.r*4/60)*2.5*perMin*big); }   // ~4 s a rep at a working rate above the between-set rate
function burn(){
  var P=wkPlan(), s=P.s, items=P.items, B=bw(), perMin=3.5*(B/2.2046)/200, now=P.now;   // cal per MET-minute above rest
  var rate=function(met){ return Math.max(0,met-1)*perMin; };
  // AMRAP calories follow the rounds actually logged (Dec 29 2026, Brad): each round is ~one round's work at a hard rate, the rest of the clock at an easy one
  var roundMin=function(x){ return Math.max(2.5,(x.mv.reduce(function(a,m){ return a+(+m.r||0); },0)*4)/60+0.5); };
  var circCal=function(x,t){ var K=kind(x); if(x.circ.k==='EMOM') return rate(K.met)*t; var n=+(s.rounds||{})[x.id]||0, work=Math.min(t,n*roundMin(x)); return rate(K.met)*work+rate(3.5)*Math.max(0,t-work); };
  var out={done:0,proj:0,aer:0,bw:B}; if(!items.length) return out;
  var S=WB_SESSION(), cm={}; items.forEach(function(x){ if(x.circ) x.mv.forEach(function(m){ cm[m.id]=1; }); });
  Object.keys(S.sets).forEach(function(id){ S.sets[id].forEach(function(q){ out.done+=setCal(id,q,B,perMin,cm[id]); }); });
  var E=s.start?Math.max(0,((s.stop||now)-s.start)/60000):0, used=0, prev=s.start;
  var ck=items.filter(function(x){ return s.checks[x.id]; }).sort(function(a,b){ return s.checks[a.id]-s.checks[b.id]; });
  var spentOn=function(x,end){ var K=kind(x); if(K.k==='0') return 0;
    if(x.circ&&s.cgo[x.id]){ var g=s.cgo[x.id]; return Math.max(0,Math.min(end,g.t+g.cap*60000)-g.t)/60000; }
    return Math.min(Math.max(0,(end-prev)/60000),x.dur*1.5); };
  ck.forEach(function(x){ var K=kind(x), t=spentOn(x,s.checks[x.id]); prev=Math.max(prev||0,s.checks[x.id]);
    if(K.k==='0') return; used+=t;
    if(K.k==='d'){ var c=K.per*B*K.mi; out.done+=c; out.aer+=c; return; }
    if(x.circ){ var nr=+(s.rounds||{})[x.id]||0; if(t<x.dur*0.25){ var t2=Math.min(x.dur,nr*(x.circ.k==='EMOM'?1:roundMin(x))); used+=Math.max(0,t2-t); t=Math.max(t,t2); }   // checked off afterwards: time from the rounds he logged, none if no rounds
      var cc=circCal(x,t); out.done+=cc; out.aer+=cc; return; }
    if(K.k!=='s'&&t<x.dur*0.25) t=x.dur;               // checked off afterwards in one go: credit the planned time
    var c2=rate(K.met)*t; out.done+=c2; if(K.k!=='s') out.aer+=c2; });
  var rem=P.rem.filter(function(x){ return kind(x).k!=='0'; }), cur=rem[0], open=Math.max(0,E-used), curT=0;
  if(cur&&s.start){ var K=kind(cur); curT=cur.circ&&s.cgo[cur.id]?spentOn(cur,s.stop||now):open;
    if(K.k==='d'){ var c=K.per*B*K.mi*Math.min(1,curT/Math.max(1,cur.dur)); out.done+=c; out.aer+=c; }
    else { var c3=cur.circ?circCal(cur,curT):rate(K.met)*curT; out.done+=c3; if(K.k!=='s') out.aer+=c3; }
    if(cur.circ&&s.cgo[cur.id]&&open>curT) out.done+=rate(3.5)*(open-curT); }   // milling around before the clock started
  var proj=out.done;
  rem.forEach(function(x,i){ var K=kind(x), left=Math.max(0,x.dur-(i===0?curT:0)), full=x.dur;   // finishing everything = the full planned time, not the hard-out trim
    if(K.k==='d'){ proj+=K.per*B*K.mi*(i===0?Math.max(0,1-curT/Math.max(1,x.dur)):1); return; }
    proj+=rate(K.met)*left;
    if(K.k==='s'){ var d=s.sdone[x.id]||0, f=full/Math.max(1,x.dur); (x.sa||[]).slice(d).forEach(function(q){ if(q.r>0) proj+=setCal(x.id,q,B,perMin,false)*Math.min(1,f+0.15); }); }
    if(x.circ){ var mins=left, rpm=1/Math.max(2.5,(x.mv.reduce(function(a,m){ return a+(+m.r||0); },0)*4)/60+0.5);   // rounds still to come at about one per this many minutes
      if(x.circ.k==='EMOM') rpm=1/Math.max(1,x.mv.length);
      x.mv.forEach(function(m){ if(m.r>0) proj+=setCal(m.id,{w:+m.w||0,r:+m.r},B,perMin,true)*mins*rpm; }); } });
  out.done=Math.round(out.done); out.proj=Math.max(out.done,Math.round(proj)); out.aer=Math.round(out.aer); return out;
}
var WB_SESSION=wlSession;
window.wkBurn=burn;
/* strain ring: lifting load as before, plus cardio and circuit work, so the ring and the calories tell one story */
window.wlSession=function(){ var S=WB_SESSION(); try{ var b=burn(); S.kcal=b.done; S.kproj=b.proj;
  if(b.aer>0){ var vol=S.load||0; S.strain=Math.round(21*(1-Math.exp(-(vol/30000+b.aer/1200)))*10)/10; } }catch(e){} return S; };
/* push the day even when only cardio was done (no sets yet), so every device sees the burn */
window.wlPush=function(){
  var S=wlSession(), j=JSON.stringify(S); if(j===WL_LAST) return;
  var mk='lifeos_wl_mine_'+ymd(), mine={}; try{ mine=JSON.parse(localStorage.getItem(mk)||'{}'); }catch(e){}
  var clear=Object.keys(mine).filter(function(id){ return !S.sets[id]; });
  if(!Object.keys(S.sets).length&&!clear.length&&!(S.kcal>0)) { WL_LAST=j; return; }
  Object.keys(S.sets).forEach(function(id){ mine[id]=1; }); clear.forEach(function(id){ delete mine[id]; });
  foodCall({action:'liftsave',date:ymd(),session:S,clear:clear}).then(function(r){ try{ localStorage.setItem(mk,JSON.stringify(mine)); }catch(e){} return r; }).then(function(r){ WL_LAST=j; WL_CLOUD=r.lifts||WL_CLOUD; try{ localStorage.setItem('lifeos_wl_cloud',JSON.stringify(WL_CLOUD)); }catch(e){} })
    .catch(function(){ WL_LAST=''; setTimeout(wlQueue,30000); });
};
function today(){ var b={done:0,proj:0}; try{ b=burn(); }catch(e){ console.error('wkBurn',e); } var s=wkState(), T=(WL_CLOUD||{})[ymd()]||{};
  if(!s.start&&T.kcal>b.done) return {done:+T.kcal,proj:Math.max(+T.kproj||0,+T.kcal),cloud:1,started:1};   // logged on another device
  b.started=!!s.start; return b; }
window.wkBurnToday=today;
function chip(){ var b=today();
  return '<span class="wb-box" aria-label="Calories burned"><span class="wb-n mono">~'+b.done.toLocaleString()+'</span><span class="wb-u">cal<br>burned</span>'
    +'<span class="wb-p">'+(b.started?'→ ':'plan ')+'<b class="mono">'+b.proj.toLocaleString()+'</b>'+(b.started?' if you finish':' total')+'</span></span>'; }
var CLOCK='<span class="mono" style="font-size:30px;font-weight:700">';
var prevBody=wkBody;
window.wkBody=function(){ var h=prevBody(); if(wkDay()===undefined) return h;
  var a=h.indexOf(CLOCK); if(a<0) return h; var z=h.indexOf('</span>',a); if(z<0) return h; z+=7;
  return h.slice(0,z)+chip()+h.slice(z); };
/* strength header: calories beside the strain ring */
if(typeof wlSummary==='function'){ var prevSum=wlSummary;
  window.wlSummary=function(){ var h=prevSum(), b=today(); if(!(b.done>0)&&!b.started) return h;
    return h.replace('<div class="ws-stats">','<div class="ws-stats"><div><div class="ws-big2" style="color:#FF7A45">'+b.done.toLocaleString()+'</div><div class="ws-k">CAL BURNED</div></div>'); }; }
/* Food log: eaten minus burned */
function netLine(){ var d=FD&&FD.data; if(!d||!d.totals||(FD.date&&FD.date!==ymd())||(d.date&&d.date!==ymd())) return ''; var b=today(); if(!(b.done>0)) return '';   // today only
  var t=d.totals, g=d.goals||{}, net=Math.round(t.cal-b.done), left=g.cal?Math.round(g.cal-net):null;
  return '<b>Net '+net.toLocaleString()+' cal</b> = '+Number(t.cal).toLocaleString()+' eaten − '+b.done.toLocaleString()+' burned in your workout'+(left!=null?' · '+left.toLocaleString()+' left with the workout counted':''); }
if(typeof foodBody==='function'){ var prevFood=foodBody;
  window.foodBody=function(){ var h=prevFood(), n=netLine(); return h+'<div id="wbNet" class="foot" style="margin:8px 0 0;'+(n?'':'display:none')+'">'+n+'</div>'; }; }
var lastPush=0, prevRefresh=wkRefresh;
window.wkRefresh=function(force){ prevRefresh(force);
  var e=document.getElementById('wbNet'); if(e){ var n=netLine(); if(e.innerHTML!==n){ e.innerHTML=n; e.style.display=n?'':'none'; } }
  var s=null; try{ s=JSON.parse(localStorage.getItem(WK_LS)||'null'); }catch(x){}
  if(s&&s.start&&!s.stop&&s.date===ymd()&&Date.now()-lastPush>60000){ lastPush=Date.now(); wlQueue(); } };   // a fresh burn number goes up once a minute
var css=document.createElement('style'); css.textContent=
 '.wb-box{display:inline-grid;grid-template-columns:auto auto;align-items:center;column-gap:5px;line-height:1;padding:3px 10px 3px 8px;border-left:2px solid #FF7A45;margin-left:2px}'
+'.wb-n{font-size:26px;font-weight:800;color:#FF7A45}.wb-u{font-size:10px;letter-spacing:.08em;text-transform:uppercase;color:#8f99a3;font-weight:700;line-height:1.15}'
+'.wb-p{grid-column:1/3;font-size:12px;color:#8f99a3;margin-top:3px;white-space:nowrap}.wb-p b{color:#f2f4f6}';
document.head.appendChild(css);
})();
