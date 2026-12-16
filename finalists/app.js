'use strict'
const $=s=>document.getElementById(s),main=$('main'),modal=$('modal'),view=$('view'),params=new URLSearchParams(location.hash.slice(1)),room=params.get('r'),store='https://textdb.dev/api/data/ps-'+room,local='venture-finalists-'+room
const el=(tag,text='',cls='')=>{let x=document.createElement(tag);x.className=cls;x.textContent=text;return x}
function btn(t,fn,cl=''){let x=el('button',t,cl);x.onclick=fn;return x}
function select(title,items,chosen,fn){let s=el('select');s.setAttribute('aria-label',title);for(let [k,v] of items)s.add(new Option(v,k));s.value=chosen;s.onchange=()=>fn(s.value);return s}
let photos,groups,past,matches=[],data=JSON.parse(localStorage.getItem(local)||'{}'),index=0,tab='match',filter='',focus=-1,saving=false,dirty=false,timer,toastTimer,undo=[],ready=false
const val=k=>data[k]?.value,answer=m=>val(m.key)??past[m.key],done=m=>!!answer(m),count=()=>matches.filter(done).length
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
const DETAIL='D01'
function order(){
 let list=[...(val('order')??val('selection')??(ready&&count()===matches.length?full:[]))]
 let slot=val('detailSlot')
 if(Number.isInteger(slot)&&slot>=0&&!list.includes(DETAIL))list.splice(slot,0,DETAIL)
 return list
}
// Keep the original ballots and older versions of the draft readable.
function setOrder(list){
 let slot=list.indexOf(DETAIL)
 if(slot>=0||val('detailSlot')!=null)record('detailSlot',slot)
 record('order',list.filter(k=>k!==DETAIL));render()
}
function plusDetail(){
 let list=order()
 if(!list.includes(DETAIL)){
  let anchor=list.lastIndexOf('C22')
  if(anchor<0)anchor=list.lastIndexOf('C07')
  list.splice(anchor>=0?anchor+1:Math.min(4,list.length),0,DETAIL)
 }
 return list
}
function tryDetail(){
 let ids=plusDetail()
 previewOrder(DETAIL,ids,order().includes(DETAIL)?false:'detail')
}
function takeDetail(whole=false){
 let ids=plusDetail()
 if(!order().includes(DETAIL))setOrder(ids)
 if(whole)overview(ids,false,ids.indexOf(DETAIL))
 else previewOrder(DETAIL,ids)
}

const removed=[]
function add(id){
 let a=order(),n=a.indexOf(id)
 if(n<0){setOrder([...a,id]);return}
 removed.push({id,n})
 setOrder(a.filter(i=>i!==id))
}
function undoRemove(back){
 let a=[...order()]
 while(removed.length){
  let {id,n}=removed.pop()
  if(a.includes(id))continue
  a.splice(n,0,id);setOrder(a);if(back)back(id);return
 }
}
function undoButton(back){
 let id=removed.findLast(r=>!order().includes(r.id))?.id
 return id?btn('Undo '+id,()=>undoRemove(back),'undoRemove'):null
}
function scoreLabel(id){
 if(id===DETAIL)return el('div','Venture embroidery · 2160 × 2700','results')
 let s=stats(id),group=Object.values(groups).find(ids=>ids.includes(id)),best=rank(group)[0].points
 let tag=!s.points&&photos[id].keep?'Earlier Keep':best&&s.points===best?(group.filter(i=>stats(i).points===best).length>1?'Joint winner':'Winner'):''
 return el('div',(tag?tag+' · ':'')+s.points+'/'+(s.total*2)+' pts','results')
}
function addBtn(id){let n=order().indexOf(id);return btn(n<0?'+ Add':'✓ Slide '+(n+1),()=>add(id),n<0?'':'on')}
function image(id,label='',lazy=false){
 let b=btn('',()=>openPhoto(id),'photo'),img=el('img');img.alt='Open '+id;if(lazy)img.loading='lazy';img.src=photos[id].src;b.append(img,el('i',label||id));return b
}
const modelByPhoto={D01:'camera',"P08": "oa", "P14": "oa", "C06": "oa", "P16": "oa", "P17": "oa", "C41": "oa", "P23": "oa", "C13": "oa", "C22": "cleanup", "C03": "oa", "C02": "oa", "C07": "oa", "C20": "repair", "C24": "oa", "C27": "flow", "C57": "oa", "C70": "ag", "C72": "ag", "C76": "ag", "C77": "ag", "C87": "ag", "C117": "oa", "C145": "oa", "C151": "oa", "T02": "flow", "T04": "cli", "T09": "oa", "T10": "flow", "T15": "flow", "T17": "flow", "S05": "flow", "S06": "flow", "S10": "flow", "S19": "flow", "W08": "flow"}
const models={
 camera:['Real shirt photo','Antigravity · walnut','The walnut comes from Antigravity Desktop. The original product photograph supplies the shirt and embroidery.'],
 oa:['GPT Image','OpenAI','OpenAI GPT Image. The file identifies the model family without a version number.'],
 flow:['Nano Banana Pro','Google Flow','Nano Banana Pro via Google Flow. Confirmed in the generation record.'],
 ag:['Nano Banana','Antigravity','Nano Banana via Antigravity. Gemini 4 Neon High directed the generation. The exact image model version was not recorded.'],
 cli:['Nano Banana','Antigravity','Nano Banana via Antigravity CLI. The exact image model version was not recorded.'],
 repair:['Nano Banana Pro + GPT Image','Flow + OpenAI','Nano Banana Pro via Google Flow, followed by a GPT Image edit to correct the pocket embroidery.'],
 cleanup:['GPT Image','OpenAI · edited','OpenAI GPT Image with a cleanup pass on the background. The exact model version was not recorded.']
}
function modelLabel(id,detail=false){
 let [model,tool,desc]=models[modelByPhoto[id]]
 let x=el('div','','modelLabel'+(detail?' modelDetail':''));x.dataset.modelFor=id
 if(detail)x.textContent=desc
 else x.append(el('b',model),el('span',tool))
 x.title=desc;return x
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
 closeView()
 let p=photos[id];view.replaceChildren();let a=image(id,id),img=a.firstChild
 a.onclick=()=>{a.classList.toggle('large');a.classList.toggle('photo')}
 view.append(a,modelLabel(id,true),historyText(id))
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
 box.append(image(id,(duel?(j?'B  ·  ':'A  ·  '):'')+id,!duel),modelLabel(id),historyText(id))
 if(duel){let m=matches[index],v=answer(m)
 row.append(btn(j?'Pick B':'Pick A',()=>vote(id),'pick '+(v===id||v==='both'?'on':'')))}
 else{let st=stats(id);if(st.n)box.append(el('div',st.points+'/'+(st.total*2)+' pts · '+st.w+' won · '+st.b+' both','results'))
 row.append(noteButton(id))}
 row.append(addBtn(id));box.append(row);if(val('note-'+id)?.trim())box.append(el('p',val('note-'+id),'inlineNote'));return box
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
  if(Math.abs(j-start)>1)im.loading='lazy';im.draggable=false;im.alt='Slide '+(j+1)+' · '+id;im.src=photos[id].src;photo.append(im);rail.append(photo)
  let dot=btn('',()=>goTo(j));dot.setAttribute('aria-label','Slide '+(j+1));dots.append(dot)
 })
 function draw(n){
  pos=n;page.textContent=(pos+1)+' / '+ids.length
  prev.disabled=pos===0;next.disabled=pos===ids.length-1
  let first=Math.max(0,Math.min(pos-4,ids.length-9));Array.from(dots.children).forEach((dot,j)=>{dot.hidden=j<first||j>=first+9;dot.setAttribute('aria-current',String(j===pos))})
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
function previewOrder(id,ids=order(),sample=false){
 closeView();let heading=el('div','','previewTitle'),label=el('b'),action=el('span')
 let origin=el('div','','previewModel'),edit=el('div','','trim')
 previewDeck=deck(ids,ids.indexOf(id),n=>{
  let key=ids[n]
  origin.replaceChildren(modelLabel(key),scoreLabel(key))
  if(recipeIDs.includes(key))origin.append(btn('How it was made',()=>making(key,()=>previewOrder(key,ids,sample)),'methodBtn'))
  label.textContent=(n===0?'Cover':'Slide '+(n+1))+' · '+key
  action.replaceChildren(noteButton(key,()=>previewOrder(key,ids,sample)))
  if(sample==='detail'){
   edit.replaceChildren(btn('Add close-up',()=>takeDetail(),'primary'),btn('Keep '+order().length+' slides',()=>overview(order())))
   return
  }
  if(sample){edit.replaceChildren(btn('Open full draft',()=>overview(order()),'primary'));return}
  let cut=btn('Remove',()=>{
   let a=order(),i=a.indexOf(key)
   if(i<0)return overview(a)
   add(key);a=order()
   if(a.length)previewOrder(a[Math.min(i,a.length-1)],a);else overview(a)
  },'cut')
  edit.replaceChildren(cut)
  let undo=undoButton(k=>previewOrder(k,order()));if(undo)edit.append(undo)
 },true)
 heading.append(btn('All slides',()=>overview(ids,sample,Math.round(previewDeck.querySelector('.rail').scrollLeft/previewDeck.querySelector('.rail').clientWidth))),label,action,frameToggle(previewDeck))
 view.append(heading,previewDeck,origin,edit);show();previewDeck.begin()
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
  info.append(a,el('span',parts.join(' · ')));let edits=el('div','','editBtns');edits.append(noteButton(id),addBtn(id));caption.replaceChildren(info,edits)
  pick.textContent=(v===id?'✓ Picked ':'Pick slide ')+(j+1)
  meta.querySelector('.modelLabel')?.remove();meta.append(modelLabel(id));s.textContent=v?'Chosen · '+(v==='both'?'Both':v==='none'?'Neither':'Slide '+(m.ids.indexOf(v)+1)): 'Swipe between slides'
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
 let filters=['All','Keeps','Match wins','First places','Saved back','With notes'];if(edit)filters=['Picked this round','Group leaders','All','Keeps','In carousel','With notes']
 filters.push('OpenAI','Google Flow','Antigravity');let current=filters.includes(filter)?filter:filters[0]
 let options=select('Filter photos',filters.map(k=>[k,k]),current,v=>{filter=v;render()})
 let bar=el('div','','bar');bar.append(options,el('span',edit?'Win 2 pts · Both 1 each':'24 Keeps · 14 match winners'));main.append(bar)
 for(let [name,ids] of Object.entries(groups)){
 let res=rank(ids),best=res[0],remaining=matches.filter(x=>x.name===name&&!done(x)).length
 let list=edit?res.map(r=>r.id):ids
 list=list.filter(id=>({'OpenAI':['oa','repair','cleanup'].includes(modelByPhoto[id]),'Google Flow':['flow','repair'].includes(modelByPhoto[id]),'Antigravity':['ag','cli'].includes(modelByPhoto[id]),'All':true,'Picked this round':stats(id).points>0,'With notes':!!val('note-'+id)?.trim(),'Keeps':photos[id].keep,'Match wins':!!photos[id].win,'First places':photos[id].rank,'Saved back':photos[id].save,'In carousel':order().includes(id),'Group leaders':best.points&&stats(id).points===best.points})[current])
 if(!list.length)continue
 let section=el('section'),title=el('div','','row')
 title.append(el('h2',name),btn(remaining?remaining+' left ›':'Review ›',()=>{tab='match';jump(matches.findIndex(m=>m.name===name&&(!remaining||!done(m))))}))
 let grid=el('div','','grid');list.forEach(id=>grid.append(card(id)));section.append(title,grid);main.append(section)
 }
 if(!bar.nextElementSibling)main.append(el('p','No photos match this filter yet.'))
}
const suggestion=['C117','S06','C24','C27','C72','C145','T02']
const full=['C117','S06','C07','T04','C27','C72','C145','C24','C76','P17','S19','C22','T02','P23','C87','S05','C57','P16','T10','C151','C77','T15','C06','C20','T09']
const captions={D01:'Venture embroidery',C117:'Walnut duo',S06:'Weekender',C07:'Locker room chair',T04:'Bag solo · velvet',C27:'Christmas call',C72:'Velvet carry',C145:'Black hat walk',C24:'Record player',C76:'Seated by the curtain',P17:'Bag solo · original',S19:'Black hat portrait',C22:'Chair close-up',T02:'Reverse duo',P23:'Chair close-up · original',C87:'Front carry',S05:'Walnut duo · glance',C57:'Weekender · profile',P16:'Underarm carry',T10:'Locker room chair',C151:'Walnut duo · turn',C77:'Shoulder strap',T15:'Cream cap',C06:'Shoulder carry',C20:'Walnut duo · close',T09:'Side carry'}
let returnTo=null
function closeView(){previewDeck?.destroy();previewDeck=null;view.replaceChildren();view.className='';returnTo=null}
function noteButton(id,back=null){
 let button=btn(val('note-'+id)?.trim()?'✓ Notes':'Notes',()=>editNote(id,back),'notesBtn')
 button.dataset.notes=id;button.title='Notes for '+id;return button
}
function editNote(id,back){
 closeView();let p=photos[id],head=el('div','','noteHeading'),thumb=el('img'),text=el('textarea'),summary=el('div')
 view.className='noteView';thumb.src=p.src;thumb.alt=id
 summary.append(el('h2','Notes · '+id),modelLabel(id),historyText(id));head.append(thumb,summary)
 let old=p.history.filter(h=>h.note)
 view.append(head)
 old.forEach(h=>view.append(el('p',h.title+' · '+h.note,'earlier')))
 text.placeholder='What would you change or keep?';text.setAttribute('aria-label','Notes for '+id);text.maxLength=400;text.value=val('note-'+id)||''
 let how=el('p','Changes save automatically.','muted')
 text.oninput=()=>{record('note-'+id,text.value);how.textContent='Saved on this device.'}
 view.append(text,how,btn('Done',()=>{if(back){render();back()}else modal.close()},'primary'))
 show();text.focus({preventScroll:true})
}
function overview(ids=order(),sample=false,focusAt=-1){
 closeView();view.className='overview'
 let active=ids,bar=el('div','','overviewHead'),grid=el('div','','whole')
 let title=el('h2',sample==='detail'?'With close-up':sample?'Original seven':'Your carousel')
 let swipe=btn('Swipe preview',()=>previewOrder(active[0],active,sample),'primary');swipe.disabled=!active.length
 bar.append(title,swipe)
 let sub=el('div','','overviewSub')
 sub.append(el('span',active.length+' slides'),frameToggle(grid))
 if(sample==='detail')sub.append(btn('Add close-up',()=>takeDetail(true),'primary'))
 else if(sample)sub.append(btn('Open full draft',()=>overview(order())))
 else{let undo=undoButton(k=>overview(order(),false,order().indexOf(k)));if(undo)sub.append(undo)}
 grid.dataset.ratio=ratio
 active.forEach((id,i)=>{
  let fig=el('figure'),pic=image(id,(i?i+1:'Cover')+' · '+id,i>5)
  pic.onclick=()=>previewOrder(id,active,sample)
  let controls=el('div','','trim')
  controls.append(noteButton(id,()=>overview(active,sample,i)))
  if(!sample)controls.append(btn('Remove',()=>{
   let y=modal.scrollTop
   if(order().includes(id))add(id)
   overview(order());modal.scrollTop=y
  },'cut'))
  if(recipeIDs.includes(id))controls.append(btn('Method',()=>making(id,()=>overview(active,sample,i))))
  fig.append(pic,el('b',captions[id]||id),scoreLabel(id),modelLabel(id),controls);grid.append(fig)
 })
 view.append(bar,sub,grid)
 if(!active.length)view.append(el('p','No slides left. Undo a removal or close this preview to add photos.'))
 show()
 if(focusAt>=0)grid.children[focusAt]?.scrollIntoView({block:'center'})
}
function carousel(){
 let a=order(),saved=val('selection'),confirmed=saved&&saved.join()===a.join()
 let top=el('section','','lead'),heading=el('div','','leadTop')
 heading.append(el('h1','Your carousel'),el('span',confirmed?'Order saved':a.length+' slides','badge'))
 top.append(heading,el('p',!val('order')&&!saved?'All 24 round-robin picks plus the original bag solo. Remove slides to trim your draft.':'Removing slides leaves your votes and notes intact.'))
 let tools=el('div','','previewTools')
 let swipe=btn('Swipe preview',()=>previewOrder(a[0],a));swipe.disabled=!a.length
 tools.append(btn('Preview whole carousel',()=>overview(a),'primary'),swipe)
 tools.append(btn('How it was made',()=>making()))
 if(!a.includes(DETAIL)&&photos[DETAIL].src)tools.append(btn('Try close-up',tryDetail))
 let un=undoButton();if(un)tools.append(un)
 top.append(tools)
 let grid=el('div','','slides')
 a.forEach((id,j)=>{
  let box=el('article'),row=el('div','','row'),img=image(id,(j?j+1:'Cover')+' · '+id,j>5)
  img.onclick=()=>previewOrder(id,a)
  box.append(img,el('b',captions[id]||id),scoreLabel(id),modelLabel(id),noteButton(id))
  if(recipeIDs.includes(id))box.append(btn('How it was made',()=>making(id),'methodBtn'))
  for(let step of [-1,1]){let b=btn(step<0?'←':'→',()=>{let arr=[...a];arr.splice(j,1);arr.splice(j+step,0,id);setOrder(arr)});b.disabled=!a[j+step];b.setAttribute('aria-label',(step<0?'Earlier ':'Later ')+id);row.append(b)}
  row.append(btn('Remove',()=>add(id)));box.append(row)
  if(val('note-'+id)?.trim())box.append(el('p',val('note-'+id),'inlineNote'))
  grid.append(box)
 })
 top.append(grid)
 let actions=el('div','','controls')
 let save=btn(confirmed?'✓ Saved':'Save order',()=>{record('selection',[...a]);setOrder(a);toast('Carousel order saved')},'primary');save.disabled=!a.length||confirmed
 actions.append(save,btn('See original seven',()=>overview(suggestion,true)))
 let missing=full.filter(id=>!a.includes(id))
 if(missing.length)actions.append(btn('Add remaining picks ('+missing.length+')',()=>setOrder([...a,...missing])))
 actions.append(btn('Export picks',()=>{let link=document.createElement('a');link.href=URL.createObjectURL(new Blob([JSON.stringify({order:a,answers:data},null,2)],{type:'application/json'}));link.download='Venture-carousel.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1500)}))
 top.append(actions);main.append(top)
 let n=Object.keys(photos).filter(i=>stats(i).points>0).length
 main.append(el('h2','Round robin results'),el('p',count()+' of '+matches.length+' matchups · '+n+' photos picked at least once. A win earns two points, Both earns one each.'))
 let leaders=el('div','','leaders')
 for(let [name,ids] of Object.entries(groups)){
  let ranked=rank(ids),first=ranked[0],row=el('div','','leader')
  row.append(el('span',name))
  let winners=el('div');if(first.points)for(let s of ranked.filter(q=>q.points===first.points))winners.append(btn(s.id,()=>openPhoto(s.id)))
  row.append(winners,el('b',first.points+' / '+first.total*2));leaders.append(row)
 }
 main.append(leaders,el('h2','Your picks'))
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
function help(){view.replaceChildren(el('h1','Pick your carousel'),el('p','Each photo faces every other photo in its group once. Six earlier decisions are filled in, leaving 49 new comparisons. You can revisit any of them without changing the earlier review.'),el('p','Swipe left or right, then pick the slide on screen for two points. Both gives one each. Neither gives zero. Tap the crop button to switch between 4:5, 3:4 and Full. Skip leaves the pair undecided. A tap on a photo opens the full frame, previous notes and a place to add a new note.'),el('p','Kept means you shortlisted it. Wins and Both refer to the earlier round robin. First of three means it won its blind test. A score alone never counts as a Keep.'),el('p','Add puts a photo in your draft. Under Carousel, use the arrows to move it, tap the cover to preview, then save your order. Remove only changes your draft. No photos will be posted.'));show()}
const recipeIDs=["C117", "S05", "C07", "C22", "S19", "C145", "S06", "T04", "C76", "C72", "C77"]
let recipeKey,recipes
async function making(id,back){
 closeView()
 const host=el('div','','production')
 view.append(host);host.append(el('p','Loading production notes…'));show()
 try{
  if(!recipes){
   const packet=new Uint8Array(await (await fetch('making.bin')).arrayBuffer())
   recipes=JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:packet.slice(0,12)},recipeKey,packet.slice(12))))
  }
  if(!host.isConnected)return
  if(!recipeIDs.includes(id))id=recipeIDs[0]
  const r=recipes[id],head=el('div','','methodHead'),info=el('div'),frame=el('div'),pic=el('img'),zoom=el('img')
  head.append(btn('Back',back||(()=>modal.close())),select('Production record',recipeIDs.map(k=>[k,k+' · '+recipes[k].title]),id,k=>making(k,back)))
  pic.src=zoom.src=photos[id].src;pic.alt=r.title;zoom.alt=id==='T04'?'Leather detail':'Shirt detail';zoom.className='stitches';zoom.style.objectPosition=r.pos.join('% ')+'%'
  frame.append(pic)
  info.append(el('small','HOW IT WAS MADE'),el('h2',r.title),modelLabel(id),el('p',r.width+' × '+r.height+' px · original'),el('p',r.method),zoom,el('h3',id==='T04'?'Keep unchanged':'Shirt check'),el('p',r.check))
  function section(label,txt,inputs){
   let d=el('details'),summary=el('summary',label),copy=btn('Copy text',async()=>{try{await navigator.clipboard.writeText(txt);copy.textContent='Copied'}catch{let range=document.createRange();range.selectNodeContents(body);getSelection().removeAllRanges();getSelection().addRange(range);copy.textContent='Text selected'}}),body=el('p',txt)
   d.append(summary,el('b',inputs),body,copy);info.append(d)
  }
  r.steps.forEach((s,i)=>section((i+1)+' · '+s.title,s.prompt,s.inputs.map((v,j)=>(j+1)+'. '+v).join('   /   ')))
  if(r.correction)section('Proposed shirt edit',r.correction,'1. Selected photo   /   2. C1645-f00938.jpg   /   3. Embroidery.jpg')
  host.replaceChildren(head,frame,info);modal.scrollTop=0
 }catch{host.replaceChildren(el('p','The production notes could not load.'),btn('Retry',()=>making(id,back)))}
}

async function start(){
 if(!/^[a-f0-9]{32}$/.test(room))throw Error()
 let bytes=new Uint8Array(await (await fetch('picks.bin')).arrayBuffer()),key=await crypto.subtle.importKey('raw',Uint8Array.from(params.get('k').match(/../g),x=>parseInt(x,16)),'AES-GCM',false,['decrypt'])
 let plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12)},key,bytes.slice(12))
 ;({photos,groups,past}=JSON.parse(new TextDecoder().decode(plain)))
 recipeKey=key;photos[DETAIL]={src:'',history:[]}
 const loadDetail=async()=>{
  let response=await fetch('walnut.bin',{signal:AbortSignal.timeout(25000)})
  if(!response.ok)throw Error()
  let packet=new Uint8Array(await response.arrayBuffer())
  let original=await crypto.subtle.decrypt({name:'AES-GCM',iv:packet.slice(0,12)},key,packet.slice(12))
  photos[DETAIL].src=URL.createObjectURL(new Blob([original],{type:'image/png'}))
 }
 let detailReady=loadDetail().then(()=>true,()=>false)
 for(let [name,list] of Object.entries(groups))for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++){
 let ids=[list[i],list[j]],key=[...ids].sort().join('/');if((i+j)%2===0)ids.reverse();matches.push({name,key,ids})}
 modal.onclose=()=>{closeView();render()};$('close').onclick=()=>modal.close();$('info').onclick=help
 for(let b of document.querySelectorAll('[data-nav]'))b.onclick=()=>{filter='';navigate(b.dataset.nav)}
 let target=new URLSearchParams(location.search).get('show')
 await sync()
 if(target==='detail'||target===DETAIL||order().includes(DETAIL)){
  if(!await detailReady){
   main.replaceChildren(el('p','The close-up could not load. Your picks are saved.'),btn('Try again',()=>location.reload()))
   return
  }
 }
 ready=true;let n=nextOpen(-1);if(n<0)tab='edit';else index=n;render()
 if(!photos[DETAIL].src)detailReady.then(ok=>{if(ok&&tab==='edit'&&!modal.open)render()})
 if(target==='detail')tryDetail()
 if(target==='making')making(new URLSearchParams(location.search).get('photo'))
 if(target==='whole')overview(order())
 if(target==='seven')overview(suggestion,true)
 if(target==='results')main.querySelector('.leaders')?.scrollIntoView({block:'center'})
 if(photos[target])openPhoto(target)
 addEventListener('online',sync);document.addEventListener('visibilitychange',()=>{if(dirty||!document.hidden)sync()})
 document.onkeydown=e=>{if(['SELECT','TEXTAREA'].includes(e.target.tagName)||e.metaKey||e.ctrlKey)return
 let deckNode=modal.open?previewDeck:currentDeck
 if(deckNode&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();deckNode.move(e.key==='ArrowRight'?1:-1);return}
 if(modal.open||tab!=='match')return
 let k=e.key.toLowerCase();if(k==='a'||k==='b')vote(matches[index].ids[k==='a'?0:1]);else if(k==='n')vote('none');else if(k==='u')undoVote();else if(k==='arrowdown'||k==='arrowup')jump((index+(k==='arrowdown'?1:-1)+matches.length)%matches.length)}
}
start().catch(()=>main.replaceChildren(el('p','Open the complete review link from Apple Notes or Jarvis to load your photos.')))
