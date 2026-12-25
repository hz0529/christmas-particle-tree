(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const query = new URLSearchParams(location.search);
  const rawName = (query.get('name') || 'Yuki').normalize('NFC').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, '').trim();
  const recipient = Array.from(rawName || 'Yuki').slice(0, 32).join('');
  document.querySelectorAll('[data-recipient]').forEach(el => { el.textContent = recipient; });
  document.title = `For ${recipient} · Christmas Gift`;
  document.body.classList.toggle('long-name', Array.from(recipient).length > 12);
  const canvas = $('#world'), ctx = canvas.getContext('2d', { alpha: false });
  const greeting = $('#greeting'), intro = $('#intro'), openButton = $('#open-gift');
  const ornament = $('#ornament'), music = $('#music'), soundButton = $('#sound');
  const bg = new Image(); bg.src = 'assets/winter-lake.jpg';
  const TAU = Math.PI * 2, clamp = (x,a=0,b=1) => Math.max(a, Math.min(b,x));
  const smooth = x => { x=clamp(x);return x*x*(3-2*x); };
  const lerp = (a,b,t) => a+(b-a)*t;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let seed = 1231225;
  const random = () => { seed=(seed*1664525+1013904223)|0;return (seed>>>0)/4294967296; };
  let W=0,H=0,DPR=1,portrait=false,particles=[],snow=[],stars=[],ring=[],fireworkSeeds=[];
  let started=false,startTime=0,idleTime=performance.now(),lastFrame=0,elapsed=0,hiddenAt=0,frameCost=0,frameSamples=0,detail=1;
  let drag=false,lastX=0,turn=.12,turnTarget=.12,toastTimer=0,musicWanted=false,audioRequest=0;
  const preview = query.has('preview');
  const previewTime = clamp(Number(query.get('t'))||0,0,80);
  const sprite = document.createElement('canvas'); sprite.width=sprite.height=32;
  const sc=sprite.getContext('2d'),sg=sc.createRadialGradient(16,16,0,16,16,16);
  sg.addColorStop(0,'#fffdf5');sg.addColorStop(.1,'#fff9eb');sg.addColorStop(.28,'rgba(211,232,255,.65)');sg.addColorStop(1,'rgba(157,198,239,0)');
  sc.fillStyle=sg;sc.fillRect(0,0,32,32);
  const treeTexture=document.createElement('canvas'),auroraTexture=document.createElement('canvas');
  function makeTextures(){
    treeTexture.width=720;treeTexture.height=1060;
    const c=treeTexture.getContext('2d');
    c.clearRect(0,0,720,1060);
    // A cached layer of fine needles gives the moving highlights a solid frosted body.
    for(let i=0;i<26500;i++){
      const yy=Math.pow(random(),.8),level=Math.min(10,Math.floor(yy*11)),f=yy*11-level;
      const edge=(level+.42+.61*f)/11,angle=random()*TAU,rad=edge*(.48+.52*Math.sqrt(random()));
      const xx=360+Math.cos(angle)*rad*346,y=yy*1030+Math.sin(angle)*rad*27;
      const size=.45+random()*1.15,brightness=.17+random()*.53;
      c.fillStyle=i%17===0?`rgba(248,224,178,${brightness})`:`rgba(220,237,252,${brightness})`;
      c.fillRect(xx,y,size,size*(1+random()*.9));
      if(i%31===0){c.globalAlpha=.35;c.drawImage(sprite,xx-3,y-3,6,6);c.globalAlpha=1;}
    }
    auroraTexture.width=1200;auroraTexture.height=460;const a=auroraTexture.getContext('2d');
    for(let band=0;band<2;band++){
      a.save();a.filter='blur(17px)';
      for(let layer=0;layer<4;layer++){
        const shift=layer*12,g=a.createLinearGradient(0,50,0,420),color=band?'154,100,220':'48,206,180';
        g.addColorStop(0,`rgba(${color},0)`);g.addColorStop(.4,`rgba(${color},.03)`);g.addColorStop(.78,`rgba(${color},.16)`);g.addColorStop(1,`rgba(${color},0)`);
        a.fillStyle=g;a.beginPath();
        if(!band){a.moveTo(-80,280+shift);a.bezierCurveTo(170,350+shift,370,40+shift,720,145+shift);a.lineTo(740,260+shift);a.bezierCurveTo(380,150+shift,220,455+shift,-80,390+shift);}
        else{a.moveTo(490,135+shift);a.bezierCurveTo(830,290+shift,920,70+shift,1280,125+shift);a.lineTo(1280,250+shift);a.bezierCurveTo(950,165+shift,820,430+shift,490,270+shift);}
        a.closePath();a.fill();
      }a.restore();
    }
  }
  makeTextures();

  function resize(){
    W=innerWidth;H=innerHeight;portrait=W/H<.8;DPR=Math.min(devicePixelRatio||1,portrait?1.55:1.7);
    canvas.width=Math.round(W*DPR);canvas.height=Math.round(H*DPR);ctx.setTransform(DPR,0,0,DPR,0,0);
    const density=portrait?3200:4800;
    particles=Array.from({length:density},()=>{
      const y=Math.pow(random(),.82),tier=Math.min(10,Math.floor(y*11)),f=(y*11)%1;
      const radius=(tier+1)/11*(.43+.57*f)*(.7+.3*Math.sqrt(random()));
      return {y,r:radius,a:random()*TAU,size:.35+random()*.85,alpha:.3+random()*.65,p:random()*TAU,gold:random()<.12,shine:random()<.022,delay:random()*.3};
    });
    snow=Array.from({length:portrait?105:190},()=>({x:random(),y:random(),r:.4+random()*1.4,v:.012+random()*.032,p:random()*TAU,a:.17+random()*.55}));
    stars=Array.from({length:160},()=>({x:random(),y:random()*.64,r:.25+random()*.8,p:random()*TAU}));
    ring=Array.from({length:portrait?1350:2300},()=>{const u=random();return{u,a:u*TAU*4.2+(random()-.5)*.2,p:random()*TAU,size:.4+random()*.8};});
    fireworkSeeds=Array.from({length:5},(_,i)=>({x:[.16,.86,.27,.76,.12][i],y:[.22,.26,.14,.36,.32][i],start:12+i*1.4,color:i%2?'#efd5a4':'#fff0c8',seeds:Array.from({length:46},()=>({a:random()*TAU,v:.65+random()*.55,p:random()}))}));
  }
  function glow(x,y,r,a,gold=false){
    if(a<.015)return;ctx.globalAlpha=clamp(a);const s=r*7;ctx.drawImage(sprite,x-s/2,y-s/2,s,s);
    if(gold){ctx.fillStyle='#f6d994';ctx.globalAlpha=clamp(a*.7);ctx.fillRect(x-r*.3,y-r*.3,Math.max(.6,r*.6),Math.max(.6,r*.6));}
  }
  function point(x,y,r,a,color='#e6f1ff'){ctx.globalAlpha=clamp(a);ctx.fillStyle=color;ctx.fillRect(x,y,r,r);}
  function star(x,y,r,a,color='#f2d9a3',rays=5){
    ctx.save();ctx.translate(x,y);ctx.globalAlpha=clamp(a);ctx.strokeStyle=color;ctx.lineWidth=.8;ctx.beginPath();
    for(let i=0;i<rays*2;i++){const angle=-Math.PI/2+i*Math.PI/rays,rr=i%2?r*.4:r;i?ctx.lineTo(Math.cos(angle)*rr,Math.sin(angle)*rr):ctx.moveTo(Math.cos(angle)*rr,Math.sin(angle)*rr);}
    ctx.closePath();ctx.stroke();ctx.restore();glow(x,y,r*.8,a*.6,true);
  }
  function layout(t){
    const final=smooth((t-10.5)/3),cx=portrait?W*.5:W*(.5+.1*final);
    const base=portrait?H*.7:H*.84,height=portrait?Math.min(H*.49,W*1.32):H*.7;
    return {cx,base,height,radius:height*(portrait?.335:.35)};
  }
  function project(p,l,t){const a=p.a+turn+t*.035,z=Math.sin(a),depth=(z+1)/2;return{x:l.cx+Math.cos(a)*p.r*l.radius,y:l.base-l.height+p.y*l.height+z*p.r*l.radius*.11,depth};}

  function background(t,clock){
    ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;ctx.fillStyle='#061124';ctx.fillRect(0,0,W,H);
    const lift=started?smooth(t/4):0;
    if(bg.complete&&bg.naturalWidth){const offset=(portrait?.08:.21)*H*lift;ctx.drawImage(bg,0,offset,W,H);}
    const shade=ctx.createLinearGradient(0,0,0,H);shade.addColorStop(0,'#02102030');shade.addColorStop(.55,'#03112a00');shade.addColorStop(1,'#01081766');ctx.fillStyle=shade;ctx.fillRect(0,0,W,H);
    for(const s of stars)point(s.x*W,s.y*H,s.r,.24+.34*Math.sin(clock*.6+s.p)**2);
    aurora(t,clock);
  }
  function aurora(t,clock){
    if(t<11)return;const alpha=smooth((t-11)/3)*(reduced?.55:1);
    ctx.save();ctx.globalCompositeOperation='screen';ctx.globalAlpha=alpha*.87;
    const drift=Math.sin(clock*.12)*W*.025;
    ctx.drawImage(auroraTexture,-W*.06+drift,-H*.01,W*1.12,H*.49);
    ctx.restore();
  }
  function snowfall(clock){
    ctx.save();ctx.globalCompositeOperation='screen';
    for(const s of snow){const yy=(s.y+clock*s.v)%1,xx=(s.x+Math.sin(clock*.12+s.p)*.027+1)%1;point(xx*W,yy*H,s.r,s.a*.7);}
    ctx.restore();
  }
  function snowflake(clock,alpha){
    if(alpha<=0)return;const x=W*.5,y=H*(portrait?.26:.28),r=Math.min(W*.07,H*.095);
    ctx.save();ctx.translate(x,y);ctx.rotate(Math.sin(clock*.14)*.08);ctx.globalCompositeOperation='lighter';ctx.globalAlpha=alpha*.8;ctx.strokeStyle='#e0eeff';ctx.lineWidth=.85;
    for(let k=0;k<6;k++){ctx.save();ctx.rotate(k*TAU/6);ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(0,-r);for(let n=1;n<5;n++){let yy=-r*n/5,branch=r*(.19-(n-1)*.025);ctx.moveTo(0,yy);ctx.lineTo(-branch,yy-branch);ctx.moveTo(0,yy);ctx.lineTo(branch,yy-branch);}ctx.stroke();ctx.restore();}
    ctx.beginPath();for(let i=0;i<=6;i++){const a=i*TAU/6,xx=Math.sin(a)*r*.32,yy=Math.cos(a)*r*.32;i?ctx.lineTo(xx,yy):ctx.moveTo(xx,yy);}ctx.stroke();ctx.restore();glow(x,y,r*.16,alpha*.6);
  }
  function lakeVortex(clock,alpha){
    if(alpha<.01)return;ctx.save();ctx.globalCompositeOperation='lighter';
    for(let i=0;i<ring.length;i++){const p=ring[i],rad=(.08+p.u*.95)*Math.min(W*.52,H*.65),a=p.a+clock*.1,x=W*.5+Math.cos(a)*rad,y=H*.81+Math.sin(a)*rad*.23;point(x,y,p.size,alpha*(.25+.65*Math.sin(p.p+clock)**2),'#f5e8c2');if(i%17===0)glow(x,y,.8,alpha*.44,true);}
    ctx.restore();
  }
  function openingBurst(t,l){
    if(t>4.6)return;const progress=clamp(t/2.5),fade=1-smooth((t-2.4)/2.2);ctx.save();ctx.globalCompositeOperation='lighter';ctx.lineCap='round';
    for(let i=0;i<54;i++){const a=i*2.3999,wide=Math.sin(a)*l.radius*1.8,high=l.height*(.3+(i%13)/15),u=clamp(progress*1.35-(i%7)*.045),x=l.cx+wide*Math.sin(u*Math.PI*.75),y=l.base-high*Math.sin(u*Math.PI*.7);ctx.globalAlpha=fade*.42;ctx.strokeStyle=i%3?'#d6e5f1':'#f4d18c';ctx.lineWidth=.55;ctx.beginPath();for(let n=0;n<8;n++){const v=clamp(u-n*.012),xx=l.cx+wide*Math.sin(v*Math.PI*.75),yy=l.base-high*Math.sin(v*Math.PI*.7);n?ctx.lineTo(xx,yy):ctx.moveTo(xx,yy);}ctx.stroke();glow(x,y,.8,fade*.65,i%3===0);}
    ctx.restore();
  }
  function tree(t,l){
    const form=smooth((t-1.5)/3.2);if(form<=0)return;
    ctx.save();ctx.globalCompositeOperation='lighter';
    const clipHeight=l.height*form,clipTop=l.base-clipHeight;
    ctx.save();ctx.beginPath();ctx.rect(l.cx-l.radius*1.1,clipTop,l.radius*2.2,clipHeight+10);ctx.clip();ctx.globalAlpha=.9*form;
    ctx.drawImage(treeTexture,l.cx-l.radius*1.04,l.base-l.height,l.radius*2.08,l.height*1.03);ctx.restore();
    const trunk=ctx.createLinearGradient(l.cx,l.base-36,l.cx,l.base+5);trunk.addColorStop(0,'rgba(255,231,172,0)');trunk.addColorStop(1,`rgba(255,230,167,${.65*form})`);ctx.fillStyle=trunk;ctx.globalAlpha=1;ctx.fillRect(l.cx-3,l.base-36,6,44);
    const ground=ctx.createRadialGradient(l.cx,l.base,1,l.cx,l.base,l.radius*.65);ground.addColorStop(0,`rgba(227,236,248,${.13*form})`);ground.addColorStop(1,'rgba(180,213,244,0)');ctx.fillStyle=ground;ctx.fillRect(l.cx-l.radius,l.base-35,l.radius*2,70);
    const step=detail<.8?2:1;
    for(let i=0;i<particles.length;i+=step){
      const p=particles[i],appear=smooth((form-(1-p.y)*.58-p.delay*.3)*3.2);if(appear<=0)continue;
      const q=project(p,l,t),scatter=(1-appear),xx=q.x+Math.sin(p.p)*l.radius*scatter*.6,yy=q.y-l.height*scatter*.17;
      const a=p.alpha*(.57+.43*q.depth)*(.72+.28*Math.sin(t*1.5+p.p)**2)*appear;
      if(p.shine){glow(xx,yy,p.size*1.4,a,p.gold);if(Math.sin(t*1.9+p.p)>.8){ctx.globalAlpha=a*.7;ctx.strokeStyle='#f9f0d8';ctx.lineWidth=.5;ctx.beginPath();ctx.moveTo(xx-3,yy);ctx.lineTo(xx+3,yy);ctx.moveTo(xx,yy-3);ctx.lineTo(xx,yy+3);ctx.stroke();}}
      else if(i%3===0)glow(xx,yy,p.size*.7,a*.9,p.gold);
      else point(xx,yy,p.size,a,p.gold?'#f3d9a4':'#e8f4ff');
    }
    ribbon(t,l,form);
    const tipAlpha=smooth((t-4.3)/1.2);if(tipAlpha>0){const yy=l.base-l.height-14;star(l.cx,yy,portrait?14:21,tipAlpha);star(l.cx,yy,portrait?9:13,tipAlpha*.55,'#fcf2d2');}
    // The reflection uses the same tree points, with a gently rippling horizontal offset.
    ctx.globalAlpha=.16*form;for(let i=0;i<particles.length;i+=14){const p=particles[i],q=project(p,l,t),yy=l.base+(l.base-q.y)*.25;if(yy>H)continue;point(q.x+Math.sin(yy*.33+t)*4,yy,p.size*1.5,.13*form,p.gold?'#ead19d':'#b4d5ee');}
    ctx.restore();
  }
  function ribbon(t,l,alpha){
    const reveal=smooth((t-2)/3.4);if(!reveal)return;
    ctx.globalAlpha=.83*alpha;ctx.strokeStyle='#f3d49a';ctx.lineWidth=1.4;ctx.setLineDash([1.3,2.5]);ctx.beginPath();
    for(let i=0;i<=300;i++){const u=i/300;if(u>reveal)break;const y=1-u,a=y*TAU*7.2+t*.035+turn,rr=y*l.radius*1.015,x=l.cx+Math.cos(a)*rr,yy=l.base-l.height+y*l.height+Math.sin(a)*rr*.11;i?ctx.lineTo(x,yy):ctx.moveTo(x,yy);}ctx.stroke();ctx.setLineDash([]);
    for(let i=0;i<380;i++){
      const u=i/379;if(u>reveal)continue;const y=1-u,a=y*TAU*7.2+t*.035+turn;
      const rr=y*l.radius*1.015,x=l.cx+Math.cos(a)*rr,yy=l.base-l.height+y*l.height+Math.sin(a)*rr*.11;
      const tw=.55+.45*Math.sin(t*2+i*.3)**2;
      if(i%4===0)glow(x,yy,.75,.7*tw*alpha,true);else point(x,yy,.75,.62*tw*alpha,'#f8dfac');
    }
  }
  function fireworks(t){
    if(t<12||reduced)return;ctx.save();ctx.globalCompositeOperation='lighter';ctx.lineCap='round';
    for(const f of fireworkSeeds){
      const age=(t-f.start)%7;if(t<f.start||age>3.5)continue;const expansion=1-Math.exp(-age*1.5),fade=(1-age/3.5)**1.7,size=Math.min(W,H)*.13;
      const x=f.x*W,y=f.y*H;
      for(const p of f.seeds){const rr=size*expansion*p.v,xx=x+Math.cos(p.a)*rr,yy=y+Math.sin(p.a)*rr+age*age*8,tail=7+age*5;ctx.globalAlpha=Math.sqrt(fade)*.9;ctx.strokeStyle=f.color;ctx.lineWidth=.85;ctx.beginPath();ctx.moveTo(xx-Math.cos(p.a)*tail,yy-Math.sin(p.a)*tail-3);ctx.lineTo(xx,yy);ctx.stroke();glow(xx,yy,.8,Math.sqrt(fade)*.7,true);}
    }ctx.restore();
  }
  function render(now){
    const before=performance.now(),clock=(now-idleTime)/1000;
    elapsed=started?(preview?previewTime:(now-startTime)/1000):0;
    if(!drag&&!reduced&&started)turnTarget+=Math.min(.04,(now-lastFrame)/1000||.016)*.025;
    turn+= (turnTarget-turn)*.08;lastFrame=now;
    const l=layout(elapsed);background(elapsed,clock);
    const introFade=started?1-smooth(elapsed/.8):1;
    snowflake(clock,introFade);lakeVortex(clock,introFade);
    if(started){
      openingBurst(elapsed,l);
      const zoom=reduced?1:1+.23*smooth((elapsed-5.6)/1.4)*(1-smooth((elapsed-10)/1.5));
      ctx.save();ctx.translate(l.cx,l.base-l.height*.5);ctx.scale(zoom,zoom);ctx.translate(-l.cx,-(l.base-l.height*.5));tree(elapsed,l);ctx.restore();
      fireworks(elapsed);
      const globe=smooth((elapsed-7.3)/.8)*(1-smooth((elapsed-10)/.9));ornament.style.opacity=String(globe);
      const final=elapsed>14;greeting.classList.toggle('visible',final);greeting.setAttribute('aria-hidden',String(!final));document.body.classList.toggle('finished',elapsed>15.5);
    }
    snowfall(clock);ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
    frameCost+=performance.now()-before;frameSamples++;if(frameSamples===120){if(frameCost/frameSamples>22)detail=.65;frameCost=frameSamples=0;}
    requestAnimationFrame(render);
  }
  function showToast(text){$('#toast').textContent=text;$('#toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),3200);}
  function syncSound(){const playing=!music.paused&&!music.error;soundButton.classList.toggle('playing',playing);soundButton.setAttribute('aria-pressed',String(playing));const label=playing?'关闭背景音乐':'播放背景音乐';soundButton.setAttribute('aria-label',label);soundButton.title=label;}
  async function playMusic(){
    musicWanted=true;const request=++audioRequest;
    try{music.volume=.65;await music.play();if(!musicWanted||request!==audioRequest)music.pause();syncSound();}
    catch{syncSound();if(musicWanted)showToast('轻触右上角声音图标，开启背景音乐');}
  }
  function openGift(){
    if(started)return;
    started=true;startTime=performance.now();document.body.classList.add('opened');intro.setAttribute('aria-hidden','true');openButton.disabled=true;
    // play() is called in this click handler's activation, before any await.
    if(!query.has('noaudio'))playMusic();
  }
  openButton.addEventListener('click',openGift);
  soundButton.addEventListener('click',()=>{if(!music.paused||musicWanted){musicWanted=false;audioRequest++;music.pause();syncSound();}else playMusic();});
  music.addEventListener('play',syncSound);music.addEventListener('pause',syncSound);music.addEventListener('error',()=>{musicWanted=false;syncSound();});
  $('#replay').addEventListener('click',()=>{started=false;elapsed=0;document.body.classList.remove('opened','finished');intro.removeAttribute('aria-hidden');openButton.disabled=false;ornament.style.opacity='0';greeting.classList.remove('visible');greeting.setAttribute('aria-hidden','true');musicWanted=false;audioRequest++;music.pause();music.currentTime=0;openButton.focus();});
  $('#share').addEventListener('click',async()=>{
    const url=new URL(location.href);url.search='';url.searchParams.set('name',recipient);url.hash='';
    try{await navigator.clipboard.writeText(url.href);showToast('专属链接已复制，送给你想念的人');}
    catch{showToast('复制浏览器地址栏，即可分享这份专属礼物');}
  });
  canvas.addEventListener('pointerdown',e=>{if(!started)return;drag=true;lastX=e.clientX;canvas.setPointerCapture(e.pointerId);});
  canvas.addEventListener('pointermove',e=>{if(drag){turnTarget+=(e.clientX-lastX)*.005;lastX=e.clientX;}});
  canvas.addEventListener('pointerup',()=>{drag=false;});canvas.addEventListener('pointercancel',()=>{drag=false;});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)hiddenAt=performance.now();else if(hiddenAt){const delta=performance.now()-hiddenAt;startTime+=delta;idleTime+=delta;lastFrame=performance.now();hiddenAt=0;}});
  addEventListener('resize',resize,{passive:true});resize();
  if(preview&&previewTime>0){started=true;startTime=performance.now()-previewTime*1000;document.body.classList.add('opened');intro.setAttribute('aria-hidden','true');openButton.disabled=true;}
  window.winterGift=Object.freeze({recipient,get started(){return started;},get time(){return elapsed;},get particleCount(){return particles.length;}});
  requestAnimationFrame(render);
})();
