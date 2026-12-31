/* Finances drill-down (Dec 26 2026, Brad: "I want all the budget lines and the needs/wants/etc to be tappable/clickable and see the transactions playing into that").
   Every budget line, group header, Fixed / Flexible / Non-monthly bucket, the Income and Spent tiles, Cash flow category/merchant rows and the
   Dashboard spending bars open a full-screen list of the transactions behind that number for the month (by day), with back, month switcher and
   tap-through to the normal transaction editor (category, note, tags, split). It hooks the hub's rendered rows from outside (class names .fh-brow,
   .fh-gh, .fh-tiles) so the hub's own render functions stay untouched. The list total always equals the line's figure: for months before
   the banks were linked directly (before Oct 2026) any difference from the recorded figure is one labelled row, never silently dropped.
   No data lives in this file; everything comes from the 'finances' feed (FIN.d). */
(function(){
  if(typeof FIN==='undefined') return;
  var DR={on:false,stack:[],open:null};
  var VAR={'fixed':'Fixed','flexible':'Flexible','non-monthly':'Non-monthly','non monthly':'Non-monthly'}, VARK={'Fixed':'fixed','Flexible':'flexible','Non-monthly':'non_monthly'};
  var st=document.createElement('style');
  st.textContent=''
    +'#finBody .fh-tap{cursor:pointer;position:relative;border-radius:8px;-webkit-tap-highlight-color:rgba(176,122,63,.18)} #finBody .fh-tap:hover{background:rgba(176,122,63,.07)}'
    +'#finBody .fh-brow.fh-tap,#finBody .fh-gh.fh-tap{padding-right:20px} #finBody .fh-brow.fh-tap::after,#finBody .fh-gh.fh-tap::after{content:"›";position:absolute;right:4px;top:50%;transform:translateY(-52%);color:var(--text-dim);font-size:18px;font-weight:600}'
    +'#finBody .fh-tiles>div.fh-tap::after{content:"See transactions ›";font-size:11px;color:var(--gold,var(--emerald));font-weight:600;margin-top:2px}'
    +'.fdr-var{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:4px 0 12px} .fdr-var>div{border:1px solid var(--card-border);border-radius:12px;padding:9px 10px;display:flex;flex-direction:column;gap:1px} .fdr-var small{font-size:11px;color:var(--text-dim);text-transform:uppercase;letter-spacing:.05em} .fdr-var b{font-size:16px} .fdr-var span{font-size:11px;color:var(--text-muted)}'
    +'#finDrill{position:fixed;inset:0;height:100dvh;z-index:9000;background:var(--bg,#faf7f1);overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain}'
    +'#finDrill .fdr-in{max-width:760px;margin:0 auto;padding:0 14px calc(40px + env(safe-area-inset-bottom))}'
    +'#finDrill .fdr-hd{position:sticky;top:0;z-index:2;background:var(--bg,#faf7f1);padding:calc(10px + env(safe-area-inset-top)) 0 8px;border-bottom:1px solid var(--card-border)}'
    +'#finDrill .fdr-r1{display:flex;align-items:center;gap:8px} #finDrill .fdr-back{border:1px solid var(--card-border);background:transparent;color:var(--text);border-radius:99px;padding:9px 14px;font:inherit;font-size:15px;font-weight:600;cursor:pointer;flex:none}'
    +'#finDrill .fdr-t{flex:1;min-width:0;font-size:18px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap} #finDrill .fdr-x{flex:none;border:0;background:transparent;color:var(--text-muted);font-size:26px;line-height:1;padding:4px 8px;cursor:pointer}'
    +'#finDrill .fdr-mo{display:flex;align-items:center;justify-content:center;gap:6px;margin-top:8px} #finDrill .fdr-mo button{border:1px solid var(--card-border);background:transparent;color:var(--text);border-radius:99px;width:40px;height:38px;font-size:18px;cursor:pointer} #finDrill .fdr-mo button:disabled{opacity:.3;cursor:default}'
    +'#finDrill .fdr-mo select{background:transparent;color:var(--text);border:1px solid var(--card-border);border-radius:10px;padding:8px 10px;font:inherit;font-size:15px;font-weight:600}'
    +'#finDrill .fdr-sum{text-align:center;padding:14px 0 6px} #finDrill .fdr-sum small{display:block;font-size:12px;color:var(--text-dim);text-transform:uppercase;letter-spacing:.08em} #finDrill .fdr-sum b{display:block;font-size:34px;font-weight:700;color:var(--gold,var(--emerald))} #finDrill .fdr-sum span{font-size:13.5px;color:var(--text-muted)}'
    +'#finDrill .fdr-sec{font-size:12px;color:var(--text-dim);text-transform:uppercase;letter-spacing:.06em;margin:16px 0 4px}'
    +'#finDrill .fdr-cat{display:flex;align-items:center;gap:10px;min-height:44px;padding:10px 4px;border-bottom:1px solid var(--card-border);cursor:pointer;font-size:15px} #finDrill .fdr-cat .n{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap} #finDrill .fdr-cat .a{font-weight:700;font-variant-numeric:tabular-nums} #finDrill .fdr-cat .c{color:var(--text-dim);font-size:18px}'
    +'#finDrill .fdr-cat .bar{flex:0 0 26%;height:6px;border-radius:3px;background:rgba(127,127,127,.18);overflow:hidden} #finDrill .fdr-cat .bar i{display:block;height:100%;background:var(--gold,var(--emerald))}'
    +'#finDrill .fdr-gap{display:flex;gap:10px;padding:12px 4px;border-bottom:1px solid var(--card-border);background:rgba(176,122,63,.08);border-radius:8px;margin-top:6px} #finDrill .fdr-gap b{font-size:14.5px} #finDrill .fdr-gap small{display:block;color:var(--text-dim);font-size:12.5px;margin-top:2px} #finDrill .fdr-gap .a{margin-left:auto;font-weight:700;flex:none}'
    +'#finDrill .fdr-tot{display:flex;justify-content:space-between;padding:14px 4px;font-weight:700;font-size:15px;border-top:2px solid var(--card-border);margin-top:4px}'
    +'#finDrill .fh-r1{cursor:pointer} #finDrill .fh-ed{padding:8px 4px 14px;max-width:100%;overflow:hidden} #finDrill .fh-ed .fh-grid label{display:block;min-width:0} #finDrill .fh-ed .fh-grid .fh-in{display:block;width:100%;box-sizing:border-box} #finDrill .fh-split{display:flex;flex-wrap:wrap;gap:6px;align-items:center} #finDrill .fh-split select{max-width:100%} #finDrill .fh-split .fh-sm{width:120px}'
    +'@media (max-width:520px){ #finDrill .fdr-cat .bar{display:none} #finDrill .fh-ed .fh-grid{grid-template-columns:1fr} #finDrill .fh-act{flex-direction:column;align-items:stretch} }';
  document.head.appendChild(st);

  /* ---- data helpers ---- */
  function ix(){ return finIdx(); }
  function mk(d){ return String(d).slice(0,7); }
  function catType(name){ return ix().catType[name]; }
  function groupOf(name){ var c=ix().catList.filter(function(x){ return x.name===name; })[0]; return c?c.group:''; }
  function groups(){ return ((FIN.d.categories&&FIN.d.categories.category_groups)||[]).map(function(g){ return g.name; }); }
  function budRows(m){ return ((FIN.d.budget&&FIN.d.budget.data)||[]).filter(function(r){ return r.month===m&&!r.is_group_budget; }); }
  function budTot(m){ return ((FIN.d.budget&&FIN.d.budget.totals_by_month)||[]).filter(function(x){ return x.month===m; })[0]||{}; }
  function cashCats(m){ var o={}; ((FIN.d.cashflow&&FIN.d.cashflow.data)||[]).forEach(function(r){ if(r.month!==m) return; var ty=catType(r.entity_name); if(ty==='transfer') return; o[r.entity_name]=(o[r.entity_name]||0)+(ty==='income'?r.amount:-r.amount); }); return o; }
  function months(src){ var o={}; if(src==='cash') ((FIN.d.cashflow&&FIN.d.cashflow.data)||[]).forEach(function(r){ o[r.month]=1; }); else ((FIN.d.budget&&FIN.d.budget.data)||[]).forEach(function(r){ o[r.month]=1; }); return Object.keys(o).sort(); }
  function txs(m,test){ return ix().tx.map(finT).filter(function(t){ return mk(t.date)===mk(m)&&!t.hide&&test(t); }).sort(function(a,b){ return a.date<b.date?1:a.date>b.date?-1:(Math.abs(b.amt)-Math.abs(a.amt)); }); }
  function signed(t,inc){ return inc?t.amt:-t.amt; }
  /* the figure a category shows on the screen it was tapped from */
  /* Dec 31: months from Oct 2026 are worked out from the transactions themselves (Plaid), so the list IS the figure; a category just moved on the page
     shows in its new line at once instead of leaving a stale total behind. Older months keep the recorded figure. */
  function live(m){ return String(m)>='2026-10'; }
  function catTarget(name,m,src){
    if(live(m)) return null;
    if(src==='cash'){ var c=cashCats(m); return name in c?c[name]:null; }
    var r=budRows(m).filter(function(x){ return x.category===name; })[0]; if(r) return r.actual_amount||0;
    var c2=cashCats(m); return name in c2?c2[name]:null;
  }
  /* a node = what was tapped: {kind:'cat'|'group'|'var'|'type'|'mer', key, month, src} */
  function catsOf(n){
    var m=n.month, list=[];
    if(n.kind==='group'){ budRows(m).forEach(function(r){ if(r.category_group===n.key) list.push(r.category); });   // the budget's own lines, so the total equals its header
      if(n.src==='cash'||!list.length){ var cc=n.src==='cash'?cashCats(m):null; ix().catList.forEach(function(c){ if(c.group===n.key&&list.indexOf(c.name)<0&&(!cc||c.name in cc)) list.push(c.name); }); } }
    else if(n.kind==='var') list=budRows(m).filter(function(r){ return r.category_type==='expense'&&String(r.variability).replace(/[- ]/g,'_')===n.key; }).map(function(r){ return r.category; });
    else if(n.kind==='type'){ if(n.src==='cash'){ var c=cashCats(m); list=Object.keys(c).filter(function(k){ return (catType(k)==='income')===(n.key==='income'); }); }
      else { list=budRows(m).filter(function(r){ return r.category_type===n.key; }).map(function(r){ return r.category; });
        if(!list.length||live(m)) ix().catList.forEach(function(c){ if(c.type===n.key&&list.indexOf(c.name)<0) list.push(c.name); }); } }   // live months: every category counts (e.g. Interest has no budget line), matching the tile
    return list;
  }
  function build(n){
    var inc=false, title='', cats=null, list, target=null, sub='';
    if(n.kind==='cat'){ inc=catType(n.key)==='income'; title=n.key; list=txs(n.month,function(t){ return t.cat===n.key; }); target=catTarget(n.key,n.month,n.src);
      var br=n.src!=='cash'&&budRows(n.month).filter(function(x){ return x.category===n.key; })[0]; if(br&&br.budget_amount) sub=(inc?'received':'spent')+' of '+fm(br.budget_amount)+' budget'; }
    else if(n.kind==='mer'){ title=n.key; list=txs(n.month,function(t){ return t.mer===n.key&&catType(t.cat)!=='transfer'; }); inc=list.reduce(function(s,t){ return s+t.amt; },0)>0; }
    else { var names=catsOf(n); inc=n.kind==='type'?n.key==='income':(n.kind==='group'&&names.length&&names.every(function(x){ return catType(x)==='income'; }));
      title=n.kind==='var'?VAR[n.key.replace('_','-')]||n.key:n.kind==='type'?(inc?'All income':'All spending'):n.key;
      cats=names.map(function(c){ var tl=txs(n.month,function(t){ return t.cat===c; }), s=tl.reduce(function(a,t){ return a+signed(t,inc); },0), tg=catTarget(c,n.month,n.src); return {name:c,amt:tg==null?s:tg,tx:s}; }).filter(function(c){ return Math.abs(c.amt)>=0.005||Math.abs(c.tx)>=0.005; }).sort(function(a,b){ return b.amt-a.amt; });
      var set={}; names.forEach(function(c){ set[c]=1; }); list=txs(n.month,function(t){ return set[t.cat]; });
      target=cats.reduce(function(s,c){ return s+c.amt; },0);
      if(n.kind==='type'&&n.src!=='cash'){ var tt=budTot(n.month), tv=inc?tt.actual_income:tt.actual_expenses; if(tv!=null&&!live(n.month)) target=tv; }
      var pl=0; if(n.src!=='cash') budRows(n.month).forEach(function(r){ if(names.indexOf(r.category)>=0) pl+=r.budget_amount||0; }); if(pl) sub=(inc?'received':'spent')+' of '+fm(pl)+' budget'; }
    var sum=list.reduce(function(s,t){ return s+signed(t,inc); },0);
    if(target==null||live(n.month)) target=sum;
    return {title:title,inc:inc,list:list,cats:cats,sum:sum,target:target,gap:Math.round((target-sum)*100)/100,sub:sub};
  }
  /* ---- open / close ---- */
  function cur(){ return DR.stack[DR.stack.length-1]; }
  window.finDrillOpen=function(n){
    if(!FIN.d) return; if(!n.month){ var ms=months(n.src); n.month=FIN.month&&ms.indexOf(FIN.month)>=0?FIN.month:ms[ms.length-1]; }
    if(!DR.on){ DR.stack=[]; DR.y=window.scrollY; }
    DR.stack.push(n); DR.open=null; FIN.open=null; DR.on=true;
    var el=document.getElementById('finDrill'); if(!el){ el=document.createElement('div'); el.id='finDrill'; el.setAttribute('role','dialog'); el.setAttribute('aria-modal','true'); document.body.appendChild(el); }
    document.documentElement.style.overflow='hidden'; drPaint(); el.scrollTop=0;
  };
  window.finDrillBack=function(){ DR.stack.pop(); DR.open=null; if(!DR.stack.length) return finDrillClose(); drPaint(); var el=document.getElementById('finDrill'); if(el) el.scrollTop=0; };
  window.finDrillClose=function(){ DR.on=false; DR.stack=[]; DR.open=null; var el=document.getElementById('finDrill'); if(el) el.remove(); document.documentElement.style.overflow=''; if(DR.y!=null) window.scrollTo(0,DR.y); };
  window.finDrillMonth=function(m){ var n=cur(); if(!n) return; DR.stack.forEach(function(x){ x.month=m; }); DR.open=null; drPaint(); };
  window.finDrillStep=function(d){ var n=cur(), ms=months(n.src), i=ms.indexOf(n.month)+d; if(i>=0&&i<ms.length) finDrillMonth(ms[i]); };
  window.finDrillCat=function(i){ var n=cur(), c=DR.cats&&DR.cats[i]; if(c) finDrillOpen({kind:'cat',key:c,month:n.month,src:n.src}); };
  window.finDrillTx=function(id){ DR.open=DR.open===id?null:id; FIN.sp={}; drPaint(); };
  document.addEventListener('keydown',function(e){ if(DR.on&&e.key==='Escape'&&!document.querySelector('#modal:not(.hidden)')){ e.preventDefault(); finDrillBack(); } });

  /* ---- paint ---- */
  function icon(c){ return typeof finIcon==='function'?'<span class="fh-ic">'+finIcon(c)+'</span>':''; }
  function dayLong(d){ return typeof fDayLong==='function'?fDayLong(d):fDay(d); }
  function txRow(t,inc){
    var open=DR.open===t.id;
    return '<div class="fh-row'+(open?' open':'')+'"><div class="fh-r1" onclick="finDrillTx(\''+esc(t.id)+'\')">'+icon(t.cat)+'<span class="fh-m"><b>'+esc(t.mer||'(no name)')+'</b><small>'+esc(fDay(t.date))+' · '+esc(t.cat)+' · '+esc(t.acct)+(t.pend?' · pending':'')+'</small>'+(t.notes?'<small>'+esc(t.notes)+'</small>':'')+'</span><span class="fh-a '+(t.amt>0?'fh-up':'')+'">'+fmS(t.amt,1)+'</span></div>'+(open?finEditor(t):'')+'</div>';
  }
  function drPaint(){
    var el=document.getElementById('finDrill'); if(!el||!DR.on) return; var n=cur(); if(!n) return;
    var b=build(n), ms=months(n.src), i=ms.indexOf(n.month), h='';
    DR.cats=b.cats?b.cats.map(function(c){ return c.name; }):null;
    h+='<div class="fdr-hd"><div class="fdr-r1"><button class="fdr-back" onclick="finDrillBack()" aria-label="Back">‹ '+(DR.stack.length>1?esc(build(DR.stack[DR.stack.length-2]).title):'Back')+'</button><span class="fdr-t">'+esc(b.title)+'</span><button class="fdr-x" onclick="finDrillClose()" aria-label="Close">×</button></div>'
      +'<div class="fdr-mo"><button onclick="finDrillStep(-1)" '+(i<=0?'disabled':'')+' aria-label="Previous month">‹</button><select onchange="finDrillMonth(this.value)">'+ms.slice().reverse().map(function(x){ return '<option value="'+x+'"'+(x===n.month?' selected':'')+'>'+fMon(x)+'</option>'; }).join('')+'</select><button onclick="finDrillStep(1)" '+(i>=ms.length-1?'disabled':'')+' aria-label="Next month">›</button></div></div>';
    if(FIN.msg) h+='<div class="fh-msg">'+esc(FIN.msg)+'</div>';
    h+='<div class="fdr-sum"><small>'+(b.inc?'Received':'Spent')+' in '+fMon(n.month)+'</small><b>'+fm(b.target,1)+'</b><span>'+(b.sub?esc(b.sub)+' · ':'')+b.list.length+' transaction'+(b.list.length===1?'':'s')+'</span></div>';
    if(b.cats&&b.cats.length){ var mx=Math.max.apply(null,b.cats.map(function(c){ return Math.abs(c.amt); }).concat([1]));
      h+='<div class="fdr-sec">Categories · tap one to see just its transactions</div>'+b.cats.map(function(c,k){ return '<div class="fdr-cat" onclick="finDrillCat('+k+')">'+icon(c.name)+'<span class="n">'+esc(c.name)+'</span><span class="bar"><i style="width:'+Math.round(Math.abs(c.amt)/mx*100)+'%"></i></span><span class="a">'+fm(c.amt,1)+'</span><span class="c">›</span></div>'; }).join(''); }
    h+='<div class="fdr-sec">Transactions</div>';
    var curD='', buf='', ds=0, out='';
    var flush=function(){ if(buf) out+='<div class="fh-dh"><b>'+esc(dayLong(curD))+'</b><span>'+fm(ds,1)+'</span></div>'+buf; buf=''; ds=0; };
    b.list.forEach(function(t){ if(t.date!==curD){ flush(); curD=t.date; } ds+=signed(t,b.inc); buf+=txRow(t,b.inc); }); flush();
    h+=out||'<div class="empty">No transactions Atlas can see for this in '+fMon(n.month)+'.</div>';
    if(Math.abs(b.gap)>=0.01){ 
      h+='<div class="fdr-gap"><span><b>From your older records</b><small>This month was recorded before your banks were linked directly, so not every transaction behind it is listed here.</small></span><span class="a">'+fm(b.gap,1)+'</span></div>'; }
    h+='<div class="fdr-tot"><span>Total</span><span>'+fm(b.sum+b.gap,1)+'</span></div>';
    var y=el.scrollTop; el.innerHTML='<div class="fdr-in">'+h+'</div>'; el.scrollTop=y;
  }
  /* repaint the drill whenever the hub repaints (saves, refreshes); close the editor after a save */
  var _paint=window.finPaint; window.finPaint=function(){ _paint.apply(this,arguments); if(DR.on){ if(FIN.open===null&&DR.open&&!FIN.busy&&FIN.msg&&!/^(Not saved|Nothing changed)/.test(FIN.msg)) DR.open=null; drPaint(); } };
  window.finDrillState=function(){ var n=cur(); if(!n) return null; var b=build(n); return {title:b.title,month:n.month,target:Math.round(b.target*100)/100,txSum:Math.round(b.sum*100)/100,gap:b.gap,shown:Math.round((b.sum+b.gap)*100)/100,count:b.list.length}; };
  window.finDrillBuild=function(n){ var b=build(n); return {target:Math.round(b.target*100)/100,txSum:Math.round(b.sum*100)/100,gap:b.gap,count:b.list.length}; };

  /* ---- make the hub's rows tappable ---- */
  function label(el){ var c=el.cloneNode(true); [].slice.call(c.querySelectorAll('.fh-tag,small,.fh-ic,.fh-bar')).forEach(function(x){ x.remove(); }); return c.textContent.replace(/\s+/g,' ').trim().replace(/^[^A-Za-z0-9]+/,'').trim(); }
  function resolveRow(name,src){ if(!name) return null; var x=ix(); for(var id in x.cats) if(x.cats[id]===name) return {kind:'cat',key:name,src:src};
    if(budRows(FIN.month||'').some(function(r){ return r.category===name; })) return {kind:'cat',key:name,src:src};
    if(x.tx.some(function(t){ return t.mer===name; })) return {kind:'mer',key:name,src:src}; return null; }
  function resolveHead(name,src){ if(!name) return null; if(VARK[name]) return {kind:'var',key:VARK[name],src:src}; var vk=VAR[name.toLowerCase()]; if(vk) return {kind:'var',key:VARK[vk],src:src};
    if(groups().indexOf(name)>=0) return {kind:'group',key:name,src:src}; if(/^income$/i.test(name)) return {kind:'type',key:'income',src:src}; if(/^(spending|expenses|where .* went)/i.test(name)) return {kind:'type',key:'expense',src:src}; return null; }
  function tag(el,n){ if(!n){ el.classList.remove('fh-tap'); el.removeAttribute('data-fdr'); return; } el.classList.add('fh-tap'); el.setAttribute('data-fdr',JSON.stringify(n)); }
  function varStrip(){
    var host=document.querySelector('#finBody .fh-tiles'); if(!host||document.querySelector('#finBody .fdr-var')) return; var m=FIN.month; if(!m) return;
    if(document.querySelector('#finBody .fh-gh[data-fdr*=\'"var"\']')) return;   // the hub already has Fixed / Flexible / Non-monthly headers
    var rows=budRows(m).filter(function(r){ return r.category_type==='expense'; }), s={fixed:[0,0],flexible:[0,0],non_monthly:[0,0]};
    rows.forEach(function(r){ var k=String(r.variability).replace(/[- ]/g,'_'); if(s[k]){ s[k][0]+=r.actual_amount||0; s[k][1]+=r.budget_amount||0; } });
    var d=document.createElement('div'); d.className='fdr-var';
    d.innerHTML=[['fixed','Fixed'],['flexible','Flexible'],['non_monthly','Non-monthly']].map(function(v){ return '<div class="fh-tap" data-fdr=\''+JSON.stringify({kind:'var',key:v[0],src:'budget'})+'\'><small>'+v[1]+'</small><b>'+fm(s[v[0]][0])+'</b><span>of '+fm(s[v[0]][1])+'</span></div>'; }).join('');
    host.parentNode.insertBefore(d,host.nextSibling);
  }
  function mark(){
    var body=document.getElementById('finBody'); if(!body||!FIN.d) return; var tab=FIN.tab;
    if(tab==='budget'){
      body.querySelectorAll('.fh-brow').forEach(function(el){ var bn=el.querySelector('.fh-bn'); tag(el,bn&&resolveRow(label(bn),'budget')); });
      body.querySelectorAll('.fh-gh').forEach(function(el){ var b=el.querySelector('b'); tag(el,b&&resolveHead(label(b),'budget')); });
      body.querySelectorAll('.fh-tiles>div').forEach(function(el){ var s=(el.querySelector('small')||{}).textContent||''; tag(el,/^income/i.test(s)?{kind:'type',key:'income',src:'budget'}:/^spent/i.test(s)?{kind:'type',key:'expense',src:'budget'}:null); });
      varStrip();
    } else if(tab==='cash'){
      body.querySelectorAll('.fh-brow').forEach(function(el){ var bn=el.querySelector('.fh-bn'); tag(el,bn&&resolveRow(label(bn),'cash')); });
      body.querySelectorAll('.fh-gh').forEach(function(el){ var b=el.querySelector('b'); tag(el,b&&resolveHead(label(b),'cash')); });
    } else if(tab==='dash'){
      body.querySelectorAll('.fh-cardx').forEach(function(card){ var hd=card.querySelector('.fh-ch b'); if(!hd||!/spend/i.test(hd.textContent)) return;
        card.querySelectorAll('.fh-brow').forEach(function(el){ var bn=el.querySelector('.fh-bn'); tag(el,bn&&resolveRow(label(bn),'budget')); });
        var big=card.querySelector('.fh-big'); if(big) tag(big,{kind:'type',key:'expense',src:'budget'}); });
    }
  }
  var pend=0; function sched(){ if(pend) return; pend=requestAnimationFrame(function(){ pend=0; try{ mark(); }catch(e){} }); }
  new MutationObserver(function(ms){ for(var i=0;i<ms.length;i++){ var t=ms[i].target; if(t.id==='finBody'||(t.closest&&t.closest('#finBody'))||(t.querySelector&&t.querySelector('#finBody'))){ sched(); return; } } }).observe(document.body,{childList:true,subtree:true});
  document.addEventListener('click',function(e){
    var el=e.target.closest&&e.target.closest('#finBody [data-fdr]'); if(!el) return; if(e.target.closest('a,button,select,input,label')) return;
    var n; try{ n=JSON.parse(el.getAttribute('data-fdr')); }catch(x){ return; }
    if(n.src==='cash'){ var ms=months('cash'); n.month=FIN.month&&ms.indexOf(FIN.month)>=0?FIN.month:ms[ms.length-1]; }
    else if(FIN.tab==='dash'){ var bm=months('budget'), cm=new Date().toISOString().slice(0,7)+'-01'; n.month=bm.indexOf(cm)>=0?cm:bm[bm.length-1]; }
    e.preventDefault(); finDrillOpen(n);
  });
  sched();
})();
