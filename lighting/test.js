'use strict'
const $=id=>document.getElementById(id),params=new URLSearchParams(location.hash.slice(1)),r=params.get('r'),secret=params.get('k'),url=/^[a-f0-9]{32}$/.test(r)?'https://textdb.dev/api/data/ps-'+r:'',local='venture-light48:'+r,file=id=>id+'.webp'
let data=JSON.parse(localStorage.getItem(local)||'{}'),i=Number(localStorage.getItem(local+':pos'))||0,mapping=null,busy=false,dirty=false,timer,noteId,undo=[],preload=new Image()
const details=id=>data[id]?.value||{},cur=()=>line[i].id,number=j=>String(j+1).padStart(2,'0'),done=d=>!!(d.score||d.vote||d.skip),ids=line.map(p=>p.id),names={ag:'Antigravity',flow:'Flow · Nano Banana Pro'},fields=['person','shirt','embroidery','background','lighting','bag','hat','overall'],title=s=>s[0].toUpperCase()+s.slice(1)
function persist(){localStorage.setItem(local,JSON.stringify(data))}
function put(key,value){data[key]={value,t:Math.max(Date.now(),(data[key]?.t||0)+1)};persist();dirty=true;$('status').textContent=url?'Saving…':'Local';clearTimeout(timer);timer=setTimeout(sync,240)}
async function read(){let res=await fetch(url+'?t='+Date.now(),{cache:'no-store',signal:AbortSignal.timeout(12000)});if(!res.ok)throw Error();return res.json()}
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
 if(i<47)preload.src=file(ids[i+1])
}
function forward(){if(i<47)go(i+1);else report()}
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
 $('progress').style.width=100*n/48+'%';$('jump').value=i
 for(let j=0;j<48;j++)$('jump').options[j].textContent=number(j)+' / 48'+(details(ids[j]).skip?' · –':done(details(ids[j]))?' ✓':'')
 $('prev').disabled=!i;$('next').textContent=i===47?'Results':'Next ›';$('undo').disabled=!undo.length
 $('label').textContent=mapping?names[mapping[cur()].route]+' · '+mapping[cur()].light:''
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
async function unlock(){
 try{let raw=Uint8Array.from(atob(sealed),c=>c.charCodeAt(0)),key=await crypto.subtle.importKey('raw',Uint8Array.from(secret.match(/../g),x=>parseInt(x,16)),'AES-GCM',false,['decrypt'])
 mapping=JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:raw.slice(0,12)},key,raw.slice(12))))
 report();paint()}catch(e){$('report').textContent='Open the full private link to reveal the results.'}
}
const avg=xs=>xs.length?(xs.reduce((a,b)=>a+b,0)/xs.length).toFixed(1):'–'
function report(){
 let t=$('report');if(!$('summary').open)$('summary').showModal()
 let rows=ids.map(details),scored=rows.filter(d=>d.score).length,n=rows.filter(done).length,miss=rows.findIndex(d=>!done(d)),back=j=>{$('summary').close();go(j)}
 t.innerHTML='<p>'+scored+' scored · '+rows.filter(d=>d.vote==='K').length+' kept · '+rows.filter(d=>d.vote==='D').length+' killed · '+rows.filter(d=>d.like).length+' liked · '+rows.filter(d=>d.skip).length+' skipped</p>'
 if(!mapping){
 t.insertAdjacentHTML('beforeend','<p>Score, Keep, Kill or explicitly skip each photo to finish. Only pairs with two scores count towards the head-to-head result.</p>')
 if(miss>=0)t.append(button('Continue · '+(48-n)+' left',()=>back(miss),'cta'))
 else t.append(button('Reveal both workflows',unlock,'cta'))
 let grid=document.createElement('section');grid.style.margin='16px 0'
 rows.forEach((d,j)=>grid.append(button(number(j)+(d.score?' · '+d.score:d.vote?' · '+(d.vote==='K'?'✓':'×'):d.skip?' –':''),()=>back(j),done(d)&&!d.skip?'picked':'')))
 t.append(grid)
 }else{
 let byJob=Array.from({length:24},(_,i)=>ids.filter(id=>mapping[id].job===i+1).sort((a,b)=>mapping[a].route.localeCompare(mapping[b].route)))
 let matched=byJob.filter(pair=>pair.every(id=>details(id).score)),delta=matched.map(([a,b])=>details(a).score-details(b).score)
 t.insertAdjacentHTML('beforeend','<h3>Matched realism</h3><p>'+matched.length+' of 24 pairs scored on both sides. Antigravity won '+delta.filter(x=>x>0).length+', Flow won '+delta.filter(x=>x<0).length+' and '+delta.filter(x=>!x).length+' tied. A Kill without a score stays unscored.</p>')
 let table='<table><thead><tr><th>Light</th><th>Pairs</th><th>Antigravity</th><th>Flow</th></tr></thead><tbody>'
 for(let light of ['Window','Direct flash','Window + fill','All']){
 let subset=matched.filter(([a])=>light==='All'||mapping[a].light===light)
 table+='<tr><td>'+light+'</td><td>'+subset.length+'</td>'+[0,1].map(k=>'<td>'+avg(subset.map(pair=>details(pair[k]).score))+'</td>').join('')+'</tr>'}
 t.insertAdjacentHTML('beforeend',table+'</tbody></table><p>Average scores out of 10. Each workflow made its own sheets. Direct flash also changes the camera style. Treat each result as a prompt to retest.</p>')
 let complete='<h3>Lighting by workflow</h3><p>Only setups with a score for all three lights appear here. Fill means daylight with weak flash.</p><table><tr><th>Workflow</th><th>Sets</th><th>Window</th><th>Flash</th><th>Fill</th></tr>'
 for(let k of [0,1]){
 let groups=Array.from({length:8},(_,s)=>byJob.slice(s*3,s*3+3).map(pair=>details(pair[k]).score)).filter(v=>v.every(Boolean))
 complete+='<tr><td>'+(k===0?'Antigravity':'Flow')+'</td><td>'+groups.length+'/8</td>'+[0,1,2].map(j=>'<td>'+avg(groups.map(v=>v[j]))+'</td>').join('')+'</tr>'
 }
 t.insertAdjacentHTML('beforeend',complete+'</table><h3>Detail checks</h3><p>Real / Off from explicit taps only, across all 48.</p>')
 let tr='<table><tr><th>Detail</th><th>Antigravity</th><th>Flow</th></tr>'
 for(let k of fields)tr+='<tr><td>'+title(k)+'</td>'+['ag','flow'].map(c=>{let a=ids.filter(id=>mapping[id].route===c).map(id=>details(id)[k]);return '<td>'+a.filter(x=>x===1).length+' / '+a.filter(x=>x===-1).length+'</td>'}).join('')+'</tr>'
 t.insertAdjacentHTML('beforeend',tr+'</table><h3>Compare a setup</h3>')
 let sel=document.createElement('select'),pairs=document.createElement('div')
 for(let j=0;j<8;j++)sel.add(new Option(mapping[byJob[3*j][0]].scene,j))
 sel.value=Math.floor((mapping[cur()].job-1)/3);sel.onchange=()=>{pairs.replaceChildren()
 let shots=byJob.slice(+sel.value*3,+sel.value*3+3)
 for(let k of [0,1]){
 let sc=shots.map(pair=>details(pair[k]).score||0),top=Math.max(...sc),best=shots.filter((_,j)=>sc[j]===top).map(pair=>mapping[pair[k]].light)
 let txt=(k===0?'Antigravity':'Flow')+' · '+(sc.every(Boolean)?(best.length>1?'Tied at '+top+'/10 · '+best.join(' and '):best[0]+' leads at '+top+'/10'):'Needs three scores to compare lights')
 pairs.insertAdjacentHTML('beforeend','<p>'+txt+'</p>')
 }
 for(let pair of shots){
 let row=document.createElement('div');row.className='pair'
 for(let id of pair){let b=button('',()=>zoom(id));b.innerHTML='<img alt="Open photo" src="'+file(id)+'">'+(mapping[id].route==='ag'?'Antigravity':'Flow')+' · '+number(ids.indexOf(id))+' · '+(details(id).score||'–')+'/10';row.append(b)}
 pairs.insertAdjacentHTML('beforeend','<p>'+mapping[pair[0]].light+'</p>');pairs.append(row)}}
 t.append(sel,pairs);sel.onchange()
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
 t.append(button('Export votes',()=>{let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));a.download='Venture-lighting-votes.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)}))
}
$('results').onclick=report
addEventListener('online',sync);document.addEventListener('visibilitychange',()=>{if(!document.hidden||dirty)sync()})
go(i);sync()
