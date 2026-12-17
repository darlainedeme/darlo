'use strict';
(() => {
const $=s=>document.querySelector(s), $$=(s,node=document)=>Array.from(node.querySelectorAll(s));
const {series,covers,phone}=WEAVE, {items,mix}=DARLO, byId=new Map(items.map(f=>[f.id,f]));
const html=document.documentElement,wall=$('#wall'),viewer=$('#viewer'),directory=$('#directory'),stage=$('#stage'),mosaic=$('#mosaic'),cover=$('#cover'),gallery=$('#gallery'),filters=$('#filters');
const reduce=matchMedia('(prefers-reduced-motion: reduce)'), mobile=matchMedia('(max-width:700px)'), tablet=matchMedia('(max-width:1000px)');
const fmt=x=>String(x).padStart(2,'0'),esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
const local=document.body.hasAttribute('data-private');
const keys=Object.keys(series),groups=['All',...new Set(keys.map(k=>series[k].group))];
const label=k=>k==='all'?'All work':series[k].label;
const path=k=>k==='all'?'#all':'#t/'+k;
const belongs=new Map(items.map(f=>[f.id,[]]));
for(const k of keys)for(const id of series[k].works)belongs.get(id).push(k);
if(local)for(const f of items)if(!belongs.get(f.id).length){
  series[f.t].works.push(f.id);belongs.get(f.id).push(f.t);
}
const count=k=>k==='all'?mix.length:series[k].works.length;
const link=(k,current)=>'<a href="'+path(k)+'"'+(k===current?' aria-current="true"':'')+'>'+esc(label(k))+'</a>';
const src=f=>(f.id.startsWith('f')?'frames/':'reel/')+f.id;
const tiny=id=>'reel/'+id+'-200.webp';
const filter=f=>grade[f.tone]||'none';
const thumbs=(ids,n)=>'<span class="thumbs">'+ids.slice(0,n).map(id=>'<img alt="" width="200" height="200" loading="lazy" decoding="async" style="filter:'+filter(byId.get(id))+'" src="'+tiny(id)+'">').join('')+'</span>';
let active='all',list=mix,tight=false,theme=0,themeIndex=0,drawn=false,deck=[],selected,paired,swipe,customPair,group='All';
let paused=reduce.matches,layoutKey='',heroShown=false,visible=new Map(),running=new Set(),rotation=0,sched=0;
const grid=(cols,rows=cols,gap=1.3)=>'<svg aria-hidden="true" viewBox="0 0 28 22">'+Array.from({length:cols*rows},(_,i)=>'<rect x="'+(i%cols*(28+gap)/cols)+'" y="'+(Math.floor(i/cols)*(22+gap)/rows)+'" width="'+((28+gap)/cols-gap)+'" height="'+((22+gap)/rows-gap)+'"/>').join('')+'</svg>';
$('#sun').innerHTML=Array.from({length:14},(_,i)=>'<rect x="18" y="0" width="4" height="14.75" transform="rotate('+i*360/14+' 20 20)"/>').join('');
$('#nt').textContent=keys.length;$('#na').textContent=items.length;
$('[data-do=roomy]').innerHTML=grid(2,2,2.4);$('[data-do=tight]').innerHTML=grid(4,4,1.4);
const editions=['Contact sheet','Double take','After dark','Spectrum'];
const routes=['contact','double','night','spectrum'];
const coverName=document.createElement('span');coverName.id='coverName';
const icons=[grid(4,3,1.4),grid(2,1,2.2),'<svg viewBox="0 0 28 22" aria-hidden="true"><path style="fill:currentColor;stroke:none" d="M17 0A11 11 0 1 0 25 16Q11 18 17 0M23 2l1 4 4 1-4 1-1 4-1-4-4-1 4-1Z"/></svg>',grid(5,1,1.5)];
$('#editions').innerHTML=editions.map((name,i)=>'<button data-theme-id="'+i+'" title="'+name+'" aria-label="'+name+' cover">'+icons[i]+'</button>').join('');
$('#editions').prepend(coverName);
$('.explore').setAttribute('aria-label','Explore threads');
const stepMotion=()=>!paused&&!reduce.matches;
function reveal(el,delay=0,dx=0){
  if(!stepMotion())return;
  el.animate([{opacity:.15,transform:'translate3d('+dx+'px,12px,0) scale(.98)'},{opacity:1,transform:'none'}],
    {duration:420,delay,fill:'backwards',easing:'cubic-bezier(.2,.78,.26,1)'});
}
// A bounded set of silent players. Rotate through equally visible loops in dense walls.
const timers=new WeakMap();
function stop(el,release=false){
  running.delete(el);clearTimeout(timers.get(el));
  const v=el.querySelector('video');if(!v)return;
  v.onplaying=null;v.pause();
  if(!release&&viewer.open&&stage.contains(el))return;
  const drop=()=>{if(running.has(el))return;el.classList.remove('live');v.removeAttribute('src');v.load();v.remove()};
  if(release)drop();else timers.set(el,setTimeout(drop,480));
}
function play(el){
  clearTimeout(timers.get(el));let v=el.querySelector('video');
  if(!v){
    v=document.createElement('video');v.defaultMuted=true;v.muted=true;v.playsInline=true;v.loop=true;v.autoplay=true;
    v.setAttribute('aria-hidden','true');v.disablePictureInPicture=true;v.style.filter=el.querySelector('img').style.filter;
    v.onerror=()=>el.classList.remove('live');
    v.src=el.dataset.clip;
    el.append(v);
  }
  running.add(el);
  v.onplaying=()=>{if(running.has(el))el.classList.add('live')};
  v.play().catch(()=>{if(v.isConnected&&running.has(el))el.classList.remove('live')});
}
function refresh(){
  sched=0;
  const max=mobile.matches?4:tablet.matches?6:8;
  let candidates=[];
  if(!document.hidden&&!paused&&!directory.open){
    if(viewer.open)candidates=$$('.art[data-clip]',stage);
    else {
      const scored=[...visible.entries()].filter(([e])=>e.isConnected&&!stage.contains(e))
        .map(([el,ratio])=>({el,ratio,d:Math.abs(el.getBoundingClientRect().top-innerHeight*.38)}));
      candidates=scored.sort((a,b)=>Math.round(b.ratio*3)-Math.round(a.ratio*3)||a.d-b.d).map(x=>x.el);
    }
  }
  const next=new Set(candidates.slice(0,max));
  for(const el of running)if(!next.has(el))stop(el,!(viewer.open&&stage.contains(el))&&(document.hidden||!visible.has(el)||candidates.length>max));
  for(const el of next)if(!running.has(el))play(el);
  clearTimeout(rotation);
  // Keep the centre playing. Change only two clips at a time on a long pause.
  if(candidates.length<=max)return;
  const standby=candidates.slice(max),players=candidates.slice(0,max);
  const advance=()=>{
    if(sched||paused||viewer.open||directory.open||document.hidden)return;
    const total=Math.min(2,standby.length);
    for(let i=0;i<total;i++){
      const off=players.shift(),on=standby.shift();
      stop(off,true);standby.push(off);
      if(visible.has(on))play(on);
      players.push(on);
    }
    rotation=setTimeout(advance,3800);
  };
  rotation=setTimeout(advance,4500);
}
function schedule(){if(!sched)sched=requestAnimationFrame(refresh)}
const clips=new IntersectionObserver(list=>{
  for(const e of list){
    if(e.isIntersecting&&e.intersectionRatio>=.14&&e.target.isConnected)visible.set(e.target,e.intersectionRatio);
    else visible.delete(e.target);
  }
  schedule();
},{threshold:[0,.14,.55,.96]});
function load(el){
  const im=el.querySelector('img');
  if(!im.dataset.srcset)return;
  im.srcset=im.dataset.srcset;im.src=im.dataset.file;
  delete im.dataset.srcset;delete im.dataset.file;
}
const near=new IntersectionObserver(entries=>{
  for(const e of entries)if(e.isIntersecting){load(e.target);near.unobserve(e.target)}
},{rootMargin:'500px 0px'});
// The wall owns stable, accessible buttons. Only materialize the media for nearby rows.
const rowsNear=new IntersectionObserver(entries=>{
  for(const entry of entries){
    const row=entry.target;
    if(!row.isConnected)continue;
    if(entry.isIntersecting){
      for(const b of row.children){
        if(b.firstElementChild)continue;
        const d=b.dataset;
        b.innerHTML=art(d.id,'wall',d.size)+
        '<span class="caption" aria-hidden="true">'+(active==='all'?esc(label(byId.get(d.id).t)):fmt(+d.n+1))+'<i>↗</i></span>';
        const el=b.firstElementChild;
        load(el);
        if(el.dataset.clip)clips.observe(el);
      }
    }
  }
},{rootMargin:'460px 0px'});
const rowsFar=new IntersectionObserver(entries=>{
  for(const entry of entries){
    const row=entry.target;
    if(entry.isIntersecting||!row.isConnected||!row.querySelector('.art'))continue;
    for(const btn of row.children){
      const el=btn.firstElementChild;
      if(el&&el.dataset.clip){clips.unobserve(el);visible.delete(el);stop(el,true)}
      btn.replaceChildren();
    }
  }
},{rootMargin:'1850px 0px'});
function replace(node,markup){
  if(node===wall){rowsNear.disconnect();rowsFar.disconnect()}
  for(const el of $$('.art',node)){
    near.unobserve(el);
    if(el.dataset.clip){clips.unobserve(el);visible.delete(el);stop(el,true)}
  }
  node.innerHTML=markup;
  if(node===wall){
    for(const row of node.children){rowsNear.observe(row);rowsFar.observe(row)}
    schedule();return;
  }
  for(const el of $$('.art',node)){
    if(el.querySelector('img').dataset.srcset)near.observe(el);
    if(el.dataset.clip&&!stage.contains(el))clips.observe(el);
  }
  schedule();
}
function motion(){
  if(paused)hideTrace();
  scheduleScroll();
  for(const b of [$('#motion'),$('#freeze')]){
    b.textContent=b.id==='motion'?(paused?'Resume motion':'Pause motion'):(paused?'Resume':'Pause');
    b.setAttribute('aria-label',b.id==='motion'?b.textContent:(paused?'Resume videos':'Pause videos'));
  }
  refresh();
}
function art(id,mode,width,lead=false){
  const f=byId.get(id),base=src(f),full=mode==='stage',low=mode==='cover'&&theme!==1;
  const ww=[...new Set([360,Math.min(800,f.w),f.w])].filter(w=>w<=f.w&&(!low||w<=360));
  const set=[tiny(id)+' 200w',...ww.map(w=>base+'-'+w+'.webp '+w+'w')].join(',');
  const attr=full||lead?'':'data-',fallback=low?tiny(id):base+'.jpg';
  const movie=full||mode==='cover'&&theme===1?base+'.mp4':'small/'+id+'.mp4';
  return '<span class="art" style="--w:'+f.w+'px;--h:'+f.h+'px"'+(f.clip?' data-clip="'+movie+'"':'')+'><img width="'+f.w+'" height="'+f.h+'" style="filter:'+filter(f)+'" alt="'+esc(f.alt)+'" sizes="'+width+'" '+attr+'srcset="'+set+'" '+(attr?'data-file':'src')+'="'+fallback+'" decoding="async"'+(lead?' fetchpriority="high"':'')+'></span>';
}
function tile(id,mode,width,i){
  const f=byId.get(id),isWall=mode==='wall',desc=esc(f.alt);
  const start='<button class="tile" data-id="'+id+'" style="--ratio:'+(f.w/f.h)+'" aria-label="'+desc+'"';
  return isWall?start+' data-size="'+width+'" data-n="'+i+'"></button>':start+'>'+art(id,mode,width,i<2)+'</button>';
}
function shuffle(a){
  const b=[...a];
  for(let i=b.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[b[i],b[j]]=[b[j],b[i]]}
  return b;
}
let machine=0,traceTimer;
function mate(b){
  const tiles=Array.from(mosaic.children);
  return (theme===0&&!themeIndex&&tiles.find(el=>el.dataset.id===WEAVE.rhymes[b.dataset.id]))||tiles[tiles.indexOf(b)^1];
}
function hideTrace(){
  clearTimeout(traceTimer);cover.classList.remove('tracing');
  for(const el of $$('.active',mosaic))el.classList.remove('active');
}
function trace(b){
  hideTrace();
  if(theme!==0||!stepMotion()||!matchMedia('(hover:hover)').matches||!b)return;
  traceTimer=setTimeout(()=>{
    if(!b.isConnected||window.scrollY>cover.clientHeight*.38)return;
    const other=mate(b);
    if(!other)return;
    const point=x=>[x.offsetLeft+x.clientWidth*.5,x.offsetTop+x.clientHeight*.5];
    const [x,y]=point(b),[u,v]=point(other),h=Math.min(48,b.clientHeight*.28);
    const cord=$('#cord path');cord.setAttribute('d','M'+x+' '+y+' C'+[x+(u-x)*.35,y-h,x+(u-x)*.65,v+h,u,v].join(' '));
    [b,other].forEach((el,i)=>{el.classList.add('active');const p=$$('#cord circle')[i];const [cx,cy]=point(el);p.setAttribute('cx',cx);p.setAttribute('cy',cy)});
    cover.classList.add('tracing');
    const len=cord.getTotalLength();cord.style.strokeDasharray=len;
    cord.animate([{strokeDashoffset:len},{strokeDashoffset:0}],{duration:450,easing:'ease-out'});
  },230);
}
mosaic.addEventListener('pointerover',e=>{if(e.pointerType==='mouse'&&machine)trace(e.target.closest('.tile'))});
mosaic.addEventListener('pointermove',e=>{if(!machine&&e.pointerType==='mouse'){machine=1;trace(e.target.closest('.tile'))}});
mosaic.addEventListener('pointerleave',hideTrace);
function setCover(next,remix=false,animate=true){
  hideTrace();machine=0;drawn=true;
  const changed=theme!==next;theme=next;
  coverName.textContent=editions[theme];
  if(animate&&mobile.matches&&stepMotion())coverName.animate([{opacity:0},{opacity:1,offset:.15},{opacity:1,offset:.8},{opacity:0}],{duration:1300});
  if(changed)themeIndex=0;
  if(remix)themeIndex++;
  html.dataset.theme=String(theme);
  const phoneSize=mobile.matches,mid=tablet.matches;
  let data=theme===0&&phoneSize?phone:covers[theme];
  let n=theme===0?(phoneSize?24:mid?30:32):theme===1?2:mid&&!phoneSize?24:18;
  let cols=theme===0?(phoneSize?4:mid?6:8):theme===1?(phoneSize?1:2):phoneSize?3:6;
  if(theme===0&&themeIndex){
    if(remix||!deck.length){
      const p=shuffle(covers[1]),used=new Set(p.flat()),extras=shuffle(mix.filter(x=>!used.has(x)));
      for(const id of extras){const other=byId.get(id).pair;if(!other||used.has(id)||used.has(other)||other===id)continue;used.add(id);used.add(other);p.push([id,other]);if(p.length>=48)break}
      deck=shuffle(p).slice(0,16).flat();
    }
    data=deck;
  }
  if(theme===1)data=data[themeIndex%data.length];
  if(theme===2&&themeIndex){
    const off=themeIndex*5%data.length;data=[...data.slice(off),...data.slice(0,off)];
  }
  if(theme===3){
    const lanes=Array.from({length:6},(_,i)=>data.filter((_,j)=>j%6===i));
    if(n===24)WEAVE.spectrumExtra.forEach((id,i)=>lanes[i].push(id));
    const shift=themeIndex%6;
    data=Array.from({length:n},(_,i)=>{
      const l=(i%cols+shift+(phoneSize&&i>=9?3:0))%6;
      const pool=lanes[l];return pool[(Math.floor(i/cols)+themeIndex)%pool.length];
    });
  }
  replace(mosaic,data.slice(0,n).map((id,i)=>tile(id,'cover',Math.ceil(99/cols)+'vw',i)).join(''));
  $('#letter').hidden=theme===1||theme===3;$('.stamp').hidden=theme!==1;
  for(const b of $$('#editions button'))b.setAttribute('aria-pressed',+b.dataset.themeId===theme);
  if(animate&&stepMotion()){
    [...mosaic.children].forEach((b,i)=>{
      const row=Math.floor(i/cols),col=i%cols;
      if(theme===3)b.animate([{transform:'translateY('+(col%2?'-':'')+'32%)',opacity:.48},{transform:'none',opacity:1}],{easing:'cubic-bezier(.2,.75,.3,1)',duration:480,delay:28*col+row*10,fill:'backwards'});
      else reveal(b,Math.min(230,(col+row)*23),theme===1?(i?24:-24):0);
    });
    if(theme===2)$('h1 svg').animate([{opacity:.4},{opacity:.95,offset:.33},{opacity:.71,offset:.54},{opacity:1}],{duration:720});
  }
  if(animate)$('meta[name=theme-color]').content=['#10100f','#f6f3e9','#0c0810','#141413'][theme];
  if(animate)$('#status').textContent=editions[theme]+' cover'+(themeIndex?' '+(themeIndex+1):'');
  scheduleScroll();
}


// Partition the whole sequence before drawing. All rows claim their full width.
// Each image has the same height as its neighbours and stays in reading order.
function partition(length){
  const phone=mobile.matches,mid=tablet.matches;
  const ideal=tight?(phone?4:mid?6:8):(phone?2:mid?3:4);
  const min=phone?2:mid?3:tight?5:3;
  
  if(active==='takes'&&!tight&&length===16)return Array(length/(phone?2:4)).fill(phone?2:4);
  if(phone&&!tight&&length>=12){
    const r=[];
    let left=length-3;
    while(left>0){
      const q=left===3||left>=5&&r.length%3===1?3:2;
      r.push(q);left-=q;
    }
    return [...r,3];
  }
  const count=Math.max(1,Math.min(Math.floor(length/min),Math.round(length/ideal)));
  const result=Array(count).fill(Math.floor(length/count));
  for(let i=0;i<length%count;i++)result[Math.floor((i+.5)*count/(length%count))]++;
  if(!tight&&!phone&&ideal===4&&active!=='takes'){
    for(let i=0;i+2<count;i+=3)if(result[i]===4&&result[i+1]===4){
      result[i]=i%2?5:3;result[i+1]=i%2?3:5;
    }
  }
  return result;
}
function positionRail(rail,activeEl){
  if(!activeEl)return;
  rail.scrollLeft+=activeEl.getBoundingClientRect().left-rail.getBoundingClientRect().left-rail.clientWidth/2+activeEl.clientWidth/2;
}
function fillWall(animate=false){
  let start=0;
  const rows=partition(list.length);
  const key=[active,tight,rows.join('.')].join(':');
  if(layoutKey===key)return;
  layoutKey=key;
  wall.classList.toggle('tight',tight);
  wall.classList.toggle('duets',active==='takes'&&!tight);
  $('[data-do=roomy]').setAttribute('aria-pressed',!tight);
  $('[data-do=tight]').setAttribute('aria-pressed',tight);
  const html=rows.map(n=>{
    const part=list.slice(start,start+n),total=part.reduce((a,id)=>a+byId.get(id).w/byId.get(id).h,0);
    return '<div class="strip">'+part.map(id=>tile(id,'wall',Math.ceil(97*(byId.get(id).w/byId.get(id).h)/total)+'vw',start++)).join('')+'</div>';
  }).join('');
  replace(wall,html);
  if(animate)[...wall.children].slice(0,4).forEach((e,i)=>reveal(e,42*i));
}
function suggestions(k){
  const pool=keys.filter(x=>x!==k);
  const primary=k==='all'?['takes','words']:pool.map(x=>{
    const overlap=series[x].works.filter(id=>list.includes(id)).length;
    return [x,overlap/Math.sqrt(count(k)*count(x))];
  }).sort((a,b)=>b[1]-a[1]).map(pair=>pair[0]);
  const used=new Set(k==='all'?[]:list),out=[];
  for(const x of primary){
    const fresh=series[x].works.filter(id=>!used.has(id));
    if(fresh.length<5)continue;
    out.push('<a class="suggest" href="'+path(x)+'">'+thumbs(fresh,5)+'<b>'+esc(label(x))+'<span>↗</span></b></a>');
    for(const id of fresh.slice(0,5))used.add(id);
    if(out.length===2)break;
  }
  $('#related').innerHTML='<h3>'+$('.knot').outerHTML+(k==='all'?'Explore threads':'Follow another thread')+'</h3>'+out.join('');
}
function render(k,move=false){
  active=k;list=k==='all'?mix:series[k].works;
  $('#heading').innerHTML=esc(label(k))+'<sup>'+list.length+'</sup>';
  document.title='Darlo / '+(local?'Private picks / ':'')+(k==='all'?'Threads':label(k));
  filters.innerHTML=['all',...keys].map(x=>link(x,k)).join('');
  fillWall(move);suggestions(k);
  if(move)positionRail(filters,filters.querySelector('[aria-current=true]'));
  if(move){gallery.scrollIntoView({block:'start'});$('#heading').focus({preventScroll:true});scheduleScroll()}
}
function directoryList(){
  const pool=keys.filter(k=>group==='All'||series[k].group===group);
  $('#browse').innerHTML='Threads<sup>'+pool.length+'</sup>';
  for(const b of $$('#groups button'))b.setAttribute('aria-pressed',b.dataset.group===group);
  $('#entries').innerHTML=pool.map(k=>'<a class="entry" href="'+path(k)+'"><span class="num">'+fmt(keys.indexOf(k)+1)+'</span><b>'+esc(label(k))+'</b><span class="group-count">'+count(k)+'</span>'+thumbs(series[k].works,7)+'<span class="arrow">↗</span></a>').join('');
  directory.scrollTop=0;
}
$('#groups').innerHTML=groups.map(x=>'<button data-group="'+x+'">'+x+'</button>').join('');
function openIndex(){
  group='All';directoryList();directory.showModal();$('#groups').scrollLeft=0;refresh();
  [...$('#entries').children].slice(0,8).forEach((b,i)=>reveal(b,i*22));
}
let context='all',sequence=mix;
function show(id,duo=false,dir=0){
  const f=byId.get(id),other=customPair||(context==='takes'?sequence[sequence.indexOf(id)^1]:f.pair);
  selected=id;paired=duo&&!!other;
  viewer.classList.remove('source');
  const compare=$('#compare');
  compare.setAttribute('aria-pressed','false');compare.textContent='Original';
  compare.hidden=!(f.tone||(paired&&byId.get(other).tone));
  $('#back').textContent=label(context);
  const pathset=new Set([...belongs.get(id),...(paired?belongs.get(other):[])]);
  $('#joins').innerHTML=[...pathset].map(k=>link(k,context)).join('');
  $('#joins').scrollLeft=0;
  replace(stage,paired?[id,other].map(x=>'<button class="pair" data-go="'+x+'">'+art(x,'stage',mobile.matches?'90vw':'50vw')+'<strong>'+esc(label(byId.get(x).t))+' ↗</strong></button>').join(''):art(id,'stage','(max-width:760px) 100vw, min(94vw,92vh)'));
  $('#position').textContent=fmt(sequence.indexOf(id)+1)+' / '+sequence.length;
  $('#echo').hidden=!other;
  $('#echo').innerHTML=paired?'← Single view':'<img alt="" src="'+tiny(other)+'">See echo ↗';
  $('#freeze').hidden=!stage.querySelector('[data-clip]');
  if(!viewer.open)viewer.showModal();
  if(dir)reveal(stage,0,dir*14);
  refresh();
}
function launch(id,where,duo=false,match=null){
  context=where;sequence=context==='all'?mix:series[context].works;customPair=match;
  show(id,duo);
}
function step(d){
  customPair=null;
  show(sequence[(sequence.indexOf(selected)+d+sequence.length)%sequence.length],paired,d);
}
function closeAll(){
  if(directory.open)directory.close();
  if(viewer.open)viewer.close();
  schedule();
}
function go(hash,initial=false){
  closeAll();
  if(hash==='#motion'){hash='#all';history.replaceState(null,'',hash)}
  const id=hash.slice(1);
  const style=id.startsWith('cover/')?routes.indexOf(id.slice(6)):-1;
  if(style>=0)setCover(style,false,!initial);
  if(!id||id==='start'||style>=0){
    if(!drawn)setCover(theme,false,false);
    if(initial||active!=='all')render('all');
    window.scrollTo({top:0,behavior:!initial&&stepMotion()&&scrollY<innerHeight*2?'smooth':'instant'});
    return;
  }
  if(id.startsWith('p/')&&byId.has(id.slice(2))){
    const f=byId.get(id.slice(2));render(f.t,true);launch(f.id,f.t);return;
  }
  const k=id.replace(/^t\//,'');
  render(Object.hasOwn(series,k)?k:'all',true);
}
function navigate(hash){
  if(location.hash!==hash)history.pushState(null,'',hash);
  go(hash);
}
function resizeWall(){
  const first=$$('.strip',wall).find(row=>row.getBoundingClientRect().bottom>130);
  const id=first?.firstElementChild?.dataset.id,offset=first?.getBoundingClientRect().top;
  const old=layoutKey;fillWall(false);
  if(old!==layoutKey&&id&&offset<innerHeight&&offset>-innerHeight){
    const el=wall.querySelector('[data-id="'+id+'"]');
    if(el)window.scrollBy(0,el.getBoundingClientRect().top-offset);
  }
}
const actions={
  index:openIndex,close:closeAll,back:()=>navigate(path(context)),
  title:()=>{const clear=cover.classList.toggle('clear'),b=$('#letter');b.setAttribute('aria-pressed',clear);b.title=clear?'Show lettering':'Hide lettering';b.setAttribute('aria-label',b.title)},
  shuffle:()=>{hideTrace();setCover(theme,true)},
  pair:()=>{const [a,b]=covers[1][themeIndex%covers[1].length];launch(a,byId.get(a).t,true,b)},
  motion:()=>{paused=!paused;motion()},
  compare:()=>{const orig=viewer.classList.toggle('source');$('#compare').setAttribute('aria-pressed',orig);$('#compare').textContent=orig?'Edited':'Original'},
  echo:()=>show(selected,!paired),next:()=>step(1),prev:()=>step(-1),
  roomy:()=>{tight=false;fillWall(true)},tight:()=>{tight=true;fillWall(true)},
  more:()=>{const end=filters.scrollLeft+filters.clientWidth>=filters.scrollWidth-5;filters.scrollTo({left:end?0:filters.scrollLeft+filters.clientWidth*.82,behavior:stepMotion()?'smooth':'instant'})}
};
document.addEventListener('click',e=>{
  const b=e.target.closest('a,button');if(!b||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
  const d=b.dataset;
  if(d.do)actions[d.do]();
  else if(d.group){group=d.group;directoryList();positionRail($('#groups'),b)}
  else if(d.themeId!==undefined){
    setCover(+d.themeId,theme===+d.themeId);
    history.replaceState(null,'','#cover/'+routes[theme]);
  }
  else if(d.id){
    const onCover=mosaic.contains(b);
    const other=onCover&&theme<2?mate(b)?.dataset.id:null;
    hideTrace();launch(d.id,onCover?byId.get(d.id).t:active,false,other);
  }
  else if(d.go){customPair=null;if(!sequence.includes(d.go)){context=byId.get(d.go).t;sequence=series[context].works}show(d.go,false,1);$('#back').focus({preventScroll:true})}
  else if(b.hash){e.preventDefault();navigate(b.hash)}
});
viewer.addEventListener('keydown',e=>{
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();step(e.key==='ArrowLeft'?-1:1)}
  if(e.key.toLowerCase()==='e'&&!$('#echo').hidden){e.preventDefault();actions.echo()}
});
stage.addEventListener('touchstart',e=>{swipe=e.touches.length===1?e.touches[0]:null},{passive:true});
stage.addEventListener('touchend',e=>{
  if(!swipe)return;
  const end=e.changedTouches[0],dx=end.clientX-swipe.clientX;
  if(Math.abs(dx)>46&&Math.abs(dx)>1.3*Math.abs(end.clientY-swipe.clientY))step(dx<0?1:-1);
  swipe=null;
},{passive:true});
for(const node of [viewer,directory])node.addEventListener('close',()=>{
  if(node===viewer&&!viewer.open){replace(stage,'')}
  refresh();
});
let scrollFrame=0,cH=0,wallTop=0,wallHeight=0;
const progress=document.createElement('i');progress.id='threadProgress';$('#switch').append(progress);
new ResizeObserver((entries)=>{wallHeight=entries[0].contentRect.height;wallTop=wall.offsetTop;scheduleScroll()}).observe(wall);
function scheduleScroll(){
  if(scrollFrame)return;
  scrollFrame=requestAnimationFrame(()=>{
    scrollFrame=0;
    const t=Math.min(1,Math.max(0,scrollY/Math.max(1,cH*.58)));
    $('.top').classList.toggle('scrolled',scrollY>3);
    if(!stepMotion()){
      progress.style.transform='scaleX(0)';
      if(cover.style.getPropertyValue('--veil')==='1'&&cover.style.getPropertyValue('--lift')==='0px')return;
      cover.style.setProperty('--veil',1);cover.style.setProperty('--scale',1);cover.style.setProperty('--lift','0px');return;
    }
    progress.style.transform='scaleX('+Math.max(0,Math.min(1,(scrollY+innerHeight-wallTop)/Math.max(wallHeight,1)))+')';
    $('#sun').style.setProperty('--turn',(scrollY*.092%360).toFixed(2)+'deg');
    if(scrollY<cH+200||heroShown){
      heroShown=scrollY<cH;
      cover.style.setProperty('--veil',Math.max(0,1-t*1.28));
      cover.style.setProperty('--scale',1-.16*t);
      cover.style.setProperty('--lift',Math.round(t*72)+'px');
    }
  });
}
new ResizeObserver(entries=>{cH=entries[0].contentRect.height;scheduleScroll()}).observe(cover);
new IntersectionObserver(es=>{if(es[0].isIntersecting&&!drawn)setCover(theme,false,false)},{rootMargin:'80px 0px'}).observe(cover);
function recalc(){if(drawn)setCover(theme,false,false);resizeWall();scheduleScroll()}
mobile.addEventListener('change',recalc);tablet.addEventListener('change',recalc);
reduce.addEventListener('change',()=>{paused=reduce.matches;motion();scheduleScroll()});
window.addEventListener('scroll',scheduleScroll,{passive:true});
window.addEventListener('hashchange',()=>go(location.hash));
document.addEventListener('visibilitychange',refresh);
window.addEventListener('pagehide',()=>{clearTimeout(rotation);for(const el of running)stop(el,true)});
window.addEventListener('pageshow',schedule);
history.scrollRestoration='manual';
go(location.hash,true);motion();scheduleScroll();
})();
