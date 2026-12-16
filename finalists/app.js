'use strict'
const $=s=>document.getElementById(s),main=$('main'),modal=$('modal'),view=$('view'),params=new URLSearchParams(location.hash.slice(1)),room=params.get('r'),store='https://textdb.dev/api/data/ps-'+room,local='venture-finalists-'+room
const el=(tag,text='',cls='')=>{let x=document.createElement(tag);x.className=cls;x.textContent=text;return x}
function btn(t,fn,cl=''){let x=el('button',t,cl);x.onclick=fn;return x}
function select(title,items,chosen,fn){let s=el('select');s.setAttribute('aria-label',title);for(let [k,v] of items)s.add(new Option(v,k));s.value=chosen;s.onchange=()=>fn(s.value);return s}
let photos,groups,past,matches=[],data=JSON.parse(localStorage.getItem(local)||'{}'),index=0,tab='match',filter='All',focus=-1,saving=false,dirty=false,timer,toastTimer,undo=[],ready=false
const val=k=>data[k]?.value,order=()=>val('order')||[],answer=m=>val(m.key)??past[m.key],done=m=>!!answer(m),count=()=>matches.filter(done).length
function toast(t){$('toast').textContent=t;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').textContent='',2800)}
function record(key,value){
 data[key]={t:Math.max(Date.now(),1+(data[key]?.t||0)),value}
 localStorage.setItem(local,JSON.stringify(data));dirty=true;$('sync').textContent='Saving…';clearTimeout(timer);timer=setTimeout(sync,200)
}
function merge(other){let changed=false;for(let [k,v] of Object.entries(other))if(v?.t>(data[k]?.t||0)){data[k]=v;changed=true}
 if(changed){localStorage.setItem(local,JSON.stringify(data));if(ready)render()}return changed}
async function read(){let res=await fetch(store+'?v='+Date.now(),{cache:'no-store',signal:AbortSignal.timeout(12000)});if(!res.ok)throw Error();return JSON.parse((await res.text()).trim()||'{}')}
async function sync(){
 if(saving)return;saving=true;clearTimeout(timer)
 try{let r=await read();merge(r);dirty=false
 if(Object.keys(data).some(k=>data[k].t>(r[k]?.t||0))){
 let body=JSON.stringify(data),res=await fetch(store,{method:'POST',headers:{'Content-Type':'application/json'},body,keepalive:true,signal:AbortSignal.timeout(12000)});if(!res.ok)throw Error()
 let check=await read();if(!Object.entries(JSON.parse(body)).every(([k,v])=>check[k]?.t>=v.t))throw Error();merge(check)}
 $('sync').textContent=dirty?'Saving…':'Synced'
 }catch{$('sync').textContent='Saved here';dirty=false;timer=setTimeout(sync,6500)}
 finally{saving=false;if(dirty)timer=setTimeout(sync,220)}
}
function jump(i){index=i;slideIndex=0;render();window.scrollTo(0,0)}
function navigate(k){tab=k;render();window.scrollTo(0,0)}
function nextOpen(from){for(let j=1;j<=matches.length;j++){let k=(from+j)%matches.length;if(!done(matches[k]))return k}return -1}
function vote(choice){
 let m=matches[index];undo.push([index,answer(m)||'']);record(m.key,choice)
 let next=nextOpen(index);if(next<0){navigate('edit');toast('All pairs reviewed. Choose your slides.')}else jump(next)
}
function undoVote(){if(!undo.length)return;let [i,v]=undo.pop();record(matches[i].key,v);tab='match';jump(i)}
function setOrder(list){record('order',list);render()}
function add(id){let a=order();if(a.includes(id))setOrder(a.filter(i=>i!==id));else if(a.length>=8)toast('Eight slides saved. Remove one to swap.');else setOrder([...a,id])}
function addBtn(id){let n=order().indexOf(id);return btn(n<0?'+ Add':'✓ Slide '+(n+1),()=>add(id),n<0?'':'on')}
function image(id,label='',lazy=false){
 let b=btn('',()=>openPhoto(id),'photo'),img=el('img');img.alt='Open '+id;if(lazy)img.loading='lazy';img.src=photos[id].src;b.append(img,el('i',label||id));return b
}
function historyText(id){
 let p=photos[id],h=el('div','','history'),parts=[]
 if(p.keep)parts.push('Kept');if(p.save)parts.push('Saved back');if(p.rank)parts.push('1st of 3');if(p.score)parts.push(p.score+'/10')
 if(parts.length)h.append(el('b',parts.join(' · ')))
 let results=[];if(p.win)results.push(p.win+(p.win===1?' win':' wins'));if(p.tie)results.push(p.tie+' both');if(p.loss)results.push(p.loss+' losses');if(p.like)results.push('Liked')
 if(results.length)h.append(el('div',results.join(' · ')))
 return h
}
function show(){if(!modal.open)modal.showModal();modal.scrollTop=0}
function openPhoto(id,slide=false){
 if(slide)return previewOrder(id)
 previewDeck?.destroy();previewDeck=null
 let p=photos[id];view.replaceChildren();let a=image(id,id),img=a.firstChild
 a.onclick=()=>{a.classList.toggle('large');a.classList.toggle('photo')}
 view.append(a,historyText(id))
 for(let h of p.history){let s=el('p',[h.title,h.keep?'Keep':'',h.rank?'First place':'',h.like?'Like':'',h.score?h.score+'/10':''].filter(Boolean).join(' · '));if(h.note)s.append(el('div','“'+h.note+'”'));view.append(s)}
 let note=el('textarea');note.maxLength=400;note.placeholder='Carousel note for '+id;note.value=val('note-'+id)||'';note.oninput=()=>record('note-'+id,note.value)
 view.append(note);show()
}
function stats(id){let ms=matches.filter(m=>m.ids.includes(id)),n=0,w=0,b=0,l=0
 for(let m of ms){let v=answer(m);if(!v)continue;n++;if(v===id)w++;else if(v==='both')b++;else l++}
 return {id,n,w,b,l,total:ms.length,points:2*w+b}}
function rank(list){return list.map(stats).sort((a,b)=>b.points-a.points||b.w-a.w||(photos[b.id].score||0)-(photos[a.id].score||0))}
function card(id,duel=false,j=0){
 let box=el('article','','card'+(j===focus?' show':'')),row=el('div','','row')
 box.append(image(id,(duel?(j?'B  ·  ':'A  ·  '):'')+id,!duel),historyText(id))
 if(duel){let m=matches[index],v=answer(m)
 row.append(btn(j?'Pick B':'Pick A',()=>vote(id),'pick '+(v===id||v==='both'?'on':'')))}
 else{let st=stats(id);if(st.n)box.append(el('div',st.w+' wins · '+st.b+' both · '+st.n+'/'+st.total+' played','results'))
 row.append(btn('History',()=>openPhoto(id)))}
 row.append(addBtn(id));box.append(row);return box
}
let slideIndex=0,ratio=localStorage.getItem(local+':frame')||'4:5',currentDeck
function deck(ids,start,onChange,preview=false){
 let shell=el('div','','deck'),frame=el('div','','frame'),rail=el('div','','rail'),page=el('span','','page'),dots=el('div','','dots')
 let pos=start,drag=null,suppress=false
 shell.dataset.ratio=ratio
 function goTo(n,animate=true){n=Math.max(0,Math.min(ids.length-1,n));rail.scrollTo({left:n*rail.clientWidth,behavior:animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches?'smooth':'instant'})}
 function arrow(sign){let a=btn(sign<0?'‹':'›',()=>goTo(pos+sign),'step '+(sign<0?'left':'right'));a.setAttribute('aria-label',sign<0?'Previous slide':'Next slide');return a}
 let prev=arrow(-1),next=arrow(1)
 ids.forEach((id,j)=>{
  let photo=btn('',()=>{if(!suppress)openPhoto(id)},'screen'),im=el('img')
  im.draggable=false;im.alt='Slide '+(j+1)+' · '+id;im.src=photos[id].src;photo.append(im);rail.append(photo)
  let dot=btn('',()=>goTo(j));dot.setAttribute('aria-label','Slide '+(j+1));dots.append(dot)
 })
 function draw(n){
  pos=n;page.textContent=(pos+1)+' / '+ids.length
  prev.disabled=pos===0;next.disabled=pos===ids.length-1
  Array.from(dots.children).forEach((dot,j)=>dot.setAttribute('aria-current',String(j===pos)))
  Array.from(rail.children).forEach((photo,j)=>photo.tabIndex=j===pos?0:-1)
  onChange(pos)
 }
 rail.onscroll=()=>{if(rail.clientWidth){let j=Math.max(0,Math.min(ids.length-1,Math.round(rail.scrollLeft/rail.clientWidth)));if(j!==pos)draw(j)}}
 rail.onpointerdown=e=>{if(e.pointerType==='mouse'&&e.button===0){suppress=false;drag={x:e.clientX,n:pos,left:rail.scrollLeft}}}
 rail.onpointermove=e=>{if(!drag)return;let dx=drag.x-e.clientX;if(Math.abs(dx)>6){suppress=true;rail.setPointerCapture(e.pointerId);rail.style.scrollSnapType='none';rail.scrollLeft=drag.left+dx}}
 rail.onpointerup=rail.onpointercancel=e=>{if(!drag)return;let dx=drag.x-e.clientX,n=drag.n;drag=null;rail.style.scrollSnapType='';if(suppress){goTo(n+(Math.abs(dx)>30?Math.sign(dx):0));setTimeout(()=>suppress=false,150)}}
 rail.onpointerleave=()=>{if(!suppress)drag=null}
 frame.append(rail,page,prev,next);shell.append(frame,dots)
 let last=0
 let ro=new ResizeObserver(()=>{if(!shell.isConnected){ro.disconnect();return}if(rail.clientWidth&&last!==rail.clientWidth){last=rail.clientWidth;goTo(pos,false)}})
 shell.destroy=()=>ro.disconnect();shell.move=n=>goTo(pos+n)
 shell.begin=()=>{goTo(start,false);draw(start);ro.observe(rail)}
 return shell
}
function frameToggle(deckNode){
 let b=btn(ratio,()=>{ratio=ratio==='4:5'?'3:4':ratio==='3:4'?'Full':'4:5';localStorage.setItem(local+':frame',ratio);b.textContent=ratio;deckNode.dataset.ratio=ratio},'ratio')
 b.setAttribute('aria-label','Change crop');b.title='Switch between 4:5, 3:4 and full image';return b
}
let previewDeck
function previewOrder(id){
 previewDeck?.destroy();view.replaceChildren();let heading=el('div','','previewTitle'),label=el('b'),ids=order()
 previewDeck=deck(ids,ids.indexOf(id),n=>{label.textContent=(n===0?'Cover':'Slide '+(n+1))+' · '+ids[n]},true)
 heading.append(label,frameToggle(previewDeck));view.append(heading,previewDeck);show();previewDeck.begin()
}
function pair(){
 let m=matches[index],v=answer(m),played=count(),root=el('section','','matchview'),panel=el('div','','choices')
 let bar=el('div','','pairbar'),meta=el('div','','pairmeta'),acts=el('div','','decide'),lower=el('div','','lower'),s=el('div','','indicator')
 bar.append(select('Jump to pair',matches.map((x,i)=>[i,(done(x)?'✓ ':'')+(i+1)+' · '+x.name]),index,v=>jump(+v)),el('span',played+' / '+matches.length+' pairs'))
 let caption=el('div','','caption'),pick=btn('',()=>vote(m.ids[slideIndex]),'primary choose')
 function update(j){
  slideIndex=j;let id=m.ids[j],p=photos[id]
  let info=btn('',()=>openPhoto(id),'details'),a=el('b',id),parts=[]
  if(p.keep)parts.push('Kept');if(p.rank)parts.push('1st of 3');if(p.score)parts.push(p.score+'/10');if(p.win)parts.push(p.win+(p.win===1?' win':' wins'));if(p.save)parts.push('Saved back')
  info.append(a,el('span',parts.join(' · ')));caption.replaceChildren(info,addBtn(id))
  pick.textContent=(v===id?'✓ Picked ':'Pick slide ')+(j+1)
  s.textContent=v?'Chosen · '+(v==='both'?'Both':v==='none'?'Neither':'Slide '+(m.ids.indexOf(v)+1)): 'Swipe between slides'
 }
 currentDeck=deck(m.ids,slideIndex,update)
 bar.append(frameToggle(currentDeck))
 let un=btn('Undo',undoVote);un.disabled=!undo.length
 acts.append(pick,btn('Both',()=>vote('both'),v==='both'?'on':''),btn('Neither',()=>vote('none'),v==='none'?'on':''))
 lower.append(btn('‹ Pair',()=>jump((index+matches.length-1)%matches.length)),un,btn('Skip',()=>{let n=nextOpen(index);jump(n>=0&&n!==index?n:(index+1)%matches.length)}),btn('Pair ›',()=>jump((index+1)%matches.length)))
 meta.append(s,caption);panel.append(bar,meta,acts,lower)
 root.append(currentDeck,panel);main.append(root);currentDeck.begin()
}
function gallery(edit){
 let filters=['All','Keeps','Match wins','First places','Saved back'];if(edit)filters=['Group leaders','All','Keeps','In carousel']
 let current=filters.includes(filter)?filter:'All'
 let options=select('Filter photos',filters.map(k=>[k,k]),current,v=>{filter=v;render()})
 let bar=el('div','','bar');bar.append(options,el('span',edit?'Win 2 pts · Both 1 each':'24 Keeps · 14 match winners'));main.append(bar)
 for(let [name,ids] of Object.entries(groups)){
 let res=rank(ids),best=res[0],remaining=matches.filter(x=>x.name===name&&!done(x)).length
 let list=edit?res.map(r=>r.id):ids
 list=list.filter(id=>({'All':true,'Keeps':photos[id].keep,'Match wins':!!photos[id].win,'First places':photos[id].rank,'Saved back':photos[id].save,'In carousel':order().includes(id),'Group leaders':best.points&&stats(id).points===best.points})[current])
 if(!list.length)continue
 let section=el('section'),title=el('div','','row')
 title.append(el('h2',name),btn(remaining?remaining+' left ›':'Review ›',()=>{tab='match';jump(matches.findIndex(m=>m.name===name&&(!remaining||!done(m))))}))
 let grid=el('div','','grid');list.forEach(id=>grid.append(card(id)));section.append(title,grid);main.append(section)
 }
}
function carousel(){
 let a=order(),saved=val('selection'),confirmed=saved&&saved.join()===a.join()
 main.append(el('h1','Your carousel'),el('p',a.length+' of 8 slides · '+(confirmed?'Order saved':a.length<6?'Choose at least '+(6-a.length)+' more.':'Ready to preview.')))
 let grid=el('div','','slides')
 a.forEach((id,j)=>{
 let box=el('article'),row=el('div','','row'),img=image(id,(j?j+1:'Cover')+' · '+id)
 img.onclick=()=>openPhoto(id,true)
 for(let step of [-1,1]){let b=btn(step<0?'←':'→',()=>{let arr=[...a];arr.splice(j,1);arr.splice(j+step,0,id);setOrder(arr)});b.disabled=!a[j+step];b.setAttribute('aria-label',(step<0?'Earlier ':'Later ')+id);row.append(b)}
 row.append(btn('Remove',()=>add(id)));box.append(img,row);grid.append(box)
 });main.append(grid)
 let actions=el('div','','controls')
 if(a.length)actions.append(btn('Preview',()=>openPhoto(a[0],true)))
 let save=btn(confirmed?'✓ Saved':'Save order',()=>{record('selection',[...a]);render();toast('Carousel order saved')},'primary');save.disabled=a.length<6||a.length>8||confirmed;actions.append(save)
 actions.append(btn('Export picks',()=>{let el=document.createElement('a');el.href=URL.createObjectURL(new Blob([JSON.stringify({order:a,answers:data},null,2)],{type:'application/json'}));el.download='Venture-carousel.json';el.click();setTimeout(()=>URL.revokeObjectURL(el.href),1500)}))
 main.append(actions,el('h2','Standings'),el('p','Ranked within each group. A tie on points uses wins, then your earlier realism score. Tap Add to choose a slide.','muted'))
 gallery(true)
}
function render(){
 currentDeck?.destroy();currentDeck=null
 document.body.classList.toggle('matching',tab==='match')
 main.replaceChildren();$('count').textContent=order().length
 for(let b of document.querySelectorAll('[data-nav]'))b.classList.toggle('active',b.dataset.nav===tab)
 if(tab==='match')pair();else if(tab==='edit')carousel();else{
 main.append(el('h1','Your past picks'),el('p','35 photos from earlier rounds. Keeps, matchup wins and first places overlap. Tap a photo for earlier notes and scores.'));gallery(false)}
}
function help(){view.replaceChildren(el('h1','Pick your carousel'),el('p','Each photo faces every other photo in its group once. Six earlier decisions are filled in, leaving 49 new comparisons. You can revisit any of them without changing the earlier review.'),el('p','Swipe left or right, then pick the slide on screen for two points. Both gives one each. Neither gives zero. Tap the crop button to switch between 4:5, 3:4 and Full. Skip leaves the pair undecided. A tap on a photo opens the full frame, previous notes and a place to add a new note.'),el('p','Kept means you shortlisted it. Wins and Both refer to the earlier round robin. First of three means it won its blind test. A score alone never counts as a Keep.'),el('p','Add puts a photo in your draft. Under Carousel, use the arrows to move it, tap the cover to preview, then save your order of six to eight. No photos will be posted.'));show()}
async function start(){
 if(!/^[a-f0-9]{32}$/.test(room))throw Error()
 let bytes=new Uint8Array(await (await fetch('picks.bin')).arrayBuffer()),key=await crypto.subtle.importKey('raw',Uint8Array.from(params.get('k').match(/../g),x=>parseInt(x,16)),'AES-GCM',false,['decrypt'])
 let plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12)},key,bytes.slice(12))
 ;({photos,groups,past}=JSON.parse(new TextDecoder().decode(plain)))
 for(let [name,list] of Object.entries(groups))for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++){
 let ids=[list[i],list[j]],key=[...ids].sort().join('/');if((i+j)%2===0)ids.reverse();matches.push({name,key,ids})}
 modal.onclose=()=>{previewDeck?.destroy();previewDeck=null};$('close').onclick=()=>modal.close();$('info').onclick=help
 for(let b of document.querySelectorAll('[data-nav]'))b.onclick=()=>{filter='All';navigate(b.dataset.nav)}
 await sync();ready=true;let n=nextOpen(-1);if(n<0)tab='edit';else index=n;render()
 addEventListener('online',sync);document.addEventListener('visibilitychange',()=>{if(dirty||!document.hidden)sync()})
 document.onkeydown=e=>{if(e.target.tagName==='SELECT'||e.metaKey||e.ctrlKey)return
 let deckNode=modal.open?previewDeck:currentDeck
 if(deckNode&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();deckNode.move(e.key==='ArrowRight'?1:-1);return}
 if(modal.open||tab!=='match')return
 let k=e.key.toLowerCase();if(k==='a'||k==='b')vote(matches[index].ids[k==='a'?0:1]);else if(k==='n')vote('none');else if(k==='u')undoVote();else if(k==='arrowdown'||k==='arrowup')jump((index+(k==='arrowdown'?1:-1)+matches.length)%matches.length)}
}
start().catch(()=>main.replaceChildren(el('p','Open the complete review link from Apple Notes or Jarvis to load your photos.')))
