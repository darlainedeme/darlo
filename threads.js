'use strict';
const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s));
const {threads,items,mix,cover,phone}=DARLO, byId=new Map(items.map(f=>[f.id,f]));
const keys=Object.keys(threads), all=mix.map(id=>byId.get(id)), names={all:'All work',...threads};
const reduce=matchMedia('(prefers-reduced-motion: reduce)'), small=matchMedia('(max-width: 760px)');
let paused=reduce.matches,series='all',tight=false,list=all,focused,paired=false,swipe;
const gallery=$('#gallery'), wall=$('#wall'), viewer=$('#viewer'), directory=$('#directory'), mosaic=$('#mosaic');
const fmt=n=>String(n).padStart(2,'0');
const base=f=>(f.id.startsWith('f')?'frames/':'reel/')+f.id;
const tiny=f=>'reel/'+f.id+'-200.webp';
const filter=f=>grade[f.tone]||'none';
const pathOf=t=>threads[t]?'#t/'+t:'#'+t;
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
const icon=n=>'<svg aria-hidden="true" viewBox="0 0 '+(n*5-1)+' '+(n*5-1)+'">'+Array.from({length:n*n},(_,i)=>'<rect x="'+i%n*5+'" y="'+Math.floor(i/n)*5+'" width="4" height="4"/>').join('')+'</svg>';
$('#sun').innerHTML=Array.from({length:14},(_,i)=>'<rect x="18.2" y=".5" width="3.6" height="14.4" transform="rotate('+i*360/14+' 20 20)"/>').join('');
$('#nt').textContent=keys.length; $('#na').textContent=items.length;
$('[data-action=roomy]').innerHTML=icon(2);$('[data-action=tight]').innerHTML=icon(3);
function updateMotion(){
  for(const b of $$('.motion')){
    b.title=paused?'Play motion':'Pause motion';b.setAttribute('aria-label',b.title);
    b.innerHTML='<svg viewBox="0 0 20 20" aria-hidden="true"><path d="'+(paused?'M3 1L19 10 3 19Z':'M3 2h5v16H3zM12 2h5v16h-5z')+'"/></svg>';
  }
  refresh();
}
// Mount clips only while visible. Pause under a dialog and release distant decoders.
let leadLoop=$('#leadLoop');
const visible=new Set(),timers=new WeakMap();
let pending=false;
function schedule(){if(!pending){pending=true;requestAnimationFrame(()=>{pending=false;refresh()})}}
function stop(el,release=false){
  const v=el.querySelector('video');if(!v)return;
  v.pause();clearTimeout(timers.get(el));
  function drop(){el.classList.remove('live');v.removeAttribute('src');v.load();v.remove()}
  if(release)drop();else if(!visible.has(el))timers.set(el,setTimeout(drop,1350));
}
function play(el){
  clearTimeout(timers.get(el));
  let v=el.querySelector('video');
  if(!v){
    if(leadLoop&&mosaic.contains(el)&&el.dataset.src.endsWith('/'+cover[0]+'.mp4')){
      v=leadLoop;leadLoop=null;
    }else v=document.createElement('video');
    v.muted=true;v.defaultMuted=true;v.loop=true;v.playsInline=true;
    v.setAttribute('aria-hidden','true');v.style.filter=el.querySelector('img').style.filter;
    v.onplaying=()=>el.classList.add('live');v.onerror=()=>el.classList.remove('live');
    const file=el.dataset.src.split('/').pop();
    if(mosaic.contains(el))v.poster='reel/'+file.replace('.mp4','-200.webp');
    const source=!viewer.contains(el)&&el.clientWidth<=300?'small/'+file:el.dataset.src;
    if(v.getAttribute('src')!==source)v.src=source;
    el.append(v);
  }
  if(v.paused)v.play().catch(()=>el.classList.remove('live'));
}
function refresh(){
  for(const el of visible){
    const active=viewer.open?viewer.contains(el):!directory.open;
    if(!document.hidden&&active&&!paused)play(el);else stop(el);
  }
}
const watch=new IntersectionObserver(entries=>{
  for(const e of entries){
    const el=e.target;
    if(e.intersectionRatio>=.16&&el.isConnected) visible.add(el);
    else{visible.delete(el);stop(el)}
  }
  schedule();
},{threshold:[0,.16]});
// Gate the wall separately because the browser's lazy loading margin can span several screens.
const approach=new IntersectionObserver(entries=>{
  for(const e of entries)if(e.isIntersecting){
    const art=e.target;
    const s=art.querySelector('source'),im=art.querySelector('img');
    s.srcset=s.dataset.set;im.src=im.dataset.file;
    approach.unobserve(art);
  }
},{rootMargin:'95px 0px'});
function replace(node,html){
  if(node===wall)approach.disconnect();
  for(const el of node.querySelectorAll('[data-src]')){watch.unobserve(el);visible.delete(el);stop(el,true)}
  node.innerHTML=html;
  if(node===wall)for(const el of node.querySelectorAll('.art'))approach.observe(el);
  for(const el of node.querySelectorAll('[data-src]'))watch.observe(el);
}
function art(f,mode='wall',large=false){
  const p=base(f),c=mode==='cover',full=mode==='stage';
  const widths=[...new Set([360,Math.min(800,f.w),f.w])].filter(w=>w<=f.w);
  const srcset=[tiny(f)+' 200w',...widths.map(w=>p+'-'+w+'.webp '+w+'w')].join(', ');
  const sizes=full?'100vw':c?'(max-width:760px) 24vw, 14vw':large?'(max-width:760px) 64vw, (max-width:1000px) 49vw, 32vw':'(max-width:760px) 32vw, (max-width:1000px) 24vw, 16vw';
  const source=c?'<source type="image/webp" srcset="'+tiny(f)+'">':'<source type="image/webp" srcset="'+srcset+'" sizes="'+sizes+'">';
  const delivery=mode==='wall'?source.replace('srcset=', 'data-set='):source;
  return '<span class="art" style="--w:'+f.w+'px;--h:'+f.h+'px" '+(f.clip?'data-src="'+p+'.mp4"':'')+'><picture>'+delivery+'<img '+(f.id===cover[0]&&c?'elementtiming="lead" fetchpriority="high" ':'')+'style="filter:'+filter(f)+'" '+(mode==='wall'?'loading="lazy" fetchpriority="low" decoding="async"':'')+' width="'+f.w+'" height="'+f.h+'" '+(mode==='wall'?'data-file':'src')+'="'+p+'.jpg" alt="'+esc(f.alt)+'"></picture></span>';
}
function tile(f,i,mode){
  const inWall=mode==='wall',tall=f.h/f.w>1.27,wide=f.w/f.h>1.45,large=inWall&&!tight&&!tall&&!wide&&i%(small.matches?12:13)===0;
  return '<button class="tile'+(large?' large':tall?' tall':wide?' wide':'')+'" data-id="'+f.id+'" aria-label="'+esc(f.alt)+'">'+art(f,mode,large)+(inWall?'<span class="caption">'+threads[f.t]+' <span>↗</span></span>':'')+'</button>';
}
function animate(node,from=.87){
  if(reduce.matches)return;
  const top=node.getBoundingClientRect().top;
  for(const [j,el] of [...node.children].slice(0,40).entries()){
    const r=el.getBoundingClientRect();const delay=(r.left+Math.abs(top-r.top))*0.13;
    el.animate([{transform:'scale('+from+')',opacity:.28},{transform:'scale(1)',opacity:1}],{duration:370,delay,fill:'backwards',easing:'cubic-bezier(.22,.8,.3,1)'});
  }
}
function poster(shuffle=false){
  const original=small.matches?phone:cover;
  let data=original.map(id=>byId.get(id));
  if(shuffle){
    const pool=items.filter(f=>Math.abs(f.h/f.w-1)<.01);
    for(let i=pool.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]]}
    data=pool.slice(0,data.length);
  }
  replace(mosaic,data.map((f,i)=>tile(f,i,'cover')).join(''));
  if(shuffle)animate(mosaic,.52);
}
function index(){
  if(!$('#contents').children.length)$('#contents').innerHTML=keys.map((k,i)=>{
    const examples=items.filter(f=>f.t===k).slice(0,7);
    return '<a href="'+pathOf(k)+'" class="entry"><small>'+fmt(i+1)+'</small><b>'+threads[k]+'</b><span>'+examples.map(f=>'<img alt="" style="filter:'+filter(f)+'" src="'+tiny(f)+'">').join('')+'</span><i>↗</i></a>'
  }).join('');
  directory.showModal();refresh();
}
function size(){
  const style=getComputedStyle(wall),n=Number(style.getPropertyValue('--cols'));
  wall.style.setProperty('--row',((wall.getBoundingClientRect().width-(n-1)*parseFloat(style.gap))/n)+'px');
}
function render(t,move=false){
  series=t;list=t==='all'?all:items.filter(f=>f.t===t);
  $('#section').innerHTML=names[t]+'<sup>'+list.length+'</sup>';
  const rail=$('#filters');
  rail.innerHTML=Object.keys(names).map(k=>'<a href="'+pathOf(k)+'" '+(k===t?'aria-current="page"':'')+'>'+names[k]+'</a>').join('');
  const selected=rail.querySelector('[aria-current]');
  rail.scrollLeft=selected.offsetLeft-rail.clientWidth/2+selected.offsetWidth/2;
  wall.classList.toggle('tight',tight);size();
  $('[data-action=roomy]').setAttribute('aria-pressed',!tight);$('[data-action=tight]').setAttribute('aria-pressed',tight);
  replace(wall,list.map((f,i)=>tile(f,i,'wall')).join(''));
  const next=keys[(keys.indexOf(t)+1)%keys.length];
  $('#next').href=pathOf(next);$('#next').textContent=names[next]+' ↗';
  if(move){gallery.scrollIntoView();$('#section').focus({preventScroll:true});animate(wall)}
}
function show(f,duo=false,dir=0){
  focused=f;paired=duo;const match=byId.get(f.pair);
  viewer.classList.remove('source');
  $('#compare').setAttribute('aria-pressed','false');$('#compare').textContent='Original';
  $('#compare').hidden=!(f.tone||(duo&&match.tone));
  $('#series').textContent=threads[f.t]+' ↗';
  const stage=$('#stage');
  replace(stage,duo?[f,match].map(x=>'<button class="duo" data-go="'+x.id+'">'+art(x,'stage')+'<strong>'+threads[x.t]+' ↗</strong></button>').join(''):art(f,'stage'));
  $('#position').textContent=fmt(list.indexOf(f)+1)+' / '+list.length;
  $('#echo').innerHTML=duo?'← Single view':'<img alt="" src="'+tiny(match)+'"> See echo ↗';
  if(!viewer.open)viewer.showModal();
  if(dir&&!reduce.matches)stage.animate([{transform:'translateX('+dir*6+'%)',opacity:.5},{transform:'none',opacity:1}],{duration:230,easing:'ease-out'});
  refresh();
}
function step(d){show(list[(list.indexOf(focused)+d+list.length)%list.length],paired,d)}
function closeAll(){if(viewer.open)viewer.close();if(directory.open)directory.close();refresh()}
function go(hash){
  closeAll();
  // Keep old video-only bookmarks working in the mixed gallery.
  if(hash==='#motion'){
    hash='#all';
    history.replaceState(history.state,'',hash);
  }
  const id=hash.slice(1);
  if(!id||id==='start'){window.scrollTo(0,0);return}
  if(id.startsWith('p/')){
    const f=byId.get(id.slice(2));if(f){render(f.t,true);show(f)}return;
  }
  const t=id.replace(/^t\//,'');
  if(Object.hasOwn(names,t))render(t,true);
}
function navigate(h){
  if(h!==location.hash)history.pushState(null,'',h);
  go(h);
}
const actions={
  index,close:closeAll,shuffle:()=>poster(true),motion:()=>{paused=!paused;updateMotion()},
  title:()=>{const clear=$('#cover').classList.toggle('clear'),btn=$('#uncover');btn.setAttribute('aria-pressed',clear);btn.title=clear?'Show title':'Hide title';btn.setAttribute('aria-label',btn.title)},
  roomy:()=>{tight=false;render(series,true)},tight:()=>{tight=true;render(series,true)},
  echo:()=>show(focused,!paired),compare:()=>{const original=viewer.classList.toggle('source');$('#compare').setAttribute('aria-pressed',original);$('#compare').textContent=original?'Edited':'Original'},
  next:()=>step(1),prev:()=>step(-1)
};
document.addEventListener('click',e=>{
  const b=e.target.closest('button,a');if(!b)return;
  const d=b.dataset;
  if(d.action)actions[d.action]();
  else if(d.id){const f=byId.get(d.id);if(mosaic.contains(b)){list=items.filter(o=>o.t===f.t)}else list=series==='all'?all:items.filter(o=>o.t===series);show(f)}
  else if(d.go){const f=byId.get(d.go);list=items.filter(o=>o.t===f.t);show(f,false,1);$('#series').focus({preventScroll:true})}
  else if(b.id==='series')navigate(pathOf(focused.t));
  else if(b.hash&&!e.metaKey&&!e.ctrlKey){e.preventDefault();navigate(b.hash)}
});
viewer.addEventListener('keydown',e=>{
  if(['ArrowLeft','ArrowRight','e','E'].includes(e.key)){e.preventDefault();e.key.toLowerCase()==='e'?actions.echo():step(e.key==='ArrowLeft'?-1:1)}
});
$('#stage').addEventListener('touchstart',e=>{swipe=e.touches.length===1?e.touches[0]:null},{passive:true});
$('#stage').addEventListener('touchend',e=>{
  if(!swipe)return;const end=e.changedTouches[0],dx=end.clientX-swipe.clientX;
  if(Math.abs(dx)>48&&Math.abs(dx)>1.3*Math.abs(end.clientY-swipe.clientY))step(dx<0?1:-1);
  swipe=null;
},{passive:true});
for(const el of [directory,viewer])el.addEventListener('close',()=>{if(el===viewer&&!el.open)replace($('#stage'),'');refresh()});
window.addEventListener('hashchange',()=>go(location.hash));
document.addEventListener('visibilitychange',refresh);
reduce.addEventListener('change',()=>{paused=reduce.matches;updateMotion()});
small.addEventListener('change',()=>{poster();render(series)});
new ResizeObserver(size).observe(wall);
poster();
const first=mosaic.querySelector('[data-src]');
if(first&&!paused&&!document.hidden&&!location.hash)play(first);
render('all');updateMotion();
if(location.hash)go(location.hash);
