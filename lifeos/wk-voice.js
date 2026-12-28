/* ---------- Talk to the page (Dec 28 2026): the orb no longer opens Atlas. Tap it and speak workout or food updates
   ("did 5 reps at 275 on squat", "swap bench for incline", "remove the last set", "add a one mile run", "60 minute session",
   "I ate two eggs and toast"). Browser speech recognition, parsed right here into the workout functions; food goes to the
   food-tracker worker. Every change gets a toast with Undo. No Atlas needed. ⌘J still opens Atlas. ---------- */
(function(){
if(typeof wkState!=='function') return;
var SR=window.SpeechRecognition||window.webkitSpeechRecognition, REC=null, ON=false, FINAL='', HEARD='', SIL=null, STOPPING=false;
var NUMW={a:1,an:1,one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12,thirteen:13,fourteen:14,fifteen:15,sixteen:16,seventeen:17,eighteen:18,nineteen:19,twenty:20,thirty:30,forty:40,fifty:50,sixty:60,seventy:70,eighty:80,ninety:90,single:1,double:2};
function words2num(t){   // "two seventy five" -> 275, "twenty five" -> 25, "five" -> 5
  t=' '+String(t).toLowerCase().replace(/[,]/g,'').replace(/(\d)\s*(lbs?|pounds?)\b/g,'$1 lb')+' ';
  t=t.replace(/\b(one|two|three|four|five|six|seven|eight|nine) (twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)(?: (one|two|three|four|five|six|seven|eight|nine))?\b/g,function(m,a,b,c){ return ' '+(NUMW[a]*100+NUMW[b]+(c?NUMW[c]:0))+' '; });
  t=t.replace(/\b(twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)[ -](one|two|three|four|five|six|seven|eight|nine)\b/g,function(m,a,b){ return ' '+(NUMW[a]+NUMW[b])+' '; });
  t=t.replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)\b/g,function(m){ return NUMW[m]; });
  t=t.replace(/\b(\d+) hundred(?: and)?(?: (\d+))?\b/g,function(m,a,b){ return String(+a*100+(b?+b:0)); });
  return t.replace(/\s+/g,' ').trim();
}
var SYN=[[/\brdls?\b/g,'romanian deadlift'],[/\bohp\b/g,'overhead press'],[/\bdumbbells?\b/g,'db'],[/\bkettlebells?\b/g,'kb'],[/\bpull ?ups?\b/g,'pull-ups'],[/\bchin ?ups?\b/g,'pull-ups'],[/\bpush ?ups?\b/g,'push-ups'],[/\bsit ?ups?\b/g,'sit-ups'],[/\bstep ?ups?\b/g,'step-ups'],[/\bsquats\b/g,'squat'],[/\bbenching\b/g,'bench'],[/\bdead ?lifts?\b/g,'deadlift'],[/\blat pull ?downs?\b/g,'lat pulldown']];
function norm(t){ t=String(t||'').toLowerCase().replace(/[.!?]+$/,'').replace(/[“”"]/g,''); SYN.forEach(function(p){ t=t.replace(p[0],p[1]); }); return t; }
var STOP={the:1,a:1,an:1,on:1,of:1,for:1,my:1,to:1,and:1,with:1,at:1,set:1,sets:1,rep:1,reps:1,lb:1,lbs:1,pounds:1,x:1,last:1,next:1,this:1,that:1,it:1,do:1,did:1,in:1,instead:1,please:1};
function toks(t){ return norm(t).replace(/[^a-z0-9 -]/g,' ').split(/[\s-]+/).filter(function(w){ return w&&!STOP[w]&&!/^\d+$/.test(w); }).map(function(w){ return w.length>3?w.replace(/s$/,''):w; }); }
function score(name,phrase){ var parts=String(name).split(/[,:+(]/); if(parts.length>1) return Math.max.apply(null,[score1(name,phrase)].concat(parts.map(function(p){ return score1(p,phrase); }))); return score1(name,phrase); }
function score1(name,phrase){ var a=toks(typeof wlCore==='function'?wlCore(name):name), b=toks(phrase), n=0; if(!a.length||!b.length) return 0;
  b.forEach(function(w){ if(a.indexOf(w)>=0) n+=(w==='db'||w==='bb'||w==='kb')?.3:1; else if(a.some(function(x){ return x.length>3&&w.length>3&&(x.indexOf(w)===0||w.indexOf(x)===0); })) n+=.6; });
  return n/(1+.15*Math.abs(a.length-b.length)); }
function items(){ try{ return wkItems(); }catch(e){ return []; } }
function best(phrase,filter){ var L=items().filter(filter||function(){ return true; }), top=null, sc=0; L.forEach(function(x){ var v=score(x.n,phrase); if(v>sc){ sc=v; top=x; } }); return sc>=.6?top:null; }
var LAST='';   // the movement the last voice change was about
function current(){ var s=wkState(), L=items().filter(function(x){ return !x.circ; });
  var o=L.filter(function(x){ return x.id===s.open; })[0]; if(o) return o;
  var l=L.filter(function(x){ return x.id===LAST; })[0]; if(l&&!s.checks[l.id]) return l;
  return L.filter(function(x){ return !s.checks[x.id]&&x.sa&&x.sa.length; })[0]||l||null; }
/* ---- undo: workout = put localStorage back; food = delete what was added ---- */
var KEYS=['lifeos_wk_state','lifeos_wk_hist'];
function snap(){ var o={}; KEYS.forEach(function(k){ o[k]=localStorage.getItem(k); }); return o; }
function restore(o){ KEYS.forEach(function(k){ if(o[k]==null) localStorage.removeItem(k); else localStorage.setItem(k,o[k]); }); if(typeof wlQueue==='function') wlQueue(); wkRefresh(true); }
function undoToast(msg,undo){ var old=document.getElementById('avToast'); if(old) old.remove();
  var t=document.createElement('div'); t.id='avToast'; t.setAttribute('role','status');
  t.style.cssText='position:fixed;left:50%;transform:translateX(-50%);bottom:calc(150px + env(safe-area-inset-bottom));z-index:3001;display:flex;align-items:center;gap:12px;background:#2b343b;color:#fff;padding:10px 10px 10px 14px;border-radius:12px;font:500 14px Montserrat,sans-serif;box-shadow:0 6px 20px rgba(0,0,0,.45);max-width:92vw';
  var sp=document.createElement('span'); sp.textContent=msg; t.appendChild(sp);
  if(undo){ var b=document.createElement('button'); b.type='button'; b.textContent='Undo'; b.style.cssText='all:unset;cursor:pointer;font-weight:700;color:#f0c674;padding:8px 12px;border-radius:9px;background:rgba(255,255,255,.08);min-height:28px';
    b.onclick=function(){ t.remove(); undo(); }; t.appendChild(b); }
  var pn=document.getElementById('avPanel'); if(pn&&!pn.classList.contains('hidden')){ var top=pn.getBoundingClientRect().top; if(top>80) t.style.bottom=(window.innerHeight-top+10)+'px'; }   // sit above the listening panel
  document.body.appendChild(t); setTimeout(function(){ if(t.parentNode) t.remove(); },8000); }
function quiet(fn){ var t=window.toast; window.toast=function(){}; try{ return fn(); } finally{ window.toast=t; } }   // the page's own toasts would stack under ours
function wDo(msg,fn){ var before=snap(); var r=quiet(fn); if(r===false) return false; wkRefresh(true); undoToast(r||msg,function(){ restore(before); toast('Undone'); }); return true; }
/* ---- workout actions ---- */
function sdOf(s,x){ if(!s.sd[x.id]) s.sd[x.id]=(x.sa||[]).map(function(q){ return {r:q.r,w:q.w}; }); return s.sd[x.id]; }
function logSet(x,r,w){ return wDo('',function(){
  var s=wkState(), a=sdOf(s,x), d=s.sdone[x.id]||0;
  if(d>=a.length) a.push({r:r||(a[a.length-1]||{}).r||5,w:w!=null?w:((a[a.length-1]||{}).w||0)});
  else { if(r) a[d].r=r; if(w!=null) a[d].w=w; }
  if(w!=null) for(var k=d+1;k<a.length;k++) a[k].w=w;   // the rest of the sets follow the new weight
  wkSave(s); LAST=x.id; wlSetDone(x.id);
  var q=a[d]; return 'Set '+(d+1)+' of '+a.length+' logged: '+wlCore(x.n)+' '+q.r+(q.w?' × '+q.w+' lb':''); }); }
function editSets(x,f,v){ return wDo('',function(){ var s=wkState(), a=sdOf(s,x), d=s.sdone[x.id]||0; if(!a.length) return false;
  for(var k=d;k<a.length;k++) a[k][f]=v; if(d>=a.length) a[a.length-1][f]=v; wkSave(s); wkHistSave(x,s); LAST=x.id;
  return wlCore(x.n)+': '+(f==='w'?v+' lb':v+' reps')+' for the '+(d?'rest of the ':'')+'sets'; }); }
function setsTo(x,n){ return wDo('',function(){ var s=wkState(), a=sdOf(s,x), l=a[a.length-1]||{r:wlTarget(x)||5,w:0}; while(a.length<n) a.push({r:l.r,w:l.w}); a.length=Math.max(n,s.sdone[x.id]||0); wkSave(s); wkHistSave(x,s); LAST=x.id; return wlCore(x.n)+': '+a.length+' sets'; }); }
function addSet(x){ return wDo('',function(){ var s=wkState(), a=sdOf(s,x), l=a[a.length-1]||{r:wlTarget(x)||5,w:0}; a.push({r:l.r,w:l.w}); if(s.checks[x.id]) delete s.checks[x.id]; wkSave(s); wkHistSave(x,s); LAST=x.id; return 'Added a set to '+wlCore(x.n); }); }
function dropSet(x){ return wDo('',function(){ var s=wkState(), a=sdOf(s,x); if(!a.length) return false; a.pop(); if((s.sdone[x.id]||0)>a.length) s.sdone[x.id]=a.length; if(a.length&&s.sdone[x.id]>=a.length&&!s.checks[x.id]) s.checks[x.id]=Date.now(); wkSave(s); wkHistSave(x,s); LAST=x.id; return 'Removed the last set of '+wlCore(x.n)+' ('+a.length+' left)'; }); }
function unlogSet(x){ return wDo('',function(){ var s=wkState(); if(!(s.sdone[x.id]>0)) return false; s.sdone[x.id]--; delete s.checks[x.id]; wkSave(s); LAST=x.id; return 'Unlogged the last set of '+wlCore(x.n); }); }
function removeItem(x){ return wDo('',function(){ var s=wkState(); s.custom=s.custom.filter(function(c){ return c.id!==x.id; }); s.del[x.circ?x.id+'_blk':x.id]=1; delete s.checks[x.id]; if(s.open===x.id) s.open=''; wkSave(s); return 'Removed '+wlCore(x.n); }); }
function finishItem(x){ return wDo('',function(){ wkCheck(x.id,true); LAST=x.id; return wlCore(x.n)+' done'; }); }
function swapItem(x,to){ var alts=[]; try{ alts=wlAlts(x)||[]; }catch(e){}
  var pick=null, sc=0; alts.concat((window.WK_MOVE_LIB||[]).map(function(L){ return L[0]; })).forEach(function(a){ var v=score(a,to); if(v>sc+.01){ sc=v; pick=a; } });
  var name=sc>=.6?pick:to.replace(/^\w/,function(c){ return c.toUpperCase(); });
  return wDo('',function(){ wlSwap(x.id,name); LAST=x.id; return 'Swapped to '+name; }); }
function circMove(phrase){ var top=null, sc=0; items().filter(function(y){ return y.circ&&y.mv; }).forEach(function(y){ y.mv.forEach(function(mv,k){ var v=score(mv.n,phrase); if(v>sc){ sc=v; top={x:y,k:k,n:mv.n}; } }); }); return sc>=.6?top:null; }
function swapCirc(c,to){ var pick=null, sc=0; (window.WK_MOVE_LIB||[]).forEach(function(L){ var v=score(L[0],to); if(v>sc+.01){ sc=v; pick=L[0]; } });
  var name=sc>=.6?pick:to.replace(/^\w/,function(ch){ return ch.toUpperCase(); }); return wDo('',function(){ wcSwapTo(c.x.id,c.k,name); return 'Swapped '+c.n+' to '+name+' in the '+c.x.circ.k; }); }
function addMove(txt){ txt=txt.trim(); var m;
  if((m=txt.match(/^(\d+(?:\.\d+)?)\s*(?:mile|mi)s?\s*(run|walk|jog|row|bike)?/))){ var mi=+m[1], kind=m[2]||'run';
    return wDo('',function(){ var s=wkState(), id='wkc'+Date.now(); s.custom.push({id:id,n:mi+' mile '+kind,dur:Math.max(5,Math.round(mi*(kind==='walk'?18:10)))});
      wkSave(s); s.order=items().map(function(x){ return x.id; }).filter(function(x){ return x!==id; }); var j=s.order.indexOf('wk_tan'); if(j<0) j=s.order.indexOf('wk_shower'); if(j<0) j=s.order.length; s.order.splice(j,0,id); wkSave(s); return mi+' mile '+kind+' added'; }); }
  if((m=txt.match(/^(\d+)\s*(?:min(?:ute)?s?)\s+(?:of\s+)?(.+)$/))){ var mn=+m[1], nm=m[2];
    return wDo('',function(){ var s=wkState(), id='wkc'+Date.now(); s.custom.push({id:id,n:nm.replace(/^\w/,function(c){return c.toUpperCase();})+' · '+mn+' min',dur:mn}); wkSave(s); return nm+' added, '+mn+' min'; }); }
  var sets=0, reps=0, w=0;
  txt=txt.replace(/\b(\d+)\s*(?:sets?\s*(?:of\s*)?|x\s*|by\s*)(\d+)(?:\s*reps?)?\b/,function(q,a,b){ sets=+a; reps=+b; return ' '; })
         .replace(/\b(?:at|with)\s*(\d+)\s*(?:lb)?\b/,function(q,a){ w=+a; return ' '; }).replace(/\b(\d+)\s*sets?\b/,function(q,a){ sets=+a; return ' '; }).replace(/\b(\d+)\s*reps?\b/,function(q,a){ reps=+a; return ' '; })
         .replace(/^\s*(?:some|more)\s+/,'').replace(/\s+/g,' ').trim();
  if(!txt) return false;
  var L=(window.WK_MOVE_LIB||[]), pick=null, sc=0; L.forEach(function(e){ var v=score(e[0],txt); if(v>sc+.01){ sc=v; pick=e[0]; } });
  var name=sc>=.8?pick:txt.replace(/^\w/,function(c){ return c.toUpperCase(); });
  return wDo('',function(){ wmPick(name); var s=wkState(), id=s.custom.length?s.custom[s.custom.length-1].id:''; if(id&&(sets||reps||w)&&s.sd[id]){ var a=s.sd[id], n=sets||a.length, r=reps||(a[0]||{}).r||10; s.sd[id]=[]; for(var i=0;i<n;i++) s.sd[id].push({r:r,w:w}); var c=s.custom[s.custom.length-1]; c.n=name+' '+n+' × '+r; wkSave(s); }
    LAST=id; return name+' added'+(sets||reps?' · '+(sets||3)+' × '+(reps||10):'')+(w?' at '+w+' lb':''); }); }
/* ---- the parser ---- */
var FOODRX=/\b(ate|eaten|eat|eating|had|have had|drank|drink|drinking|snack|breakfast|lunch|dinner|protein shake|shake|coffee|latte|calories|food)\b/;
function parse(raw){
  var t=words2num(norm(raw)).replace(/^(?:hey |ok |okay )?(?:atlas|life ?os)[, ]*/,'').replace(/^(?:please |can you |could you |go ahead and )/,'').trim(), m, x;
  if(!t) return {msg:'Did not catch that'};
  // food first when it plainly is food
  if((m=t.match(/^(?:log|add|track|record)\s+(?:a |an |some )?(.+?)(?:\s+(?:to|in)\s+(?:my\s+)?food(?:\s+log)?)?$/))&&FOODRX.test(t)&&!/\b(set|rep|reps|lb|mile|run|minutes?|session)\b/.test(t)) return food(m[1]);
  if(/^(?:i\s+)?(?:just\s+)?(?:ate|had|drank|eaten|have eaten|finished eating)\b/.test(t)||/^(?:log|add) (?:food|meal)\b/.test(t)||/\bfor (?:breakfast|lunch|dinner|a snack)\b/.test(t)) return food(t.replace(/^(?:i\s+)?(?:just\s+)?(?:log |add )?(?:food |meal )?(?:ate|had|drank|eaten|have eaten|finished eating)?\s*/,''));
  if(typeof FD==='object'&&FD&&FD.ask&&!/\b(set|rep|reps|swap|remove|squat|bench|deadlift|session)\b/.test(t)) return food(t,true);
  // session length / blocks
  if((m=t.match(/\b(45|60|75|90)[ -]?(?:min(?:ute)?s?)?\s*(?:session|workout)\b/))||(m=t.match(/^(?:make it|switch to|do|go)\s+(?:a\s+)?(45|60|75|90)(?:\s*min(?:ute)?s?)?$/))){ var n=+m[1]; if(typeof wtTier!=='function') return {msg:'Session lengths are not on this page yet'}; var b=snap(); quiet(function(){ wtTier(n); }); undoToast(n+' minute session',function(){ restore(b); toast('Undone'); }); return {ok:1}; }
  if(/\b(?:add (?:the )?next block|add more (?:work|time)|more work|add (?:extra|bonus) work|i have more time|add another block)\b/.test(t)||/^add (\d+) (?:more )?min(?:ute)?s?$/.test(t)){ var b2=snap(); quiet(function(){ (window.wtNext||window.wkAdd)(); }); undoToast('Next block added',function(){ restore(b2); toast('Undone'); }); return {ok:1}; }
  if(/^(?:start|begin)(?: the)?(?: workout| timer| clock)?$/.test(t)){ return {ok:wDo('Timer started',function(){ wkStart(); return 'Timer started'; })}; }
  if(/^(?:stop|pause)(?: the)?(?: workout| timer| clock)$/.test(t)){ return {ok:wDo('Timer paused',function(){ wkStop(); return 'Timer paused'; })}; }
  if(/^(?:resume|keep going|unpause)/.test(t)){ return {ok:wDo('',function(){ wkResume(); return 'Timer resumed'; })}; }
  // swap
  if((m=t.match(/^(?:swap|switch|change|replace|sub(?:stitute)?)\s+(?:out\s+)?(?:the\s+)?(.+?)\s+(?:for|to|with|into)\s+(?:an?\s+|the\s+)?(.+)$/))||(m=t.match(/^(?:do|use)\s+(.+?)\s+instead of\s+(.+)$/))&&(m=[m[0],m[2],m[1]])){
    x=best(m[1],function(y){ return !y.circ; }); if(x) return {ok:swapItem(x,m[2])};
    var cb=circMove(m[1]); if(cb) return {ok:swapCirc(cb,m[2])}; return {msg:'Could not find '+m[1]+' in today\'s plan'}; }
  // remove / undo set
  if(/\b(?:remove|delete|drop|take off|scratch|cut)\b.*\b(?:last|a|one|final) set\b/.test(t)||/^(?:one less|one fewer) set\b/.test(t)){ m=t.match(/\bset\s+(?:of|from|on)\s+(?:the\s+)?(.+)$/)||t.match(/\b(?:from|on)\s+(?:the\s+)?(.+)$/); x=m?best(m[1]):current(); if(!x) return {msg:'Which movement?'}; return {ok:dropSet(x)}; }
  if(/\b(?:undo|unlog|scratch) (?:that|the last) set\b|\bi didn'?t (?:do|finish) that set\b/.test(t)){ x=current(); var s0=wkState(), L0=items().filter(function(y){ return s0.sdone[y.id]>0; }); x=items().filter(function(y){ return y.id===LAST&&s0.sdone[y.id]>0; })[0]||L0[L0.length-1]; if(!x) return {msg:'No logged set to undo'}; return {ok:unlogSet(x)}; }
  if((m=t.match(/^(?:remove|delete|drop|skip|take out|get rid of|cut)\s+(?:the\s+)?(.+?)(?:\s+(?:today|from (?:the |my )?(?:workout|plan|list)))?$/))){ x=best(m[1]); if(!x) return {msg:'Could not find '+m[1]+' in today\'s plan'}; return {ok:removeItem(x)}; }
  // add a set / sets count
  if((m=t.match(/^add (?:a|another|one more|1) set(?:\s+(?:to|of|on)\s+(?:the\s+)?(.+))?$/))||(m=t.match(/^one more set(?:\s+(?:of|on)\s+(.+))?$/))){ x=m[1]?best(m[1]):current(); if(!x) return {msg:'Which movement?'}; return {ok:addSet(x)}; }
  if((m=t.match(/^(?:make it|do|change (?:it )?to)\s+(\d+)\s+sets(?:\s+(?:of|on|for)\s+(?:the\s+)?(.+))?$/))){ x=m[2]?best(m[2]):current(); if(!x) return {msg:'Which movement?'}; return {ok:setsTo(x,+m[1])}; }
  // finished a movement
  if((m=t.match(/^(?:i'?m |i am )?(?:done|finished|completed?)\s+(?:with\s+)?(?:the\s+)?(.+)$/))&&!/\bset\b/.test(m[1])){ x=best(m[1]); if(x) return {ok:finishItem(x)}; }
  // add a movement
  if((m=t.match(/^(?:add|throw in|put in|include)\s+(?:a |an |some |the )?(.+)$/))) { var r=addMove(m[1]); return r?{ok:r}:{msg:'Could not add that'}; }
  // edit reps / weight
  var wt=(t.match(/\b(\d{2,4})\s*(?:lb|pounds?)\b/)||t.match(/\b(?:at|with|weight(?: to)?|to|it|use|using)\s+(\d{2,4})\b(?!\s*(?:reps?|sets?|min))/)||t.match(/\b(\d{2,4})\s+(?:on|for the|for)\s+[a-z]/)||t.match(/\b(\d{2,4})\s+(?:for|x|by)\s+\d{1,2}\b/)||[])[1], rp=(t.match(/\b(\d{1,2})\s*reps?\b/)||t.match(/\b(\d{1,2})\s*(?:at|x|by|@)\s*\d{2,4}\b/)||t.match(/\b\d{2,4}\s+(?:for|x|by)\s+(\d{1,2})\b/)||t.match(/\bfor\s+(\d{1,2})\b(?!\s*(?:lb|pounds))/)||[])[1];
  var setWord=/\b(?:did|done|got|hit|finished|completed|logged?|just did)\b/.test(t)||/^\d{1,2}\s*(?:reps?\s*)?(?:at|x|by|with)\s*\d{2,4}\b/.test(t)||/^\d{2,4}\s+(?:for|x)\s+\d{1,2}\b/.test(t);
  var nm=t.replace(/\b\d+\s*(?:reps?|lb|pounds?|sets?)\b/g,' ').replace(/\b(?:at|with|for|x|by|to)\s+\d+\b/g,' ').replace(/\b\d+\b/g,' ').replace(/\b(?:i|just|did|done|got|hit|finished|completed|log|logged|on|of|the|a|set|weight|reps|make|change|bump|it|up|down|go|drop|increase|decrease|raise|lower|all|rest|sets)\b/g,' ').trim();
  if(!rp){ var bare=t.match(/^(?:i\s+)?(?:did|got|hit)\s+(\d{1,2})\b(?!\s*(?:lb|pounds))/); if(bare) rp=bare[1]; }
  if(rp||wt){ x=nm?best(nm,function(y){ return !y.circ; }):null; if(!x&&nm&&toks(nm).length) return {msg:'Could not find '+nm+' in today\'s plan'}; if(!x) x=current(); if(!x) return {msg:'Which movement?'};
    if(setWord) return {ok:logSet(x,rp?+rp:0,wt!=null?+wt:null)};
    if(/\b(?:make|change|set|bump|go|drop|increase|decrease|raise|lower|switch)\b/.test(t)){ if(wt) editSets(x,'w',+wt); if(rp) editSets(x,'r',+rp); return {ok:1}; }
    return {ok:logSet(x,rp?+rp:0,wt!=null?+wt:null)}; }
  if(/^(?:done|next|set done|finished|got it|that'?s (?:a set|one))$/.test(t)){ x=current(); if(!x) return {msg:'Nothing left to log'}; return {ok:logSet(x,0,null)}; }
  if(FOODRX.test(t)) return food(t);
  return {msg:'Not sure what to change: "'+raw+'"'};
}
function food(txt,answer){ txt=String(txt).replace(/^(?:i |just )+/,'').trim(); if(!txt) return {msg:'What did you eat?'};
  if(typeof foodCall!=='function') return {msg:'The food log is not on this page'};
  if(answer&&FD.ask) txt=FD.askText+' — '+txt;
  status('Logging '+txt+'…');
  foodCall({action:'log',text:txt,src:'voice'}).then(function(r){
    if(r.clarify){ FD.ask=r.clarify; FD.askText=txt; if(typeof foodPaint==='function') foodPaint(); status(r.clarify); undoToast(r.clarify,null); return; }
    FD.ask=''; FD.data=r; try{ foodPaint(); }catch(e){} foodCall({action:'history',days:7}).then(function(h){ FD.hist=h; foodPaint(); }).catch(function(){});
    var add=r.added||[], cal=add.reduce(function(a,e){ return a+(+e.cal||0); },0), left=r.goals&&r.totals&&r.goals.cal?Math.round(r.goals.cal-(r.totals.cal||0)):null;
    var msg='Logged '+add.map(function(e){ return e.name; }).join(', ')+' · '+Math.round(cal)+' cal'+(left!=null&&!isNaN(left)?' · '+left+' left':'');
    status(msg); undoToast(msg,function(){ Promise.all(add.map(function(e){ return foodCall({action:'delete',id:e.id}); })).then(function(rs){ var l=rs[rs.length-1]; if(l){ FD.data=l; try{ foodPaint(); }catch(e){} } toast('Undone'); }).catch(function(e){ toast(e.message); }); });
  }).catch(function(e){ status('Food log: '+e.message); undoToast('Food log: '+e.message,null); });
  return {ok:1,async:1}; }
window.avParse=parse; window.avWords=words2num;
/* ---- the listening panel ---- */
function el(){ var p=document.getElementById('avPanel'); if(p) return p;
  p=document.createElement('div'); p.id='avPanel'; p.className='hidden'; p.setAttribute('role','dialog'); p.setAttribute('aria-label','Voice updates');
  p.innerHTML='<div style="display:flex;align-items:center;gap:8px;margin:0 0 6px"><span id="avDot"></span><b id="avState" style="font-size:13px;letter-spacing:.02em">Listening</b>'
    +'<button type="button" class="av-x" onclick="avClose()" aria-label="Close">✕</button></div>'
    +'<div id="avLive" aria-live="polite"></div><div id="avMsg"></div>'
    +'<form id="avForm" onsubmit="return avSubmit(this)"><input name="t" type="text" autocomplete="off" enterkeyhint="send" placeholder="Or type: did 5 at 275 on squat"><button type="submit" class="ebtn pri">Go</button></form>'
    +'<div id="avHelp">Try: “did 5 reps at 275 on squat” · “swap bench for incline” · “remove the last set” · “add a one mile run” · “60 minute session” · “I ate two eggs and toast”</div>';
  document.body.appendChild(p); return p; }
function css(){ if(document.getElementById('avCss')) return; var s=document.createElement('style'); s.id='avCss';
  s.textContent='#avPanel{position:fixed;right:18px;bottom:calc(108px + env(safe-area-inset-bottom));z-index:2450;width:min(380px,calc(100vw - 28px));box-sizing:border-box;padding:12px 14px;border-radius:16px;background:rgba(22,27,34,.97);color:#e6e9ee;border:1px solid rgba(120,170,255,.28);box-shadow:0 14px 40px rgba(0,0,0,.5);font:500 14px Montserrat,sans-serif}'
   +'#avPanel.hidden{display:none}#avDot{width:10px;height:10px;border-radius:50%;background:#8a93a0}#avPanel.on #avDot{background:#e5484d;box-shadow:0 0 0 0 rgba(229,72,77,.6);animation:avPulse 1.2s infinite}'
   +'@keyframes avPulse{0%{box-shadow:0 0 0 0 rgba(229,72,77,.55)}70%{box-shadow:0 0 0 10px rgba(229,72,77,0)}100%{box-shadow:0 0 0 0 rgba(229,72,77,0)}}'
   +'#avPanel .av-x{all:unset;cursor:pointer;margin-left:auto;padding:4px 8px;border-radius:8px;color:#9aa4b2;font-size:15px}'
   +'#avLive{min-height:22px;font-size:17px;font-weight:600;line-height:1.35;color:#fff;margin:2px 0 4px;word-break:break-word}#avLive:empty:before{content:"Say a workout or food update…";color:#7d8794;font-weight:500;font-size:15px}'
   +'#avMsg{font-size:12.5px;color:#f0c674;min-height:0;margin:0 0 6px}#avMsg:empty{display:none}'
   +'#avForm{display:flex;gap:6px;margin:6px 0 6px}#avForm input{flex:1;min-width:0;min-height:42px;padding:0 10px;font:inherit;font-size:16px;border-radius:10px;border:1px solid rgba(127,127,127,.4);background:transparent;color:inherit}'
   +'#avHelp{font-size:11.5px;color:#8a93a0;line-height:1.45}'
   +'#aiFab.av-on{outline:3px solid #e5484d;outline-offset:3px;border-radius:50%;animation:avPulse 1.2s infinite}'
   +'html[data-theme="light"] #avPanel{background:rgba(255,255,255,.98);color:#1d232b;border-color:rgba(0,0,0,.12)}html[data-theme="light"] #avLive{color:#111}'
   +'@media (max-width:640px){#avPanel{right:10px;left:10px;width:auto;bottom:calc(144px + env(safe-area-inset-bottom))}}';
  document.head.appendChild(s); }
function status(m){ var e=document.getElementById('avMsg'); if(e) e.textContent=m||''; }
function live(m){ var e=document.getElementById('avLive'); if(e) e.textContent=m||''; }
function state(on,label){ var p=el(); p.classList.toggle('on',!!on); var s=document.getElementById('avState'); if(s) s.textContent=label||(on?'Listening… tap the orb to stop':'Not listening');
  var f=document.getElementById('aiFab'); if(f){ f.classList.toggle('av-on',!!on); f.title=on?'Stop listening':'Talk: workout or food update (⌘J opens Atlas)'; f.setAttribute('aria-label',f.title); f.setAttribute('aria-pressed',on?'true':'false'); } }
var LASTRUN={t:'',at:0};
function run(text){ text=String(text||'').trim(); if(!text) return; var k=text.toLowerCase().replace(/[^a-z0-9]/g,''); if(k===LASTRUN.t&&Date.now()-LASTRUN.at<2500) return; LASTRUN={t:k,at:Date.now()}; live(text);
  var parts=FOODRX.test(norm(text))?[text]:text.split(/\s*(?:,\s*)?\b(?:and then|then)\b\s*/i).filter(Boolean); if(parts.length>1){ parts.forEach(function(p){ one(p); }); return; } one(text); }
function one(text){ var r; try{ r=parse(text); }catch(e){ r={msg:'Could not apply that: '+e.message}; }
  if(r&&r.msg){ status(r.msg); undoToast(r.msg,null); } else if(r&&r.ok&&!r.async) status('Done ✓'); }
window.avSubmit=function(f){ var v=f.t.value; f.t.value=''; run(v); return false; };
function startRec(){
  if(!SR){ state(false,'Voice is not available here'); status('This browser has no built-in speech recognition. Tap the box and use the keyboard mic to dictate.'); var i=document.querySelector('#avForm input'); if(i) i.focus(); return; }
  try{ REC=new SR(); }catch(e){ REC=null; SR=null; return startRec(); }
  REC.lang='en-US'; REC.interimResults=true; REC.maxAlternatives=1; REC.continuous=true;   // iOS may still end after a phrase; onend restarts it
  FINAL=''; HEARD=''; STOPPING=false;
  REC.onresult=function(e){ var interim=''; for(var i=e.resultIndex;i<e.results.length;i++){ var tx=e.results[i][0].transcript; if(e.results[i].isFinal){ run(tx); HEARD=''; } else interim+=tx; } if(interim){ HEARD=interim; live(interim); }
    clearTimeout(SIL); if(HEARD) SIL=setTimeout(function(){ if(HEARD&&ON){ var h=HEARD; HEARD=''; run(h); try{ REC.abort(); }catch(e){} } },1800); };   // abort drops the late final of the same words; onend restarts   // iOS sometimes never marks a phrase final
  REC.onerror=function(e){ var c=e.error||'';
    if(c==='not-allowed'||c==='service-not-allowed'){ ON=false; state(false,'Microphone blocked'); status('The microphone is blocked for this page'+(navigator.standalone?' in the Home Screen app':'')+'. Allow it in Settings, or use the box below (tap the keyboard mic to dictate).'); var i=document.querySelector('#avForm input'); if(i) i.focus(); }
    else if(c==='no-speech'||c==='aborted'){ /* restart in onend */ }
    else status('Voice: '+c); };
  REC.onend=function(){ if(HEARD){ var h=HEARD; HEARD=''; run(h); } if(ON&&!STOPPING){ try{ REC.start(); return; }catch(e){ ON=false; state(false,'Paused · tap the orb to keep listening'); return; } } ON=false; state(false); };
  var GOT=false; REC.onaudiostart=REC.onstart=function(e){ if(e&&e.type==='audiostart') GOT=true; };
  REC.onspeechstart=function(){ GOT=true; };
  setTimeout(function(){ if(ON&&!GOT&&!HEARD&&!FINAL){ status('The mic is not answering. Tap the box below to type, or use the keyboard mic to dictate.'); var i=document.querySelector('#avForm input'); if(i) i.focus(); } },6000);   // a mic that never starts must not look like it is listening
  try{ REC.start(); ON=true; state(true); status(''); live(''); }catch(e){ ON=false; state(false,'Voice could not start'); status(e.message); }
}
function stopRec(){ STOPPING=true; ON=false; clearTimeout(SIL); try{ REC&&REC.stop(); }catch(e){} state(false,'Stopped · tap the orb to talk again'); }
window.avClose=function(){ stopRec(); el().classList.add('hidden'); };
window.avTap=function(){ css(); var p=el(); if(ON){ stopRec(); return; } p.classList.remove('hidden'); startRec(); };
/* the orb: talk, not Atlas. ⌘J and the Atlas buttons inside the panel still open Atlas. */
function hook(){ var f=document.getElementById('aiFab'); if(!f) return; f.setAttribute('onclick','avTap()'); f.onclick=function(e){ e.preventDefault(); avTap(); }; f.title='Talk: workout or food update (⌘J opens Atlas)'; f.setAttribute('aria-label','Talk to update your workout or food'); }
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',hook); else hook();
})();
