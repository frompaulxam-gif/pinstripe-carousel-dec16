'use strict'
const $=id=>document.getElementById(id),params=new URLSearchParams(location.hash.slice(1)),r=params.get('r'),secret=params.get('k'),url=/^[a-f0-9]{32}$/.test(r)?'https://textdb.dev/api/data/ps-'+r:'',local='origin1:'+r,abc='ABC',names=['OpenAI GPT Image','Antigravity CLI','Flow · Nano Banana Pro'],places=['1st','2nd','3rd'],file=id=>id+'.webp'
let data=JSON.parse(localStorage.getItem(local)||'{}'),i=0,a=0,mapping=null,busy=false,dirty=false,timer,noteId,zoomAt=0
const set=()=>line[i],rank=j=>data['rank'+j]?.value||[null,null,null],details=id=>data[id]?.value||{},complete=j=>rank(j).every(Boolean)&&new Set(rank(j)).size===3,count=()=>line.filter((_,j)=>complete(j)).length
function persist(){localStorage.setItem(local,JSON.stringify(data))}
function put(key,value){data[key]={value,t:Math.max(Date.now(),(data[key]?.t||0)+1)};persist();dirty=true;$('status').textContent=url?'Saving…':'Local';clearTimeout(timer);timer=setTimeout(sync,240)}
async function read(){let res=await fetch(url+'?t='+Date.now(),{cache:'no-store',signal:AbortSignal.timeout(12000)});if(!res.ok)throw Error();return res.json()}
function merge(a){let changed=false;for(let [key,obj] of Object.entries(a))if(obj?.t>(data[key]?.t||0)){data[key]=obj;changed=true}if(changed)persist();return changed}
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
function pick(j,place){
 let order=rank(i).slice(),id=set().pics[j],old=order.indexOf(id),other=order[place]
 if(old===place)order[place]=null
 else{if(old>=0)order[old]=other;order[place]=id}
 put('rank'+i,order);paint()
 if(old!==place&&matchMedia('(max-width:760px)').matches){let next=set().pics.findIndex(k=>!order.includes(k));if(next>=0)focusPic(next)}
}
function patch(id,changes){put(id,{...details(id),...changes});paint()}
function focusPic(x){a=x;paint()}
function zoomPic(j){zoomAt=j;$('big').src=file(set().pics[j]);$('zoom').classList.remove('large');$('switcher').replaceChildren(...set().pics.map((id,k)=>{let b=button(abc[k],()=>zoomPic(k));b.setAttribute('aria-pressed',j===k);return b}));if(!$('zoom').open)$('zoom').showModal()}
function tagsFor(j){return j===1?['Bag','Lighting']:j===2||j===4?['Shirt','Embroidery','Bag']:['Shirt','Embroidery']}
function draw(){
 $('photos').replaceChildren();$('thumbs').replaceChildren()
 set().pics.forEach((id,j)=>{
 let thumb=button('',()=>focusPic(j));thumb.innerHTML='<img alt="" src="'+file(id)+'"><span></span>';$('thumbs').append(thumb)
 let el=document.createElement('article'),hero=button('',()=>zoomPic(j),'hero')
 hero.innerHTML='<img alt="Open photo '+abc[j]+'" src="'+file(id)+'"><span class="tag">'+abc[j]+'</span><span class="plus">＋</span>';el.append(hero)
 let row=(cls,label)=>{let w=document.createElement('div');w.className=cls;if(label)w.innerHTML='<span>'+label+'</span>';el.append(w);return w}
 let ranks=row('rank','Rank');places.forEach((p,z)=>ranks.append(button(p,()=>pick(j,z))))
 let scores=row('score','Real');for(let v=1;v<=10;v++)scores.append(button(v,()=>patch(id,{score:details(id).score===v?0:v})))
 let tags=row('tags','');tags.innerHTML='<small>Real?</small>'
 for(let key of tagsFor(i))tags.append(button(key,()=>{let val=details(id)[key]||0;patch(id,{[key]:val===0?1:val===1?-1:0})}))
 let c=row('controls');c.append(button('♡ Like',()=>patch(id,{like:!details(id).like})),button('Keep',()=>patch(id,{vote:details(id).vote==='K'?'':'K'})),button('Kill',()=>patch(id,{vote:details(id).vote==='D'?'':'D'}),'kill'),button('Notes',()=>{noteId=id;$('noteTitle').textContent=set().title+' · '+abc[j];$('note').value=details(id).note||'';$('notes').showModal();$('note').focus()}))
 $('photos').append(el)
 });paint()
}
function paint(){
 $('title').textContent=set().title
 line.forEach((s,j)=>{$('jump').options[j].textContent=(complete(j)?'✓ ':'')+'Set '+(j+1)+' / '+line.length});$('jump').value=i
 $('progress').textContent=count()+' / 6 ranked'
 $('prev').disabled=!i;$('next').textContent=i===5?(count()===6?'Results':'Unranked'):'Next set'
 let order=rank(i)
 set().pics.forEach((id,j)=>{
 let d=details(id),t=$('thumbs').children[j],el=$('photos').children[j],pos=order.indexOf(id)
 el.querySelectorAll('.tags button').forEach((item,k)=>{let key=tagsFor(i)[k],v=d[key]||0;item.dataset.mark=v;item.textContent=(v===1?'✓ ':v===-1?'× ':'○ ')+key;item.title='Tap for real, again for off, then clear'})
 el.classList.toggle('current',a===j);t.setAttribute('aria-pressed',a===j);t.lastChild.textContent=abc[j]+(pos>=0?' · '+places[pos]:'')
 el.querySelector('.tag').textContent=abc[j]+(mapping?' · '+names[mapping[id]]:'')
 for(let [cls,values] of [['rank',places.map((_,z)=>pos===z)],['score',Array.from({length:10},(_,v)=>v+1===d.score)],['controls',[d.like,d.vote==='K',d.vote==='D',d.note]]]){
 el.querySelectorAll('.'+cls+' button').forEach((b,k)=>b.setAttribute('aria-pressed',!!values[k]))}
 })
}
function go(j){if(j<0||j>=line.length)return;i=j;a=0;draw();window.scrollTo(0,0)}
$('jump').replaceChildren(...line.map((s,j)=>new Option(s.title,j)))
$('jump').onchange=e=>go(+e.target.value);$('prev').onclick=()=>go(i-1);$('next').onclick=()=>i<5?go(i+1):count()===6?report():go(line.findIndex((_,j)=>!complete(j)))
$('clear').onclick=()=>{put('rank'+i,[null,null,null]);paint()}
$('note').oninput=()=>patch(noteId,{note:$('note').value});$('done').onclick=()=>$('notes').close()
$('closeZ').onclick=()=>$('zoom').close();$('big').onclick=e=>{let z=$('zoom'),rect=e.target.getBoundingClientRect(),x=(e.clientX-rect.left)/rect.width,y=(e.clientY-rect.top)/rect.height;if(z.classList.toggle('large'))z.scrollTo(x*z.scrollWidth-z.clientWidth/2,y*z.scrollHeight-z.clientHeight/2)}
$('closeR').onclick=()=>$('summary').close()
let start; $('photos').ontouchstart=e=>{start=e.touches[0]};$('photos').ontouchend=e=>{if(!start||innerWidth>760)return;let dx=e.changedTouches[0].clientX-start.clientX,dy=e.changedTouches[0].clientY-start.clientY;if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)*1.3)focusPic((a+(dx<0?1:2))%3)}
document.onkeydown=e=>{if($('zoom').open&&['ArrowLeft','ArrowRight'].includes(e.key))return zoomPic((zoomAt+(e.key==='ArrowLeft'?2:1))%3);if(document.querySelector('dialog[open]'))return;if(e.key==='ArrowRight')go(i+1);if(e.key==='ArrowLeft')go(i-1);if(abc.includes(e.key.toUpperCase())&&e.key.length===1)focusPic(abc.indexOf(e.key.toUpperCase()))}
async function unlock(){
 try{let raw=Uint8Array.from(atob(sealed),c=>c.charCodeAt(0)),key=await crypto.subtle.importKey('raw',Uint8Array.from(secret.match(/../g),x=>parseInt(x,16)),'AES-GCM',false,['decrypt'])
 mapping=JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:raw.slice(0,12)},key,raw.slice(12))))
 report();paint()}catch(e){$('report').textContent='Open the full private link to reveal the results.'}
}
function report(){
 if(!$('summary').open)$('summary').showModal()
 let t=$('report');t.innerHTML='<p>'+count()+' of 6 ranked. Rank each trio from most to least realistic. Scores, Likes, Keeps and detail checks are separate.</p>'
 if(!mapping){
 line.forEach((s,j)=>{let row=document.createElement('div');row.className='row';row.style.marginTop='15px';row.append(button(s.title,()=>{$('summary').close();go(j)},'again'),document.createTextNode(rank(j).map(v=>abc[s.pics.indexOf(v)]||'–').join(' › ')));t.append(row)})
 let reveal=button('Reveal the three routes',unlock,'cta');reveal.disabled=count()<6;t.append(reveal);return
 }
 let stats=names.map((name,x)=>{let ids=line.flatMap(s=>s.pics).filter(id=>mapping[id]===x),u=ids.map(details),scores=u.filter(d=>d.score).map(d=>d.score),pos=line.map((s,j)=>rank(j).findIndex(id=>mapping[id]===x)).filter(v=>v>=0);return {name,points:pos.reduce((a,p)=>a+2-p,0),wins:pos.filter(p=>!p).length,avg:scores.length?(scores.reduce((a,b)=>a+b,0)/scores.length).toFixed(1)+' ('+scores.length+')':'–',likes:u.filter(d=>d.like).length,keeps:u.filter(d=>d.vote==='K').length}})
 stats.sort((x,y)=>y.points-x.points||y.wins-x.wins)
 t.innerHTML='<p>First earns 2 points, second 1, third 0. Equal points tie. Realism shows the mean and number scored.</p><table><thead><tr><th>Route</th><th>Pts</th><th>Wins</th><th>Realism</th></tr></thead><tbody>'+stats.map(s=>'<tr><td>'+s.name+'<small class="codes">'+s.likes+' likes · '+s.keeps+' keeps</small></td><td>'+s.points+'</td><td>'+s.wins+'</td><td>'+s.avg+'</td></tr>').join('')+'</tbody></table><p>All three routes used matching source material. The CLI did not specify an exact model version.</p>'
 let breakdown=document.createElement('div')
 breakdown.innerHTML='<table><thead><tr><th>Real / marked</th><th>Shirt</th><th>Embroidery</th><th>Bag</th></tr></thead><tbody>'+stats.map(s=>{let u=line.flatMap(z=>z.pics).filter(id=>names[mapping[id]]===s.name).map(details);return '<tr><td>'+s.name+'</td>'+['Shirt','Embroidery','Bag'].map(k=>{let t=u.filter(x=>x[k]);return '<td>'+(t.length?t.filter(x=>x[k]===1).length+' / '+t.length:'–')+'</td>'}).join('')+'</tr>'}).join('')+'</tbody></table>';t.append(breakdown)
 line.forEach((s,j)=>{let row=document.createElement('p');row.style.marginTop='14px';row.append(button(s.title,()=>{$('summary').close();go(j)},'again'),document.createElement('br'),document.createTextNode(rank(j).map(v=>v?abc[s.pics.indexOf(v)]+' '+names[mapping[v]]:'–').join(' › ')));t.append(row)})
}
$('results').onclick=report;window.addEventListener('online',sync);document.onvisibilitychange=()=>{if(document.hidden&&dirty||!document.hidden)sync()}
draw();sync().then(()=>{if(!i&&!a&&complete(0)&&count()<6)go(line.findIndex((_,j)=>!complete(j)))})
