'use strict'
const $=id=>document.getElementById(id),params=new URLSearchParams(location.hash.slice(1)),r=params.get('r'),url=/^[a-f0-9]{32}$/.test(r)?'https://textdb.dev/api/data/ps-'+r:'',local='venture-winter-24:'+r,file=id=>id+'.webp'
let data=JSON.parse(localStorage.getItem(local)||'{}'),i=Number(localStorage.getItem(local+':pos'))||0,mapping=null,busy=false,dirty=false,timer,noteId,undo=[],preload=new Image()
const details=id=>data[id]?.value||{},cur=()=>line[i].id,number=j=>String(j+1).padStart(2,'0'),done=d=>!!(d.score||d.vote||d.skip),ids=line.map(p=>p.id),fields=['person','shirt','embroidery','background','lighting','bag','hat','overall'],title=s=>s[0].toUpperCase()+s.slice(1)
function persist(){localStorage.setItem(local,JSON.stringify(data))}
function put(key,value){data[key]={value,t:Math.max(Date.now(),(data[key]?.t||0)+1)};persist();dirty=true;$('status').textContent=url?'Saving…':'Local';clearTimeout(timer);timer=setTimeout(sync,240)}
async function read(){let res=await fetch(url+'?t='+Date.now(),{cache:'no-store',signal:AbortSignal.timeout(12000)});if(!res.ok)throw Error();return JSON.parse((await res.text()).trim()||'{}')}
function merge(a){let changed=false;for(let [key,obj] of Object.entries(a))if(ids.includes(key)&&obj?.t>(data[key]?.t||0)){data[key]=obj;changed=true}if(changed)persist();return changed}
async function sync(){
 if(!url){$('status').textContent='Local';return}
 if(busy)return
 busy=true
 try{let remote=await read();if(merge(remote))paint()
 if(Object.keys(data).some(k=>data[k].t>(remote[k]?.t||0))){
 dirty=false;let body=JSON.stringify(data);let res=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body,keepalive:true,signal:AbortSignal.timeout(12000)});if(!res.ok)throw Error()
 let check=await read();if(Object.entries(JSON.parse(body)).some(([k,v])=>!(check[k]?.t>=v.t)))throw Error();if(merge(check))paint()
 }else dirty=false
 $('status').textContent=dirty?'Saving…':'Synced'
 }catch(e){$('status').textContent='Saved here';clearTimeout(timer);timer=setTimeout(sync,7000);dirty=false}
 finally{busy=false;if(dirty){clearTimeout(timer);timer=setTimeout(sync,200)}}
}
function button(label,fn,cl=''){let x=document.createElement('button');x.textContent=label;x.className=cl;x.onclick=fn;return x}
function patch(changes,remember=true){
 let id=cur(),d=details(id)
 if(remember)undo.push([i,d])
 put(id,{...d,...changes,skip:!!changes.skip});paint()
}
function go(j){
 if(j<0||j>=line.length)return
 i=j;localStorage.setItem(local+':pos',i)
 $('photo').alt='Photo '+number(i);$('photo').src=file(cur());paint()
 if(i<23)preload.src=file(ids[i+1])
}
function forward(){if(i<23)go(i+1);else report()}
function toggle(key,val){patch({[key]:details(cur())[key]===val?'':val})}
function score(n){patch({score:details(cur()).score===n?0:n})}
for(let n=10;n>0;n--)$('score').append(button(n,()=>score(n)))
$('jump').replaceChildren(...ids.map((id,j)=>new Option(number(j),j)))
$('jump').onchange=e=>go(+e.target.value)
$('next').onclick=forward;$('prev').onclick=()=>go(i-1)
$('skip').onclick=()=>{if(!done(details(cur())))patch({skip:true});forward()}
$('undo').onclick=()=>{let [j,prev]=undo.pop();put(ids[j],prev);go(j)}
$('keep').onclick=()=>toggle('vote','K');$('kill').onclick=()=>toggle('vote','D')
$('like').onclick=()=>patch({like:!details(cur()).like});$('add').onclick=()=>patch({add:!details(cur()).add,order:Date.now()})
$('notes').onclick=()=>{noteId=cur();$('note').dataset.fresh='1';$('noteTitle').textContent='Notes · '+number(i);$('note').value=details(noteId).note||'';$('editor').showModal();$('note').focus()}
$('note').oninput=()=>{patch({note:$('note').value},$('note').dataset.fresh==='1');$('note').dataset.fresh='0'}
$('help').onclick=()=>$('guidebook').showModal()
function zoom(id){$('big').src=file(id);$('zoom').classList.remove('large');$('zoom').showModal();$('zoom').scrollTo(0,0)}
$('hero').onclick=()=>{if(Date.now()>lock)zoom(cur())}
$('big').onclick=e=>{let z=$('zoom'),rect=e.target.getBoundingClientRect(),h=Math.min(rect.height,rect.width*4/3),w=h*.75,x=(e.clientX-rect.left-(rect.width-w)/2)/w,y=(e.clientY-rect.top-(rect.height-h)/2)/h;if(z.classList.toggle('large'))z.scrollTo(x*z.scrollWidth-z.clientWidth/2,y*z.scrollHeight-z.clientHeight/2)}
let lastTray=''
function paint(){
 let d=details(cur()),n=ids.filter(id=>done(details(id))).length
 $('progress').style.width=100*n/24+'%';$('jump').value=i
 for(let j=0;j<24;j++)$('jump').options[j].textContent=number(j)+' / 24'+(details(ids[j]).skip?' · –':done(details(ids[j]))?' ✓':'')
 $('prev').disabled=!i;$('next').textContent=i===23?'Results':'Next ›';$('undo').disabled=!undo.length
 $('label').textContent=mapping?mapping[cur()].scene+' · '+mapping[cur()].light:''
 Array.from($('score').children).slice(1).forEach(b=>b.setAttribute('aria-pressed',+b.textContent===d.score))
 for(let [k,v] of Object.entries({keep:d.vote==='K',kill:d.vote==='D',like:d.like,add:d.add,notes:d.note}))$(k).setAttribute('aria-pressed',!!v)
 $('tags').replaceChildren(...fields.filter(k=>!['bag','hat'].includes(k)||line[i][k]).map(k=>{
 let mark=d[k]||0,b=button((mark>0?'✓ ':mark<0?'× ':'○ ')+title(k),()=>patch({[k]:!mark?1:mark>0?-1:0}))
 b.dataset.mark=mark;b.title=title(k)+' · '+(mark>0?'Real':mark<0?'Off':'Unmarked');return b}))
 let picks=ids.filter(id=>details(id).add).sort((a,b)=>details(a).order-details(b).order)
 if(lastTray!==picks.join()){
 lastTray=picks.join();$('tray').hidden=!picks.length;$('tray').replaceChildren(Object.assign(document.createElement('small'),{textContent:'Carousel'}),...picks.map((id,j)=>{let b=button('',()=>go(ids.indexOf(id)));b.innerHTML='<img src="'+file(id)+'" alt="Photo '+number(ids.indexOf(id))+'"><span>'+(j+1)+'</span>';return b}))}
}
let start,lock=0
$('hero').ontouchstart=e=>{start=e.touches.length===1?e.touches[0]:null}
$('hero').ontouchend=e=>{if(!start)return;let dy=e.changedTouches[0].clientY-start.clientY;if(Math.abs(dy)>42){if(e.cancelable)e.preventDefault();lock=Date.now()+250;dy<0?forward():go(i-1)}start=null}
$('hero').onwheel=e=>{if(Math.abs(e.deltaY)<14||Date.now()<lock||e.ctrlKey)return;lock=Date.now()+460;e.deltaY>0?forward():go(i-1)}
document.onkeydown=e=>{if(document.querySelector('dialog[open]')||e.target.tagName==='SELECT'||e.altKey||e.metaKey||e.ctrlKey)return
 if(['ArrowUp','ArrowLeft'].includes(e.key))go(i-1)
 if(['ArrowDown','ArrowRight'].includes(e.key))forward()
 if(/^[0-9]$/.test(e.key))score(+e.key||10)
 if({k:'keep',d:'kill',l:'like',a:'add',n:'notes',u:'undo',s:'skip'}[e.key])$(({k:'keep',d:'kill',l:'like',a:'add',n:'notes',u:'undo',s:'skip'})[e.key]).click()
}
const avg=xs=>xs.length?(xs.reduce((a,b)=>a+b,0)/xs.length).toFixed(1):'–'
function report(){
 let t=$('report');if(!$('summary').open)$('summary').showModal()
 let rows=ids.map(details),scored=rows.filter(d=>d.score).length,n=rows.filter(done).length,miss=rows.findIndex(d=>!done(d)),back=j=>{$('summary').close();go(j)}
 t.innerHTML='<p>'+scored+' scored · '+rows.filter(d=>d.vote==='K').length+' kept · '+rows.filter(d=>d.vote==='D').length+' killed · '+rows.filter(d=>d.like).length+' liked · '+rows.filter(d=>d.skip).length+' skipped</p>'
 if(!mapping){
 t.insertAdjacentHTML('beforeend','<p>Score, Keep, Kill or explicitly skip each photo to finish. Scoring a photo you kill helps separate realism from styling.</p>')
 if(miss>=0)t.append(button('Continue · '+(24-n)+' left',()=>back(miss),'cta'))
 else t.append(button('Compare 12 pairs',()=>{mapping=Object.fromEntries(line.map(p=>[p.id,p]));report();paint()},'cta'))
 let grid=document.createElement('section');grid.style.margin='16px 0'
 rows.forEach((d,j)=>grid.append(button(number(j)+(d.score?' · '+d.score:d.vote?' · '+(d.vote==='K'?'✓':'×'):d.skip?' –':''),()=>back(j),done(d)&&!d.skip?'picked':'')))
 t.append(grid)
 }else{

 let a='<h3>Lighting briefs</h3><table><tr><th>Treatment</th><th>Scored</th><th>Mean</th><th>Keep</th><th>Kill</th></tr>'
 for(let light of new Set(line.map(p=>p.light))){
 let pool=line.filter(p=>p.light===light).map(p=>details(p.id)),sc=pool.map(d=>d.score).filter(Boolean)
 a+='<tr><td>'+light+'</td><td>'+sc.length+'/'+pool.length+'</td><td>'+avg(sc)+'</td><td>'+pool.filter(d=>d.vote==='K').length+'</td><td>'+pool.filter(d=>d.vote==='D').length+'</td></tr>'
 }
 let wins=[0,0],ties=0
 for(const name of new Set(line.map(p=>p.pair))){
 let [a,b]=line.filter(p=>p.pair===name).sort((a,b)=>a.light.localeCompare(b.light)).map(p=>details(p.id).score)
 if(a&&b){if(a===b)ties++;else wins[a>b?0:1]++}
 }
 t.insertAdjacentHTML('beforeend',a+'</table><p>Among fully scored pairs, flash won '+wins[0]+', window light won '+wins[1]+' and '+ties+' tied. Each pair shares a pose brief. The framing, pose and actual light can vary.</p><h3>Compare takes</h3>')
 let sel=document.createElement('select'),trio=document.createElement('div')
 sel.setAttribute('aria-label','Choose setup')
 for(let scene of new Set(line.map(p=>p.pair)))sel.add(new Option(scene,scene))
 sel.value=mapping[cur()].pair;trio.className='pair compare'
 sel.onchange=()=>{trio.replaceChildren();trio.scrollLeft=0
 for(let p of line.filter(p=>p.pair===sel.value).sort((a,b)=>a.light.localeCompare(b.light))){
 let b=button('',()=>zoom(p.id)),rating=details(p.id)
 b.innerHTML='<img alt="Open full photo" src="'+file(p.id)+'">'+number(ids.indexOf(p.id))+' · '+p.light+'<p>'+(rating.score?rating.score+'/10':'Unscored')+(rating.vote==='K'?' · Keep':rating.vote==='D'?' · Kill':'')+'</p>'
 trio.append(b)
 }}
 let nav=document.createElement('div');nav.className='pairnav'
 for(let direction of [-1,1]){
 let btn=button(direction<0?'‹':'›',()=>{sel.selectedIndex=(sel.selectedIndex+direction+12)%12;sel.onchange()})
 btn.setAttribute('aria-label',direction<0?'Previous pair':'Next pair');nav.append(btn)
 if(direction===-1)nav.append(sel)
 }
 t.append(nav,trio);sel.onchange()
 }
 let picks=document.createElement('div'),cards=document.createElement('div')
 cards.className='pair'
 let filter=document.createElement('select')
 filter.setAttribute('aria-label','Your selections')
 for(let [label,pred] of [['Grid keeps',d=>d.vote==='K'],['Realism likes',d=>d.like],['Carousel',d=>d.add],['Skipped',d=>d.skip],['Kills',d=>d.vote==='D'],['With notes',d=>d.note]]){
 let which=ids.filter(id=>pred(details(id)))
 if(label==='Carousel')which.sort((a,b)=>details(a).order-details(b).order)
 filter.add(new Option(label+' · '+which.length,which.join(',')))
 }
 filter.onchange=()=>{
 cards.replaceChildren()
 for(let id of filter.value.split(',').filter(Boolean)){
 let j=ids.indexOf(id),d=details(id),b=button('',()=>back(j))
 b.innerHTML='<img loading="lazy" alt="View rating" src="'+file(id)+'">'+number(j)+' · '+(d.score||'–')+'/10'
 if(d.note){let p=document.createElement('p');p.textContent=d.note;p.style.overflowWrap='anywhere';b.append(p)}
 cards.append(b)
 }
 }
 picks.innerHTML='<h3>Your selections</h3>';picks.append(filter,cards);t.append(picks);filter.onchange()
 t.append(button('Export votes',()=>{let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));a.download='Venture-winter-votes.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)}))
}
$('results').onclick=report
addEventListener('online',sync);document.addEventListener('visibilitychange',()=>{if(!document.hidden||dirty)sync()})
go(i);sync()
