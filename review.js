'use strict'
const $=id=>document.getElementById(id),feed=$('feed'),sheet=$('sheet'),editor=$('editor'),zoom=$('zoom')
const hash=new URLSearchParams(location.hash.slice(1)), room=hash.get('r')||''
const store=/^[a-f0-9]{32}$/.test(room)?'https://textdb.dev/api/data/ps-'+room:''
const key=CONFIG.key+':'+(store?room:'local'),fields=['votes','notes','ratings','likes','cart','background','person','shirt','hat','bag','lighting','overall','duels']
let all=[],group='all',items=[],index=0,filter='All',undoStack=[],eId,timeout,saving=false,pending=false,saveTimer,goTimer,revision=0
const state=Object.fromEntries(fields.map(f=>[f,{}]))
const carousel=$('carousel'),groups=[...$('groups').querySelectorAll('[data-group]')]
const liked=id=>!!state.likes[id]?.v,added=id=>!!state.cart[id]?.v&&vote(id)!=='D'
const pos=id=>state.cart[id]?.position||0
const order=()=>all.map(i=>i.id).filter(added).sort((a,b)=>pos(a)-pos(b)||state.cart[a].t-state.cart[b].t||a.localeCompare(b))
let selected='',stripSig='',seqSig=''
const defaults={votes:{v:''},notes:{all:'',shots:{}},ratings:{n:0},likes:{v:false},cart:{v:false,position:0}}
const aspects={background:'Background',person:'Person',shirt:'Shirt',hat:'Hat',bag:'Bag',lighting:'Lighting',overall:'Overall'}
const parts=Object.keys(aspects)
for(const f of parts)defaults[f]={v:0}
const mark=(id,f)=>state[f][id]?.v||0
const markText=v=>v===1?'Real':v===-1?'Off':'Unrated'
const bags=new Set([2,3,6,9,14,17,21,26,31,38,39,40,45,49,54,57,58,63,64,65,66,67,69,72,76,77,79,84,87,89,90])
const visibleBag=id=>bags.has(+number(id))||all.find(x=>x.id===id)?.bag===true
const hasHat=id=>all.find(x=>x.id===id)?.group==='take25'
const relevant=id=>parts.filter(f=>(f!=='bag'||visibleBag(id))&&(f!=='hat'||hasHat(id)))
const allGood=id=>relevant(id).every(f=>mark(id,f)===1)
const tagged=id=>parts.some(f=>mark(id,f)!==0)
const node=(name,t='')=>{const x=document.createElement(name);x.textContent=t;return x}
function drawTags(id){
 $('parts').dataset.hat=hasHat(id)?'yes':'no'
 $('parts').dataset.bag=visibleBag(id)?'yes':'no'
 for(const b of $('parts').children){
  const f=b.dataset.part,v=mark(id,f)
  b.dataset.val=v;b.hidden=f==='hat'&&!hasHat(id)||f==='bag'&&hasHat(id)&&!visibleBag(id);b.disabled=b.hidden||f==='bag'&&!visibleBag(id)
  b.setAttribute('aria-label',aspects[f]+' · '+markText(v))
  b.setAttribute('aria-pressed',v===1?'true':v===-1?'mixed':'false')
  b.firstChild.textContent=b.disabled?'–':v===1?'✓':v===-1?'×':''
 }
 $('markall').setAttribute('aria-pressed',allGood(id))
 $('markall').textContent=allGood(id)?'Clear all':'All real'
}
for(const f of parts){
 const b=node('button');b.dataset.part=f;b.append(node('span'),node('b',aspects[f]))
 b.onclick=()=>{
  const id=idAt(index)
  if(!ready(id))return
  const was=mark(id,f)
  update(id,f,{v:was===1?-1:was===-1?0:1})
 }
 $('parts').append(b)
}
$('markall').onclick=()=>{
 const id=idAt(index);if(!ready(id))return
 const v=allGood(id)?0:1
 change(id,Object.fromEntries(relevant(id).map(f=>[f,{v}])))
}
let scopeReal='all',sample=null
function reviewThumb(x){
 const b=node('button'),img=new Image()
 img.loading='lazy';img.src='thumbs/'+x.id+'.jpg';img.alt='Photo '+number(x.id)
 b.append(img,node('span',number(x.id)+(score(x.id)?' · '+score(x.id)+'/10':'')))
 b.onclick=()=>{$('results').close();jump(x.id)}
 return b
}
const reviewedForStudy=x=>!!(score(x.id)||vote(x.id)==='D'||mark(x.id,'overall'))
function breakdown(){
 const pool=all.filter(x=>scopeReal==='all'||x.group===scopeReal)
 const scores=pool.map(x=>score(x.id)).filter(Boolean)
 const count=pool.filter(x=>tagged(x.id)).length
 $('totals').textContent=count+' of '+pool.length+' tagged · '+(scores.length? (scores.reduce((a,b)=>a+b,0)/scores.length).toFixed(1)+'/10 from '+scores.length+(scores.length===1?' score':' scores'):'No scores yet')
 const table=$('breakdown');table.replaceChildren()
 for(let h of ['Category','✓ Real','× Off','Real %'])table.append(node('b',h))
 for(let f of parts){
  if(f==='hat'&&!pool.some(x=>hasHat(x.id)))continue
  table.append(node('span',aspects[f]))
  let ns=[]
  for(let v of [1,-1]){
   const n=pool.filter(x=>mark(x.id,f)===v).length;ns.push(n)
   const b=node('button',String(n));b.disabled=!n;b.dataset.val=v
   b.setAttribute('aria-label',aspects[f]+' · '+markText(v)+' · '+n)
   b.setAttribute('aria-pressed',sample?.f===f&&sample?.v===v)
   b.onclick=()=>{sample=sample?.f===f&&sample.v===v?null:{f,v};breakdown()}
   table.append(b)
  }
  table.append(node('span',ns[0]+ns[1]?Math.round(ns[0]*100/(ns[0]+ns[1]))+'%':'—'))
 }
 const ex=$('examples');ex.replaceChildren()
 if(sample){
  ex.append(node('h3',aspects[sample.f]+' · '+markText(sample.v)))
  const t=node('div');t.className='minis'
  for(const x of pool.filter(x=>mark(x.id,sample.f)===sample.v))t.append(reviewThumb(x))
  ex.append(t)
 }
 const tests=$('tests');tests.replaceChildren()
 const sets=[...new Set(pool.map(x=>x.series).filter(Boolean))].sort()
 if(sets.length){
  tests.append(node('h3','Compare the study'),node('p','Score, mark Overall or kill all three photos to reveal the variations in each set.'))
  for(const set of sets){
   let xs=pool.filter(x=>x.series===set),rated=xs.filter(reviewedForStudy)
   const d=node('details'),head=node('summary','Set '+set+' · '+rated.length+'/'+xs.length+' reviewed')
   d.append(head)
   const done=rated.length===xs.length
   if(done)d.append(node('p',xs[0].focus))
   for(let x of xs){
    let r=node('div');r.className='condition'
    let desc=node('div'),marks=parts.filter(f=>mark(x.id,f)).map(f=>aspects[f]+(mark(x.id,f)===1?' ✓':' ×'))
    if(score(x.id))marks.unshift(score(x.id)+'/10');if(vote(x.id))marks.push(label[vote(x.id)])
    desc.append(node('b','Photo '+number(x.id)+(done?' · '+x.condition:'')),node('p',marks.join(' · ')||'No tags'))
    r.append(reviewThumb(x),desc);d.append(r)
   }
   tests.append(d)
  }
 }
 for(const b of $('scope').children)b.setAttribute('aria-pressed',b.dataset.scope===scopeReal)
}
for(const b of $('scope').children)b.onclick=()=>{scopeReal=b.dataset.scope;sample=null;breakdown()}
$('insights').onclick=()=>{clearTimeout(goTimer);sample=null;scopeReal=['study','next','take24','take25'].includes(group)?group:'all';breakdown();$('results').showModal();$('results').scrollTop=0}
$('backReal').onclick=()=>$('results').close()
$('saveData').onclick=()=>{
 const cols=['Photo','ID','Set','Variable','Treatment','Rating','Decision','Like','Carousel',...Object.values(aspects),'Notes']
 const hidden=new Set(all.filter(x=>x.series&&!reviewedForStudy(x)).map(x=>x.series))
 const lines=[cols,...all.map(({id,series,focus,condition})=>[number(id),id,series,hidden.has(series)?'':focus,hidden.has(series)?'':condition,score(id)||'',label[vote(id)],liked(id)?'Yes':'',added(id)?order().indexOf(id)+1:'',...parts.map(f=>mark(id,f)?markText(mark(id,f)):''),note(id)])]
 const escape=v=>{let s=String(v??'');if(/^\s*[=+@-]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'}
 const a=node('a');a.download='pinstripe-realism.csv'
 a.href=URL.createObjectURL(new Blob(['\uFEFF'+lines.map(r=>r.map(escape).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}))
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}

const vote=id=>state.votes[id]?.v||'',score=id=>state.ratings[id]?.n||0,note=id=>state.notes[id]?.all||''
const badge=id=>{
 const row=all.find(x=>x.id===id)
 if(row?.group==='take25')return 'New · '+number(id)
 if(row?.group==='take24')return 'Photo · '+number(id)
 if(row?.group==='next')return 'Photo · '+number(id)
 if(row?.group==='study')return 'Study · '+number(id)
 if(row?.group==='flash')return 'Flash · '+number(id)
 if(row?.group==='test')return 'Shirt test '+(all.filter(x=>x.group==='test').findIndex(x=>x.id===id)+1)+'/5'
 if(row?.group==='edit')return 'Edit · '+number(id)
 return ''
}
const label={K:'Keep',D:'Kill','':''},idAt=i=>items[i]?.id,done=id=>!!(score(id)||vote(id)||mark(id,'overall')),kept=id=>vote(id)==='K'
const photo=id=>'media/'+id+'.webp',unrated=id=>!score(id)&&vote(id)!=='D'
const fmt=i=>String(i+1).padStart(2,'0')
const number=id=>fmt(all.findIndex(x=>x.id===id))
function status(t,bad=false){$('pairSync').textContent=t;$('sync').textContent=t;$('sync').classList.toggle('warn',bad)}
function toast(t){$('toast').textContent=t;$('toast').classList.add('show');clearTimeout(timeout);timeout=setTimeout(()=>$('toast').classList.remove('show'),850)}
function persist(){try{localStorage.setItem(key,JSON.stringify({...state,pending}))}catch(e){status('Storage full',true)}}
function merge(other){
 for(const [k,r] of Object.entries(other?.duels||{})){
  const ids=k.split('_')
  if(ids.length===2&&ids.every(id=>all.some(x=>x.id===id))&&Number.isFinite(r?.t)&&r.t>(state.duels[k]?.t||0)&&[...ids,'both','none',''].includes(r.v))state.duels[k]=r
 }
 for(const f of fields.filter(x=>x!=='duels'))for(const {id} of all){
  const r=other?.[f]?.[id]
  if(!r||!Number.isFinite(r.t)||r.t<=(state[f][id]?.t||0))continue
  if(f==='votes'&&!Object.hasOwn(label,r.v))continue
  if(f==='ratings'&&!(Number.isInteger(r.n)&&r.n>=0&&r.n<=10))continue
  if(f==='notes'&&typeof r.all!=='string')continue
  if(f==='likes'&&typeof r.v!=='boolean')continue
  if(f==='cart'&&(typeof r.v!=='boolean'||!Number.isFinite(r.position)))continue
  if(parts.includes(f)&&![-1,0,1].includes(r.v))continue
  state[f][id]=r
 }
}
async function get(){
 const r=await fetch(store+'?t='+Date.now(),{cache:'no-store',signal:AbortSignal.timeout(10000)})
 if(!r.ok)throw Error('store unavailable')
 const j=await r.json()
 if(!j?.votes||typeof j.votes!=='object')throw Error('empty reply')
 return j
}
function queue(ms=470){
 if(!store){status('On device');return}
 clearTimeout(saveTimer);status('Saving…');saveTimer=setTimeout(sync,ms)
}
async function sync(){
 if(saving||!store||!navigator.onLine){if(!navigator.onLine)status('Offline · saved here',true);return}
 saving=true
 try{
  const old=await get()
  merge(old)
  // A store may be overwritten by another device between read and write.
  // Reconcile only missed changes, including explicit removals.
  if(fields.some(k=>Object.entries(state[k]).some(([id,r])=>r.t>(old[k]?.[id]?.t||0))))pending=true
  persist();paint()
  const rev=revision
  if(pending){
   const data={...old,ts:new Date().toISOString(),clips:all.length}
   for(const k of fields)data[k]={...old[k],...state[k]}
   const sent=await fetch(store,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),keepalive:true,signal:AbortSignal.timeout(12000)})
   if(!sent.ok)throw Error('write')
   const current=await get()
   for(const k of fields)for(const [id,val] of Object.entries(data[k]))if((current[k]?.[id]?.t||0)<val.t)throw Error('unconfirmed')
   merge(current);pending=revision!==rev;persist();paint()
  }
  if(pending)queue();else status('Synced')
 }catch(e){
  status('Saved here · retrying',true)
  clearTimeout(saveTimer);saveTimer=setTimeout(sync,7000)
 }finally{saving=false}
}
function change(id,patch,remember=true){
 clearTimeout(goTimer)
 const before={},after={}
 for(const [field,data] of Object.entries(patch)){
  const prev=state[field][id]
  before[field]=prev||defaults[field]
  const t=Math.max(Date.now(),(prev?.t||0)+1)
  state[field][id]={...data,t};after[field]=t
 }
 if(remember){
  undoStack.push({id,before,after})
  if(undoStack.length>150)undoStack.shift()
 }
 pending=!!store;revision++;persist();paint();queue()
}
function update(id,f,values,remember=true){change(id,{[f]:values},remember)}
function drawStrip(parent,ids,current){
 const scroll=parent.scrollLeft
 parent.replaceChildren()
 ids.forEach((id,i)=>{
  const button=document.createElement('button'),img=new Image()
  button.dataset.id=id;button.setAttribute('aria-label','Slide '+(i+1)+', photo '+number(id))
  button.setAttribute('aria-current',String(id===current))
  img.src='thumbs/'+id+'.jpg';img.alt='';img.draggable=false
  button.append(img);button.onclick=()=>showCart(id);parent.append(button)
 })
 parent.scrollLeft=scroll
 const active=parent.querySelector('[aria-current=true]')
 active?.scrollIntoView({block:'nearest',inline:'nearest'})
}
function drawCart(){
 const ids=order(),current=idAt(index)
 $('cartCount').textContent=ids.length;$('openCart').disabled=!ids.length
 const sig=ids.join('|')+':'+(ids.includes(current)?current:'')
 if(stripSig!==sig){stripSig=sig;drawStrip($('strip'),ids,current)}
 if(!carousel.open)return
 if(!ids.length){carousel.close();return}
 if(!ids.includes(selected))selected=ids[0]
 const i=ids.indexOf(selected),nextSig=ids.join('|')+':'+selected
 if(seqSig!==nextSig){
  seqSig=nextSig;drawStrip($('sequence'),ids,selected)
  const img=$('preview').querySelector('img')
  if(img.getAttribute('src')!==photo(selected))img.src=photo(selected)
  img.alt='Photo '+number(selected)
 }
 $('position').textContent=(i+1)+' / '+ids.length
 $('moveLeft').disabled=i===0;$('moveRight').disabled=i===ids.length-1
}
function showCart(id){
 clearTimeout(goTimer);selected=id
 if(!carousel.open)carousel.showModal()
 drawCart()
}
function move(dir){
 const ids=order(),i=ids.indexOf(selected),dest=i+dir
 if(i<0||dest<0||dest>=ids.length)return
 ids.splice(i,1)
 const a=ids[dest-1],b=ids[dest]
 const position=a&&b?(pos(a)+pos(b))/2:a?pos(a)+1024:pos(b)-1024
 if((a&&position<=pos(a))||(b&&position>=pos(b))){
  // Concurrent additions can tie. Break the tie without dropping a slide.
  ids.splice(dest,0,selected)
  const changes=ids.map((id,j)=>({id,position:(j+1)*1024})).filter(x=>pos(x.id)!==x.position)
  const before=changes.map(({id})=>[id,state.cart[id]])
  for(const x of changes)state.cart[x.id]={v:true,position:x.position,t:Math.max(Date.now(),state.cart[x.id].t+1)}
  undoStack.push({id:selected,positions:before.map(([id,val])=>[id,val,state.cart[id].t])})
  pending=!!store;revision++;persist();paint();queue()
 }else update(selected,'cart',{v:true,position})
}
$('moveLeft').onclick=()=>move(-1)
$('moveRight').onclick=()=>move(1)
$('openCart').onclick=()=>showCart(order()[0])
$('closeCart').onclick=()=>carousel.close()
carousel.onclose=()=>{seqSig='';$('preview').querySelector('img').removeAttribute('src')}
$('preview').onclick=()=>{carousel.close();jump(selected)}
$('remove').onclick=()=>{
 const ids=order(),id=selected,i=ids.indexOf(id)
 selected=ids[i+1]||ids[i-1]||''
 update(id,'cart',{v:false,position:pos(id)})
}
function ready(id){return id&&feed.children[index]?.querySelector('img')?.naturalWidth}
$('like').onclick=()=>{
 const id=idAt(index);if(!ready(id))return
 update(id,'likes',{v:!liked(id)})
}
$('add').onclick=()=>{
 const id=idAt(index);if(!ready(id)||vote(id)==='D')return
 const ids=order(),v=!added(id),position=v?(ids.length?pos(ids.at(-1))+1024:1024):pos(id)
 update(id,'cart',{v,position})
 toast(v?'Added · '+order().length:'Removed')
}
function setGroup(value,at){
 clearTimeout(goTimer)
 const subset=all.filter(x=>value==='all'||x.group===value)
 if(!subset.length)return
 group=value;items=subset
 for(const b of groups)b.setAttribute('aria-pressed',String(group===b.dataset.group))
 const selectedTab=groups.find(b=>b.dataset.group===group);if(selectedTab)selectedTab.scrollIntoView({block:'nearest',inline:'nearest'})
 feed.replaceChildren(...items.map(({id},i)=>{
  const s=document.createElement('div');s.className='frame';s.dataset.index=i;s.dataset.id=id;return s
 }))
 go(Math.max(0,items.findIndex(x=>at?x.id===at:!done(x.id))))
}
groups.forEach(b=>b.onclick=()=>{if(group!==b.dataset.group)setGroup(b.dataset.group)})
function jump(id){
 const i=items.findIndex(x=>x.id===id)
 if(i>=0)go(i);else setGroup('all',id)
}
function paint(){
 pairCount()
 const id=idAt(index);if(!id)return
 const n=items.filter(i=>done(i.id)).length
 drawTags(id)
 $('tag').hidden=!badge(id)
 $('tag').textContent=badge(id)
 $('counter').textContent=fmt(index)+' / '+items.length
 $('kept').textContent=all.filter(i=>kept(i.id)).length
 $('bar').firstElementChild.style.width=(100*n/items.length)+'%'
 $('undo').disabled=!undoStack.length;$('prev').disabled=index===0
 $('skip').textContent=index===items.length-1?'Picks':'Skip'
 for(const b of $('ratings').children)b.setAttribute('aria-pressed',String(+b.value===score(id)))
 for(const b of document.querySelectorAll('[data-v]'))b.setAttribute('aria-pressed',String(b.dataset.v===vote(id)))
 $('note').setAttribute('aria-pressed',String(!!note(id).trim()))
 $('like').setAttribute('aria-pressed',String(liked(id)))
 const active=added(id)
 $('add').setAttribute('aria-pressed',String(active))
 $('add').setAttribute('aria-label',active?'Remove from carousel':'Add to carousel')
 $('add').querySelector('span').textContent=active?'Added':'Add'
 $('add').disabled=vote(id)==='D'
 $('add').querySelector('path').setAttribute('d',active?'M4 12L9 17L20 6':'M12 5v14M5 12h14')
 drawCart()
 if(sheet.open)list()
}
function activate(n,force=false){
 if(!force&&index===n)return
 index=n;clearTimeout(goTimer)
 for(const [i,s] of [...feed.children].entries()){
  const gap=Math.abs(i-n)
  if(gap>1){if(s.firstChild)s.replaceChildren();continue}
  if(s.firstChild)continue
  const img=new Image();img.alt='Photo '+number(idAt(i));img.draggable=false;img.decoding='async'
  img.fetchPriority=gap?'low':'high';img.src=photo(idAt(i))
  img.onerror=()=>{if(s.isConnected&&s.firstChild===img){const retry=document.createElement('button');retry.textContent='Reload photo';retry.onclick=()=>{s.replaceChildren();activate(index,true)};s.replaceChildren(retry)}}
  img.onclick=()=>{if(i!==index)return;zoom.classList.remove('detail');$('zoom').querySelector('img').src=img.src;zoom.showModal()}
  s.appendChild(img)
 }
 paint()
}
function go(i){
 clearTimeout(goTimer)
 if(i>=items.length)return openPicks()
 const n=Math.max(0,i)
 feed.scrollTo({top:n*feed.clientHeight,behavior:'instant'});activate(n,true)
}
function cast(v){
 const id=idAt(index);if(!id||!feed.children[index]?.querySelector('img')?.naturalWidth)return
 const next=vote(id)===v?'':v
 const patch={votes:{v:next}}
 if(next==='D')patch.cart={v:false,position:pos(id)}
 change(id,patch);toast(next?label[next]:'Cleared')
 if(next)goTimer=setTimeout(()=>{if(idAt(index)===id)go(index+1)},290)
}
function rate(n){
 const id=idAt(index);if(!id||!feed.children[index]?.querySelector('img')?.naturalWidth)return
 const val=score(id)===n?0:n;update(id,'ratings',{n:val});toast(val?val+' / 10':'Score cleared')
}
function undo(){
 const entry=undoStack.pop();if(!entry)return
 const {id,before,after,positions}=entry
 if(positions){
  if(positions.some(([i,,t])=>state.cart[i]?.t!==t)){paint();return toast('Order changed elsewhere')}
  for(const [i,val] of positions)update(i,'cart',val,false)
 }else{
  if(Object.keys(before).some(k=>state[k][id]?.t!==after[k])){paint();return toast('Changed elsewhere')}
  change(id,before,false)
 }
 const restored=positions?positions.map(([i])=>[i,'cart']):Object.keys(before).map(k=>[id,k])
 for(const [item,field] of restored){
  for(let j=undoStack.length-1;j>=0;j--){
   const u=undoStack[j],p=field==='cart'&&u.positions?.find(x=>x[0]===item)
   if(p){p[2]=state[field][item].t;break}
   if(u.id===item&&u.after?.[field]){u.after[field]=state[field][item].t;break}
  }
 }
 jump(id);toast('Undone')
}
for(let i=10;i>0;i--){
 const b=document.createElement('button');b.textContent=i;b.value=i;b.setAttribute('aria-label','Realism '+i+' out of 10');b.onclick=()=>rate(i)
 $('ratings').appendChild(b)
}
for(const b of document.querySelectorAll('[data-v]'))b.onclick=()=>cast(b.dataset.v)
$('undo').onclick=undo;$('prev').onclick=()=>go(index-1);$('next').onclick=$('skip').onclick=()=>go(index+1)
$('note').onclick=()=>{
 clearTimeout(goTimer);eId=idAt(index);$('label').textContent='Notes · '+number(eId)
 $('text').value=note(eId);editor.showModal();$('text').focus()
}
$('text').oninput=()=>update(eId,'notes',{all:$('text').value,shots:{}},false)
editor.onclose=()=>{if(pending)queue(0)}
zoom.querySelector('button').onclick=()=>zoom.close()
zoom.querySelector('img').onclick=e=>{
 const rect=e.target.getBoundingClientRect(),x=(e.clientX-rect.left)/rect.width,y=(e.clientY-rect.top)/rect.height
 if(zoom.classList.toggle('detail'))zoom.scrollTo(zoom.scrollWidth*x-zoom.clientWidth/2,zoom.scrollHeight*y-zoom.clientHeight/2)
}
zoom.onclose=()=>zoom.querySelector('img').removeAttribute('src')
const filters={All:()=>true,Tagged:tagged,New:id=>all.find(x=>x.id===id)?.group==='take25','104–127':id=>all.find(x=>x.id===id)?.group==='take24','93–103':id=>all.find(x=>x.id===id)?.group==='next',Study:id=>all.find(x=>x.id===id)?.group==='study',Flash:id=>all.find(x=>x.id===id)?.group==='flash','Shirt tests':id=>all.find(x=>x.id===id)?.group==='test',Liked:liked,Kept:kept,Carousel:added,Killed:id=>vote(id)==='D',Unrated:unrated,Undecided:id=>!vote(id),Notes:id=>!!note(id).trim()}
function list(){
 $('summary').textContent=all.filter(x=>score(x.id)).length+' of '+all.length+' rated · '+$('kept').textContent+' kept · '+all.filter(x=>vote(x.id)==='D').length+' killed'
 $('filters').replaceChildren();$('grid').replaceChildren()
 for(const [name,test] of Object.entries(filters)){
  const b=document.createElement('button');b.textContent=name+' '+all.filter(x=>test(x.id)).length;b.setAttribute('aria-pressed',String(filter===name))
  b.onclick=()=>{filter=name;list();$('grid').scrollTop=0};$('filters').append(b)
 }
 for(const [i,{id}] of all.entries()){
  if(!filters[filter](id))continue
  const b=document.createElement('button'),img=new Image(),cap=document.createElement('span'),n=document.createElement('b')
  b.setAttribute('aria-current',String(id===idAt(index)));b.setAttribute('aria-label','Photo '+fmt(i)+' '+label[vote(id)]+' '+(score(id)||'Unrated'))
  img.src='thumbs/'+id+'.jpg';img.loading='lazy';img.alt=''
  n.textContent=score(id)?score(id)+'/10':'';cap.append(fmt(i)+(note(id).trim()?' •':''),n)
  b.append(img,cap)
  const marks=[badge(id),tagged(id)?'◆':'',label[vote(id)],liked(id)?'Like':'',added(id)?'#'+(order().indexOf(id)+1):''].filter(Boolean)
  if(marks.length){const m=document.createElement('em');m.textContent=marks.join(' · ');b.append(m)}
  b.onclick=()=>{sheet.close();jump(id)};$('grid').append(b)
 }
 if(!$('grid').childElementCount)$('grid').textContent='No photos in this group.'
}
function openPicks(){
 clearTimeout(goTimer);filter='All';list();sheet.showModal()
 $('grid').querySelector('[aria-current=true]')?.scrollIntoView({block:'nearest'})
 if(pending)queue(0)
}
$('counter').onclick=$('browse').onclick=openPicks;$('close').onclick=()=>sheet.close()
$('resume').onclick=()=>{
 const next=[...items.slice(index+1),...items.slice(0,index+1)].find(x=>unrated(x.id))||all.find(x=>unrated(x.id))
 sheet.close()
 if(next)jump(next.id);else toast('Review complete')
}
$('copy').onclick=async()=>{
 const t=all.map(({id},i)=>[fmt(i),id,...parts.map(f=>markText(mark(id,f))),score(id)||'—',label[vote(id)]||'—',liked(id)?'Like':'—',added(id)?order().indexOf(id)+1:'—',note(id)].join('\t')).join('\n')
 try{await navigator.clipboard.writeText(t);$('copy').textContent='Copied'}catch{$('backup').hidden=false;$('backup').value=t;$('backup').select()}
}
sheet.onclose=()=>{$('grid').replaceChildren();$('backup').hidden=true;$('copy').textContent='Copy results'}
feed.addEventListener('scroll',()=>{if(items.length)activate(Math.max(0,Math.min(items.length-1,Math.round(feed.scrollTop/feed.clientHeight))))},{passive:true})
feed.addEventListener('pointerdown',()=>clearTimeout(goTimer))
window.onresize=()=>{if(items.length)feed.scrollTop=index*feed.clientHeight}
window.onkeydown=e=>{
 if(document.querySelector('dialog[open]')||e.metaKey||e.ctrlKey||e.altKey||e.repeat)return
 if(/^\d$/.test(e.key))return rate(+e.key||10)
 const fn={ArrowDown:()=>go(index+1),ArrowUp:()=>go(index-1),k:()=>cast('K'),x:()=>cast('D'),l:()=>$('like').click(),a:()=>$('add').click(),n:()=>$('note').click(),u:undo}[e.key];if(fn){e.preventDefault();fn()}
}
// Identity is tied to both original image IDs. Pair choices never alter individual votes.
const matchFamilies=[
 ['Shoulder carry',[21,63,31,45,6,87,72,77]],
 ['Walnut duo',[1,70,11,36,44,81,88]],
 ['Window call',[19,33,47,27]],
 ['Side profile',[14,38,54,57]],
 ['Locker chair',[8,22,30,50]],
 ['Tree call',[5,13,35,51]],
 ['Walnut chair',[7,28,37,55]],
 ['Seated on steps',[66,76,79,90]],
 ['Vinyl',[24,34,52]],
 ['Standing duo',[12,20,48]],
 ['Duffel',[2,26,40,49]]
]
let matches=[],turn=0,undos=[],flipping=false,fullView=innerWidth<700&&innerHeight>525,slide=0
const page=$('duels'),film=$('opponents'),win=$('winners')
const result=m=>state.duels[m.key]?.v||''
let hats=false,bonus=false
function fixture(){
 const rounds=matchFamilies.map(([title,ns])=>{
  const ids=ns.map(n=>all[n-1].id).filter(id=>vote(id)!=='D')
  const games=[]
  // Rotate opponents so every pair meets once.
  if(ids.length%2)ids.push(null)
  for(let r=0;r<ids.length-1;r++){
   for(let i=0;i<ids.length/2;i++){
    const a=ids[i],b=ids[ids.length-i-1]
    if(a&&b)games.push({title,ids:(r+i)%2?[b,a]:[a,b],key:[a,b].sort().join('_')})
   }
   ids.splice(1,0,ids.pop())
  }
  return games
 })
 const out=[]
 while(rounds.some(g=>g.length))for(const g of rounds)if(g.length)out.push(g.shift())
 if(hats){
  const ids=[all[101].id,all[102].id]
  return [{title:'Olive or black',ids,key:ids.slice().sort().join('_')}]
 }
 if(bonus){
  const add=[]
  for(const [title,ns] of [['Cream cap',[9,58,65,67]],['Standing duo',[20,41,48]],['Vinyl',[24,34,42]]]){
   for(let i=0;i<ns.length;i++)for(const j of ns.slice(i+1)){
    const ids=[all[ns[i]-1].id,all[j-1].id],key=ids.slice().sort().join('_')
    if(!ids.some(id=>vote(id)==='D')&&!out.some(m=>m.key===key))add.push({title,ids,key})
   }
  }
  return add
 }
 return out
}
function pairCount(){
 if(!page.open)return
 const n=matches.filter(result).length
 $('pairProgress').textContent=n+' / '+matches.length+' done'
 $('matchBar').max=matches.length||1;$('matchBar').value=n
 $('pairSync').textContent=$('sync').textContent
 const m=matches[turn]
 if(!m)return
 const v=result(m)
 for(const b of $('decide').children)b.setAttribute('aria-pressed',v===choice(m,b.dataset.w))
 $('unmatch').disabled=!undos.length
 $('backMatch').disabled=turn===0
 $('skipMatch').textContent=turn===matches.length-1?'Finish':'Skip'
}
function choice(m,value){return value==='A'?m.ids[0]:value==='B'?m.ids[1]:value}
function selectSide(s){
 slide=s
 $('viewA').setAttribute('aria-pressed',fullView&&s===0)
 $('viewB').setAttribute('aria-pressed',fullView&&s===1)
 $('dualView').setAttribute('aria-pressed',!fullView)
}
function showSide(s){
 fullView=s!==2
 film.classList.toggle('single',fullView)
 selectSide(s===1?1:0)
 film.scrollLeft=slide*(film.clientWidth+8)
}
function zoomMatch(id){
 zoom.classList.remove('detail');zoom.querySelector('img').src=photo(id);zoom.showModal()
}
function drawMatch(n){
 if(n>=matches.length){showWinners();return}
 turn=Math.max(n,0);let m=matches[turn]
 $('matchIndex').selectedIndex=turn
 film.replaceChildren()
 for(const b of $('decide').children)b.disabled=true
 for(const [i,id] of m.ids.entries()){
  const b=node('button'),img=new Image(),tag=node('b',(i?'B':'A')+'  ·  '+number(id))
  img.alt='Photo '+number(id);b.onclick=()=>zoomMatch(id)
  img.onload=()=>{if(m===matches[turn]&&film.children.length===2&&[...film.querySelectorAll('img')].every(im=>im.naturalWidth))for(const x of $('decide').children)x.disabled=false}
  img.onerror=()=>{tag.textContent='Retry';b.onclick=()=>drawMatch(turn)}
  b.append(img,tag);film.append(b);img.src=photo(id)
 }
 showSide(fullView?0:2);pairCount()
}
function openPairs(extra=false){
 hats=extra==='hats';bonus=extra===true
 $('otherPairs').textContent=(bonus||hats)?'Main pairs':'Extra pairs'
 $('duels').querySelector('strong').textContent=hats?'Hat test':bonus?'Extra pairs':'Round robin'
 $('guidance').textContent=bonus?'Compare the pose even if a detail needs fixing.':'Save your favourites here. Original votes stay the same.'
 clearTimeout(goTimer)
 matches=fixture()
 if(!hats&&store&&!state.votes[all[0].id]&&!Object.keys(state.votes).length){toast('Waiting for votes');return}
 if(!matches.length){toast('No pairs available');return}
 $('matchIndex').replaceChildren(...matches.map((m,i)=>new Option((i+1)+' · '+m.title+' · '+m.ids.map(number).join(' / '),m.key)))
 if(!page.open)page.showModal()
 const n=matches.findIndex(m=>!result(m))
 drawMatch(n<0?0:n)
 if(n<0)showWinners()
}
function saveChoice(value){
 if(flipping)return
 const m=matches[turn],prev=result(m)
 if(!hats&&m.ids.some(id=>vote(id)==='D')){openPairs();return}
 flipping=true;const v=choice(m,value)
 if(v!==prev){
  change(m.key,{duels:{v}},false)
  undos.push({k:m.key,v:prev,t:state.duels[m.key].t})
 }
 pairCount()
 setTimeout(()=>{
  flipping=false
  if(!page.open||matches[turn]!==m)return
  if(matches.every(result))return showWinners()
  for(let k=1;k<=matches.length;k++){
   const j=(turn+k)%matches.length
   if(!result(matches[j]))return drawMatch(j)
  }
 },210)
}
function showWinners(){
 let tally=new Map()
 for(const m of matches)if(result(m))for(const id of m.ids){
  if(!hats&&vote(id)==='D')continue
  let v=tally.get(id)||[0,0]
  v[1]++;if([id,'both'].includes(result(m)))v[0]++
  tally.set(id,v)
 }
 const entries=[...tally].filter(([,v])=>v[0]).sort((a,b)=>b[1][0]/b[1][1]-a[1][0]/a[1][1]||b[1][0]-a[1][0])
 $('savedGrid').replaceChildren()
 for(const [id,[yes,n]] of entries){
  const b=node('button'),im=new Image();im.alt='Photo '+number(id);im.src='thumbs/'+id+'.jpg'
  b.append(im,node('span',number(id)+' · '+yes+'/'+n+' saved'))
  b.onclick=()=>{win.close();page.close();jump(id)}
  $('savedGrid').append(b)
 }
 $('savedTip').textContent=matches.filter(result).length+' of '+matches.length+' pairs reviewed. '+(entries.length?'Both counts for each photo. Tap a photo to open it in the reviewer.':'Save A, B or both to build this list.')
 if(!win.open)win.showModal()
}
function newPhotos(){
 if(win.open)win.close()
 if(page.open)page.close()
 if(all.some(x=>x.group==='take25'))setGroup('take25');else location.assign(location.pathname+'?set=take25'+location.hash)
}
$('otherPairs').onclick=()=>{win.close();openPairs(!bonus&&!hats)}
$('versus').onclick=()=>openPairs(false)
$('hatDuel').onclick=()=>openPairs('hats')
$('shortlist').onclick=showWinners
$('returnMatch').onclick=()=>win.close()
$('toNew').onclick=$('freshStart').onclick=newPhotos
$('closePairs').onclick=()=>page.close()
page.onclose=()=>film.replaceChildren()
$('matchIndex').onchange=e=>drawMatch(e.target.selectedIndex)
$('backMatch').onclick=()=>drawMatch(turn-1)
$('skipMatch').onclick=()=>drawMatch(turn+1)
$('viewA').onclick=()=>showSide(0)
$('viewB').onclick=()=>showSide(1)
$('dualView').onclick=()=>showSide(2)
film.onscroll=()=>{if(fullView)selectSide(film.scrollLeft>film.clientWidth/2?1:0)}
for(const b of $('decide').children)b.onclick=()=>saveChoice(b.dataset.w)
$('unmatch').onclick=()=>{
 const h=undos.pop();if(!h)return
 if(state.duels[h.k]?.t===h.t){
  change(h.k,{duels:{v:h.v}},false)
  const previous=undos.slice().reverse().find(x=>x.k===h.k)
  if(previous)previous.t=state.duels[h.k].t
 }
 drawMatch(matches.findIndex(x=>x.key===h.k))
}
let startPair,lastScroll=0
film.addEventListener('touchstart',e=>{startPair=e.touches[0]},{passive:true})
film.addEventListener('touchend',e=>{
 if(!startPair)return
 const t=e.changedTouches[0],dy=t.clientY-startPair.clientY
 if(Math.abs(dy)>65&&Math.abs(dy)>1.4*Math.abs(t.clientX-startPair.clientX))drawMatch(turn+(dy>0?-1:1))
 startPair=null
},{passive:true})
film.onwheel=e=>{if(Math.abs(e.deltaY)>25&&Math.abs(e.deltaY)>Math.abs(e.deltaX)&&Date.now()-lastScroll>600){lastScroll=Date.now();drawMatch(turn+Math.sign(e.deltaY))}}
page.onkeydown=e=>{
 if(e.target.tagName==='SELECT'||e.repeat)return
 const map={a:'viewA',b:'viewB',ArrowLeft:'viewA',ArrowRight:'viewB',ArrowUp:'backMatch',ArrowDown:'skipMatch',u:'unmatch'}
 if(map[e.key]){e.preventDefault();$(map[e.key]).click()}
}

async function init(){
 all=(await(await fetch('feed.json?take=25',{cache:'no-store'})).json()).items
 let cached={}
 try{cached=JSON.parse(localStorage.getItem(key)||'{}');merge(cached);pending=!!cached.pending}catch{}
 for(const b of groups){
  const count=all.filter(x=>b.dataset.group==='all'||x.group===b.dataset.group).length
  const n=document.createElement('small');n.textContent=count;b.append(n);b.disabled=!count;b.hidden=!count
 }
 $('scope').children[1].hidden=!all.some(x=>x.group==='study')
 const params=new URLSearchParams(location.search),requested=params.get('set'),first=all[Number(params.get('from'))-1]
 for(const b of [$('toNew'),$('freshStart'),$('scope').children[2]])b.hidden=!all.some(x=>x.group==='next')
 const open=groups.some(b=>b.dataset.group===requested&&!b.disabled)?requested:'all'
 setGroup(open,first?.id)
 if(store){
  const start=index
  await sync()
  if(!first&&!revision&&(group==='all'||group==='next'||group==='take24'||group==='take25')&&index===start&&!document.querySelector('dialog[open]'))go(Math.max(0,items.findIndex(x=>!done(x.id))))
 }
 else status('On device')
 if(requested==='hats')openPairs('hats');else if(requested==='pairs'||requested==='extras')openPairs(requested==='extras')
}
window.addEventListener('hashchange',()=>{
 const h=new URLSearchParams(location.hash.slice(1))
 if(h.get('r')!==room)location.reload()
})
window.addEventListener('online',sync)
window.addEventListener('focus',()=>{if(store&&items.length)sync()})
setInterval(()=>{if(store&&items.length&&!document.hidden&&!saving&&!pending)sync()},30000)
document.addEventListener('visibilitychange',()=>{if(store&&items.length&&(!document.hidden||pending))sync()})
init().catch(()=>status('Reload review',true))
