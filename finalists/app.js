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
function jump(i){index=i;focus=focus<0?-1:0;render();window.scrollTo(0,0)}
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
 let p=photos[id];view.replaceChildren();let a=image(id,id),img=a.firstChild
 a.onclick=()=>{a.classList.toggle('large');a.classList.toggle('photo')}
 if(slide){let row=el('div','','row'),idx=order().indexOf(id)
 row.append(btn('‹',()=>openPhoto(order()[(idx+order().length-1)%order().length],true)),el('b','Slide '+(idx+1)+' of '+order().length),btn('›',()=>openPhoto(order()[(idx+1)%order().length],true)));view.append(row)}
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
function pair(){
 let m=matches[index],v=answer(m),played=count()
 let bar=el('div','','bar'),names=Object.keys(groups)
 bar.append(select('Jump to pair',matches.map((x,i)=>[i,(done(x)?'✓ ':'')+(i+1)+' · '+x.name+' · '+x.ids.join(' / ')]),index,v=>jump(+v)),el('span',played+' of '+matches.length+' decided'))
 let pr=el('progress');pr.max=matches.length;pr.value=played;main.append(bar,pr)
 let status=el('div','','row')
 status.append(el('b',m.name),el('span',past[m.key]?'Previously '+(past[m.key]==='both'?'saved both':'picked '+past[m.key]):v?'Picked '+v:'Tap photo for history','muted'))
 main.append(status)
 let d=el('div','','duel'+(focus>=0?' focus':''));m.ids.forEach((id,j)=>d.append(card(id,true,j)));main.append(d)
 let c=el('div','','controls');c.append(btn('‹',()=>jump((index+matches.length-1)%matches.length)),btn('Both',()=>vote('both'),v==='both'?'on':''),btn('Neither',()=>vote('none'),v==='none'?'on':''),btn('Skip',()=>{let n=nextOpen(index);jump(n>=0&&n!==index?n:(index+1)%matches.length)}),btn('›',()=>jump((index+1)%matches.length)))
 main.append(c)
 let tools=el('div','','controls'),un=btn('Undo',undoVote);un.disabled=!undo.length;tools.append(un,btn(focus<0?'Large A':focus===0?'Large B':'Side by side',()=>{focus=focus===1?-1:focus+1;render()},'mobile'),btn('Standings',()=>navigate('edit')))
 if(played===matches.length)tools.append(btn('Choose slides',()=>navigate('edit'),'primary'));main.append(tools)
 let tray=el('div','','tray')
 for(let id of order()){let b=btn('',()=>openPhoto(id,true),'mini'),img=el('img');img.src=photos[id].src;img.alt=id;b.append(img);tray.append(b)}
 tray.append(btn(order().length?'Arrange '+order().length+' ›':'Build a 6–8 photo carousel',()=>navigate('edit')));main.append(tray)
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
 main.replaceChildren();$('count').textContent=order().length
 for(let b of document.querySelectorAll('[data-nav]'))b.classList.toggle('active',b.dataset.nav===tab)
 if(tab==='match')pair();else if(tab==='edit')carousel();else{
 main.append(el('h1','Your past picks'),el('p','35 photos from earlier rounds. Keeps, matchup wins and first places overlap. Tap a photo for earlier notes and scores.'));gallery(false)}
}
function help(){view.replaceChildren(el('h1','Pick your carousel'),el('p','Each photo faces every other photo in its group once. Six earlier decisions are filled in, leaving 49 new comparisons. You can revisit any of them without changing the earlier review.'),el('p','Pick A or B for two points, Both for one each or Neither for zero. Skip leaves the pair undecided. A tap on a photo opens the full frame, previous notes and a place to add a new note.'),el('p','Kept means you shortlisted it. Wins and Both refer to the earlier round robin. First of three means it won its blind test. A score alone never counts as a Keep.'),el('p','Add puts a photo in your draft. Under Carousel, use the arrows to move it, tap the cover to preview, then save your order of six to eight. No photos will be posted.'));show()}
async function start(){
 if(!/^[a-f0-9]{32}$/.test(room))throw Error()
 let bytes=new Uint8Array(await (await fetch('picks.bin')).arrayBuffer()),key=await crypto.subtle.importKey('raw',Uint8Array.from(params.get('k').match(/../g),x=>parseInt(x,16)),'AES-GCM',false,['decrypt'])
 let plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12)},key,bytes.slice(12))
 ;({photos,groups,past}=JSON.parse(new TextDecoder().decode(plain)))
 for(let [name,list] of Object.entries(groups))for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++){
 let ids=[list[i],list[j]],key=[...ids].sort().join('/');if((i+j)%2===0)ids.reverse();matches.push({name,key,ids})}
 $('close').onclick=()=>modal.close();$('info').onclick=help
 for(let b of document.querySelectorAll('[data-nav]'))b.onclick=()=>{filter='All';navigate(b.dataset.nav)}
 await sync();ready=true;let n=nextOpen(-1);if(n<0)tab='edit';else index=n;render()
 addEventListener('online',sync);document.addEventListener('visibilitychange',()=>{if(dirty||!document.hidden)sync()})
 document.onkeydown=e=>{if(modal.open||tab!=='match'||e.target.tagName==='SELECT'||e.metaKey||e.ctrlKey)return
 let k=e.key.toLowerCase();if(k==='a'||k==='b')vote(matches[index].ids[k==='a'?0:1]);else if(k==='n')vote('none');else if(k==='u')undoVote();else if(k==='arrowright'||k==='arrowleft')jump((index+(k==='arrowright'?1:-1)+matches.length)%matches.length)}
}
start().catch(()=>main.replaceChildren(el('p','Open the complete review link from Apple Notes or Jarvis to load your photos.')))
