const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const RM=matchMedia('(prefers-reduced-motion:reduce)').matches;
const EM=['💗','🌸','✨','🎀','🌷','💕','🦋','🧸','💌','🩷','⭐'];
const BD=['🎂','🎉','🎈','💗','✨','🎁','🌸','🦋','🧁','🎀'];
const rnd=(a,b)=>a+Math.random()*(b-a),pick=a=>a[Math.floor(Math.random()*a.length)];
const mid=e=>{const r=e.getBoundingClientRect();return[r.left+r.width/2,r.top+r.height/2]};
/* sound */
let AC;function ac(){try{AC=AC||new(window.AudioContext||window.webkitAudioContext)();AC.resume()}catch(e){}return AC}
function pop(){try{const c=ac(),t=c.currentTime,o=c.createOscillator(),g=c.createGain();o.frequency.setValueAtTime(520,t);o.frequency.exponentialRampToValueAtTime(70,t+.13);g.gain.setValueAtTime(.4,t);g.gain.exponentialRampToValueAtTime(.001,t+.16);o.connect(g);g.connect(c.destination);o.start(t);o.stop(t+.2)}catch(e){}}
function chime(){try{const c=ac(),t=c.currentTime;[784,988,1319].forEach((f,i)=>{const o=c.createOscillator(),g=c.createGain();o.frequency.value=f;g.gain.setValueAtTime(.001,t+i*.09);g.gain.linearRampToValueAtTime(.12,t+i*.09+.02);g.gain.exponentialRampToValueAtTime(.0001,t+i*.09+.7);o.connect(g);g.connect(c.destination);o.start(t+i*.09);o.stop(t+i*.09+.8)})}catch(e){}}
/* effects */
function burst(x,y,n=20,set=EM){if(RM)n=5;for(let i=0;i<n;i++){const e=document.createElement('span'),a=rnd(0,6.28),r=rnd(50,170);e.className='fx';e.textContent=pick(set);e.style.cssText+=`left:${x}px;top:${y}px;font-size:${rnd(16,34)}px`;document.body.appendChild(e);
e.animate([{transform:'translate(-50%,-50%) scale(.3)',opacity:1},{transform:`translate(calc(-50% + ${Math.cos(a)*r}px),calc(-50% + ${Math.sin(a)*r-30}px)) rotate(${rnd(-60,60)}deg)`,opacity:1,offset:.6},{transform:`translate(calc(-50% + ${Math.cos(a)*r}px),calc(-50% + ${Math.sin(a)*r+90}px))`,opacity:0}],{duration:rnd(900,1500)}).onfinish=()=>e.remove()}}
function rain(n=40,dur=4000,z=90,set=EM){if(RM)return;for(let i=0;i<n;i++)setTimeout(()=>{const e=document.createElement('span');e.className='fx';e.style.zIndex=z;e.textContent=pick(set);e.style.cssText+=`left:${rnd(0,100)}vw;top:-40px;font-size:${rnd(16,34)}px`;document.body.appendChild(e);e.animate([{transform:'translateY(0) rotate(0)'},{transform:`translateY(${innerHeight+80}px) rotate(${rnd(-90,90)}deg)`}],{duration:rnd(dur*.6,dur),easing:'linear'}).onfinish=()=>e.remove()},i*dur/n)}
setInterval(()=>{if(!document.hidden&&!$('#intro').classList.contains('out')===false)rain(1,9000,1)},600);
/* music */
const bgm=$('#bgm');bgm.volume=.6;
bgm.addEventListener('error',()=>{$('#mus').title='Could not load audio/hypnotic.mp3'});
const mUI=()=>$('#pl').classList.toggle('play',!bgm.paused);
async function mPlay(){
  try{
    await bgm.play();
    mUI();
    $('#mus').title='Pause music';
    return true;
  }catch(err){
    mUI();
    $('#mus').title=err?.name==='NotAllowedError'?'Tap to allow music':'Music failed to load';
    console.warn('Background music could not start:',err);
    return false;
  }
}
let musicStartPending=false;
const musicStartEvents=['pointerdown','touchstart','click','keydown'];
function removeMusicStartListeners(){
  musicStartEvents.forEach(type=>document.removeEventListener(type,startMusicOnFirstInteraction));
}
async function startMusicOnFirstInteraction(event){
  if(event?.target?.closest?.('#mus'))return;
  if(!bgm.paused){removeMusicStartListeners();return;}
  if(musicStartPending)return;
  musicStartPending=true;
  const started=await mPlay();
  musicStartPending=false;
  if(started)removeMusicStartListeners();
}
musicStartEvents.forEach(type=>document.addEventListener(type,startMusicOnFirstInteraction,{passive:true}));
$('#mus').onclick=()=>{if(bgm.paused)mPlay();else{bgm.pause();mUI();$('#mus').title='Play music'}};
$('#vol').oninput=e=>bgm.volume=e.target.value/100;
/* intro + birthday surprise */
let taps=0;$('#heart').onclick=e=>{if(taps>=5)return;ac();pop();$$('#dots i')[taps++].classList.add('f');burst(...mid(e.currentTarget),taps<5?8:36);
if(taps===5){chime();rain(50,3200,90,BD);setTimeout(()=>{$('#intro').classList.add('out');showBday()},1400)}};
function showBday(){
  const b=$('#bday');
  b.classList.add('show');
  b.setAttribute('aria-hidden','false');
  chime();
  rain(35,2800,96,BD);
  setTimeout(()=>{
    b.classList.remove('show');
    b.setAttribute('aria-hidden','true');
    startAuto();
  },3800);
}
/* slider */
const S=$('#slides'),N=$$('.sl').length;let cur=0,auto=true,timer;
$('#pg').innerHTML='<i></i>'.repeat(N);const dots=$$('#pg i');
const W=()=>S.clientWidth;function go(i,manual){cur=Math.max(0,Math.min(N-1,i));S.scrollTo({left:cur*W(),behavior:RM?'auto':'smooth'});if(manual)stopAuto()}
S.addEventListener('scroll',()=>{const i=Math.round(S.scrollLeft/W());if(i!==cur||!dots[i].classList.contains('on')){cur=i;dots.forEach((d,k)=>d.classList.toggle('on',k===i));if(i===N-2)finale()}},{passive:true});
dots.forEach((d,i)=>d.onclick=()=>go(i,1));$('#prev').onclick=()=>go(cur-1,1);$('#next').onclick=()=>go(cur+1,1);
addEventListener('keydown',e=>{if(e.key==='ArrowRight')go(cur+1,1);if(e.key==='ArrowLeft')go(cur-1,1)});
S.addEventListener('touchstart',stopAuto,{passive:true});
function startAuto(){auto=true;$('#auto').textContent='⏸';clearInterval(timer);timer=setInterval(()=>{if(cur>=N-1)return stopAuto();if(cur===N-2)return;go(cur+1)},7000)}
function stopAuto(){auto=false;$('#auto').textContent='▶';clearInterval(timer)}
$('#auto').onclick=()=>auto?stopAuto():startAuto();dots[0].classList.add('on');
/* balloon */
$('#bal').onclick=e=>{const b=e.currentTarget;b.classList.add('sq');setTimeout(()=>{pop();burst(...mid(b),50);b.hidden=true;$('#bats').hidden=false;$('#balmsg').textContent='hehe, got you ♡'},160)};
/* cards */
const R=[['🌷','you’re my smile'],['🧸','warm hugs only'],['✨','pure sparkle'],['🎀','so cute']];
$('#cards').innerHTML=R.map(r=>`<button class="card"><div class="in"><div class="f">${r[0]}</div><div class="b">${r[1]}</div></div></button>`).join('');
$$('.card').forEach(c=>c.onclick=()=>{c.classList.toggle('fp');pop()});
/* game */
let caught=0,done=false;const game=$('#game');
setInterval(()=>{if(done||document.hidden||cur!==4)return;const h=document.createElement('button');h.className='gh';h.textContent=pick(['💗','💕','🩷','💖','🌸']);h.setAttribute('aria-label','Catch heart');h.style.left=rnd(2,84)+'%';game.appendChild(h);
const a=h.animate([{transform:'translateY(0)'},{transform:'translateY(360px)'}],{duration:rnd(3000,4400),easing:'linear'});a.onfinish=()=>h.remove();
h.onclick=()=>{if(h.dataset.c)return;h.dataset.c=1;a.cancel();burst(...mid(h),6);pop();h.remove();$('#cnt').textContent=Math.min(++caught,10);if(caught>=10&&!done){done=true;$('#gmsg').textContent='all love notes collected ♡';chime();rain(30,3000)}}},700);
/* scratch */
(function(){const cv=$('#cv'),c=cv.getContext('2d'),g=c.createLinearGradient(0,0,280,170);g.addColorStop(0,'#f6b3c8');g.addColorStop(1,'#d9a8ee');c.fillStyle=g;c.fillRect(0,0,280,170);c.font='22px serif';c.fillStyle='#fff8';for(let y=16;y<170;y+=32)for(let x=(y/32%2)*18+8;x<280;x+=36)c.fillText('♡',x,y+8);c.font='700 26px Caveat,cursive';c.fillStyle='#fff';c.textAlign='center';c.fillText('scratch me ♡',140,92);
let dn=false,ok=false;const sc=e=>{if(!dn||ok)return;const r=cv.getBoundingClientRect();c.globalCompositeOperation='destination-out';c.beginPath();c.arc((e.clientX-r.left)*280/r.width,(e.clientY-r.top)*170/r.height,17,0,6.3);c.fill()};
const chk=()=>{const d=c.getImageData(0,0,280,170).data;let n=0;for(let i=3;i<d.length;i+=16)if(!d[i])n++;if(n/(d.length/16)>.45&&!ok){ok=true;cv.style.opacity=0;chime();burst(...mid($('#scr')),30)}};
cv.onpointerdown=e=>{dn=true;cv.setPointerCapture(e.pointerId);sc(e)};cv.onpointermove=sc;cv.onpointerup=cv.onpointercancel=()=>{dn=false;chk()}})();
/* gallery */
const G=['hearts','split','bows','maroon','bats'];$('#gal').innerHTML=G.map(g=>`<button aria-label="Open photo"><img loading="lazy" src="assets/${g}.jpg" alt="Cute cats"></button>`).join('');
$$('#gal button').forEach((b,i)=>b.onclick=()=>{$('#lb img').src=`assets/${G[i]}.jpg`;$('#lb').classList.add('on')});$('#lb').onclick=()=>$('#lb').classList.remove('on');
/* notes */
const T=['you’re my calm 🌷','cutest human ever 🎀','stay a little longer ♡'];
$('#nts').innerHTML=T.map((t,i)=>`<button aria-label="Open note ${i+1}">💌</button>`).join('');
$$('#nts button').forEach((b,i)=>b.onclick=()=>{$$('#nts button').forEach(x=>x.classList.remove('o'));b.classList.add('o');b.textContent='💗';$('#note').textContent=T[i];chime();burst(...mid(b),12)});
/* meter + hug */
let ms=false;$('#mbtn').onclick=()=>{if(ms)return;ms=true;const p=$('#pct'),t0=performance.now();const f=n=>{const d=(n-t0)/1000,v=d<1.3?d/1.3*100:100+Math.pow(d-1.3,2.2)*900;p.textContent=Math.floor(v)+'%';if(d<3.6)requestAnimationFrame(f);else{p.textContent='∞%';$('#err').textContent='Error 404: too much cuteness detected.';chime();burst(...mid(p),24);ms=false}};requestAnimationFrame(f)};
$('#hugb').onclick=()=>{$('#over').classList.add('on');chime();rain(60,3500,95);setTimeout(()=>$('#over').classList.remove('on'),3400)};$('#over').onclick=()=>$('#over').classList.remove('on');
/* finale */
let fd=false;function finale(){if(fd)return;fd=true;[['#bh',300],['#f1',1800],['#nm',3500],['#more',5000]].forEach(([s,t])=>setTimeout(()=>$(s).classList.add('v'),t));setTimeout(()=>rain(80,7000,90,BD),2500)}
$('#more').onclick=()=>{chime();for(let i=0;i<4;i++)setTimeout(()=>{burst(innerWidth/2,innerHeight/2,40,['💗','💖','🩷','✨','🌸','🎂']);pop()},i*300);rain(80,3000,90,BD);setTimeout(()=>go(N-1),2600)};
$('#replay').onclick=()=>{fd=false;go(0,1)};
