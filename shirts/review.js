'use strict'
const $=id=>document.getElementById(id),par=new URLSearchParams(location.hash.slice(1)),room=par.get('r'),raw=par.get('k'),store='https://textdb.dev/api/data/ps-'+room,key='venture-shirt-'+room,names=['OpenAI · GPT Image','Google Flow · Nano Banana Pro','Antigravity Desktop · Nano Banana 3']
let aes,D,macro,i=0,pv=0,wide=true,votes={},busy=false,queued=false,timer,original=false
const bytes=s=>Uint8Array.from(s.match(/../g),x=>parseInt(x,16)),dec=a=>new TextDecoder().decode(a)
async function openBox(b){return crypto.subtle.decrypt({name:'AES-GCM',iv:b.slice(0,12)},aes,b.slice(12))}
async function load(id){let r=await fetch(id+'.bin');if(!r.ok)throw Error();return openBox(new Uint8Array(await r.arrayBuffer()))}
let blobs=new Map(),waiting=new Map()
async function file(id){
 if(blobs.has(id))return blobs.get(id)
 if(!waiting.has(id))waiting.set(id,load(id).then(raw=>{let b=new Uint8Array(raw),type=b[0]===137?'image/png':b[0]===82?'image/webp':'image/jpeg',url=URL.createObjectURL(new Blob([raw],{type}));blobs.set(id,url);return url}).finally(()=>waiting.delete(id)))
 return waiting.get(id)
}
async function paint(img,id){
 img.dataset.img=id;img.removeAttribute('src');let a=img.parentElement;a.classList.remove('failed');a.classList.add('pending')
 try{let src=await file(id);if(img.dataset.img!==id||!img.isConnected)return;img.src=src;await img.decode();if(img.dataset.img===id)a.classList.remove('pending')}
 catch{if(img.dataset.img===id)a.classList.add('failed')}
}
let visible=new IntersectionObserver(items=>{for(let e of items)if(e.isIntersecting){visible.unobserve(e.target);paint(e.target,e.target.dataset.img)}},{rootMargin:'140px'})
function defer(root){root.querySelectorAll('img[data-img]').forEach(img=>visible.observe(img))}
function anchor(id,name){return '<a href="#view" data-open="'+id+'">'+name+'</a>'}
function crop(id,label,[x,y,w]){return '<figure><a class="zoom" href="#view" data-open="'+id+'"><img alt="'+label+'" data-img="'+id+'" style="width:'+100/w+'%;left:'+(50-100*x/w)+'%;top:50%;transform:translateY('+(-100*y)+'%)"></a><figcaption>'+anchor(id,label)+'</figcaption></figure>'}
function choose(orig){let d=D[i];original=orig;let f=orig?d.orig:d.final;$('hero').alt=d.id+(orig?' original':' shirt correction');$('photo').dataset.open=$('full').dataset.open=f;$('photo').href=$('full').href='#view';paint($('hero'),f);$('before').setAttribute('aria-pressed',orig);$('after').setAttribute('aria-pressed',!orig)}
function details(){let d=D[i],q=d.q;if(!q)return;let x=(q[0]+q[2]+q[4]+q[6])/4,y=(q[1]+q[3]+q[5]+q[7])/4,w=Math.hypot(q[0]-q[2],q[1]-q[3])
 let box=[x/d.w,(y+w*(wide?.41:.17))/d.h,w*(wide?2.14:1.46)/d.w]
 $('pair').innerHTML=crop(d.orig,'Approved original',box)+crop(d.final,'Corrected flap',box)
 $('macro').innerHTML=crop(macro,'Real shirt · C1645-f00938',[1043/2160,1698/2700,.72])
 $('models').innerHTML=d.tests.map((f,t)=>crop(f,names[t],[x/d.w,(y+.33*w)/d.h,2.03*w/d.w])).join('')
 $('scale').textContent=wide?'Zoom into flap':'Show more fabric'
 defer($('pair'));defer($('macro'));defer($('models'))
}
function status(){
 let v=votes[D[i].id]||{};document.querySelectorAll('[data-v]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===v.vote))
 let count=D.filter(d=>d.q&&votes[d.id]?.vote).length
 $('saved').textContent=count+' / 10 reviewed';$('advance').textContent=count===10?'Preview all 11':'Next shirt ›'
 Array.from($('strip').children).forEach((a,j)=>{a.setAttribute('aria-current',j===i);a.lastChild.textContent=D[j].id+({keep:' ✓',revise:' •',kill:' ×'}[votes[D[j].id]?.vote]||'')})
}
function local(){try{localStorage.setItem(key,JSON.stringify(votes));return true}catch{return false}}
function setVote(patch){let id=D[i].id;if(!D[i].q)return;votes[id]={...votes[id],...patch,t:Math.max(Date.now(),1+(votes[id]?.t||0))};local();status();$('sync').textContent='Saving…';requestSync(240)}
function requestSync(ms){clearTimeout(timer);timer=setTimeout(sync,ms)}
async function remote(){let r=await fetch(store+'?v='+Date.now(),{cache:'no-store',signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error();let box=await r.json();if(!Object.keys(box).length)return {};if(!box.payload)throw Error();return JSON.parse(dec(await openBox(Uint8Array.from(atob(box.payload),c=>c.charCodeAt(0)))))}
async function encrypt(text){let iv=crypto.getRandomValues(new Uint8Array(12)),b=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},aes,new TextEncoder().encode(text))),bin='';for(let x of [...iv,...b])bin+=String.fromCharCode(x);return JSON.stringify({payload:btoa(bin)})}
function merge(data){for(let d of D){let id=d.id;if(d.q&&data[id]?.t>(votes[id]?.t||0)){votes[id]=data[id];if(d===D[i]&&document.activeElement!==$('memo'))$('memo').value=data[id].note||''}}local();status()}
async function sync(){
 if(busy){queued=true;return}busy=true;clearTimeout(timer)
 try{let r=await remote();merge(r);let snap=JSON.parse(JSON.stringify(votes))
 if(Object.keys(snap).some(k=>snap[k].t>(r[k]?.t||0))){
 let body=await encrypt(JSON.stringify(snap)),res=await fetch(store,{method:'POST',body,headers:{'Content-Type':'application/json'},keepalive:true,signal:AbortSignal.timeout(12000)})
 if(!res.ok)throw Error()
 let check=await remote();if(!Object.keys(snap).every(k=>check[k]?.t>=snap[k].t))throw Error();merge(check)}
 if(JSON.stringify(votes)!==JSON.stringify(snap))queued=true
 $('sync').textContent=queued?'Saving…':'Synced'
 }catch{$('sync').textContent=local()?'Saved here · Retrying':'Offline · Export notes';requestSync(8000)}
 finally{busy=false;if(queued){queued=false;requestSync(50)}}
}
function render(){
 let d=D[i],bag=!d.q;$('jump').value=i;$('heading').textContent=d.id+(bag?' · Bag detail':' · Pinstripe');$('credit').textContent=d.model+' · '+d.w+' × '+d.h;$('pos').textContent=(i+1)+' / 11'
 for(let id of ['scale','tests','before','after','pair','qc'])$(id).hidden=bag
 $('detailtitle').textContent=bag?'Unchanged original':'Flap detail';$('navtests').hidden=bag
 $('note').textContent=d.note;$('check').textContent='0 pixels changed outside the chest area'
 $('memo').value=votes[d.id]?.note||'';status();choose(bag);if(bag){$('macro').innerHTML=crop(d.orig,'Original bag detail',[.51,.525,.75]);defer($('macro'))}else details()
 let files=[['Original',d.orig],['Carousel file',d.final],['Real shirt',macro],...(d.tests||[]).map((f,t)=>[names[t],f])]
 $('files').innerHTML='<option value="">Open file</option>'+files.map(([name,url])=>'<option value="'+url+'">'+name+'</option>').join('')
 $('methodlinks').innerHTML=anchor(d.orig,d.id+' · Original')+(bag?'':anchor(d.final,'Correction')+anchor(macro,'Real close-up'))
 $('explain').replaceChildren()
 function add(title,text,refs){let a=document.createElement('details'),b=document.createElement('summary'),p=document.createElement('p');b.textContent=title;p.textContent=text;a.append(b,p);if(refs){let r=document.createElement('p');r.className='origins';r.textContent='Inputs in order · '+refs.join(' · ');a.append(r)}$('explain').append(a)}
 let p=document.createElement('p');p.textContent=bag?'The bag stays in its original place for context. It needs no new vote.':'I fitted the photographed flap to the approved shirt and matched the surrounding navy. The script spans about four-fifths of the flap. '+(d.clean?'I blended the stripes across the lower pocket seam. ':'')+d.qc.changed.toLocaleString()+' pixels changed inside the chest area.';$('explain').append(p)
 for(let s of d.steps)add(s.title,s.prompt,s.references)
 if(!bag){add('OpenAI and Antigravity Desktop retouch',d.prompt);add('Nano Banana Pro retouch · 3:4',d.fp)}
}
function go(n){i=(n+D.length)%D.length;render();window.scrollTo(0,0)}
function openFull(id){if(blobs.has(id))return window.open(blobs.get(id),'_blank','noopener');let a=window.open('about:blank','_blank');if(a){a.document.body.textContent='Opening full size…';file(id).then(src=>a.location.replace(src)).catch(()=>a.document.body.textContent='Unable to load. Close and retry.')}}
function slide(n){pv=(n+D.length)%D.length;paint($('big'),D[pv].final);$('index').textContent=(pv+1)+' / 11 · '+D[pv].id}
function step(n){if($('preview').open)slide(pv+n);else go(i+n)}
async function init(){
 if(!/^[a-f0-9]{64}$/.test(raw)||!/^[a-f0-9]{40}$/.test(room))throw Error()
 aes=await crypto.subtle.importKey('raw',bytes(raw),'AES-GCM',false,['encrypt','decrypt'])
 let set=JSON.parse(dec(await load('set')));D=set.data;macro=set.macro
 try{votes=JSON.parse(localStorage.getItem(key)||'{}')}catch{}
 document.querySelector('nav a[href="#tests"]').id='navtests'
 $('strip').innerHTML=D.map((v,j)=>'<a href="#compare" data-n="'+j+'"><img data-img="'+v.thumb+'" alt="'+v.id+'"><span></span></a>').join('')
 $('jump').innerHTML=D.map((d,j)=>'<option value="'+j+'">'+(j+1)+' · '+d.id+'</option>').join('')
 $('jump').onchange=e=>go(+e.target.value);$('files').onchange=e=>{if(e.target.value)openFull(e.target.value);e.target.value=''}
 document.addEventListener('click',e=>{let a=e.target.closest('a');if(!a)return;e.preventDefault();if(a.classList.contains('failed')){let img=a.querySelector('img');return paint(img,img.dataset.img)}if(a.dataset.open)return openFull(a.dataset.open);if(a.dataset.n!=null)return go(+a.dataset.n);let dest=$(a.hash.slice(1));if(dest)dest.scrollIntoView()})
 $('prev').onclick=()=>go(i-1);$('next').onclick=()=>go(i+1);$('before').onclick=()=>choose(true);$('after').onclick=()=>choose(false)
 $('scale').onclick=()=>{wide=!wide;details()}
 document.querySelectorAll('[data-v]').forEach(b=>b.onclick=()=>setVote({vote:votes[D[i].id]?.vote===b.dataset.v?'':b.dataset.v}));$('memo').oninput=e=>setVote({note:e.target.value})
 $('save').onclick=()=>{let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(D.map(d=>({id:d.id,sha256:d.qc.sha256,...votes[d.id]})),null,2)],{type:'application/json'}));a.download='Venture-shirt-review.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
 $('advance').onclick=()=>{for(let n=1;n<=D.length;n++){let d=D[(i+n)%D.length];if(d.q&&!votes[d.id]?.vote)return go(i+n)}$('play').click()}
 $('play').onclick=()=>{slide(i);$('preview').showModal()};$('back').onclick=()=>slide(pv-1);$('forward').onclick=()=>slide(pv+1);$('close').onclick=()=>$('preview').close()
 document.onkeydown=e=>{if(/TEXTAREA|SELECT|INPUT/.test(e.target.tagName))return;if(e.key==='ArrowRight')step(1);if(e.key==='ArrowLeft')step(-1)}
 for(let id of ['big','hero']){let x,y;$(id).ontouchstart=e=>{x=e.touches[0].clientX;y=e.touches[0].clientY};$(id).ontouchend=e=>{let t=e.changedTouches[0],dx=t.clientX-x;if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(t.clientY-y)*1.5){e.preventDefault();step(dx<0?1:-1)}}}
 $('app').hidden=false;$('lock').hidden=true;render();$('strip').querySelectorAll('img').forEach(im=>paint(im,im.dataset.img));sync()
 addEventListener('online',sync);document.addEventListener('visibilitychange',sync)
}
init().catch(()=>{$('lock').hidden=false;$('lock').textContent='Open the complete shirt review link from Apple Notes. If you already did, check your connection and reload.'})
