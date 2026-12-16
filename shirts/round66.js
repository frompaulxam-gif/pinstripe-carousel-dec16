'use strict'
const $=id=>document.getElementById(id),par=new URLSearchParams(location.hash.slice(1)),room=par.get('r'),raw=par.get('k'),store='https://textdb.dev/api/data/ps-'+room+'-round66',key='venture-round66-'+room
let aes,D,macro,i=0,pv=0,wide=false,votes={},busy=false,queued=false,timer,original=false
const bytes=s=>Uint8Array.from(s.match(/../g),x=>parseInt(x,16)),dec=a=>new TextDecoder().decode(a)
async function openBox(b){return crypto.subtle.decrypt({name:'AES-GCM',iv:b.slice(0,12)},aes,b.slice(12))}
async function load(id){let r=await fetch(id+'.bin'+(id==='round66'||id==='round66-picks'?'?edition='+Date.now():''));if(!r.ok)throw Error();return openBox(new Uint8Array(await r.arrayBuffer()))}
let blobs=new Map(),waiting=new Map()
async function file(id){
 if(blobs.has(id))return blobs.get(id)
 if(!waiting.has(id))waiting.set(id,load(id).then(raw=>{let b=new Uint8Array(raw),type=b[0]===137?'image/png':b[0]===82?'image/webp':'image/jpeg',url=URL.createObjectURL(new Blob([raw],{type}));blobs.set(id,url);return url}).finally(()=>waiting.delete(id)))
 return waiting.get(id)
}
function requestSync(ms){clearTimeout(timer);timer=setTimeout(sync,ms)}
async function remote(){let r=await fetch(store+'?v='+Date.now(),{cache:'no-store',signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error();let box=await r.json();if(!Object.keys(box).length)return {};if(!box.payload)throw Error();return JSON.parse(dec(await openBox(Uint8Array.from(atob(box.payload),c=>c.charCodeAt(0)))))}
async function encrypt(text){let iv=crypto.getRandomValues(new Uint8Array(12)),b=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},aes,new TextEncoder().encode(text))),bin='';for(let x of [...iv,...b])bin+=String.fromCharCode(x);return JSON.stringify({payload:btoa(bin)})}
async function sync(){
 if(busy){queued=true;return}busy=true;clearTimeout(timer)
 try{let r=await remote();merge(r);let snap=JSON.parse(JSON.stringify(votes))
 if(Object.keys(snap).some(k=>snap[k].t>(r[k]?.t||0))){
 let body=await encrypt(JSON.stringify(snap)),res=await fetch(store,{method:'POST',body,headers:{'Content-Type':'application/json'},keepalive:true,signal:AbortSignal.timeout(12000)})
 if(!res.ok)throw Error()
 let check=await remote();if(!Object.keys(snap).every(k=>check[k]?.t>=snap[k].t))throw Error();merge(check)}
 if(JSON.stringify(votes)!==JSON.stringify(snap))queued=true
 $('state').textContent=queued?'Saving…':'Synced'
 }catch{$('state').textContent=local()?'Saved here · Retrying':'Offline · Save answers';requestSync(8000)}
 finally{busy=false;if(queued){queued=false;requestSync(50)}}
}
const A='ABCDEF',pairs=[],G=[],el=(tag,text,cls)=>{let x=document.createElement(tag);if(text!=null)x.textContent=text;if(cls)x.className=cls;return x},btn=(s,fn)=>{let b=el('button',s);b.onclick=fn;return b},panel=$('panel'),modal=$('modal'),on=(s,fn)=>$(s).onclick=fn
let keeps,early,at=0,side=0,fit=true,shown=0,detailsReady=false,last=-1,serial=0,historyStack=[],active,lock=false,expanded=-1
function current(){return pairs[at]}
function build(){
 D.forEach((d,k)=>{
 d.slot=k+1;if(!d.takes.length)return
 G.push(d);d.slot=k+1;d.start=pairs.length
 let seq=[0,1,2,3,4,5].map((n)=>(n+k)%6)
 for(let r=0;r<5;r++){
 for(let n=0;n<3;n++){
 let a=seq[n],b=seq[5-n];if((n+r+k)%2)[a,b]=[b,a]
 pairs.push({id:d.id+'-'+A[a]+A[b],d,a,b,num:3*r+n+1})}
 seq.splice(1,0,seq.pop())
 }
 $('groups').add(new Option(d.id==='Detail'?'Close-up':k+1+' · '+d.id,d.start))
 })
}
function local(){try{localStorage.setItem(key,JSON.stringify(votes));return true}catch{return false}}
function merge(r){for(let [k,v] of Object.entries(r))if(v?.t>(votes[k]?.t||0))votes[k]=v;local();status()}
function setVote(k,v){votes[k]={...votes[k],...v,t:Math.max(Date.now(),1+(votes[k]?.t||0))};local();status();$('state').textContent='Saving…';requestSync(220)}
function status(){
 let m=current();if(!m)return
 let n=pairs.filter(p=>votes[p.id]?.p).length
 $('progress').textContent=reviewed()?'Reviewed':n+' / '+pairs.length
 $('fill').style.width=reviewed()?'100%':n/pairs.length*100+'%'
 document.querySelectorAll('[data-p]').forEach(b=>{b.setAttribute('aria-pressed',votes[m.id]?.p===b.dataset.p);b.disabled=lock||(!detailsReady&&shown!==3)})
 $('next').textContent=reviewed()?'Results':votes[m.id]?.p?'Next ›':'Skip ›'
 $('notes').textContent='Notes'+([m.a,m.b].some(n=>votes[m.d.id+'-'+A[n]]?.note)?' •':'')
 $('back').disabled=!historyStack.length&&at===0
}
function score(d){
 let pts=[0,0,0,0,0,0],num=0
 for(let p of pairs.slice(d.start,d.start+15)){let v=votes[p.id]?.p;if(!v)continue;num++
 if(v==='a'||v==='both')pts[p.a]++
 if(v==='b'||v==='both')pts[p.b]++}
 let high=Math.max(...pts),wins=pts.flatMap((x,n)=>high&&x===high?[n]:[])
 return {pts,num,wins}
}
function skipped(p){return !votes[p.id]?.p&&selection?.skipped?.includes(p.id)}
function available(p){return !votes[p.id]?.p&&!skipped(p)}
function reviewed(){return !!selection?.skipped&&!pairs.some(available)}
function nextFree(n){for(let j=0;j<pairs.length;j++){let k=(n+j)%pairs.length;if(available(pairs[k]))return k}return -1}
function trimCache(){
 let used=new Set([...document.images].map(im=>im.dataset.h))
 for(let [h,u] of blobs){if(blobs.size<=14)break;if(used.has(h))continue;URL.revokeObjectURL(u);blobs.delete(h)}
}
async function paint(im,h){
 im.dataset.h=h
 let url=await file(h);if(im.dataset.h!==h||!im.isConnected)return
 if(im.src!==url)im.src=url;await im.decode();trimCache()
}
function image(h,label,focus){
 let im=el('img');im.alt=label
 if(focus){let [x,y,w]=focus;im.style.cssText='width:'+100/w+'%;left:'+(50-100*x/w)+'%;top:50%;transform:translateY('+(-100*y)+'%)'}
 im.dataset.h=h;lazy.observe(im);return im
}
const lazy=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){let im=e.target;lazy.unobserve(im);paint(im,im.dataset.h).catch(()=>im.alt='Tap to retry')}}),{rootMargin:'150px'})
// Normalised centres and crop widths for the original and the six blind takes.
// Fractions follow the source frame, independent of the optional 4:5 view.
function flapFocus(d,index){
 let [x,y,w]=d.focus
 w=({C117:.087,S05:.091,C07:.103,C145:.094,Detail:.53})[d.id]||w*.78
 if(d.id==='C22'&&index===1){x+=.007;y+=.033}
 if(d.id==='C72'&&index===1){x+=.002;y-=.009}
 if(d.id==='C77'&&index===1)x-=.011
 if(d.id==='C145')y-=.002
 return [x,y,w]
}
function enlarge(index){
 expanded=index
 const slot=$('inspect'),buttons=[...$('strip').children]
 slot.hidden=index<0
 slot.replaceChildren()
 buttons.forEach((b,i)=>b.setAttribute('aria-pressed',i===index))
 if(index<0)return
 const b=buttons[index],crop=b.querySelector('figure').cloneNode(true)
 slot.setAttribute('aria-label','Close enlarged '+b.textContent)
 slot.append(crop)
}
function renderStrip(m){
 const {d,a,b}=m,strip=$('strip')
 enlarge(-1);strip.replaceChildren()
 const entries=[
  [macro,'Real flap',[.483,.63,.53]],
  [d.orig,'Original flap',flapFocus(d,-1)],
  [d.takes[a].h,'Flap 1',flapFocus(d,a)],
  [d.takes[b].h,'Flap 2',flapFocus(d,b)]
 ]
 for(const [i,[hash,label,[x,y,w]]] of entries.entries()){
  const box=el('figure',null,'pending'),im=el('img'),button=btn('',()=>{
   if(box.className==='failed'){loadCrop();return}
   if(box.className)return
   if(expanded===i){enlarge(-1);return}
   enlarge(i)
   if(i>0)show(i===1?2:i-2)
  })
  im.alt=''
  im.style.cssText='width:'+100/w+'%;left:'+(50-100*x/w)+'%;top:50%;transform:translateY('+(-y*100)+'%)'
  button.setAttribute('aria-pressed','false')
  button.setAttribute('aria-controls','inspect')
  box.append(im);button.append(box,el('span',label));strip.append(button)
  async function loadCrop(){
   box.className='pending'
   try{
    await paint(im,hash)
    if(!button.isConnected)return
    box.className=''
    detailsReady=!strip.querySelector('.pending,.failed')
    status()
   }catch{box.className='failed'}
  }
  loadCrop()
 }
}
function go(n,record=true){
 if(n<0){results();return}
 if(record&&n!==at)historyStack.push(at)
 at=n;shown=0;side=0;lock=false;detailsReady=false;
 let m=current();$('groups').value=m.d.start;$('match').textContent='Pair '+m.num+'/15'
 try{localStorage.setItem(key+'-current',current().id)}catch{}
 status();show(0);renderStrip(m)
 window.scrollTo(0,0)
}
function pick(v){
 if(lock||(!detailsReady&&shown!==3))return
 let m=current(),n=at;lock=true;setVote(m.id,{p:v})
 setTimeout(()=>{if(at!==n)return;lock=false;status()
 let free=nextFree(at+1)
 if(free<0||score(m.d).num===15&&free>=0&&pairs[free].d!==m.d){results();return}
 go(free)},200)
}
function show(s){
 const detailIndex=s===2?1:s+2
 if(expanded>0&&expanded!==detailIndex){
  const target=$('strip').children[detailIndex]
  enlarge(target&&!target.firstChild.className?detailIndex:-1)
 }
 side=s
 let m=current(),d=m.d,h=s===2?d.orig:d.takes[s?m.b:m.a].h
 active=h;let token=++serial,im=$('photo')
 im.hidden=true;im.style.cssText='';im.alt=s===2?'Approved original':'Photo '+(s+1)
 $('frame').className=fit?'':'square'
 for(let [j,k] of ['one','two','orig'].entries())$(k).setAttribute('aria-pressed',s===j)
 $('crop').textContent=fit?'4:5':'Full'
 $('loader').textContent='Loading…'
 paint(im,h).then(()=>{if(token!==serial)return;im.hidden=false;$('loader').textContent='';if(s<2)shown|=1<<s;status()}).catch(()=>{if(token===serial)$('loader').textContent='Tap to retry'})
}
function open(title){
 lazy.disconnect();panel.replaceChildren();$('heading').textContent=title;if(!modal.open)modal.showModal();modal.scrollTop=0
}
function shut(){modal.close();panel.replaceChildren();lazy.disconnect();trimCache()}
function full(h,title,back){
 open(title)
 let im=image(h,title);im.className='big';panel.append(im)
 if(back)panel.append(btn('‹ Back',back))
 let a=el('a','Open original size');a.target='_blank';a.rel='noopener';a.style.marginLeft='12px';panel.append(a);file(h).then(src=>a.href=src).catch(()=>{})
}
function tile(grid,h,label,focus,action){let b=btn('',action);let box=el('figure',null,focus?'detail':'');box.append(image(h,label,focus));b.append(box,el('span',label));grid.append(b);return b}
function lineup(d,cloth=false){
 open((d.id==='Detail'?'Close-up':'Slide '+d.slot)+' · All flaps')
 let bar=el('div',null,'row')
 for(let [v,text] of [[false,'Top seam'],[true,'Fabric below']]){
  let b=btn(text,()=>lineup(d,v));b.setAttribute('aria-pressed',v===cloth);bar.append(b)
 }
 panel.append(bar)
 let g=el('div',null,cloth?'grid cloth':'grid');panel.append(g)
 let focus=d.focus
 if(cloth){
  let [x,y,w]=focus
  focus=[x,y+Math.min(w*.23,.095),w*1.18]
 }
 let add=(h,s,f)=>tile(g,h,s,f,()=>full(h,s,()=>lineup(d,cloth)))
 add(macro,'Real shirt',cloth?[.483,.72,.73]:[.483,.63,.57]);if(d.id!=='Detail')add(d.orig,'Approved '+d.id,focus);else add(macro,cloth?'Real shirt · detail':'Top seam · real shirt',cloth?[.47,.735,.44]:[.466,.585,.41])
 d.takes.forEach((t,i)=>{
  const [x,y]=flapFocus(d,i)
  add(t.h,'Take '+A[i],[x,y+(focus[1]-d.focus[1]),focus[2]])
 })
 panel.append(el('h3','Full frames'))
 g=el('div',null,'grid');panel.append(g)
 d.takes.forEach((t,i)=>add(t.h,'Take '+A[i],null))
 if(!reviewed()&&score(d).num!==15){panel.append(el('p','Models and prompts appear here once you finish all 15 pairs.'));return}
 panel.append(el('h3','How they were made'))
 d.takes.forEach((t,i)=>{let det=el('details');det.append(el('summary','Take '+A[i]+' · '+t.model+' · '+t.size.join(' × ')),el('pre',t.prompt));panel.append(det)})
}
function notes(){
 let m=current();open(m.d.id+' · Notes')
 for(let [n,i] of [m.a,m.b].entries()){
 let k=m.d.id+'-'+A[i],area=el('textarea');area.rows=3;area.placeholder='Face, flash, flap or stitching…';area.value=votes[k]?.note||'';area.oninput=()=>setVote(k,{note:area.value})
 let lab=el('label','Photo '+(n+1));lab.append(area);panel.append(lab)
 }panel.append(btn('Done',shut))
}
function comparison(){
 let stats={openai:0,ag:0,both:0,neither:0,rounds:0}
 for(let d of G){
 if(score(d).num!==15)continue
 stats.rounds++
 for(let m of pairs.slice(d.start,d.start+15)){
 let first=d.takes[m.a].model,second=d.takes[m.b].model
 if(first===second)continue
 let v=votes[m.id].p
 if(v==='both')stats.both++
 else if(v==='none')stats.neither++
 else if((v==='a'?first:second).startsWith('OpenAI'))stats.openai++
 else stats.ag++
 }
 }
 return stats
}
let selection=null
function prefer(d){
 const picked=selection?.sel[d.id]
 if(!picked)return null
 if(picked.note&&votes[picked.note]?.t!==picked.time)return null
 return picked
}
function chosen(d){
 if(!d.takes.length)return d.id==='T04'?{i:-1,why:'Original duffel'}:null
 const {num,wins,pts}=score(d),tie=votes[d.id+'-tie']?.pick
 if(num===15&&wins.length>1&&wins.includes(tie))return {i:tie,why:'Your tie-break'}
 const fav=prefer(d)
 if(fav)return {...fav,why:fav.why+(num===15&&wins.length===1&&wins[0]===fav.i?' · '+pts[fav.i]+'/5':'')}
 if(num===15&&wins.length===1)return {i:wins[0],why:'Winner · '+pts[wins[0]]+'/5'}
 return null
}
function currentPicks(){
 let array=[]
 for(const d of D){
  let pick=chosen(d)
  if(!pick)continue
  let {i,why}=pick,t=d.takes[i]
  array.push({id:d.id,label:d.id+(t?'-'+A[i]:' · Original'),h:t?.h||d.orig,why,model:t?.model||selection?.originals[d.id]||''})
 }
 for(const k of keeps)array.push({...k,label:k.id,why:'Kept'+(k.rating?' · '+k.rating+'/10':''),model:selection?.keptModel||''})
 if(selection)array.sort((a,b)=>selection.order.indexOf(a.id)-selection.order.indexOf(b.id))
 return array
}
function showPicks(){
 open('Your picks')
 let list=currentPicks()
 const seen=pairs.filter(m=>votes[m.id]?.p).length
 const saved=Object.values(votes).filter(v=>v.note?.trim()).length
 const line=el('div',null,'pickbar')
 line.append(el('span',(reviewed()?seen+' votes':seen+' / '+pairs.length+' pairs')+' · '+saved+' notes'),btn('Swipe '+list.length+' photos',()=>swipePicks(0)))
 panel.append(line)
 if(!selection)panel.append(el('p','Favourite data unavailable. Reload to see your full selection.'))
 if($('state').textContent!=='Synced')panel.append(el('p',$('state').textContent+' · Reopen your picks after syncing.'))
 let grid=el('div',null,'shelf');panel.append(grid)
 list.forEach((item,i)=>{
  let b=btn('',()=>swipePicks(i))
  b.append(image(item.h,item.label),el('strong',item.label),el('span',item.why));grid.append(b)
 })
 let tied=G.filter(d=>{let s=score(d);return s.num===15&&s.wins.length>1&&!chosen(d)})
 if(tied.length){
  panel.append(el('h3','Tied rounds'),el('p','These stay out of your picks until you choose. Scores stay the same.'))
  for(let d of tied){
   let {wins,pts}=score(d),wrap=el('div',null,'tiegrid')
   for(let n of wins){
    const label=d.id+'-'+A[n],h=d.takes[n].h,box=el('div')
    const see=btn('',()=>full(h,label,showPicks))
    see.append(image(h,label))
    box.append(see,btn('Use '+label+' · '+pts[n]+'/5',()=>{setVote(d.id+'-tie',{pick:n});showPicks()}))
    wrap.append(box)
   }
   panel.append(wrap)
  }
 }
 let stats=pairStats()
 panel.append(el('h3','Direct comparisons'),el('p','Antigravity '+stats.ag+' · OpenAI '+stats.openai+' · Neither '+stats.neither+' · Both '+stats.both),el('p','Includes all answered pairs between generators. Results also shows the score for completed rounds only.'))
 let bar=el('div',null,'row');bar.append(btn('Results',results),btn('All slides',()=>preview(0)));panel.append(bar)
}
function pairStats(){
 let q={ag:0,openai:0,neither:0,both:0}
 for(const m of pairs){
  const p=votes[m.id]?.p,one=m.d.takes[m.a],two=m.d.takes[m.b]
  if(!p||one.model===two.model)continue
  if(p==='none')q.neither++
  else if(p==='both')q.both++
  else q[(p==='a'?one:two).model.startsWith('OpenAI')?'openai':'ag']++
 }
 return q
}
function swipePicks(index){
 let list=currentPicks(),n=(index+list.length)%list.length,item=list[n]
 if(!item)return showPicks()
 open('Your picks · '+(n+1)+' / '+list.length)
 const prev=()=>swipePicks(n-1),next=()=>swipePicks(n+1),pic=image(item.h,item.label)
 pic.className='pickhero';swipe(pic,prev,next)
 const row=el('div',null,'row'),meta=el('div',null,'pickmeta')
 meta.append(el('strong',item.label),el('span',item.why))
 row.append(btn('‹',prev),meta,btn('›',next))
 const bar=el('div',null,'row')
 bar.append(btn('All picks',showPicks),btn('Full size',()=>full(item.h,item.label,()=>swipePicks(n))))
 panel.append(pic,row,el('p',item.model,'modelname'),bar)
}

function results(){
 open(reviewed()?'Round robin · Reviewed':'Round robin · '+pairs.filter(m=>votes[m.id]?.p).length+' / '+pairs.length)
 let free=nextFree(at);if(early)panel.append(el('p','Close-up round · The ten shirt rounds will follow here.'))
 if(free>=0)panel.append(btn('Continue voting ›',()=>{shut();go(free)}))
 panel.append(btn('Your picks',showPicks),btn('Preview carousel',()=>preview(0)),el('p','Your favourites and notes are included alongside completed winners. Each pick earns one point. Both gives each photo a point. Neither gives zero. A tied lead stays open for you.'))
 let stat=comparison()
 if(stat.rounds){
 panel.append(el('h3','OpenAI '+stat.openai+'   ·   Antigravity '+stat.ag),el('p','Across '+(stat.rounds*9)+' direct comparisons in completed rounds. Both '+stat.both+' · Neither '+stat.neither+'. Same-model pairs count only towards photo scores.'))
 }
 for(let d of D){
 if(!d.takes.length&&d.id!=='T04')continue
 if(!d.takes.length){panel.append(el('h3','8 · T04 · Original duffel retained'));continue}
 let {pts,num,wins}=score(d)
 panel.append(el('h3',d.slot+' · '+d.id+'   —   '+(reviewed()?num+' votes'+(num<15?' · '+(15-num)+' skipped':''):num+' / 15')))
 if(reviewed()&&num<15)panel.append(btn('See all six models and prompts',()=>lineup(d)))
 if(num===15){
 let winner=wins.length===1?'Winner '+A[wins[0]]:wins.length?'Joint leaders '+wins.map(i=>A[i]).join(' + '):'No picks · original retained'
 panel.append(btn('See all six models and prompts',()=>lineup(d)));panel.append(el('p',winner+'   ·   '+Math.max(...pts)+' / 5 points'))
 if(wins.length>1)panel.append(el('p','Choose a tied photo below for the preview. Your points stay the same.'))
 let g=el('div',null,'grid');panel.append(g)
 wins.forEach(n=>{let h=d.takes[n].h;tile(g,h,d.id+' · '+A[n]+' · '+d.takes[n].model,null,()=>full(h,d.id+' · '+A[n],results))
 if(wins.length>1){let k=d.id+'-tie',b=btn('Use '+A[n],()=>{setVote(k,{pick:n});results()});b.setAttribute('aria-pressed',votes[k]?.pick===n);panel.append(b)}})
 }
 if(num>0)panel.append(el('p',pts.map((x,i)=>A[i]+' '+x).join('   ·   ')))
 let det=el('details'),list=el('div',null,'list');det.append(el('summary','Review pairs'),list);panel.append(det)
 pairs.slice(d.start,d.start+15).forEach((p,j)=>{let v=votes[p.id]?.p;let b=btn((j+1)+' · '+A[p.a]+' vs '+A[p.b]+(v?' ✓ '+({a:A[p.a],b:A[p.b],both:'both',none:'neither'})[v]:skipped(p)?' · Skipped':''),()=>{shut();go(d.start+j)});list.append(b)})
 }
}
function preview(j){
 let d=D[j]||{takes:[],id:'D6'},h=d.orig,cap='Approved original'
 if(d.takes.length){
  let p=chosen(d)
  if(p){h=p.i<0?d.orig:d.takes[p.i].h;cap=p.i<0?'Original preferred':'Take '+A[p.i]+' · '+p.why}
  else if(score(d).wins.length>1&&score(d).num===15)cap='Tie pending · original'
 }
 let order=[...D,...keeps];if(j>=D.length){h=order[j].h;cap=order[j].id+' · Kept'}
 open('Carousel · '+(j+1)+' / '+order.length)
 let prev=()=>preview((j+order.length-1)%order.length),next=()=>preview((j+1)%order.length),bar=el('div',null,'row')
 let im=image(h,cap);im.style.cssText='display:block;width:min(100%,57dvh);object-fit:cover;aspect-ratio:4/5;margin:auto';swipe(im,prev,next);bar.append(btn('‹',prev),el('span',j>=D.length?cap:d.id+' · '+cap),btn('›',next));panel.append(im,bar,btn('Your picks',showPicks),btn('Results',results),el('p','Full preview with favourites, completed winners and both D6 keeps. Other slots show their originals.'))
}
function swipe(x,left,right){
 let start
 x.addEventListener('touchstart',e=>{start=e.touches.length===1?e.touches[0]:null},{passive:true})
 x.addEventListener('touchend',e=>{if(!start)return;let t=e.changedTouches[0],dx=t.clientX-start.clientX,dy=t.clientY-start.clientY;start=null;if(Math.abs(dx)>35&&Math.abs(dx)>Math.abs(dy)*1.2){last=Date.now();dx<0?right():left()}},{passive:true})
}
async function start(){
 if(!room||!raw)throw Error()
 aes=await crypto.subtle.importKey('raw',bytes(raw),'AES-GCM',false,['decrypt','encrypt'])
 let packet=JSON.parse(dec(await load('round66')));keeps=packet.keeps;early=packet.early;D=packet.data;macro=packet.macro;build()
 try{votes=JSON.parse(localStorage.getItem(key)||'{}')}catch{}
 let prev=0;try{prev=Math.max(0,pairs.findIndex(p=>p.id===localStorage.getItem(key+'-current')))}catch{}
 if(!pairs[prev])prev=0
 let localStart=nextFree(prev)
 go(localStart<0?prev:localStart,false)
 $('groups').onchange=e=>{let n=+e.target.value,j=pairs.slice(n,n+15).findIndex(available);go(n+Math.max(0,j))}
 for(let [s,id] of ['one','two','orig'].entries())on(id,()=>show(s))
 on('extra',()=>{let n=G[G.length-1].start;let j=pairs.slice(n,n+15).findIndex(available);go(n+Math.max(0,j))})
 on('keeps',()=>{open('D6 · Saved keeps');let g=el('div',null,'grid');panel.append(g);for(let k of keeps)tile(g,k.h,k.id+(k.rating?' · '+k.rating+'/10':''),null,()=>full(k.h,k.id,()=>$('keeps').click()));panel.append(el('p','Already kept. These two photos are outside the new vote.'))})
 on('crop',()=>{fit=!fit;show(side)})
 on('inspect',()=>enlarge(-1))
 $('more').addEventListener('click',()=> $('more').hidePopover())
 $('frame').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();$('frame').click()}}
 on('close',shut);on('lineup',()=>lineup(current().d));on('scores',results);on('preview',()=>preview(0));on('notes',notes)
 on('frame',()=>{if(Date.now()-last<400)return;if($('photo').hidden){show(side);return}full(active,current().d.id+' · '+$('photo').alt)})
 swipe($('frame'),()=>show(side===0?1:0),()=>show(side===1?0:1))
 on('back',()=>go(historyStack.length?historyStack.pop():Math.max(0,at-1),false))
 on('next',()=>{let n=nextFree(at+1);if(n===at||n<0)results();else go(n)})
 on('sync',sync)
 on('rules',()=>{open('How to vote');for(let s of ['Ten shirt photos and a close-up. Three OpenAI and three Antigravity takes per round. Each take faces the other five once. That makes 15 pairs per photo and 165 in total. The solo duffel stays at slide 8.','Swipe between photos or compare the four flap details under the voting buttons. Pick 1 or 2 for one point, Both for one point each or Neither for zero. Skipped comparisons carry no points. Back lets you change a vote.','Original shows the source photo. Tap any flap to enlarge it below the photo. Tap it again to close. All flaps shows every take with the real shirt. Notes follow each photo.','Results shows your scores and every pair. Select a tied leader for your preview. Unselected slides show the originals. Wait for Synced before switching devices.'])panel.append(el('p',s))})
 document.querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>pick(b.dataset.p))
 on('export',()=>{let u=URL.createObjectURL(new Blob([JSON.stringify({votes,comparison:comparison(),rounds:G.map(d=>({id:d.id,...score(d)}))},null,2)],{type:'application/json'}));let a=el('a');a.href=u;a.download='Venture-rounds.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),3000)})
 document.onkeydown=e=>{if(modal.open)return;if(e.target.tagName==='SELECT')return;if(e.key==='ArrowLeft'||e.key==='1')show(0);if(e.key==='ArrowRight'||e.key==='2')show(1)}
 addEventListener('online',sync);document.addEventListener('visibilitychange',()=>{if(document.hidden)sync();else requestSync(180)})
 if(early){$('extra').hidden=true;$('more').append(el('p','Close-up round available now. The ten shirt rounds will follow here.'))}
 on('shortlist',showPicks)
 let first=at
 const restore=load('round66-picks').then(async b=>{
  const data=JSON.parse(dec(b))
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(room))
  if([...new Uint8Array(hash)].map(n=>n.toString(16).padStart(2,'0')).join('')===data.scope)selection=data
 }).catch(()=>{})
 await Promise.all([sync(),restore])
 status()
 if((reviewed()||new URLSearchParams(location.search).get('view')==='picks')&&!modal.open&&at===first){showPicks();return}
 if(first===at&&shown!==3&&expanded<0&&!modal.open&&votes[pairs[first].id]?.p){let n=nextFree(first);if(n>=0)go(n,false);else results()}
}
start().catch(()=>{$('match').textContent='Reopen the full private review link.';$('state').textContent='Unable to load'})
