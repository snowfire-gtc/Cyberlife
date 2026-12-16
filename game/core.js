/* Ядро «Кибержизни»: мир, роботы, бой, спецсистемы, трофеи, HUD, цикл. */
window.KJ = window.KJ || {};
KJ.Game = (function(){
'use strict';
function $(id){return document.getElementById(id);}
function clamp(v,a,b){return v<a?a:(v>b?b:v);}
function lerp(a,b,t){return a+(b-a)*t;}
function rand(a,b){return a+Math.random()*(b-a);}
function randi(a,b){return Math.floor(rand(a,b+1));}
function choice(a){return a[Math.floor(Math.random()*a.length)];}
function dist2(ax,az,bx,bz){return Math.hypot(ax-bx,az-bz);}
function angLerp(a,b,t){var d=(b-a)%(Math.PI*2);if(d>Math.PI)d-=Math.PI*2;if(d<-Math.PI)d+=Math.PI*2;return a+d*t;}
function fmtT(s){s=Math.floor(s);return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');}
function fatal(m){var f=$('fatal');if(f){$('fatalMsg').textContent=m;f.hidden=false;}}
if(window.__threeFail||typeof THREE==='undefined'){fatal('Не удалось загрузить three.js.');return null;}

var SD=KJ.Subsystems, CI=KJ.Circuits;
var SUBS=SD.order, SUB_DEF=SD.defs, WEAPONS=SD.weapons, SPECS=SD.specs, CLASSES=SD.classes;
var mark=SD.mark, subName=SD.name, subFull=SD.full;
var UI_SCALE=2;
try{document.documentElement.style.setProperty('--uiScale',String(UI_SCALE));}catch(e){}

var C={bg:0x05060f,cyan:'#00f0ff',magenta:'#ff2bd6',green:'#39ff6b',amber:'#ffb300',red:'#ff4655',blue:'#3d7bff',violet:'#9d4dff',orange:'#ff7a1a',neural:'#d9b3ff',dim:'#8b93c8'};
var FOE_COLORS=[C.magenta,C.red,C.amber,C.violet,C.orange,'#2bd66f','#ff8a3d'];
var NAMES=['ГРЮ','ЗХ-48','СПЕКИ','БАЙТ','ДЕНДИ','КРАШ','ПИКСЕЛ','РОМ-9','ФЛОППИ','ТАП-11','БЕЙСИК','СИНКЛЕР','АМИГА','КОМОДОР','ВЕКТОР','НИББЛ'];
var PLAYER_NAMES=['КЛЕПТО','АРГО-7','НИМБ','САПФИР','ОБСИДИАН','ПИОНЕР','ГЛИТЧ','КВАРК','ЭХО-9','ФАНТОМ'];
var DIFFS={
  easy:{ru:'ЛЁГКИЙ',count:4,cdMul:1.8,jitter:.95,engage:6.5,aiDmg:.7,bossMul:.8,boardTime:3.6,nChance:.4},
  normal:{ru:'НОРМАЛЬНЫЙ',count:6,cdMul:1.4,jitter:.55,engage:8,aiDmg:.9,bossMul:1,boardTime:3.0,nChance:1},
  hard:{ru:'ХАРДКОР',count:8,cdMul:1.1,jitter:.28,engage:9.5,aiDmg:1.1,bossMul:1.25,boardTime:2.4,nChance:1.7}
};
var PUSH_RANGE=1.55,PUSH_TIME=3.0,PUSH_FAST=1.0;
var REPAIR_FULL=40;            /* было 60 → ремонт корпуса на 50% быстрее */
var MIND_BURN=34;
var CITY_NAMES=['ОКРАИНА-0','СВАЛКА-1','БУФЕР-2','ПЕСОЧНИЦА-3','ПОЛИГОН-4','СТАРТ-УЗЕЛ-5','СКЛАД-6','ПАЯЛЬНЯ-7','КОНВЕЙЕР-8','ШИНА-9','РЕМБЛОК-10','ЛИТЕЙНЫЙ-11','УЗЕЛ-12','КОММУТАТОР-13','АРХИВ-14','ДЕПО-15','ЯДРО-СЕВ-16','РЕГИСТР-17','ФАБРИКА-18','ТЕРМИНАЛ-19','СИНТЕЗ-20','КОДЕКС-21','ДОМЕН-22','ОБЕЛИСК-23','ЦИТАДЕЛЬ-24','НЕКСУС-25','БАСТИОН-26','АПОГЕЙ-27','ЗЕНИТ-28','КОРОНА-29','СФЕРА-30','ПРАЙМ-0'];
var TIER_TECH=[[8,9],[7,8],[6,7],[5,6],[4,5],[3,4],[2,3],[0,1]];
function tierOf(i){return Math.floor(i/4);}
function slotOf(i){return i%4;}
var TUNNELS=[];
(function(){
  var seen={};
  function add(m,label){
    var u=[];m.forEach(function(x){if(u.indexOf(x)<0&&x>=0&&x<32)u.push(x);});
    if(u.length<2)return;
    u.sort(function(a,b){return a-b;});
    var k=u.join(',');if(seen[k])return;seen[k]=1;
    TUNNELS.push({id:TUNNELS.length,members:u,label:label});}
  for(var i=0;i<32;i++){var t=tierOf(i),s=slotOf(i);
    if(t<7){add([i,i+4],'ЛИФТ');add([i,s<3?i+5:i+1],'ПЕРЕМЫЧКА');}}
  [1,13,3,15].forEach(function(s){add([s,s+4,s+8],'ЭКСПРЕСС');});
  add([0,1,2,3],'КОЛЬЦО-0');add([12,13,14,15],'КОЛЬЦО-3');add([28,29,30,31],'КОЛЬЦО-7');
})();
function tunnelsOfCity(i){return TUNNELS.filter(function(t){return t.members.indexOf(i)>=0;});}
function reachableFrom(i){var s={};tunnelsOfCity(i).forEach(function(t){t.members.forEach(function(m){if(m!==i)s[m]=1;});});return Object.keys(s).map(Number);}
function cleanName(v,def){
  v=String(v||'').replace(/[^0-9A-Za-zА-Яа-яЁё_\- ]/g,'').replace(/\s+/g,' ').trim().slice(0,14);
  return v?v.toUpperCase():(def||'КЛЕПТО');}

var settings={diff:'normal',wpn:'laser',mute:false,vol:.9,crt:true,mode:'solo',name:'КЛЕПТО',name2:'АРГО-7'};
try{var sv=localStorage.getItem('cyberlife2077v78');if(sv)settings=Object.assign(settings,JSON.parse(sv));}catch(e){}
function saveSettings(){try{localStorage.setItem('cyberlife2077v78',JSON.stringify(settings));}catch(e){}}

var S={state:'boot',time:0,score:0,dispScore:0,city:0,visited:{0:1},visitedCount:1,bossDefeated:false,
  loadT:0,dieT:0,travelT:0,pendingCity:0,respawnT:6,shake:0,dmgFlash:0,danger:0,zoom:1.15,zoomT:1.15,
  eco:false,emaDt:1/60,ecoFrames:0,toastT:0,lowBeepT:0,mapCooldown:0,lastAutoTunnel:-1,uid:0,deathCause:'',mindFlash:0};
var SCREENS={boot:'scrBoot',loading:'scrBoot',paused:'scrSettings',over:'scrOver',victory:'scrVictory',
  boarding:'scrBoard',loot:'scrLoot',map:'scrMap',trade:'scrTrade',storage:'scrStorage'};
var moveOrder=null,mouseFire=false,mouseAim=null,mouseFireOwner=null;
function setState(s){
  S.state=s;document.body.dataset.state=s;
  ['scrBoot','scrSettings','scrOver','scrVictory','scrBoard','scrLoot','scrMap','scrTrade','scrStorage'].forEach(function(id){var e=$(id);if(e)e.hidden=true;});
  if(SCREENS[s]&&$(SCREENS[s]))$(SCREENS[s]).hidden=false;
  if(s!=='play'){
    $('prompt').hidden=true;document.body.classList.remove('charging');$('dangerV').style.opacity=0;
    mouseFire=false;mouseFireOwner=null;
    if(s==='boarding'||s==='travel'||s==='dying'||s==='over'){moveOrder=null;marker.visible=false;}}
  if(s==='paused'&&KJ.Settings)KJ.Settings.sync();
}

/* ---------- аудио ---------- */
var AU={ctx:null,master:null,music:null,sfx:null,nextNote:0,step:0,
init:function(){if(this.ctx)return;try{var AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;var c=this.ctx=new AC();
  this.master=c.createGain();this.master.gain.value=settings.mute?0:settings.vol;
  var comp=c.createDynamicsCompressor();this.master.connect(comp);comp.connect(c.destination);
  this.sfx=c.createGain();this.sfx.gain.value=.8;this.sfx.connect(this.master);
  this.music=c.createGain();this.music.gain.value=.5;var d=c.createDelay(1);d.delayTime.value=.28;var fb=c.createGain();fb.gain.value=.3;var wet=c.createGain();wet.gain.value=.22;
  this.music.connect(this.master);this.music.connect(d);d.connect(fb);fb.connect(d);d.connect(wet);wet.connect(this.master);
  this.nextNote=c.currentTime+.1;}catch(e){this.ctx=null;}},
resume:function(){if(this.ctx&&this.ctx.state==='suspended')this.ctx.resume().catch(function(){});},
applyVolume:function(){if(this.master)this.master.gain.linearRampToValueAtTime(settings.mute?0:settings.vol,this.ctx.currentTime+.06);},
setMute:function(m){settings.mute=m;saveSettings();this.applyVolume();
  $('icoSndOn').hidden=m;$('icoSndOff').hidden=!m;$('btnSound').classList.toggle('off',m);
  if(KJ.Settings)KJ.Settings.sync();},
tone:function(f,dur,type,vol,slide){if(!this.ctx)return;try{var c=this.ctx,t=c.currentTime,o=c.createOscillator(),g=c.createGain();
  o.type=type||'square';o.frequency.setValueAtTime(f,t);if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(20,slide),t+dur);
  g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0001,t+dur);o.connect(g);g.connect(this.sfx);o.start(t);o.stop(t+dur+.02);}catch(e){}},
noise:function(dur,freq,vol){if(!this.ctx)return;try{var c=this.ctx,t=c.currentTime,n=Math.floor(c.sampleRate*dur),buf=c.createBuffer(1,n,c.sampleRate),d=buf.getChannelData(0);
  for(var i=0;i<n;i++)d[i]=Math.random()*2-1;var src=c.createBufferSource();src.buffer=buf;var f=c.createBiquadFilter();f.type='bandpass';f.frequency.value=freq;
  var g=c.createGain();g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0001,t+dur);src.connect(f);f.connect(g);g.connect(this.sfx);src.start(t);}catch(e){}},
shoot:function(t){if(t==='laser')this.tone(1500,.11,'square',.12,320);else if(t==='plasma')this.tone(220,.22,'sawtooth',.12,520);else if(t==='rocket')this.noise(.35,600,.15);else this.noise(.12,1800,.16);},
hit:function(){this.tone(210,.06,'square',.12,90);},boom:function(){this.noise(.5,300,.35);this.tone(75,.4,'sine',.3,32);},
zap:function(){this.tone(880,.05,'square',.09);},
cap:function(){var a=this;this.tone(660,.07,'square',.09);setTimeout(function(){a.tone(990,.09,'square',.09);},60);},
steal:function(){var a=this;this.tone(990,.07,'square',.09);setTimeout(function(){a.tone(660,.09,'square',.09);},60);},
tick:function(){this.tone(1500,.03,'square',.05);},
win:function(){var a=this;[523,659,784,1047].forEach(function(f,i){setTimeout(function(){a.tone(f,.16,'square',.11);},i*110);});},
lose:function(){var a=this;[392,330,262,196].forEach(function(f,i){setTimeout(function(){a.tone(f,.24,'sawtooth',.1);},i*160);});},
coin:function(){var a=this;this.tone(1320,.06,'square',.09);setTimeout(function(){a.tone(1760,.1,'square',.09);},70);},
swap:function(){var a=this;this.tone(520,.07,'triangle',.09);setTimeout(function(){a.tone(780,.09,'triangle',.09);},70);},
open:function(){var a=this;[392,523,659].forEach(function(f,i){setTimeout(function(){a.tone(f,.13,'triangle',.1);},i*90);});},
deny:function(){this.tone(170,.09,'square',.07);},
warn:function(){var a=this;this.tone(520,.12,'square',.12);setTimeout(function(){a.tone(392,.14,'square',.12);},170);},
charge:function(){this.tone(520,.06,'triangle',.06);},
teleport:function(){this.tone(200,.3,'sawtooth',.07,1200);},
grapple:function(p){this.tone(240+p*420,.05,'square',.06);},
order:function(){this.tone(880,.05,'triangle',.06,1320);},
emp:function(){this.tone(90,.3,'sawtooth',.15,900);},
blink:function(){this.tone(1400,.12,'sine',.08,420);},
build:function(){this.tone(180,.12,'square',.08,360);},
mind:function(){this.tone(980,.2,'sawtooth',.12,120);},
spec:function(){this.tone(740,.08,'square',.09,1100);},
loader:function(){if(!this.ctx)return;var a=this;for(var i=0;i<10;i++)(function(k){setTimeout(function(){a.tone(rand(700,2400),.03,'square',.04);},k*33);})(i);},
schedule:function(){if(!this.ctx||settings.mute)return;var c=this.ctx,b=S.state==='boarding';var bpm=b?138:((S.state==='boot'||S.state==='loading')?96:112),sd=60/bpm/2;
  var bass=b?[55,55,110,55,65.4,55,98,58.3]:[55,0,82.4,55,65.4,0,49,58.3],lead=[220,261.6,329.6,392];
  while(this.nextNote<c.currentTime+.15){var t=this.nextNote,st=this.step%8;
    try{if(bass[st]){var o=c.createOscillator(),g=c.createGain();o.type='square';o.frequency.value=bass[st];g.gain.setValueAtTime(.05,t);g.gain.exponentialRampToValueAtTime(.0001,t+sd*.9);o.connect(g);g.connect(this.music);o.start(t);o.stop(t+sd);}
    if(st%2===(b?0:1)&&Math.random()<.5){var o2=c.createOscillator(),g2=c.createGain();o2.type='triangle';o2.frequency.value=choice(lead)*(b?2:1);g2.gain.setValueAtTime(.035,t);g2.gain.exponentialRampToValueAtTime(.0001,t+sd*1.4);o2.connect(g2);g2.connect(this.music);o2.start(t);o2.stop(t+sd*1.5);}}catch(e){}
    this.nextNote+=sd;this.step++;}}};

/* ---------- three ---------- */
var stage=$('stage'),glCanvas=$('gl'),fxCanvas=$('fx2d'),fxCtx=fxCanvas.getContext('2d');
var renderer;
try{renderer=new THREE.WebGLRenderer({canvas:glCanvas,antialias:true,powerPreference:'high-performance'});}
catch(e){fatal('WebGL недоступен.');return null;}
var coarse=matchMedia('(pointer:coarse)').matches;
var DPR=Math.min(window.devicePixelRatio||1,coarse?1.5:2);
renderer.setPixelRatio(DPR);renderer.setClearColor(C.bg);
var scene=new THREE.Scene();scene.background=new THREE.Color(C.bg);scene.fog=new THREE.Fog(C.bg,46,130);
var VIEW_H=13,aspect=1;
var camera=new THREE.OrthographicCamera(-VIEW_H,VIEW_H,VIEW_H,-VIEW_H,.1,500);scene.add(camera);
var camTarget=new THREE.Vector3(),camOff=new THREE.Vector3(26,30,26);
scene.add(new THREE.HemisphereLight(0x4a5aff,0x0a0618,.72));
var keyL=new THREE.DirectionalLight(0x8fb4ff,.95);keyL.position.set(30,50,10);scene.add(keyL);
var rimL=new THREE.DirectionalLight(0xff2bd6,.4);rimL.position.set(-40,20,-30);scene.add(rimL);
scene.add(new THREE.AmbientLight(0x101430,.7));
function makeTex(w,h,fn){var cv=document.createElement('canvas');cv.width=w;cv.height=h;fn(cv.getContext('2d'),w,h);return new THREE.CanvasTexture(cv);}
var glowTex=makeTex(128,128,function(g){var r=g.createRadialGradient(64,64,2,64,64,62);r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(.35,'rgba(255,255,255,.45)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,128,128);});
var ringTex=makeTex(128,128,function(g){g.strokeStyle='#fff';g.lineWidth=8;g.beginPath();g.arc(64,64,52,0,7);g.stroke();});
var blobTex=makeTex(128,128,function(g){var r=g.createRadialGradient(64,64,4,64,64,60);r.addColorStop(0,'rgba(0,0,0,.55)');r.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=r;g.fillRect(0,0,128,128);});
var boltTex=makeTex(64,64,function(g){g.font='bold 40px monospace';g.textAlign='center';g.textBaseline='middle';g.fillStyle='#fff';g.fillText('E',32,34);});
var tunTex=makeTex(64,64,function(g){g.strokeStyle='#fff';g.lineWidth=4;g.beginPath();g.arc(32,32,22,0,7);g.stroke();g.lineWidth=3;g.beginPath();g.moveTo(32,10);g.lineTo(32,54);g.stroke();});
var tileTex=makeTex(128,128,function(g){g.fillStyle='#fff';g.fillRect(0,0,128,128);});
var tileEmis=makeTex(128,128,function(g){g.fillStyle='#000';g.fillRect(0,0,128,128);g.strokeStyle='rgba(0,240,255,.9)';g.lineWidth=3;g.strokeRect(1,1,126,126);});
var gridTex=makeTex(128,128,function(g){g.fillStyle='#070a18';g.fillRect(0,0,128,128);g.strokeStyle='rgba(0,240,255,.1)';g.strokeRect(1,1,126,126);});
gridTex.wrapS=gridTex.wrapT=THREE.RepeatWrapping;gridTex.repeat.set(60,60);
var sunTex=makeTex(256,256,function(g){var gr=g.createLinearGradient(0,20,0,236);gr.addColorStop(0,'#ff2bd6');gr.addColorStop(1,'#ffb300');g.fillStyle=gr;g.beginPath();g.arc(128,128,110,0,7);g.fill();g.globalCompositeOperation='destination-out';for(var i=0;i<7;i++)g.fillRect(0,132+i*15,256,3+i*1.6);});
var tickTex=makeTex(128,128,function(g){g.fillStyle='#0d1226';g.beginPath();g.arc(64,64,62,0,7);g.fill();g.strokeStyle='#fff';g.lineWidth=7;g.beginPath();g.moveTo(64,64);g.lineTo(64,10);g.stroke();});
var GEO={box:new THREE.BoxGeometry(1,1,1),cyl:new THREE.CylinderGeometry(.5,.5,1,20),disc:new THREE.CylinderGeometry(.5,.5,.06,24),sph:new THREE.SphereGeometry(.5,12,10),plane:new THREE.PlaneGeometry(1,1),ring:new THREE.RingGeometry(.6,.74,32),oct:new THREE.OctahedronGeometry(.3)};
var matL={},matB={};
function lam(hex){if(!matL[hex])matL[hex]=new THREE.MeshLambertMaterial({color:hex});return matL[hex];}
function bas(hex,op){var k=hex+'_'+(op===undefined?1:op);if(!matB[k])matB[k]=new THREE.MeshBasicMaterial({color:hex,transparent:op!==undefined,opacity:op===undefined?1:op});return matB[k];}
function glowSprite(color,scale,op){var s=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,color:color,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,fog:false}));s.scale.set(scale,scale,1);s.material.opacity=op===undefined?.8:op;return s;}
var flashMat=new THREE.MeshBasicMaterial({color:0xffffff});
var huskMat=new THREE.MeshLambertMaterial({color:0x1a1e30});
var backdrop=new THREE.Group();camera.add(backdrop);
var sun=new THREE.Sprite(new THREE.SpriteMaterial({map:sunTex,transparent:true,fog:false,depthWrite:false}));sun.scale.set(64,64,1);sun.position.set(34,17,-170);backdrop.add(sun);
(function(){var n=260,pos=new Float32Array(n*3);for(var i=0;i<n;i++){pos[i*3]=rand(-170,170);pos[i*3+1]=rand(-40,95);pos[i*3+2]=-190;}
  var g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));
  backdrop.add(new THREE.Points(g,new THREE.PointsMaterial({color:0xbfd4ff,size:2,sizeAttenuation:false,transparent:true,opacity:.7,fog:false})));})();
var farGrid=new THREE.Mesh(new THREE.PlaneGeometry(500,500),new THREE.MeshBasicMaterial({map:gridTex,color:0x8899ff}));
farGrid.rotation.x=-Math.PI/2;farGrid.position.y=-7;scene.add(farGrid);
var crtLayer=document.createElement('div');crtLayer.id='crt';stage.appendChild(crtLayer);

/* ---------- частицы и эффекты ---------- */
var PMAX=1100,pGeo=new THREE.BufferGeometry();
var pPos=new Float32Array(PMAX*3),pCol=new Float32Array(PMAX*3),pSize=new Float32Array(PMAX),pAlpha=new Float32Array(PMAX);
pGeo.setAttribute('position',new THREE.BufferAttribute(pPos,3).setUsage(THREE.DynamicDrawUsage));
pGeo.setAttribute('aColor',new THREE.BufferAttribute(pCol,3).setUsage(THREE.DynamicDrawUsage));
pGeo.setAttribute('aSize',new THREE.BufferAttribute(pSize,1).setUsage(THREE.DynamicDrawUsage));
pGeo.setAttribute('aAlpha',new THREE.BufferAttribute(pAlpha,1).setUsage(THREE.DynamicDrawUsage));
var pMat=new THREE.ShaderMaterial({uniforms:{uPx:{value:1}},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
  vertexShader:'attribute float aSize;attribute vec3 aColor;attribute float aAlpha;varying vec3 vC;varying float vA;uniform float uPx;void main(){vC=aColor;vA=aAlpha;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);gl_PointSize=aSize*uPx;}',
  fragmentShader:'varying vec3 vC;varying float vA;void main(){float d=length(gl_PointCoord-vec2(.5));float a=smoothstep(.5,.08,d)*vA;if(a<.02)discard;gl_FragColor=vec4(vC*a,a);}'});
var points=new THREE.Points(pGeo,pMat);points.frustumCulled=false;scene.add(points);
var parts=[];for(var pi=0;pi<PMAX;pi++)parts.push({life:0,vx:0,vy:0,vz:0,grav:0,drag:1,maxLife:1});
var pIdx=0,tmpColor=new THREE.Color();
function spawnP(x,y,z,vx,vy,vz,life,size,color,grav,drag){var i=pIdx;pIdx=(pIdx+1)%PMAX;var p=parts[i];
  p.life=life;p.maxLife=life;p.vx=vx;p.vy=vy;p.vz=vz;p.grav=grav||0;p.drag=drag===undefined?.985:drag;
  pPos[i*3]=x;pPos[i*3+1]=y;pPos[i*3+2]=z;pSize[i]=size;tmpColor.set(color);pCol[i*3]=tmpColor.r;pCol[i*3+1]=tmpColor.g;pCol[i*3+2]=tmpColor.b;pAlpha[i]=1;}
function burst(x,y,z,color,count,speed,size){var n=S.eco?Math.ceil(count/2):count;
  for(var i=0;i<n;i++){var a=rand(0,6.28),b=rand(-.4,1),s=rand(speed*.3,speed);
    spawnP(x,y,z,Math.cos(a)*s*Math.cos(b),Math.sin(b)*s+rand(0,2),Math.sin(a)*s*Math.cos(b),rand(.4,1),rand(size*.5,size),color,-9,.97);}}
function updateParts(dt){for(var i=0;i<PMAX;i++){var p=parts[i];if(p.life<=0){pAlpha[i]=0;continue;}
  p.life-=dt;p.vy+=p.grav*dt;p.vx*=p.drag;p.vy*=p.drag;p.vz*=p.drag;
  pPos[i*3]+=p.vx*dt;pPos[i*3+1]+=p.vy*dt;pPos[i*3+2]+=p.vz*dt;pAlpha[i]=clamp(p.life/p.maxLife,0,1);}
  pGeo.attributes.position.needsUpdate=true;pGeo.attributes.aAlpha.needsUpdate=true;pGeo.attributes.aColor.needsUpdate=true;pGeo.attributes.aSize.needsUpdate=true;}
var robotRoot=new THREE.Group(),fxRoot=new THREE.Group();scene.add(robotRoot);scene.add(fxRoot);
var beams=[];for(var bi=0;bi<10;bi++){var bm=new THREE.Mesh(GEO.box,new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,fog:false}));bm.visible=false;fxRoot.add(bm);beams.push({m:bm,life:0});}
function fireBeam(a,b,color,w){var f=null,i;for(i=0;i<beams.length;i++){if(beams[i].life<=0){f=beams[i];break;}}if(!f)f=beams[0];
  var len=a.distanceTo(b)||.01;f.m.position.copy(a).add(b).multiplyScalar(.5);f.m.scale.set(w,w,len);f.m.lookAt(b);
  f.m.material.color.set(color);f.m.material.opacity=.95;f.m.visible=true;f.life=.1;}
var fxBeams=[];for(var fi=0;fi<8;fi++){var fm=new THREE.Mesh(GEO.cyl,new THREE.MeshBasicMaterial({color:0x39ff6b,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,fog:false}));fm.visible=false;fxRoot.add(fm);fxBeams.push({m:fm,life:0,x:0,z:0,y:0});}
function teleBeam(x,z,color,y){var f=null,i;for(i=0;i<fxBeams.length;i++){if(fxBeams[i].life<=0){f=fxBeams[i];break;}}if(!f)f=fxBeams[0];
  f.x=x;f.z=z;f.y=y||0;f.life=.7;f.m.material.color.set(color);f.m.visible=true;}
var waves=[];for(var wi=0;wi<8;wi++){var wm=new THREE.Mesh(GEO.ring,new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,fog:false}));wm.rotation.x=-Math.PI/2;wm.visible=false;fxRoot.add(wm);waves.push({m:wm,life:0,max:.45,scale:4});}
function shockwave(x,y,z,color,scale){var w=null,i;for(i=0;i<waves.length;i++){if(waves[i].life<=0){w=waves[i];break;}}if(!w)w=waves[0];
  w.life=.45;w.max=.45;w.scale=scale||4;w.m.visible=true;w.m.position.set(x,y+.08,z);w.m.material.color.set(color);}
var muzzles=[];for(var mi=0;mi<12;mi++){var ms=glowSprite('#fff',1,0);ms.visible=false;fxRoot.add(ms);muzzles.push({s:ms,life:0});}
function muzzle(x,y,z,color){var m=null,i;for(i=0;i<muzzles.length;i++){if(muzzles[i].life<=0){m=muzzles[i];break;}}if(!m)m=muzzles[0];
  m.life=.07;m.s.visible=true;m.s.position.set(x,y,z);m.s.material.color.set(color);m.s.material.opacity=.9;m.s.scale.set(1.2,1.2,1);}
function updateFx(dt){beams.forEach(function(b){if(b.life>0){b.life-=dt;b.m.material.opacity=Math.max(0,b.life/.1);if(b.life<=0)b.m.visible=false;}});
  fxBeams.forEach(function(b){if(b.life>0){b.life-=dt;var t=1-b.life/.7,sc=Math.sin(t*Math.PI);b.m.position.set(b.x,b.y+1.6,b.z);b.m.scale.set(.9*sc+.05,3.4,.9*sc+.05);b.m.material.opacity=.5*sc;if(b.life<=0)b.m.visible=false;}});
  waves.forEach(function(w){if(w.life>0){w.life-=dt;var t=1-w.life/w.max,s=.5+t*w.scale;w.m.scale.set(s,s,s);w.m.material.opacity=.7*(1-t);if(w.life<=0)w.m.visible=false;}});
  muzzles.forEach(function(m){if(m.life>0){m.life-=dt;m.s.material.opacity=Math.max(0,m.life/.07);if(m.life<=0)m.s.visible=false;}});}

/* ---------- город ---------- */
var N=24,T=2,HALF=N*T/2;
var world={corners:new Float32Array(N*N*4),rack:new Uint8Array(N*N),flat:[],racks:[],spawn:[0,0]};
var cityRoot=new THREE.Group();scene.add(cityRoot);
var terrMat=new THREE.MeshLambertMaterial({map:tileTex,emissive:0xffffff,emissiveMap:tileEmis,emissiveIntensity:.5,vertexColors:true});
var sideMat=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
var terrMesh=null,sideMesh=null,edgeLines=null;
var edgeMat=new THREE.LineBasicMaterial({color:0x00f0ff,transparent:true,opacity:.75,blending:THREE.AdditiveBlending,fog:false});
var pads=[],tuns=[],racks=[],drones=[],pickups=[];
(function(){
  var i,grp;
  for(i=0;i<8;i++){grp=new THREE.Group();
    var disc=new THREE.Mesh(GEO.cyl,bas(0x39ff6b,.85));disc.scale.set(1.2,.12,1.2);disc.position.y=.07;grp.add(disc);
    var ring=glowSprite(C.green,3.2,.55);ring.position.y=.4;grp.add(ring);
    var bolt=new THREE.Sprite(new THREE.SpriteMaterial({map:boltTex,color:0x39ff6b,transparent:true,depthWrite:false,fog:false}));bolt.scale.set(.8,.8,1);bolt.position.y=1.6;grp.add(bolt);
    cityRoot.add(grp);pads.push({grp:grp,ring:ring,bolt:bolt,x:0,z:0,h:0,active:false});}
  for(i=0;i<8;i++){grp=new THREE.Group();
    var td=new THREE.Mesh(GEO.cyl,bas(0x9d4dff,.85));td.scale.set(1.3,.12,1.3);td.position.y=.07;grp.add(td);
    var tr=glowSprite(C.violet,3.4,.6);tr.position.y=.4;grp.add(tr);
    var ic=new THREE.Sprite(new THREE.SpriteMaterial({map:tunTex,color:0xc9a6ff,transparent:true,depthWrite:false,fog:false}));ic.scale.set(.9,.9,1);ic.position.y=1.7;grp.add(ic);
    cityRoot.add(grp);tuns.push({grp:grp,ring:tr,ic:ic,x:0,z:0,h:0,active:false,tunnel:null});}
  for(i=0;i<14;i++){grp=new THREE.Group();
    var rb=new THREE.Mesh(GEO.box,lam(0x1a2142));rb.scale.set(1.5,.95,1.5);rb.position.y=.48;grp.add(rb);
    grp.visible=false;cityRoot.add(grp);racks.push({grp:grp,cell:-1});}
  for(i=0;i<3;i++){grp=new THREE.Group();var db=new THREE.Mesh(GEO.oct,bas([0x00f0ff,0xff2bd6,0xffb300][i]));grp.add(db);
    scene.add(grp);drones.push({grp:grp,ph:i*2.1,r:10+i*4,h:7+i*1.2,sp:.14+i*.05});}
  for(i=0;i<6;i++){grp=new THREE.Group();var pb=new THREE.Mesh(GEO.oct,bas(0x39ff6b));pb.scale.set(.8,.8,.8);grp.add(pb);
    grp.visible=false;scene.add(grp);pickups.push({grp:grp,x:0,z:0,h:0,active:false,life:0});}
})();
function dropPickup(x,z){var p=null,i;for(i=0;i<pickups.length;i++){if(!pickups[i].active){p=pickups[i];break;}}if(!p)return;
  p.active=true;p.life=20;p.x=x;p.z=z;p.h=heightAt(x,z);p.grp.visible=true;}
function cIdx(i,j){return j*N+i;}
function setCorners(i,j,h00,h10,h01,h11){var k=cIdx(i,j)*4;world.corners[k]=h00;world.corners[k+1]=h10;world.corners[k+2]=h01;world.corners[k+3]=h11;}
function plateau(x0,z0,x1,z1,h){for(var j=z0;j<z1;j++)for(var i=x0;i<x1;i++)setCorners(i,j,h,h,h,h);}
function rampZ(x0,x1,z0,z1,hA,hB){for(var j=z0;j<z1;j++)for(var i=x0;i<x1;i++){var a=lerp(hA,hB,(j-z0)/(z1-z0)),b=lerp(hA,hB,(j+1-z0)/(z1-z0));setCorners(i,j,a,a,b,b);}}
function rampX(x0,x1,z0,z1,hA,hB){for(var j=z0;j<z1;j++)for(var i=x0;i<x1;i++){var a=lerp(hA,hB,(i-x0)/(x1-x0)),b=lerp(hA,hB,(i+1-x0)/(x1-x0));setCorners(i,j,a,b,a,b);}}
function cellH(i,j){var k=cIdx(i,j)*4;return(world.corners[k]+world.corners[k+1]+world.corners[k+2]+world.corners[k+3])/4;}
function heightAt(x,z){var gx=clamp(x/T+N/2,0,N-.001),gz=clamp(z/T+N/2,0,N-.001);
  var i=Math.floor(gx),j=Math.floor(gz),fx=gx-i,fz=gz-j,k=cIdx(i,j)*4,c=world.corners;
  return lerp(lerp(c[k],c[k+1],fx),lerp(c[k+2],c[k+3],fx),fz);}
function rackAt(x,z){var i=Math.floor(x/T+N/2),j=Math.floor(z/T+N/2);if(i<0||j<0||i>=N||j>=N)return true;return world.rack[cIdx(i,j)]===1;}
function circleFree(x,z,r){return!(rackAt(x-r,z-r)||rackAt(x+r,z-r)||rackAt(x-r,z+r)||rackAt(x+r,z+r));}
function inBounds(x,z){return x>-HALF+.7&&x<HALF-.7&&z>-HALF+.7&&z<HALF-.7;}
function canStand(x,z,fromH,flying){if(!inBounds(x,z))return false;if(flying)return true;
  if(!circleFree(x,z,.4))return false;return Math.abs(heightAt(x,z)-fromH)<.55;}
function losClear(ax,az,bx,bz,ay){var d=dist2(ax,az,bx,bz),steps=Math.ceil(d/.25),ha=ay!==undefined?ay:heightAt(ax,az)+.85,hb=heightAt(bx,bz)+.85;
  for(var i=1;i<steps;i++){var t=i/steps,x=ax+(bx-ax)*t,z=az+(bz-az)*t,y=lerp(ha,hb,t);
    if(rackAt(x,z)&&y<heightAt(x,z)+1.1)return false;if(heightAt(x,z)>y+.15)return false;}return true;}
function cellCenter(i,j){return[(i-N/2+.5)*T,(j-N/2+.5)*T];}
function nearestFreeCell(x,z,maxR){var h=heightAt(x,z),best=null,bd=1e9;
  for(var k=0;k<world.flat.length;k++){var c=world.flat[k],cc=cellCenter(c[0],c[1]),d=dist2(x,z,cc[0],cc[1]);
    if(d>maxR||d>=bd)continue;if(world.rack[cIdx(c[0],c[1])])continue;
    var ch=cellH(c[0],c[1]);if(Math.abs(ch-h)>1.2)continue;if(canStand(cc[0],cc[1],ch,false)){best=cc;bd=d;}}return best;}
function genCity(idx){
  world.corners.fill(0);world.rack.fill(0);world.flat.length=0;world.racks.length=0;
  var tpl=idx%3,rx=randi(-2,2),i,j;
  if(tpl===0){plateau(0,8,N,16,1.3);plateau(0,16,N,N,2.6);
    rampZ(4+rx,7+rx,6,10,0,1.3);rampZ(16+rx,19+rx,6,10,0,1.3);rampZ(4-rx,7-rx,14,18,1.3,2.6);rampZ(16-rx,19-rx,14,18,1.3,2.6);}
  else if(tpl===1){plateau(7,7,17,17,1.6);rampZ(10,14,5,9,0,1.6);rampZ(10,14,15,19,1.6,0);rampX(5,9,10,14,0,1.6);rampX(15,19,10,14,1.6,0);}
  else{plateau(2,2,11,11,1.3);plateau(13,13,22,22,2.6);rampZ(5+rx,8+rx,11,15,1.3,0);rampZ(16+rx,19+rx,9,13,0,2.6);rampX(11,15,5,8,1.3,0);}
  for(j=0;j<N;j++)for(i=0;i<N;i++){var k=cIdx(i,j)*4,c=world.corners;
    if(c[k]===c[k+1]&&c[k]===c[k+2]&&c[k]===c[k+3])world.flat.push([i,j]);}
  var used={};
  function pickFlat(pred){for(var q=0;q<90;q++){var c=choice(world.flat),id=cIdx(c[0],c[1]);if(used[id])continue;if(pred&&!pred(c[0],c[1]))continue;used[id]=1;return c;}
    for(var w=0;w<world.flat.length;w++){var c2=world.flat[w],id2=cIdx(c2[0],c2[1]);if(!used[id2]&&(!pred||pred(c2[0],c2[1]))){used[id2]=1;return c2;}}return null;}
  var south=world.flat.filter(function(c){return c[1]>N-8&&Math.abs(c[0]-N/2)<6;});
  var spC=south.length?choice(south):choice(world.flat);used[cIdx(spC[0],spC[1])]=1;
  var prov=cellCenter(spC[0],spC[1]);
  pads.forEach(function(p,i2){if(i2<5){var c=pickFlat(function(a,b){var cc=cellCenter(a,b);return dist2(cc[0],cc[1],prov[0],prov[1])>4;});
    if(c){var cc=cellCenter(c[0],c[1]);p.x=cc[0];p.z=cc[1];p.h=cellH(c[0],c[1]);p.grp.position.set(cc[0],p.h,cc[1]);p.grp.visible=true;p.active=true;return;}}
    p.active=false;p.grp.visible=false;});
  var ct=tunnelsOfCity(idx);
  tuns.forEach(function(t,i2){if(i2<ct.length&&i2<tuns.length){var c=pickFlat(function(a,b){var cc=cellCenter(a,b);return dist2(cc[0],cc[1],prov[0],prov[1])>5;});
    if(c){var cc=cellCenter(c[0],c[1]);t.x=cc[0];t.z=cc[1];t.h=cellH(c[0],c[1]);t.grp.position.set(cc[0],t.h,cc[1]);t.grp.visible=true;t.active=true;t.tunnel=ct[i2];return;}}
    t.active=false;t.grp.visible=false;t.tunnel=null;});
  racks.forEach(function(r,i2){if(i2<8){var c=pickFlat(function(a,b){var cc=cellCenter(a,b);return dist2(cc[0],cc[1],prov[0],prov[1])>3.5;});
    if(c){var id=cIdx(c[0],c[1]);world.rack[id]=1;world.racks.push(id);var cc=cellCenter(c[0],c[1]);r.grp.position.set(cc[0],cellH(c[0],c[1]),cc[1]);r.grp.visible=true;r.cell=id;return;}}
    r.grp.visible=false;r.cell=-1;});
  var sx=prov[0],sz=prov[1],sh=cellH(spC[0],spC[1]),free=0;
  [[1,0],[-1,0],[0,1],[0,-1]].forEach(function(d){if(canStand(sx+d[0]*1.1,sz+d[1]*1.1,sh,false))free++;});
  if(free<2){var alt=nearestFreeCell(sx,sz,12);if(alt){sx=alt[0];sz=alt[1];}}
  world.spawn=[sx,sz];
  buildTerrainMesh();drawMiniStatic();}
function buildTerrainMesh(){
  if(terrMesh){cityRoot.remove(terrMesh);terrMesh.geometry.dispose();terrMesh=null;}
  if(sideMesh){cityRoot.remove(sideMesh);sideMesh.geometry.dispose();sideMesh=null;}
  if(edgeLines){cityRoot.remove(edgeLines);edgeLines.geometry.dispose();edgeLines=null;}
  var pos=[],col=[],uv=[],idxArr=[],vi=0,cA=new THREE.Color(),i,j,v;
  for(j=0;j<N;j++)for(i=0;i<N;i++){var k=cIdx(i,j)*4,c=world.corners;
    var x0=(i-N/2)*T,x1=x0+T,z0=(j-N/2)*T,z1=z0+T;
    var hs=[c[k],c[k+1],c[k+2],c[k+3]],xs=[x0,x1,x0,x1],zs=[z0,z0,z1,z1];
    var h=(hs[0]+hs[1]+hs[2]+hs[3])/4;cA.setHSL(.63-h*.012,.5,.16+h*.05);
    for(v=0;v<4;v++){pos.push(xs[v],hs[v],zs[v]);col.push(cA.r,cA.g,cA.b);}
    uv.push(0,0,1,0,0,1,1,1);idxArr.push(vi,vi+2,vi+1,vi+1,vi+2,vi+3);vi+=4;}
  var g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(idxArr);g.computeVertexNormals();
  terrMesh=new THREE.Mesh(g,terrMat);cityRoot.add(terrMesh);
  var sp=[],sc=[],si=[],sv=0,ep=[];var top=[.1,.13,.26],bot=[.03,.04,.09];
  function quad(a,b,c,d){sp.push(a[0],a[1],a[2],b[0],b[1],b[2],c[0],c[1],c[2],d[0],d[1],d[2]);
    sc.push(bot[0],bot[1],bot[2],bot[0],bot[1],bot[2],top[0],top[1],top[2],top[0],top[1],top[2]);
    si.push(sv,sv+1,sv+2,sv+2,sv+1,sv+3);sv+=4;}
  function wall(x0,z0,h0,x1,z1,h1){var lo=Math.min(h0,h1),hi=Math.max(h0,h1);if(hi-lo<.06)return;
    quad([x0,lo,z0],[x1,lo,z1],[x0,hi,z0],[x1,hi,z1]);ep.push(x0,hi+.03,z0,x1,hi+.03,z1);}
  for(j=0;j<N;j++)for(i=0;i<N;i++){var k2=cIdx(i,j)*4,c2=world.corners;
    var xa=(i-N/2)*T,xb=xa+T,za=(j-N/2)*T,zb=za+T;
    if(i<N-1){var kr=cIdx(i+1,j)*4;wall(xb,za,c2[k2+1],xb,zb,c2[kr]);}
    if(j<N-1){var kd=cIdx(i,j+1)*4;wall(xa,zb,c2[k2+2],xb,zb,c2[kd]);}
    if(i===0)quad([xa,-2,za],[xa,-2,zb],[xa,c2[k2],za],[xa,c2[k2+2],zb]);
    if(j===0)quad([xa,-2,za],[xb,-2,za],[xa,c2[k2],za],[xb,c2[k2+1],za]);
    if(i===N-1)quad([xb,-2,za],[xb,-2,zb],[xb,c2[k2+1],za],[xb,c2[k2+3],zb]);
    if(j===N-1)quad([xa,-2,zb],[xb,-2,zb],[xa,c2[k2+2],zb],[xb,c2[k2+3],zb]);}
  var sg=new THREE.BufferGeometry();sg.setAttribute('position',new THREE.Float32BufferAttribute(sp,3));
  sg.setAttribute('color',new THREE.Float32BufferAttribute(sc,3));sg.setIndex(si);sg.computeVertexNormals();
  sideMesh=new THREE.Mesh(sg,sideMat);cityRoot.add(sideMesh);
  var eg=new THREE.BufferGeometry();eg.setAttribute('position',new THREE.Float32BufferAttribute(ep,3));
  edgeLines=new THREE.LineSegments(eg,edgeMat);cityRoot.add(edgeLines);}

/* ---------- роботы ---------- */
var robots=[],players=[],player=null,hudCards=[];
function alivePlayers(){var a=[];players.forEach(function(p){if(!p.dead&&robots.indexOf(p)>=0)a.push(p);});return a;}
function controlPlayer(){var a=alivePlayers();return a.length?a[0]:null;}
function otherPlayer(r){for(var i=0;i<players.length;i++){if(players[i]!==r&&!players[i].dead)return players[i];}return null;}
function viewPlayer(){var a=alivePlayers();if(a.length)return a[0];return players.length?players[0]:null;}
function integF(i){return .4+.6*i/100;}
function hullMul(r){return r.boss?2.2:(r.cls==='N'?1.6:1);}
function maxHull(r){return Math.round((60+26*r.subs.armor.lvl)*integF(r.subs.armor.integ))*hullMul(r);}
function maxEnergy(r){return Math.round((50+32*r.subs.power.lvl)*integF(r.subs.power.integ))*(r.cls==='T'?1.3:1);}
function chargesOf(r){return 3+Math.max(1,Math.round(r.subs.logic.lvl*(.5+.5*r.subs.logic.integ/100)))+(r.cls==='N'?2:0);}
function weaponOf(r){return WEAPONS[r.subs.weapon.type];}
function techOf(r){var a=0;SUBS.forEach(function(k){a+=r.subs[k].lvl;});a/=5;return clamp(Math.round(9-a*1.8),0,9);}
function isFlying(r){return r.specT&&r.specT.fly>0;}
function hasSpec(r,k){return !!r&&r.specs.indexOf(k)>=0;}
function pushTimeOf(r){return (r.specT&&r.specT.express>0)?PUSH_FAST:PUSH_TIME;}
function speedOf(r){
  var s=(2.1+.6*r.subs.chassis.lvl)*(.35+.65*r.subs.chassis.integ/100);
  if(!r.isPlayer)s*=(.45+.08*tierOf(S.city));
  if(r.cls==='T')s*=1.25;
  if(r.cls==='N')s*=1.12;
  if(isFlying(r))s*=1.1;
  if(r.energy<=0)s*=.45;
  if(r.specT&&r.specT.boost>0)s*=1.8;
  if(r.grappleT>0)s*=(r.isPlayer?.6:.3);
  return s;}
function makeSubs(tech,wpn,cls){var base=clamp(Math.round((9-tech)/1.8),1,5),s={};
  SUBS.forEach(function(k){s[k]={lvl:clamp(base+randi(-1,1),1,5),integ:100};});
  s.weapon.type=wpn||choice(CLASSES[cls].w);return s;}
function makePlayerSubs(){var s=makeSubs(5,settings.wpn,'U');s.chassis.lvl=3;s.power.lvl=3;s.logic.lvl=2;s.armor.lvl=2;s.weapon.lvl=2;return s;}
function pickClass(tier){
  var t=tier/7,d=DIFFS[settings.diff];
  var w={U:lerp(.35,.10,t),T:lerp(.3,.12,t),R:lerp(.15,.18,t),B:lerp(.12,.18,t),C:lerp(.08,.30,t),N:lerp(.005,.14,t)*d.nChance};
  if(tier===0)w.N=0;
  var sum=0,k;for(k in w)sum+=w[k];
  var r=Math.random()*sum,acc=0,keys=Object.keys(w);
  for(var i=0;i<keys.length;i++){acc+=w[keys[i]];if(r<acc)return keys[i];}
  return'U';}
function pickSpec(tier){if(Math.random()>.3+tier*.07)return null;return choice(SD.specOrder);}
var sideTexCache={};
function sideTex(cls,tech,color){var k=cls+tech+color;if(sideTexCache[k])return sideTexCache[k];
  var t=makeTex(256,128,function(g){var cc=new THREE.Color(color);
    g.fillStyle='#'+cc.clone().multiplyScalar(.55).getHexString();g.fillRect(0,0,256,128);
    for(var p=0;p<2;p++){var ox=p*128;
      g.fillStyle='rgba(5,8,20,.8)';g.fillRect(ox+14,20,100,88);
      g.strokeStyle=color;g.lineWidth=3;g.strokeRect(ox+14,20,100,88);
      g.font='bold 52px monospace';g.textAlign='center';g.textBaseline='middle';
      g.fillStyle='#fff';g.fillText(cls,ox+44,64);
      g.fillStyle=color;g.fillText(String(tech),ox+86,64);}});
  sideTexCache[k]=t;return t;}
function buildRobot(color,subs,isPlayer,cls,boss){
  var grp=new THREE.Group(),body=new THREE.Group();grp.add(body);
  var cc=new THREE.Color(color),dark=cc.clone().multiplyScalar(.5).getHex();
  var tech=techOf({subs:subs}),tex=sideTex(cls,tech,color);
  var sideM=new THREE.MeshLambertMaterial({map:tex,emissive:0xffffff,emissiveMap:tex,emissiveIntensity:.5});
  var cyl=new THREE.Mesh(GEO.cyl,[sideM,lam(dark),lam(dark)]);
  cyl.scale.set(.84,.8,.84);cyl.position.y=.55;body.add(cyl);cyl.userData.baseMat=cyl.material;
  var eye=new THREE.Mesh(GEO.box,bas(isPlayer?0xaefcff:0xffffff));eye.scale.set(.3,.09,.06);eye.position.set(0,.78,.43);body.add(eye);
  var turret=new THREE.Group();turret.position.set(0,.62,0);body.add(turret);
  var wt=subs.weapon.type,wcol=WEAPONS[wt].color,barrel;
  if(wt==='laser'){barrel=new THREE.Mesh(GEO.box,lam(0x2a3158));barrel.scale.set(.09,.09,.7);barrel.position.z=.5;turret.add(barrel);}
  else if(wt==='plasma'){barrel=new THREE.Mesh(GEO.sph,bas(wcol,.9));barrel.scale.set(.32,.32,.32);barrel.position.z=.42;turret.add(barrel);}
  else if(wt==='rocket'){barrel=new THREE.Group();turret.add(barrel);
    [-0.11,0.11].forEach(function(x){var b=new THREE.Mesh(GEO.box,lam(0x2a3158));b.scale.set(.12,.12,.6);b.position.set(x,0,.45);barrel.add(b);});}
  else{barrel=new THREE.Mesh(GEO.cyl,lam(0x2a3158));barrel.scale.set(.32,.4,.32);barrel.rotation.x=Math.PI/2;barrel.position.z=.42;turret.add(barrel);}
  var discTop=new THREE.MeshLambertMaterial({map:tickTex,emissive:0xffffff,emissiveMap:tickTex,emissiveIntensity:.8});
  var disc=new THREE.Mesh(GEO.disc,[lam(0x12162e),discTop,lam(0x12162e)]);disc.scale.set(1.05,1,1.05);disc.position.y=1.32;body.add(disc);
  var discGlow=glowSprite(C.green,1.5,.3);discGlow.position.y=1.36;body.add(discGlow);
  var shadow=new THREE.Mesh(GEO.plane,new THREE.MeshBasicMaterial({map:blobTex,transparent:true,depthWrite:false}));
  shadow.rotation.x=-Math.PI/2;shadow.position.y=.02;shadow.scale.set(1.7,1.7,1);grp.add(shadow);
  var ring=new THREE.Mesh(GEO.ring,new THREE.MeshBasicMaterial({map:ringTex,color:isPlayer?0x00f0ff:0xff2bd6,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,fog:false}));
  ring.rotation.x=-Math.PI/2;ring.position.y=.06;ring.scale.set(1.15,1.15,1);grp.add(ring);
  var gl=glowSprite(color,1.6,.26);gl.position.y=.8;body.add(gl);
  var shield=new THREE.Mesh(GEO.sph,new THREE.MeshBasicMaterial({color:0x3d7bff,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,fog:false}));
  shield.scale.set(2.1,2.1,2.1);shield.position.y=.8;shield.visible=false;body.add(shield);
  if(cls==='N'){var halo=glowSprite(C.neural,2.6,.5);halo.position.y=1.62;body.add(halo);
    var halo2=glowSprite(C.violet,1.9,.35);halo2.position.y=.35;body.add(halo2);}
  if(boss){var crown=glowSprite(C.amber,2.8,.55);crown.position.y=1.75;body.add(crown);}
  var sc=boss?1.35:(cls==='N'?1.16:(.92+subs.chassis.lvl*.03));grp.scale.set(sc,sc,sc);
  robotRoot.add(grp);
  return{grp:grp,body:body,cyl:cyl,sideM:sideM,disc:disc,discTop:discTop,discGlow:discGlow,turret:turret,barrel:barrel,
    shadow:shadow,ring:ring,glow:gl,shieldMesh:shield,meshes:[cyl]};}
function spawnRobot(x,z,subs,color,isPlayer,name,cls,boss,pIndex){
  var v=buildRobot(color,subs,isPlayer,cls,boss);
  var r={id:++S.uid,name:name,color:color,isPlayer:isPlayer,pIndex:pIndex===undefined?-1:pIndex,cls:cls,boss:!!boss,subs:subs,
    specs:[],specCd:{},specT:{},specToggle:{},specLock:0,storage:null,mind:100,
    tech:techOf({subs:subs}),hull:0,energy:0,facing:rand(0,6.28),turretAng:0,vel:{x:0,z:0},cooldown:0,target:null,
    state:'wander',wander:null,thinkT:rand(0,.3),stunT:0,invulnT:0,flashT:0,boardCd:0,contactT:0,grappleT:0,
    dead:false,huskT:0,captured:false,spawnT:.45,recoil:0,chargeSndT:0,stuckT:0,lastX:x,lastZ:z,
    buildT:rand(8,14),healT:0,pushT:0,pushTarget:null,pushGrace:0,onTunnel:-1,tunT:0,wt:0,wx:x,wz:z,chgFt:0,
    cloakOn:false,noDamageT:0,warned:false,stats:{kills:0,captures:0},aimPoint:null};
  Object.assign(r,v);
  r.cyl.userData.robot=r;
  r.hull=maxHull(r);r.energy=maxEnergy(r)*.85;
  r.grp.position.set(x,heightAt(x,z)+(isFlying(r)?1.15:0),z);
  robots.push(r);teleBeam(x,z,color,heightAt(x,z));AU.teleport();
  return r;}
function addSpec(r,key){
  if(!key)return;
  if(r.isPlayer){if(r.specs.length<9&&r.specs.indexOf(key)<0){r.specs.push(key);renderSpecBar();}}
  else r.specs=[key];}
function updateTechSkin(r){var t=techOf(r);if(t===r.tech)return;r.tech=t;var tex=sideTex(r.cls,t,r.color);
  r.sideM.map=tex;r.sideM.emissiveMap=tex;r.sideM.needsUpdate=true;}
function clampVitals(r){r.hull=Math.min(r.hull,maxHull(r));r.energy=Math.min(r.energy,maxEnergy(r));}
function removeRobot(r){robotRoot.remove(r.grp);var i=robots.indexOf(r);if(i>=0)robots.splice(i,1);
  if(moveOrder&&moveOrder.owner===r)moveOrder=null;
  if(mouseFireOwner===r){mouseFire=false;mouseFireOwner=null;}
  robots.forEach(function(o){if(o.target===r)o.target=null;if(o.pushTarget===r){o.pushTarget=null;o.pushT=0;}});}
function recycle(r,captured){if(r.dead)return;r.dead=true;r.captured=captured;r.huskT=1;
  teleBeam(r.grp.position.x,r.grp.position.z,C.green,heightAt(r.grp.position.x,r.grp.position.z));
  burst(r.grp.position.x,r.grp.position.y+.8,r.grp.position.z,C.green,20,4,8);AU.teleport();}
function burnMind(r,src){
  if(!r||r.dead)return;
  r.mind-=MIND_BURN;S.mindFlash=1;AU.mind();
  var p=r.grp.position;burst(p.x,p.y+1.2,p.z,C.violet,20,4,8);
  addFloater(p.x,p.y+2,p.z,'СОЗНАНИЕ -'+MIND_BURN,C.violet,12);
  if(r.isPlayer)toast(r.name+': СХЕМА СОЗНАНИЯ ПОВРЕЖДЕНА ('+Math.max(0,Math.round(r.mind))+'%)');
  addLog('Схема сознания '+r.name+' обгорела','warn');
  if(r.mind<=0)killRobot(r,src,'Схема сознания '+r.name+' сожжена дотла.');}
function killRobot(r,killer,cause){
  if(r.dead)return;r.dead=true;r.huskT=5;
  var p=r.grp.position;
  burst(p.x,p.y+.7,p.z,r.color,44,8,13);burst(p.x,p.y+.7,p.z,'#ffffff',16,5,9);burst(p.x,p.y+.7,p.z,C.violet,24,6,10);
  shockwave(p.x,heightAt(p.x,p.z),p.z,r.color,5);S.shake=Math.min(S.shake+.5,1);AU.boom();
  r.meshes.forEach(function(m){m.material=huskMat;});
  r.body.rotation.z=rand(-.4,.4);r.disc.visible=false;r.discGlow.visible=false;r.glow.visible=false;
  r.ring.material.opacity=0;r.shieldMesh.visible=false;
  if(r.cls==='T'||r.cls==='N')dropPickup(p.x,p.z);
  if(killer&&killer!==r){killer.stats.kills++;
    if(killer.isPlayer){addScore(80+(9-r.tech)*15+(r.cls==='N'?120:0),p);killer.energy=Math.min(maxEnergy(killer),killer.energy+15);addLog(killer.name+' уничтожил '+r.name,'kill');}
    else addLog(killer.name+' уничтожил '+r.name,'kill');}
  else addLog(r.name+' уничтожен','kill');
  if(r.boss){S.bossDefeated=true;S.score+=1000;
    if(alivePlayers().length){fillStats('vic');$('vicScore').textContent=S.score;setState('victory');AU.win();return;}}
  if(r.isPlayer){
    if(alivePlayers().length===0){S.deathCause=cause||'Робот отправлен на переплавку…';S.dieT=1.4;setState('dying');S.shake=1;}
    else{addLog(r.name+' разрушен. '+alivePlayers()[0].name+' продолжает бой!','warn');toast(r.name+' РАЗРУШЕН');}}}
function damage(r,dmg,src){
  if(r.dead||r.invulnT>0)return;
  r.noDamageT=0;
  if(r.specToggle&&r.specToggle.eshield&&r.energy>0){
    var cost=dmg*1.5;
    if(r.energy>=cost){r.energy-=cost;burst(r.grp.position.x,r.grp.position.y+.9,r.grp.position.z,C.blue,5,2,5);AU.tone(700,.05,'triangle',.06);return;}
    var blocked=r.energy/1.5;r.energy=0;dmg-=blocked;r.specToggle.eshield=false;}
  r.hull-=dmg;
  if(r.flashT<=0)r.meshes.forEach(function(m){m.material=flashMat;});
  r.flashT=.09;
  var k=Math.random()<.4?'armor':choice(SUBS);
  r.subs[k].integ=Math.max(0,r.subs[k].integ-rand(8,22));
  clampVitals(r);
  var p=r.grp.position;burst(p.x,p.y+.8,p.z,r.color,6,3,6);AU.hit();
  addFloater(p.x,p.y+1.6,p.z,'-'+Math.round(dmg),r.isPlayer?C.red:'#ffffff',r.isPlayer?13:10);
  if(src&&src.specT&&src.specT.siphon>0&&!src.dead)src.hull=Math.min(maxHull(src),src.hull+dmg*.5);
  if(r.isPlayer){S.dmgFlash=Math.min(1,S.dmgFlash+.4);S.shake=Math.min(S.shake+.15,.7);}
  if(r.hull<=0)killRobot(r,src,r.isPlayer?'Корпус не выдержал огня.':'');}

/* ---------- бой ---------- */
var projs=[];
(function(){for(var i=0;i<48;i++){var m=new THREE.Mesh(GEO.sph,bas(0xffffff));m.visible=false;
  var g=glowSprite('#fff',1.1,.8);m.add(g);fxRoot.add(m);
  projs.push({m:m,g:g,active:false,x:0,y:0,z:0,vx:0,vz:0,life:0,type:'plasma',owner:null,dmg:0,splash:0,homing:false,target:null,trailT:0});}})();
function friendlyPair(a,b){return a&&b&&a.isPlayer&&b.isPlayer;}
function muzzlePos(r){var a=r.turretAng+r.facing,p=r.grp.position;return new THREE.Vector3(p.x+Math.sin(a)*.6,p.y+.7,p.z+Math.cos(a)*.6);}
function tryFire(r){
  if(r.dead||r.cooldown>0||r.stunT>0||r.cloakOn)return;
  var w=weaponOf(r),ws=r.subs.weapon;
  if(ws.integ<=0){if(r.isPlayer){toast('ОРУЖИЕ РАЗРУШЕНО');r.cooldown=.8;}return;}
  if(r.energy<w.cost){if(r.isPlayer){toast('МАЛО ЭНЕРГИИ');r.cooldown=.5;}return;}
  var p=r.grp.position,aim=null;
  if(r.aimPoint)aim=r.aimPoint;else if(r.target&&!r.target.dead){var tp=r.target.grp.position;aim={x:tp.x,z:tp.z};}
  var ang=aim?Math.atan2(aim.x-p.x,aim.z-p.z):r.facing;
  r.turretAng=ang-r.facing;r.energy-=w.cost;
  r.cooldown=w.cd*(r.isPlayer?1:DIFFS[settings.diff].cdMul)*(r.cls==='N'?.8:1);r.recoil=.14;
  var dmg=w.dmg(ws.lvl)*integF(ws.integ)*(r.isPlayer?1:DIFFS[settings.diff].aiDmg)*(r.cls==='C'?1.15:1)*(r.cls==='N'?1.3:1)*(r.boss?1.2:1);
  var mz=muzzlePos(r);muzzle(mz.x,mz.y,mz.z,w.color);AU.shoot(ws.type);
  var i,q;
  if(ws.type==='laser'){
    var dx=Math.sin(ang),dz=Math.cos(ang),hit=null,hx=p.x+dx*w.range,hz=p.z+dz*w.range;
    var steps=Math.ceil(w.range/.15);
    for(i=1;i<=steps;i++){var t=i*.15,x=p.x+dx*t,z=p.z+dz*t;
      var beamY=lerp(mz.y,heightAt(p.x+dx*w.range,p.z+dz*w.range)+.85,i/steps);
      if((rackAt(x,z)&&beamY<heightAt(x,z)+1.1)||heightAt(x,z)>beamY+.15){hx=p.x+dx*(t-.15);hz=p.z+dz*(t-.15);break;}
      var found=null;for(q=0;q<robots.length;q++){var o=robots[q];if(o===r||o.dead||o.cloakOn||friendlyPair(r,o))continue;
        if(dist2(x,z,o.grp.position.x,o.grp.position.z)<.55&&Math.abs(beamY-(o.grp.position.y+.7))<1.5){found=o;break;}}
      if(found){hit=found;hx=x;hz=z;break;}}
    fireBeam(mz,new THREE.Vector3(hx,heightAt(hx,hz)+.85,hz),w.color,.06);
    burst(hx,heightAt(hx,hz)+.85,hz,w.color,5,2.5,6);
    if(hit)damage(hit,dmg,r);
  }else{var n=w.pellets||1;
    for(var j=0;j<n;j++){var pr=null;for(q=0;q<projs.length;q++){if(!projs[q].active){pr=projs[q];break;}}if(!pr)break;
      var spread=n>1?(j-(n-1)/2)*.13:0,a2=ang+spread+rand(-.02,.02);
      pr.active=true;pr.type=ws.type;pr.owner=r;pr.dmg=dmg;pr.splash=w.splash||0;pr.homing=!!w.homing;
      pr.target=(r.target&&!r.target.dead)?r.target:null;
      pr.x=mz.x;pr.z=mz.z;pr.y=mz.y;pr.vx=Math.sin(a2)*w.speed;pr.vz=Math.cos(a2)*w.speed;
      pr.life=w.range/w.speed;pr.trailT=0;
      var sc=ws.type==='rocket'?.3:(ws.type==='plasma'?.36:.16);
      pr.m.scale.set(sc,sc,ws.type==='rocket'?sc*2.2:sc);
      pr.m.material=bas(w.color);pr.g.material.color.set(w.color);pr.m.visible=true;pr.m.position.set(pr.x,pr.y,pr.z);}}}
function projImpact(pr,hitRobot){pr.active=false;pr.m.visible=false;var w=WEAPONS[pr.type];
  burst(pr.x,pr.y,pr.z,w.color,pr.type==='scatter'?4:14,pr.type==='scatter'?2:4.5,8);
  if(pr.splash>0){shockwave(pr.x,heightAt(pr.x,pr.z),pr.z,w.color,4);
    for(var i=0;i<robots.length;i++){var o=robots[i];if(o.dead||o===pr.owner||friendlyPair(pr.owner,o))continue;
      var d=dist2(pr.x,pr.z,o.grp.position.x,o.grp.position.z);if(d<pr.splash)damage(o,pr.dmg*(1-d/pr.splash*.6),pr.owner);}}
  else if(hitRobot)damage(hitRobot,pr.dmg,pr.owner);}
function updateProjs(dt){for(var i=0;i<projs.length;i++){var pr=projs[i];if(!pr.active)continue;
  pr.life-=dt;if(pr.life<=0){projImpact(pr,null);continue;}
  if(pr.homing&&pr.target&&!pr.target.dead){var tp=pr.target.grp.position,want=Math.atan2(tp.x-pr.x,tp.z-pr.z),cur=Math.atan2(pr.vx,pr.vz);
    var na=angLerp(cur,want,clamp(3.6*dt,0,1)),sp=Math.hypot(pr.vx,pr.vz)+4*dt;
    pr.vx=Math.sin(na)*sp;pr.vz=Math.cos(na)*sp;pr.y=lerp(pr.y,tp.y+.7,clamp(2*dt,0,1));}
  pr.x+=pr.vx*dt;pr.z+=pr.vz*dt;
  if(Math.abs(pr.x)>HALF||Math.abs(pr.z)>HALF){projImpact(pr,null);continue;}
  var th=heightAt(pr.x,pr.z);pr.y=lerp(pr.y,th+.8,clamp(3*dt,0,1));
  pr.m.position.set(pr.x,pr.y,pr.z);pr.m.lookAt(pr.x+pr.vx,pr.y,pr.z+pr.vz);
  pr.trailT-=dt;if(pr.trailT<=0){pr.trailT=.035;spawnP(pr.x,pr.y,pr.z,0,0,0,.3,5,WEAPONS[pr.type].color,0,.95);}
  if((rackAt(pr.x,pr.z)&&pr.y<th+1.1)||th>pr.y+.15){projImpact(pr,null);continue;}
  var hit=null;for(var q=0;q<robots.length;q++){var o=robots[q];if(o.dead||o===pr.owner||o.cloakOn||friendlyPair(pr.owner,o))continue;
    if(dist2(pr.x,pr.z,o.grp.position.x,o.grp.position.z)<.58&&Math.abs(pr.y-(o.grp.position.y+.7))<1.5){hit=o;break;}}
  if(hit)projImpact(pr,hit);}}

var floaters=[],logs=[];
function addFloater(x,y,z,text,color,size){if(floaters.length>40)floaters.shift();floaters.push({x:x,y:y,z:z,text:text,color:color,size:size||10,life:1.1,max:1.1});}
function addLog(text,cls){var el=document.createElement('div');el.className='logi '+(cls||'sys');el.textContent=text;
  $('log').appendChild(el);logs.push({el:el,t:7});while(logs.length>5){var o=logs.shift();o.el.remove();}}
function toast(text){$('toast').textContent=text;$('toast').style.opacity=1;S.toastT=2.6;}
function addScore(n,pos){S.score+=n;if(pos)addFloater(pos.x,pos.y+2,pos.z,'+'+n,C.amber,11);}

/* ---------- спецсистемы: энергия + глобальная блокировка ---------- */
function specBlocked(r){return r.specLock>0;}
function doEmp(r){shockwave(r.grp.position.x,heightAt(r.grp.position.x,r.grp.position.z),r.grp.position.z,C.amber,7);AU.emp();
  for(var i=0;i<robots.length;i++){var o=robots[i];if(o===r||o.dead||friendlyPair(r,o))continue;
    if(dist2(r.grp.position.x,r.grp.position.z,o.grp.position.x,o.grp.position.z)<3.6){
      o.stunT=Math.max(o.stunT,1.1);o.energy=Math.max(0,o.energy-12);
      burst(o.grp.position.x,o.grp.position.y+.8,o.grp.position.z,C.amber,8,3,6);}}}
function doBlink(r){var p=r.grp.position,ang=r.facing;
  var nx=p.x+Math.sin(ang)*3,nz=p.z+Math.cos(ang)*3,h=heightAt(p.x,p.z);
  if(canStand(nx,nz,h,isFlying(r))){teleBeam(p.x,p.z,C.magenta,heightAt(p.x,p.z));
    p.x=nx;p.z=nz;p.y=heightAt(nx,nz)+(isFlying(r)?1.15:0);
    teleBeam(p.x,p.z,C.magenta,heightAt(p.x,p.z));AU.blink();}}
function useSpec(r,key){
  if(!r||r.dead||r.specs.indexOf(key)<0)return false;
  var def=SPECS[key];
  if(specBlocked(r)){
    if(r.isPlayer){toast('СПЕЦСИСТЕМЫ ЗАБЛОКИРОВАНЫ · '+Math.ceil(r.specLock)+'с');AU.deny();}
    return false;}
  if((r.specCd[key]||0)>0)return false;
  if(S.state==='boarding'&&!def.board){
    if(r.isPlayer){
      toast(key==='express'?'ЭКСПРЕСС УСКОРЯЕТ ТАРАН В ГОРОДЕ · ВО ВЗЛОМЕ НЕ ДЕЙСТВУЕТ':def.ru+' РАБОТАЕТ ТОЛЬКО В ГОРОДЕ');
      AU.deny();}
    return false;}
  var cost=def.energy||0;
  if(r.energy<cost){
    if(r.isPlayer){toast('НУЖНО '+cost+'⚡ ДЛЯ «'+def.ru+'»');AU.deny();}
    return false;}
  r.energy-=cost;
  if(key==='storage'){
    if(!r.isPlayer)return false;
    if(S.state!=='play'){toast('ХРАНИЛИЩЕ ДОСТУПНО ВНЕ АБОРДАЖА');r.energy+=cost;return false;}
    r.specCd[key]=def.cd;AU.spec();openStorage(r);return true;}
  if(key==='express'){
    r.specT.express=def.dur;
    if(r.isPlayer){
      toast('ЭКСПРЕСС: ТАРАН 1 с · БЛОКИРОВКА СПЕЦСИСТЕМ '+def.lock+' с');
      addFloater(r.grp.position.x,r.grp.position.y+2.2,r.grp.position.z,'ТАРАН 1с',C.amber,11);
      burst(r.grp.position.x,r.grp.position.y+.9,r.grp.position.z,C.amber,16,4,7);}}
  else if(key==='fly')r.specT.fly=def.dur;
  else if(key==='fast')r.energy=Math.min(maxEnergy(r),r.energy+(def.gain||48));
  else if(key==='regen')r.specT.regen=def.dur;
  else if(key==='eshield')r.specToggle.eshield=!r.specToggle.eshield;
  else if(key==='cloak')r.specT.cloak=def.dur;
  else if(key==='emp')doEmp(r);
  else if(key==='boost')r.specT.boost=def.dur;
  else if(key==='blink')doBlink(r);
  else if(key==='siphon')r.specT.siphon=def.dur;
  else if(key==='extend'){r.specT.extend=def.dur;if(S.state==='boarding'&&KJ.Boarding.active)KJ.Boarding.prolong(r);}
  else{r.energy+=cost;return false;}
  r.specCd[key]=key==='eshield'?.4:def.cd;
  if(def.lock)r.specLock=Math.max(r.specLock,def.lock);
  AU.spec();
  if(r.isPlayer&&key!=='express')toast(def.ru+(key==='eshield'?(r.specToggle.eshield?' ВКЛ':' ВЫКЛ'):'')+' · −'+cost+'⚡');
  return true;}
function autoSpec(r){
  if(r.isPlayer&&r.pIndex===0)return;
  if(!r.specs.length||specBlocked(r))return;
  for(var i=0;i<r.specs.length;i++){
    var key=r.specs[i];if((r.specCd[key]||0)>0)continue;
    if(key==='storage')continue;
    var def=SPECS[key];
    if(r.energy<(def.energy||0)+12)continue;
    var hf=r.hull/maxHull(r),ef=r.energy/maxEnergy(r);
    if(key==='eshield'){if(ef>.55&&r.noDamageT<1)useSpec(r,key);else if(ef<.2&&r.specToggle.eshield)useSpec(r,key);continue;}
    if(key==='fast'&&ef<.35){useSpec(r,key);return;}
    if(key==='regen'&&hf<.6){useSpec(r,key);return;}
    if(key==='cloak'&&hf<.4){useSpec(r,key);return;}
    if(key==='emp'&&r.target&&dist2(r.grp.position.x,r.grp.position.z,r.target.grp.position.x,r.target.grp.position.z)<3.5){useSpec(r,key);return;}
    if(key==='boost'&&(r.state==='combat'||r.state==='flee')){useSpec(r,key);return;}
    if(key==='fly'&&r.stuckT>.8){useSpec(r,key);return;}
    if(key==='blink'&&r.state==='combat'&&Math.random()<.02){useSpec(r,key);return;}
    if(key==='siphon'&&r.state==='combat'&&hf<.8){useSpec(r,key);return;}
    if(key==='express'&&r.target&&dist2(r.grp.position.x,r.grp.position.z,r.target.grp.position.x,r.target.grp.position.z)<3.4){useSpec(r,key);return;}}}
function specTick(r,dt){
  if(!r.specT)return;
  var k;
  if(r.specLock>0)r.specLock=Math.max(0,r.specLock-dt);
  for(k in r.specCd){if(r.specCd[k]>0)r.specCd[k]=Math.max(0,r.specCd[k]-dt);}
  for(k in r.specT){if(r.specT[k]>0)r.specT[k]=Math.max(0,r.specT[k]-dt);}
  r.cloakOn=r.specT.cloak>0;
  if(r.cloakOn){r.body.visible=false;r.glow.material.opacity=.06;}
  else if(!r.dead){r.body.visible=true;r.glow.material.opacity=.2+.08*Math.sin(S.time*3+r.id);}
  if(r.specT.express>0&&Math.random()<dt*8)
    spawnP(r.grp.position.x+rand(-.4,.4),r.grp.position.y+.5,r.grp.position.z+rand(-.4,.4),0,rand(.4,1.2),0,.4,4,C.amber,0,.96);
  if(r.specT.fly>0&&Math.random()<dt*10)spawnP(r.grp.position.x+rand(-.3,.3),r.grp.position.y-.1,r.grp.position.z+rand(-.3,.3),0,-1.4,0,.4,5,C.cyan,0,.96);
  if(r.specT.regen>0){r.hull=Math.min(maxHull(r),r.hull+6*dt);
    if(Math.random()<dt*6)spawnP(r.grp.position.x+rand(-.4,.4),r.grp.position.y+.4,r.grp.position.z+rand(-.4,.4),0,1.2,0,.6,5,C.green,0,.99);}
  if(r.specT.boost>0&&Math.random()<dt*18)spawnP(r.grp.position.x,r.grp.position.y+.3,r.grp.position.z,rand(-.5,.5),rand(0,.6),rand(-.5,.5),.35,5,C.orange,0,.95);
  if(r.specToggle.eshield&&r.energy>0){r.energy=Math.max(0,r.energy-2*dt);
    r.shieldMesh.visible=true;r.shieldMesh.material.opacity=.16+.08*Math.sin(S.time*6);
    var ss=2.1+.05*Math.sin(S.time*4+r.id);r.shieldMesh.scale.set(ss,ss,ss);
    if(r.energy<=0)r.specToggle.eshield=false;}
  else r.shieldMesh.visible=false;}

/* ---------- ИИ ---------- */
function nearestPad(x,z){var best=null,bd=1e9;pads.forEach(function(p){if(!p.active)return;var d=dist2(x,z,p.x,p.z);if(d<bd){bd=d;best=p;}});return best;}
function nearestFoe(r,maxD){var best=null,bd=maxD;
  for(var i=0;i<robots.length;i++){var o=robots[i];if(o===r||o.dead||o.captured||o.cloakOn)continue;
    if(r.isPlayer&&o.isPlayer)continue;
    var d=dist2(r.grp.position.x,r.grp.position.z,o.grp.position.x,o.grp.position.z);if(d<bd){bd=d;best=o;}}return best;}
function steer(r,tx,tz,dt,mul){var p=r.grp.position,dx=tx-p.x,dz=tz-p.z,d=Math.hypot(dx,dz);
  if(d<.05)return false;dx/=d;dz/=d;var fly=isFlying(r),h=heightAt(p.x,p.z);
  if(!canStand(p.x+dx*.85,p.z+dz*.85,h,fly)){var a=Math.atan2(dx,dz),ok=false,offs=[.8,-.8,1.5,-1.5,2.4,-2.4];
    for(var i=0;i<offs.length;i++){var a2=a+offs[i];
      if(canStand(p.x+Math.sin(a2)*.85,p.z+Math.cos(a2)*.85,h,fly)){dx=Math.sin(a2);dz=Math.cos(a2);ok=true;break;}}
    if(!ok){r.wander=null;return false;}}
  var sp=speedOf(r)*(mul||1);
  r.vel.x=lerp(r.vel.x,dx*sp,clamp(8*dt,0,1));r.vel.z=lerp(r.vel.z,dz*sp,clamp(8*dt,0,1));return d>.3;}
function freeSpawnCell(minD){var vp=viewPlayer();
  for(var k=0;k<60;k++){var c=choice(world.flat),id=cIdx(c[0],c[1]);if(world.rack[id])continue;
    var cc=cellCenter(c[0],c[1]);if(!vp||dist2(cc[0],cc[1],vp.grp.position.x,vp.grp.position.z)>minD)return cc;}
  var c2=choice(world.flat);return cellCenter(c2[0],c2[1]);}
function spawnEnemy(cityIdx){
  var tier=tierOf(cityIdx),cls=pickClass(tier),tt=TIER_TECH[tier],tech=randi(tt[0],tt[1]);
  var subs=makeSubs(tech,null,cls),color=choice(FOE_COLORS),name=choice(NAMES)+'-'+randi(2,98),spec=pickSpec(tier);
  if(cityIdx===0){subs.chassis.lvl=1;SUBS.forEach(function(k){subs[k].lvl=Math.min(subs[k].lvl,2);});if(cls!=='N')cls=Math.random()<.7?'U':cls;}
  if(cls==='N'){
    SUBS.forEach(function(k){subs[k].lvl=Math.min(5,subs[k].lvl+1);});
    subs.logic.lvl=Math.min(5,subs.logic.lvl+1);
    subs.weapon.type=choice(CLASSES.N.w);
    color=C.neural;name='НЕЙРО-'+randi(10,99);
    spec=choice(['express','eshield','emp','extend','siphon']);}
  var cc=freeSpawnCell(10);
  var r=spawnRobot(cc[0],cc[1],subs,color,false,name,cls,false,-1);
  if(spec)addSpec(r,spec);
  if(spec==='storage'&&Math.random()<.5){var k=choice(SUBS);r.storage={key:k,lvl:randi(1,4),integ:randi(60,100),type:choice(CLASSES[cls].w)};}
  if(cls==='N')addLog('НЕЙРОКЛАСТЕР '+name+' вышел на охоту','warn');
  return r;}
function spawnBoss(){var subs={};SUBS.forEach(function(k){subs[k]={lvl:5,integ:100};});subs.weapon.type='rocket';
  var b=spawnRobot(1,-7,subs,'#ffcf3f',false,'ПРАЙМ-0','N',true,-1);
  addSpec(b,'eshield');b.hull=maxHull(b)*DIFFS[settings.diff].bossMul;b.energy=maxEnergy(b);
  for(var i=0;i<2;i++){var s2={};SUBS.forEach(function(k){s2[k]={lvl:5,integ:100};});s2.weapon.type=choice(['laser','plasma']);
    var cc=cellCenter(N/2+(i?3:-3),N/2-3);
    var g=spawnRobot(cc[0],cc[1],s2,C.red,false,'СТРАЖ-'+(i+1),'C',false,-1);
    addSpec(g,i?'fly':'emp');}
  addLog('ПРАЙМ-0 активирован.','sys');}
function wantsBoarding(r){return r.cls==='N'||r.cls==='C'||r.boss||r.tech<=3||r.subs.logic.lvl>=4;}
function aiClassOps(r,dt){
  if(r.cls==='R'){r.healT-=dt;r.hull=Math.min(maxHull(r),r.hull+1.2*dt);
    if(r.healT<=0){r.healT=.6;var o=null,bd=3.2,p=r.grp.position;
      for(var i=0;i<robots.length;i++){var q=robots[i];if(q===r||q.dead||q.isPlayer!==r.isPlayer)continue;
        var d=dist2(p.x,p.z,q.grp.position.x,q.grp.position.z);if(d<bd){bd=d;o=q;}}
      if(o&&o.hull<maxHull(o))o.hull=Math.min(maxHull(o),o.hull+4);}}
  if(r.cls==='B'){r.buildT-=dt;if(r.buildT<=0){r.buildT=rand(10,15);
    if(world.racks.length<12){var free=null;for(var q=0;q<racks.length;q++){if(racks[q].cell<0){free=racks[q];break;}}
      if(free){var p2=r.grp.position,ci=Math.floor(p2.x/T+N/2)+randi(-1,1),cj=Math.floor(p2.z/T+N/2)+randi(-1,1);
        if(ci>0&&cj>0&&ci<N-1&&cj<N-1){var id=cIdx(ci,cj);
          if(!world.rack[id]){world.rack[id]=1;world.racks.push(id);var cc=cellCenter(ci,cj);
            free.grp.position.set(cc[0],cellH(ci,cj),cc[1]);free.grp.visible=true;free.cell=id;AU.build();drawMiniStatic();}}}}}}}
function aiThink(r){var d=DIFFS[settings.diff],p=r.grp.position,eFrac=r.energy/maxEnergy(r);
  var neural=r.cls==='N';
  if(r.state!=='charge'&&eFrac<(neural?.16:.28))r.state='charge';
  if(r.state==='charge'){var pad=nearestPad(p.x,p.z);
    if(pad&&dist2(p.x,p.z,pad.x,pad.z)<.9&&eFrac>.9&&r.hull/maxHull(r)>.8&&r.mind>80)r.state='wander';}
  if(r.state!=='charge'){
    var engage=d.engage*(neural?1.7:(r.cls==='C'?1.35:(r.cls==='R'?.7:(r.cls==='T'?.8:1))));
    var foe=nearestFoe(r,r.boss?12:(neural?14:engage));
    var fleeHull=neural?.12:(r.cls==='R'?.6:(r.cls==='T'?.7:.25));
    if(foe&&r.hull/maxHull(r)<fleeHull&&!r.boss&&!wantsBoarding(r)){r.state='flee';r.target=foe;}
    else if(foe){r.state='combat';r.target=foe;}
    else if(r.state==='combat'||r.state==='flee'){r.state='wander';r.target=null;}
    if(r.state==='wander'&&(!r.wander||dist2(p.x,p.z,r.wander[0],r.wander[1])<.6)){
      var c=choice(world.flat),cc=cellCenter(c[0],c[1]);
      r.wander=dist2(p.x,p.z,cc[0],cc[1])<(neural?20:12)?cc:null;}}}
function aiBoard(r,dt){
  if(!r.target||r.target.dead||!wantsBoarding(r)){r.contactT=Math.max(0,r.contactT-dt*1.5);return;}
  var p=r.grp.position,tp=r.target.grp.position,td=dist2(p.x,p.z,tp.x,tp.z);
  var need=r.cls==='N'?DIFFS[settings.diff].boardTime*.5:((r.cls==='C'||r.boss)?DIFFS[settings.diff].boardTime*.85:DIFFS[settings.diff].boardTime);
  if(r.specT.express>0)need=PUSH_FAST;
  if(td<1.5&&r.boardCd<=0&&r.subs.logic.integ>0&&r.stunT<=0){
    r.contactT+=dt;r.target.grappleT=Math.max(r.target.grappleT,.2);
    if(r.target.isPlayer){
      if(!r.warned&&r.contactT>.4){r.warned=true;toast(r.name+' БЕРЁТ '+r.target.name+' НА АБОРДАЖ');AU.warn();}
      if(r.contactT>=need&&S.state==='play'){r.contactT=0;r.boardCd=r.cls==='N'?4:8;r.warned=false;startBoarding(r,r.target);}}
    else if(r.contactT>=need){r.contactT=0;r.boardCd=r.cls==='N'?5:12;
      var win=Math.random()<.5+.1*(r.subs.logic.lvl-r.target.subs.logic.lvl)+(r.cls==='N'?.2:0);
      var winner=win?r:r.target,loser=win?r.target:r;
      var up=choice(SUBS);winner.subs[up].lvl=Math.min(5,winner.subs[up].lvl+1);winner.subs[up].integ=100;
      clampVitals(winner);updateTechSkin(winner);
      addLog(winner.name+' взял на абордаж '+loser.name,'cap');recycle(loser,true);}}
  else{r.contactT=Math.max(0,r.contactT-dt*1.5);if(r.contactT<=0)r.warned=false;}}
function aiMove(r,dt){var p=r.grp.position,d=DIFFS[settings.diff];
  if(r.state==='charge'){var pad=nearestPad(p.x,p.z);
    if(pad){if(dist2(p.x,p.z,pad.x,pad.z)>.7)steer(r,pad.x,pad.z,dt,1.05);else{r.vel.x*=.8;r.vel.z*=.8;}}return;}
  if(r.state==='flee'&&r.target&&!r.target.dead){var fp=r.target.grp.position;steer(r,p.x-(fp.x-p.x)*2,p.z-(fp.z-p.z)*2,dt,1.1);return;}
  if(r.state==='combat'&&r.target&&!r.target.dead){
    var tp=r.target.grp.position,td=dist2(p.x,p.z,tp.x,tp.z);
    var boarder=wantsBoarding(r)&&r.boardCd<=0&&(r.cls==='N'||r.hull/maxHull(r)>.35);
    var want=boarder?.95:weaponOf(r).range*.68;
    var dx=(tp.x-p.x)/(td||1),dz=(tp.z-p.z)/(td||1),strafe=Math.sin(S.time*1.3+r.id)*.9;
    var mx,mz;
    if(td>want+.25){mx=tp.x;mz=tp.z;}
    else if(td<want-.6&&!boarder){mx=p.x-dx*2;mz=p.z-dz*2;}
    else if(boarder){mx=tp.x;mz=tp.z;}
    else{mx=p.x-dz*strafe*2;mz=p.z+dx*strafe*2;}
    steer(r,mx,mz,dt,boarder?(r.cls==='N'?1.3:1.15):.95);
    r.turretAng=angLerp(r.turretAng,Math.atan2(tp.x-p.x,tp.z-p.z)-r.facing,clamp(7*dt,0,1));
    if(!boarder&&td<weaponOf(r).range&&r.cooldown<=0&&losClear(p.x,p.z,tp.x,tp.z,p.y+.85)){
      var j=d.jitter;r.aimPoint={x:tp.x+rand(-j,j),z:tp.z+rand(-j,j)};tryFire(r);r.aimPoint=null;}
    else if(boarder&&r.cls==='N'&&td>2&&td<weaponOf(r).range&&r.cooldown<=0&&Math.random()<.5&&losClear(p.x,p.z,tp.x,tp.z,p.y+.85))tryFire(r);
    aiBoard(r,dt);return;}
  r.contactT=Math.max(0,r.contactT-dt*1.5);
  if(r.wander){if(!steer(r,r.wander[0],r.wander[1],dt,r.cls==='N'?.85:.6))r.wander=null;}
  else{r.vel.x*=.9;r.vel.z*=.9;}}
function aiUpdate(r,dt){r.thinkT-=dt;if(r.thinkT<=0){r.thinkT=r.cls==='N'?.16:.25;aiThink(r);}
  aiClassOps(r,dt);autoSpec(r);aiMove(r,dt);
  r.stuckT+=dt;if(r.stuckT>1.2){var p=r.grp.position;
    if(dist2(p.x,p.z,r.lastX,r.lastZ)<.15&&(Math.abs(r.vel.x)+Math.abs(r.vel.z)>.5)){
      r.wander=null;if(isFlying(r)){r.vel.x+=rand(-2,2);r.vel.z+=rand(-2,2);}
      else{var alt=nearestFreeCell(p.x,p.z,5);if(alt){p.x=alt[0];p.z=alt[1];p.y=heightAt(alt[0],alt[1]);}}}
    r.lastX=p.x;r.lastZ=p.z;r.stuckT=0;}}

function pushCandidate(r){if(!r||r.dead)return null;var best=null,bd=PUSH_RANGE;
  for(var i=0;i<robots.length;i++){var o=robots[i];if(o===r||o.dead||o.captured||o.isPlayer)continue;
    var d=dist2(r.grp.position.x,r.grp.position.z,o.grp.position.x,o.grp.position.z);if(d<bd){bd=d;best=o;}}return best;}
function startBoarding(att,def){
  if(att.dead||def.dead||S.state!=='play')return;
  var helper=null;
  if(settings.mode==='coop'){var friendly=att.isPlayer?att:(def.isPlayer?def:null);
    if(friendly){var ally=otherPlayer(friendly),foe=att.isPlayer?def:att;
      if(ally&&!ally.dead&&dist2(ally.grp.position.x,ally.grp.position.z,foe.grp.position.x,foe.grp.position.z)<2.3)helper=ally;}}
  att.boardCd=4;def.boardCd=4;att.contactT=0;att.pushT=0;att.pushTarget=null;def.grappleT=0;
  if(helper){helper.boardCd=4;helper.contactT=0;helper.pushT=0;helper.pushTarget=null;}
  moveOrder=null;mouseFire=false;marker.visible=false;
  KJ.Boarding.start(att,def,helper);}

/* ---------- исходы абордажа ---------- */
function survivalChance(share,lvl,hf){return clamp((.18+.8*share-.10*(lvl-1))*(.3+.7*hf),.03,.95);}
function rollSurvival(foe,score,total){
  var share=total>0?score/total:0;
  var hf=foe._hullFrac!==undefined?foe._hullFrac:1;
  foe._share=share;foe._hf=hf;
  SUBS.forEach(function(k){
    var lvl=foe.subs[k].lvl,p=survivalChance(share,lvl,hf);
    foe.subs[k]._p=p;
    foe.subs[k].integ=Math.random()<p
      ?clamp(Math.round(rand(72,100)*(.55+.45*hf)),50,100)
      :clamp(Math.round(rand(6,44)*(.35+.65*hf)),0,44);});
  var p2=survivalChance(share,3,hf);
  foe._specP=p2;foe._specOk=Math.random()<p2;
  if(foe.storage){
    foe.storage._p=survivalChance(share,foe.storage.lvl,hf);
    foe.storage.integ=Math.random()<foe.storage._p
      ?clamp(Math.round(rand(72,100)*(.55+.45*hf)),50,100)
      :clamp(Math.round(rand(6,44)*(.35+.65*hf)),0,44);}}
function onBoardingWin(you,foe,scores,total){rollSurvival(foe,scores,total);openLoot(you,foe);}
function onBoardingLoss(you,foe,helper){
  burnMind(you,foe);
  if(helper&&!helper.dead)burnMind(helper,foe);
  if(S.state==='boarding')setState('play');}
function onBoardingDraw(you,foe,scores){
  addLog('Ничья '+scores[0]+':'+scores[1]+' — корпуса целы','sys');
  toast('НИЧЬЯ — НИКТО НЕ ПРОИГРАЛ');
  you.boardCd=3;foe.boardCd=3;setState('play');}

/* ---------- трофеи ---------- */
var lootFoe=null;
function buildLootRow(you,foe,key,mod,fromStore){
  var ok=mod.integ>=50,dead=mod.integ<=0,ic=mod.integ;
  var icol=ic>=50?C.green:(ic>0?C.amber:C.red);
  var ps=you.subs[key];
  var row=document.createElement('div');row.className='lootrow';
  var h=SUB_DEF[key].icon;
  h+='<div><div class="ln">'+subFull(key,mod)+(fromStore?' · ИЗ ХРАНИЛИЩА':'')+'</div>';
  h+='<div class="li">шанс уцелеть <b style="color:'+C.dim+'">'+Math.round((mod._p||0)*100)+'%</b> целостность <b style="color:'+icol+'">'+Math.round(ic)+'%</b></div>';
  h+='<div class="ib2"><i style="background:'+icol+';transform:scaleX('+(ic/100)+')"></i></div></div>';
  h+='<div class="vs">ваша:<br><b>'+subName(key,ps)+'</b></div>';
  row.innerHTML=h;
  var act=document.createElement('div');act.className='lact';
  if(ok){
    var b1=document.createElement('button');b1.className='btn';b1.textContent='ВСТРОИТЬ';
    b1.addEventListener('click',function(){
      var old=you.subs[key];
      you.subs[key]={lvl:mod.lvl,integ:mod.integ,type:mod.type||old.type};
      if(fromStore)foe.storage=null;else foe.subs[key]=old;
      clampVitals(you);updateTechSkin(you);addScore(25,null);AU.coin();
      addLog(you.name+' встроил '+subFull(key,you.subs[key]),'chg');
      row.classList.add('taken');act.innerHTML='<span class="badge ok">ВСТРОЕНО</span>';
      refreshHUD();
      if(key==='weapon'){you.cooldown=.3;toast('ВСТРОЕНО: '+WEAPONS[you.subs.weapon.type].ru);}});
    act.appendChild(b1);
    if(hasSpec(you,'storage')&&!you.storage){
      var b2=document.createElement('button');b2.className='btn mini';b2.textContent='В ХРАНИЛИЩЕ';
      b2.addEventListener('click',function(){
        you.storage={key:key,lvl:mod.lvl,integ:mod.integ,type:mod.type||you.subs[key].type};
        if(fromStore)foe.storage=null;
        addScore(15,null);AU.swap();
        addLog(you.name+' отложил '+SUB_DEF[key].fam+' в хранилище','chg');
        toast('СХЕМА В ХРАНИЛИЩЕ · клавиша спецсистемы M');
        row.classList.add('taken');act.innerHTML='<span class="badge ok">В ХРАНИЛИЩЕ</span>';
        refreshHUD();});
      act.appendChild(b2);}
  }else{
    var bd=document.createElement('span');bd.className='badge '+(dead?'dead':'dmg');
    bd.textContent=dead?'СГОРЕЛА':'ПОВРЕЖДЕНА';act.appendChild(bd);}
  row.appendChild(act);
  return row;}
function openLoot(you,foe){
  lootFoe=foe;foe.stunT=999;
  var pct=Math.round((foe._share||0)*100),hp=Math.round((foe._hf||1)*100);
  var h='<div class="card" style="max-width:860px">';
  h+='<div class="h2" style="color:var(--green);font-size:26px">ТРОФЕИ · КОРПУС ВСКРЫТ</div>';
  h+='<div class="h2sub">корпус '+foe.name+' '+foe.cls+'·'+foe.tech+' вскрыт</div>';
  h+='<div class="lootinfo">ЗАХВАЧЕНО СХЕМ: <b>'+pct+'%</b> · КОРПУС ПРИ АБОРДАЖЕ: <em>'+hp+'%</em><br>чем целее был корпус и чем больше схем вы взяли — тем больше уцелевших модулей</div>';
  h+='<div id="lootRows"></div>';
  h+='<div class="helpsec d" style="margin-top:10px">Схема сознания не заменяется. Спецсистемы добавляются в панель 1–9 (до 9).</div>';
  h+='<div class="btnrow"><button class="btn primary" id="btnLootDone">ЗАВЕРШИТЬ ОСМОТР</button></div></div>';
  $('scrLoot').innerHTML=h;
  var rows=$('lootRows');
  SUBS.forEach(function(k){rows.appendChild(buildLootRow(you,foe,k,foe.subs[k],false));});
  if(foe.storage)rows.appendChild(buildLootRow(you,foe,foe.storage.key,foe.storage,true));
  var fkey=foe.specs.length?foe.specs[0]:null;
  var srow=document.createElement('div');srow.className='lootrow specrow';
  if(fkey){var sp=SPECS[fkey];
    var have=hasSpec(you,fkey),full=you.specs.length>=9,ok2=!!foe._specOk;
    var sh=SUB_DEF.logic.icon;
    sh+='<div><div class="ln">'+sp.icon+' '+sp.ru+'</div><div class="li">'+sp.desc+' · цена '+sp.energy+'⚡ · шанс '+Math.round((foe._specP||0)*100)+'%</div></div>';
    sh+='<div class="vs">ваши:<br><b>'+you.specs.length+'/9</b></div>';
    srow.innerHTML=sh;
    var sa=document.createElement('div');sa.className='lact';
    if(!ok2)sa.innerHTML='<span class="badge dead">СГОРЕЛА</span>';
    else if(have)sa.innerHTML='<span class="badge none">УЖЕ ЕСТЬ</span>';
    else if(full)sa.innerHTML='<span class="badge dmg">НЕТ МЕСТА</span>';
    else{var sb=document.createElement('button');sb.className='btn';sb.textContent='ВСТРОИТЬ';
      sb.addEventListener('click',function(){addSpec(you,fkey);addScore(40,null);AU.coin();
        addLog(you.name+' встроил спецсистему: '+sp.ru,'chg');toast(sp.icon+' ВСТРОЕНО: '+sp.ru);
        srow.classList.add('taken');sa.innerHTML='<span class="badge ok">ВСТРОЕНО</span>';refreshHUD();});
      sa.appendChild(sb);}
    srow.appendChild(sa);
  }else{
    srow.innerHTML=SUB_DEF.logic.icon+'<div><div class="ln">СПЕЦСИСТЕМА</div><div class="li">модуль не установлен</div></div><div class="vs">ваши:<br><b>'+you.specs.length+'/9</b></div><span class="badge none">НЕТ</span>';}
  rows.appendChild(srow);
  $('btnLootDone').addEventListener('click',function(){
    var f=lootFoe;lootFoe=null;
    if(f&&!f.dead){recycle(f,true);
      var capBy=viewPlayer();
      if(capBy){capBy.stats.captures++;capBy.energy=Math.min(maxEnergy(capBy),capBy.energy+15);
        addScore(150+(9-f.tech)*15+(f.cls==='N'?150:0),f.grp.position);capBy.invulnT=2;capBy.boardCd=3;
        addLog(capBy.name+' захватил '+f.name,'cap');}}
    if(f&&f.boss){S.bossDefeated=true;S.score+=1000;fillStats('vic');$('vicScore').textContent=S.score;setState('victory');AU.win();return;}
    setState('play');});
  setState('loot');AU.open();
  addLog('Корпус '+foe.name+' вскрыт · трофеи доступны','cap');}

/* ---------- хранилище ---------- */
var storageOwner=null;
function openStorage(r){
  if(!r||!hasSpec(r,'storage')){toast('НУЖНА СПЕЦСИСТЕМА «ХРАНИЛИЩЕ СХЕМЫ»');return;}
  storageOwner=r;renderStorage();setState('storage');AU.tone(620,.08,'triangle',.08);}
function renderStorage(){
  var r=storageOwner;if(!r)return;
  var h='<div class="card" style="max-width:720px">';
  h+='<div class="h2" style="color:var(--violet);font-size:24px">ХРАНИЛИЩЕ СХЕМЫ</div>';
  h+='<div class="h2sub">одна схема на хранении · установка меняет её местами с текущей</div><div style="height:12px"></div>';
  h+='<div id="storageBody"></div>';
  h+='<div class="btnrow"><button class="btn primary" id="btnStorageDone">ЗАКРЫТЬ (ESC)</button></div></div>';
  $('scrStorage').innerHTML=h;
  var body=$('storageBody');
  var box=document.createElement('div');box.className='stbox';
  if(r.storage){
    var m=r.storage;
    box.innerHTML='<div class="t">'+subFull(m.key,m)+'</div><div class="d">целостность '+Math.round(m.integ)+'% · установка поменяет её местами с вашей текущей схемой</div>';
    var clr=document.createElement('button');clr.className='btn ghost mini';clr.style.marginTop='9px';clr.textContent='ОЧИСТИТЬ ХРАНИЛИЩЕ';
    clr.addEventListener('click',function(){r.storage=null;AU.tone(220,.1,'square',.08);addLog(r.name+' очистил хранилище','sys');renderStorage();refreshHUD();});
    box.appendChild(clr);
  }else box.innerHTML='<div class="t">ХРАНИЛИЩЕ ПУСТО</div><div class="d">После победы в абордаже у уцелевшего модуля появится кнопка «В ХРАНИЛИЩЕ». Хранилище вмещает одну схему.</div>';
  body.appendChild(box);
  SUBS.forEach(function(k){
    var s=r.subs[k],match=r.storage&&r.storage.key===k;
    var row=document.createElement('div');row.className='strow'+(match?' hi':'');
    var left=document.createElement('div');
    left.innerHTML='ВАША '+subFull(k,s)+'<div class="d">целостность '+Math.round(s.integ)+'%</div>';
    row.appendChild(left);
    if(match){
      var b=document.createElement('button');b.className='btn mini';b.textContent='УСТАНОВИТЬ ⇄';
      b.addEventListener('click',function(){
        var old=r.subs[k],st=r.storage;
        r.subs[k]={lvl:st.lvl,integ:st.integ,type:st.type||old.type};
        r.storage={key:k,lvl:old.lvl,integ:old.integ,type:old.type};
        clampVitals(r);updateTechSkin(r);AU.swap();
        addLog(r.name+' установил из хранилища '+subFull(k,r.subs[k]),'chg');
        toast('УСТАНОВЛЕНО · прежняя схема в хранилище');
        renderStorage();refreshHUD();});
      row.appendChild(b);
    }else{var sp=document.createElement('span');sp.className='badge none';sp.textContent='ДРУГОЙ ТИП';row.appendChild(sp);}
    body.appendChild(row);});
  $('btnStorageDone').addEventListener('click',function(){storageOwner=null;setState('play');});}

/* ---------- обмен в кооперативе ---------- */
function openTrade(){
  if(settings.mode!=='coop'){toast('ОБМЕН ДОСТУПЕН В КООПЕРАТИВЕ');return;}
  var a=alivePlayers();
  if(a.length<2){toast('НУЖНЫ ДВА ЖИВЫХ РОБОТА');return;}
  renderTrade();setState('trade');AU.tone(700,.08,'triangle',.08);}
function renderTrade(){
  var a=alivePlayers();if(a.length<2)return;
  var p1=a[0],p2=a[1];
  var h='<div class="card" style="max-width:880px">';
  h+='<div class="h2" style="color:var(--green);font-size:24px">ОБМЕН СХЕМАМИ</div>';
  h+='<div class="h2sub">'+p1.name+' ⇄ '+p2.name+'</div>';
  h+='<div class="sect-label">ПОДСИСТЕМЫ · ОБМЕН МЕСТАМИ</div><div id="tradeSubs" class="xgrid"></div>';
  h+='<div class="sect-label">СПЕЦСИСТЕМЫ · ПЕРЕДАЧА</div><div id="tradeSpecs" class="xgrid"></div>';
  h+='<div id="tradeStoreWrap"></div>';
  h+='<div class="btnrow"><button class="btn primary" id="btnTradeDone">ГОТОВО (ESC)</button></div></div>';
  $('scrTrade').innerHTML=h;
  var subs=$('tradeSubs');
  SUBS.forEach(function(k){
    var s1=p1.subs[k],s2=p2.subs[k];
    var row=document.createElement('div');row.className='xrow'+(s1.lvl!==s2.lvl?' hi':'');
    var l=document.createElement('div');l.className='xside';
    l.innerHTML='<span class="xn">'+SUB_DEF[k].slot+'</span> '+subName(k,s1)+'<div class="xsub">'+Math.round(s1.integ)+'% целостности</div>';
    var mid=document.createElement('div');
    var b=document.createElement('button');b.className='btn mini';b.textContent='⇄';
    b.addEventListener('click',function(){
      var t=p1.subs[k];p1.subs[k]=p2.subs[k];p2.subs[k]=t;
      clampVitals(p1);clampVitals(p2);updateTechSkin(p1);updateTechSkin(p2);
      AU.swap();addLog('Обмен: '+SUB_DEF[k].fam+' между '+p1.name+' и '+p2.name,'chg');
      renderTrade();refreshHUD();});
    mid.appendChild(b);
    var r=document.createElement('div');r.className='xside r';
    r.innerHTML='<span class="xn">'+SUB_DEF[k].slot+'</span> '+subName(k,s2)+'<div class="xsub">'+Math.round(s2.integ)+'% целостности</div>';
    row.appendChild(l);row.appendChild(mid);row.appendChild(r);subs.appendChild(row);});
  var sp=$('tradeSpecs');
  function specBox(from,to,dir){
    var box=document.createElement('div');box.className='xspecbox';
    var hh=document.createElement('div');hh.className='h';hh.style.color=from.pIndex===0?C.cyan:C.green;
    hh.textContent=from.name+' · '+from.specs.length+'/9';box.appendChild(hh);
    var chips=document.createElement('div');chips.className='xchips';
    if(!from.specs.length){var e=document.createElement('span');e.className='xsub';e.textContent='нет спецсистем';chips.appendChild(e);}
    from.specs.forEach(function(key){
      var def=SPECS[key];
      var chip=document.createElement('div');chip.className='xchip';
      var lab=document.createElement('span');lab.style.color=def.color;lab.textContent=def.icon+' '+def.ru;
      var btn=document.createElement('button');btn.textContent=dir;
      btn.disabled=!(to.specs.length<9&&to.specs.indexOf(key)<0);
      btn.addEventListener('click',function(){
        var i=from.specs.indexOf(key);if(i<0)return;
        from.specs.splice(i,1);to.specs.push(key);
        if(key==='eshield')from.specToggle.eshield=false;
        AU.swap();addLog(from.name+' передал '+def.ru+' → '+to.name,'chg');
        renderSpecBar();renderTrade();refreshHUD();});
      chip.appendChild(lab);chip.appendChild(btn);chips.appendChild(chip);});
    box.appendChild(chips);return box;}
  sp.appendChild(specBox(p1,p2,'→'));
  sp.appendChild(specBox(p2,p1,'←'));
  var sw=$('tradeStoreWrap');
  if(hasSpec(p1,'storage')||hasSpec(p2,'storage')){
    var lab=document.createElement('div');lab.className='sect-label';lab.textContent='ХРАНИЛИЩА';sw.appendChild(lab);
    var row=document.createElement('div');row.className='xrow';
    function stTxt(p){
      if(!hasSpec(p,'storage'))return '<span class="xn">НЕТ МОДУЛЯ</span><div class="xsub">хранилище не установлено</div>';
      if(!p.storage)return '<span class="xn">ПУСТО</span><div class="xsub">хранилище свободно</div>';
      var m=p.storage;
      return '<span class="xn">'+SUB_DEF[m.key].slot+'</span> '+subName(m.key,m)+'<div class="xsub">'+Math.round(m.integ)+'%</div>';}
    var l=document.createElement('div');l.className='xside';l.innerHTML=stTxt(p1);
    var mid=document.createElement('div');
    var b=document.createElement('button');b.className='btn mini';b.textContent='⇄';
    b.disabled=!(hasSpec(p1,'storage')&&hasSpec(p2,'storage'));
    b.addEventListener('click',function(){var t=p1.storage;p1.storage=p2.storage;p2.storage=t;
      AU.swap();addLog('Обмен содержимым хранилищ','chg');renderTrade();refreshHUD();});
    mid.appendChild(b);
    var r=document.createElement('div');r.className='xside r';r.innerHTML=stTxt(p2);
    row.appendChild(l);row.appendChild(mid);row.appendChild(r);sw.appendChild(row);}
  $('btnTradeDone').addEventListener('click',function(){setState('play');});}

/* ---------- HUD ---------- */
var MINI_DPR=Math.min(window.devicePixelRatio||1,2)*UI_SCALE;
var mini=$('mini'),mCtx=mini.getContext('2d'),miniStatic=document.createElement('canvas');
function setupMiniCanvases(){mini.width=148*MINI_DPR;mini.height=148*MINI_DPR;mCtx.setTransform(MINI_DPR,0,0,MINI_DPR,0,0);
  miniStatic.width=148*MINI_DPR;miniStatic.height=148*MINI_DPR;}
function buildSquadHUD(){
  var sq=$('squad');sq.innerHTML='';hudCards=[];
  players.forEach(function(r,i){
    var d=document.createElement('div');d.className='pcard'+(i===1?' p2':'');
    var h='';
    h+='<div class="ph"><span class="pname"></span><em class="ptech"></em></div>';
    h+='<div class="meter"><label><span>СОЗНАНИЕ</span><b class="mt"></b></label><div class="bar mind"><i></i></div></div>';
    h+='<div class="meter"><label><span>КОРПУС</span><b class="ht"></b></label><div class="bar hull"><i></i></div></div>';
    h+='<div class="meter"><label><span>ЭНЕРГИЯ</span><b class="et"></b></label><div class="bar energy"><i></i></div></div>';
    h+='<div class="pstats"><span class="wpn"></span><span class="spec"></span></div>';
    h+='<div class="psubs"></div>';
    d.innerHTML=h;
    var subWrap=d.querySelector('.psubs'),subRefs=[];
    SUBS.forEach(function(k){var sd=document.createElement('div');sd.className='psub';
      var sh='<span class="sl">'+SUB_DEF[k].fam.slice(0,4)+'</span><div class="pips">';
      for(var pb=0;pb<5;pb++)sh+='<b></b>';
      sh+='</div><div class="ib"><i></i></div>';
      sd.innerHTML=sh;subWrap.appendChild(sd);
      subRefs.push({root:sd,pips:sd.querySelectorAll('.pips b'),ib:sd.querySelector('.ib i')});});
    sq.appendChild(d);
    hudCards.push({root:d,name:d.querySelector('.pname'),tech:d.querySelector('.ptech'),
      mt:d.querySelector('.mt'),mindI:d.querySelector('.mind i'),
      ht:d.querySelector('.ht'),et:d.querySelector('.et'),hullI:d.querySelector('.hull i'),energyI:d.querySelector('.energy i'),
      wpn:d.querySelector('.wpn'),spec:d.querySelector('.spec'),subs:subRefs});});}
function renderSpecBar(){
  var bar=$('specBar');bar.innerHTML='';
  var p1=players.length?players[0]:null;
  if(!p1||!p1.specs.length){
    var e=document.createElement('div');e.className='spc empty';e.innerHTML='<div class="ic">.</div><div class="nm">НЕТ</div>';
    bar.appendChild(e);return;}
  p1.specs.forEach(function(key,i){
    var def=SPECS[key];
    var d=document.createElement('div');d.className='spc';d.dataset.key=key;
    d.title=def.ru+' — '+def.desc+' · цена '+def.energy+'⚡ · КД '+def.cd+'с'+(def.lock?' · блокировка '+def.lock+'с':'')+' ['+(i+1)+']';
    var h='<div class="cost">'+def.energy+'</div><div class="ic" style="color:'+def.color+'">'+def.icon+'</div>';
    h+='<div class="nm">'+def.ru+'</div><div class="num">'+(i+1)+'</div><div class="cov" style="height:0%"></div>';
    d.innerHTML=h;
    d.addEventListener('click',function(){var cp=controlPlayer();if(cp)useSpec(cp,key);});
    bar.appendChild(d);});}
function updateSpecBar(){
  var p1=players.length?players[0]:null;if(!p1)return;
  var lock=$('specLock');
  if(p1.specLock>0){lock.hidden=false;lock.textContent='СПЕЦСИСТЕМЫ ЗАБЛОКИРОВАНЫ · '+Math.ceil(p1.specLock)+'с';}
  else lock.hidden=true;
  var items=$('specBar').querySelectorAll('.spc');
  items.forEach(function(el){
    var key=el.dataset.key;if(!key)return;
    var cd=p1.specCd[key]||0,def=SPECS[key];
    var frac=def.cd>0?clamp(cd/def.cd,0,1):0;
    var cov=el.querySelector('.cov');if(cov)cov.style.height=(frac*100)+'%';
    el.classList.toggle('locked',p1.specLock>0);
    el.classList.toggle('off',p1.specLock<=0&&cd>0&&key!=='eshield'&&key!=='storage');
    var active=(key==='eshield'&&!!p1.specToggle.eshield)||(key==='storage'&&!!p1.storage)||(key==='express'&&p1.specT.express>0);
    el.classList.toggle('tog',active);});}
function refreshHUD(){
  if(!players.length)return;
  hudCards.forEach(function(card,i){
    var r=players[i];if(!r||!card)return;
    card.root.classList.toggle('dead',r.dead);
    if(r.dead){card.name.textContent=r.name+' X';card.tech.textContent='РАЗРУШЕН';
      card.mt.textContent='0';card.ht.textContent='0';card.et.textContent='0';
      card.mindI.style.transform='scaleX(0)';card.hullI.style.transform='scaleX(0)';card.energyI.style.transform='scaleX(0)';
      card.wpn.textContent='—';card.spec.textContent='—';return;}
    var mh=maxHull(r),me=maxEnergy(r);
    card.name.textContent=(players.length>1?('P'+(r.pIndex+1)+' '):'')+r.name;
    card.tech.textContent=r.cls+' тех '+r.tech;
    card.mt.textContent=Math.max(0,Math.round(r.mind))+'/100';
    card.ht.textContent=Math.max(0,Math.ceil(r.hull))+'/'+mh;
    card.et.textContent=Math.max(0,Math.ceil(r.energy))+'/'+me;
    card.mindI.style.transform='scaleX('+clamp(r.mind/100,0,1)+')';
    card.hullI.style.transform='scaleX('+clamp(r.hull/mh,0,1)+')';
    card.energyI.style.transform='scaleX('+clamp(r.energy/me,0,1)+')';
    card.wpn.textContent=subName('weapon',r.subs.weapon);
    var spTxt='СПЕЦ '+r.specs.length;
    if(r.specLock>0)spTxt+=' 🔒'+Math.ceil(r.specLock);
    if(r.storage)spTxt+=' M';
    card.spec.textContent=spTxt;
    SUBS.forEach(function(k,si){var s=r.subs[k],el=card.subs[si];if(!el)return;
      el.pips.forEach(function(p,pi){p.classList.toggle('on',pi<s.lvl);});
      el.ib.style.transform='scaleX('+s.integ/100+')';
      el.ib.style.background=s.integ>=60?C.green:(s.integ>25?C.amber:C.red);
      el.root.title=subFull(k,s)+' · '+SUB_DEF[k].role+' · '+Math.round(s.integ)+'%';});});
  updateSpecBar();
  var tier=tierOf(S.city);
  $('cityChip').innerHTML='ГОРОД '+String(S.city).padStart(2,'0')+' · <b>'+CITY_NAMES[S.city]+'</b> · ТЕХ '+TIER_TECH[tier][0]+'-'+TIER_TECH[tier][1];
  $('objTxt').innerHTML=S.bossDefeated?'<b>СВОБОДНАЯ ОХОТА</b>':'ЦЕЛЬ: <b>ПРАЙМ-0</b> · ГОРОД 31';
  $('objBar').style.transform='scaleX('+(S.bossDefeated?1:S.visitedCount/32)+')';
  $('timeTxt').textContent=fmtT(S.time)+' · ГОРОДОВ '+S.visitedCount+'/32';}
function drawMiniStatic(){var g=miniStatic.getContext('2d');
  g.setTransform(MINI_DPR,0,0,MINI_DPR,0,0);g.clearRect(0,0,148,148);g.fillStyle='#060814';g.fillRect(0,0,148,148);
  var s=148/(N*T);
  for(var j=0;j<N;j++)for(var i=0;i<N;i++){var h=cellH(i,j),cc=cellCenter(i,j),l=clamp(.12+h*.1,0,.5);
    g.fillStyle='hsl(232,45%,'+(l*100)+'%)';g.fillRect((cc[0]+HALF)*s-1.5,(cc[1]+HALF)*s-1.5,3,3);
    if(world.rack[cIdx(i,j)]){g.fillStyle='#0a0e22';g.fillRect((cc[0]+HALF)*s-1.5,(cc[1]+HALF)*s-1.5,3,3);}}
  g.strokeStyle='rgba(0,240,255,.5)';g.strokeRect(1,1,146,146);}
function drawMini(){var g=mCtx;g.clearRect(0,0,148,148);g.drawImage(miniStatic,0,0,148,148);
  var s=148/(N*T),t=performance.now()/1000;
  pads.forEach(function(p){if(!p.active)return;g.fillStyle=C.green;g.globalAlpha=.5+.5*Math.sin(t*3);
    g.beginPath();g.arc((p.x+HALF)*s,(p.z+HALF)*s,3,0,7);g.fill();g.globalAlpha=1;});
  tuns.forEach(function(p){if(!p.active)return;g.fillStyle=C.violet;g.globalAlpha=.6+.4*Math.sin(t*4);
    g.beginPath();g.arc((p.x+HALF)*s,(p.z+HALF)*s,3.4,0,7);g.fill();g.globalAlpha=1;});
  robots.forEach(function(r){if(r.dead||r.isPlayer||r.cloakOn)return;
    var x=(r.grp.position.x+HALF)*s,y=(r.grp.position.z+HALF)*s;
    g.fillStyle=r.boss?'#ffcf3f':(r.cls==='N'?C.neural:r.color);
    g.beginPath();g.arc(x,y,(r.boss||r.cls==='N')?4:2.4,0,7);g.fill();
    if(r.cls==='N'){g.strokeStyle=C.violet;g.lineWidth=1;g.beginPath();g.arc(x,y,6,0,7);g.stroke();}});
  players.forEach(function(r){if(r.dead)return;
    var px=(r.grp.position.x+HALF)*s,py=(r.grp.position.z+HALF)*s;
    g.save();g.translate(px,py);g.rotate(-r.facing+Math.PI);
    g.fillStyle=r.pIndex===0?C.cyan:C.green;
    g.beginPath();g.moveTo(0,-5);g.lineTo(3.6,4);g.lineTo(-3.6,4);g.closePath();g.fill();g.restore();});}
var reticle=new THREE.Mesh(GEO.ring,new THREE.MeshBasicMaterial({color:0xffb300,transparent:true,opacity:.8,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,fog:false}));
reticle.rotation.x=-Math.PI/2;reticle.visible=false;scene.add(reticle);
var marker=new THREE.Mesh(GEO.ring,new THREE.MeshBasicMaterial({color:0x39ff6b,transparent:true,opacity:.85,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,fog:false}));
marker.rotation.x=-Math.PI/2;marker.visible=false;scene.add(marker);
var projV=new THREE.Vector3();
function drawOverlay(){var w=fxCanvas.width/DPR,h=fxCanvas.height/DPR;
  fxCtx.setTransform(DPR,0,0,DPR,0,0);fxCtx.clearRect(0,0,w,h);
  if(S.state!=='play'&&S.state!=='paused'&&S.state!=='dying')return;
  robots.forEach(function(r){if(r.dead||!r.grp.visible||r.cloakOn)return;
    var p=r.grp.position;projV.set(p.x,p.y+2.05,p.z).project(camera);
    if(projV.z>1)return;var x=(projV.x*.5+.5)*w,y=(-projV.y*.5+.5)*h;
    if(x<-80||x>w+80||y<-60||y>h+60)return;
    var col=r.isPlayer?(r.pIndex===1?C.green:C.cyan):(r.boss?'#ffcf3f':(r.cls==='N'?C.neural:r.color));
    fxCtx.font='8px "Press Start 2P",monospace';fxCtx.textAlign='center';
    var label;
    if(r.isPlayer)label=(players.length>1?('P'+(r.pIndex+1)+' '):'ВЫ ')+r.name;
    else{label=r.name+' '+r.cls+'·'+r.tech;if(r.specs.length)label+=' '+SPECS[r.specs[0]].icon;}
    var tw=fxCtx.measureText(label).width;
    fxCtx.fillStyle='rgba(5,8,20,.78)';fxCtx.fillRect(x-tw/2-6,y-15,tw+12,13);
    fxCtx.fillStyle=col;fxCtx.fillText(label,x,y-5);
    var bw=46;fxCtx.fillStyle='rgba(5,8,20,.8)';fxCtx.fillRect(x-bw/2,y-1,bw,5);
    var hf=clamp(r.hull/maxHull(r),0,1);
    fxCtx.fillStyle=hf>.5?C.green:(hf>.25?C.amber:C.red);fxCtx.fillRect(x-bw/2+1,y,bw-2,3);
    if(r.cls==='N'&&!r.isPlayer){fxCtx.font='6px "Press Start 2P",monospace';fxCtx.fillStyle=C.neural;
      fxCtx.fillText('НЕЙРОКЛАСТЕР · АБОРДАЖ ×2',x,y+13);}
    if(r.pushTarget&&r.pushT>0){var need=pushTimeOf(r),pct=clamp(r.pushT/need,0,1);
      fxCtx.strokeStyle='rgba(5,8,20,.85)';fxCtx.lineWidth=8;fxCtx.beginPath();fxCtx.arc(x,y-40,17,0,7);fxCtx.stroke();
      fxCtx.strokeStyle=need<2?C.amber:C.green;fxCtx.lineWidth=6;fxCtx.beginPath();fxCtx.arc(x,y-40,17,-Math.PI/2,-Math.PI/2+Math.PI*2*pct);fxCtx.stroke();
      fxCtx.font='9px "Press Start 2P",monospace';fxCtx.fillStyle=need<2?C.amber:C.green;fxCtx.fillText('ВЗЛОМ '+Math.round(pct*100)+'%',x,y-66);}
    if(r.isPlayer){var warn=0;
      robots.forEach(function(o){if(!o.isPlayer&&!o.dead&&o.target===r&&o.contactT>warn)warn=o.contactT;});
      if(warn>.4){var nd=DIFFS[settings.diff].boardTime,pct2=clamp(warn/nd,0,1);
        fxCtx.strokeStyle=C.red;fxCtx.lineWidth=6;fxCtx.beginPath();fxCtx.arc(x,y-40,17,-Math.PI/2,-Math.PI/2+Math.PI*2*pct2);fxCtx.stroke();
        fxCtx.font='9px "Press Start 2P",monospace';fxCtx.fillStyle=C.red;
        fxCtx.fillText('АБОРДАЖ '+Math.max(0,nd-warn).toFixed(1)+'с',x,y-66);}
      if(r.specLock>0){fxCtx.font='7px "Press Start 2P",monospace';fxCtx.fillStyle=C.red;
        fxCtx.fillText('СПЕЦСИСТЕМЫ 🔒'+Math.ceil(r.specLock)+'с',x,y+26);}
      else if(r.specT.express>0){fxCtx.font='7px "Press Start 2P",monospace';fxCtx.fillStyle=C.amber;
        fxCtx.fillText('ЭКСПРЕСС '+Math.ceil(r.specT.express)+'с',x,y+26);}}});
  floaters.forEach(function(f){projV.set(f.x,f.y,f.z).project(camera);if(projV.z>1)return;
    var x=(projV.x*.5+.5)*w,y=(-projV.y*.5+.5)*h,a=clamp(f.life/f.max,0,1);
    fxCtx.globalAlpha=a;fxCtx.font=f.size+'px "Press Start 2P",monospace';fxCtx.textAlign='center';
    fxCtx.strokeStyle='rgba(3,5,14,.9)';fxCtx.lineWidth=3;fxCtx.strokeText(f.text,x,y);
    fxCtx.fillStyle=f.color;fxCtx.fillText(f.text,x,y);fxCtx.globalAlpha=1;});}

/* ---------- ввод ---------- */
var keys={},touchFire=false,shoveAssist=false,joyVec={x:0,y:0},joyActive=false;
window.addEventListener('keydown',function(e){
  if(e.target&&(e.target.tagName==='INPUT'||e.target.tagName==='TEXTAREA'))return;
  var c=e.code;
  var preventList=['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyF','KeyT','KeyX','Space','Enter','Digit1','Digit2','Digit3','Digit4','Digit5','Digit6','Digit7','Digit8','Digit9'];
  if(preventList.indexOf(c)>=0&&(S.state==='play'||S.state==='boarding'))e.preventDefault();
  if(e.repeat){keys[c]=true;return;}
  keys[c]=true;AU.resume();
  if(c==='KeyM'){AU.setMute(!settings.mute);return;}
  if(S.state==='play'||S.state==='boarding'){
    var dig=null;
    if(c.indexOf('Digit')===0)dig=parseInt(c.slice(5),10);
    else if(c.indexOf('Numpad')===0&&c!=='NumpadEnter')dig=parseInt(c.slice(6),10);
    if(dig&&dig>=1&&dig<=9){
      var actor=S.state==='boarding'?KJ.Boarding.robots[0]:players[0];
      if(actor&&actor.isPlayer&&!actor.dead&&actor.specs[dig-1])useSpec(actor,actor.specs[dig-1]);}}
  if(c==='KeyX'&&S.state==='play')openTrade();
  if(c==='KeyT'&&S.state==='play'){var tp=null;players.forEach(function(p){if(!p.dead&&p.onTunnel>=0&&!tp)tp=p;});
    if(tp)KJ.Tunnel.open(tuns[tp.onTunnel].tunnel);}
  if(c==='Escape'){
    if(S.state==='play')setState('paused');
    else if(S.state==='map')KJ.Tunnel.close();
    else if(S.state==='paused')setState('play');
    else if(S.state==='trade'||S.state==='storage'){storageOwner=null;setState('play');}
    else if(!$('scrHelp').hidden)$('scrHelp').hidden=true;}
  if((S.state==='over'||S.state==='victory')&&(c==='KeyR'||c==='Enter'))restart();
  if(S.state==='boot'&&c==='Enter')beginLoad();});
window.addEventListener('keyup',function(e){keys[e.code]=false;});
stage.addEventListener('wheel',function(e){
  if(S.state!=='play')return;
  e.preventDefault();
  S.zoomT=clamp(S.zoomT*Math.exp(-e.deltaY*.0012),.55,2.2);
  if(KJ.Settings)KJ.Settings.sync();},{passive:false});
stage.addEventListener('contextmenu',function(e){e.preventDefault();});
document.addEventListener('visibilitychange',function(){if(document.hidden&&S.state==='play')setState('paused');});
window.addEventListener('pointerdown',function(){AU.init();AU.resume();});
window.addEventListener('blur',function(){mouseFire=false;mouseFireOwner=null;keys={};});
var raycaster=new THREE.Raycaster(),ndc=new THREE.Vector2(),hoverT=0;
function pickAt(cx,cy){var rect=glCanvas.getBoundingClientRect();
  if(rect.width<=0||rect.height<=0)return null;
  ndc.x=((cx-rect.left)/rect.width)*2-1;ndc.y=-((cy-rect.top)/rect.height)*2+1;
  raycaster.setFromCamera(ndc,camera);
  var meshes=[];robots.forEach(function(r){if(!r.dead&&!r.isPlayer&&!r.cloakOn&&r.grp.visible)meshes.push(r.cyl);});
  var hits=raycaster.intersectObjects(meshes,false);
  if(hits.length&&hits[0].object.userData.robot)return{robot:hits[0].object.userData.robot,point:hits[0].point};
  if(terrMesh){var th=raycaster.intersectObject(terrMesh,false);if(th.length)return{robot:null,point:th[0].point};}
  return null;}
glCanvas.addEventListener('pointerdown',function(e){
  if(S.state!=='play')return;
  var cp=controlPlayer();if(!cp)return;
  var hit=pickAt(e.clientX,e.clientY);
  if(e.button===2){mouseFire=true;mouseFireOwner=cp;mouseAim=hit?{x:hit.point.x,z:hit.point.z}:null;return;}
  if(e.button!==0)return;
  if(hit&&hit.robot){moveOrder={type:'chase',robot:hit.robot,x:hit.robot.grp.position.x,z:hit.robot.grp.position.z,owner:cp};
    toast('ТАРАН: '+hit.robot.name+(cp.specT.express>0?' · 1 с':' · 3 с'));AU.order();}
  else if(hit){moveOrder={type:'move',x:hit.point.x,z:hit.point.z,owner:cp};AU.order();}});
glCanvas.addEventListener('pointermove',function(e){
  if(S.state!=='play')return;
  if(mouseFire){var h=pickAt(e.clientX,e.clientY);if(h)mouseAim={x:h.point.x,z:h.point.z};return;}
  var now=performance.now();if(now-hoverT<70)return;hoverT=now;
  var hit=pickAt(e.clientX,e.clientY);glCanvas.style.cursor=(hit&&hit.robot)?'pointer':'crosshair';});
window.addEventListener('pointerup',function(e){if(e.button===2){mouseFire=false;mouseFireOwner=null;}});
var joyBase=$('joyBase'),joyKnob=$('joyKnob');
function joyHandle(e){var r=joyBase.getBoundingClientRect();
  var cx=r.left+r.width/2,cy=r.top+r.height/2,dx=e.clientX-cx,dy=e.clientY-cy,max=r.width/2-6,d=Math.hypot(dx,dy);
  if(d>max){dx=dx/d*max;dy=dy/d*max;}
  joyKnob.style.transform='translate('+dx+'px,'+dy+'px)';joyVec.x=dx/max;joyVec.y=dy/max;}
joyBase.addEventListener('pointerdown',function(e){joyActive=true;joyBase.setPointerCapture(e.pointerId);joyHandle(e);});
joyBase.addEventListener('pointermove',function(e){if(joyActive)joyHandle(e);});
function joyEnd(){joyActive=false;joyVec.x=joyVec.y=0;joyKnob.style.transform='none';}
joyBase.addEventListener('pointerup',joyEnd);joyBase.addEventListener('pointercancel',joyEnd);
$('btnFire').addEventListener('pointerdown',function(e){e.preventDefault();touchFire=true;});
$('btnFire').addEventListener('pointerup',function(){touchFire=false;});
$('btnFire').addEventListener('pointercancel',function(){touchFire=false;});
$('btnShove').addEventListener('pointerdown',function(e){e.preventDefault();shoveAssist=true;});
$('btnShove').addEventListener('pointerup',function(){shoveAssist=false;});
$('btnShove').addEventListener('pointercancel',function(){shoveAssist=false;});
$('btnTrade').addEventListener('click',function(){if(S.state==='play')openTrade();});
$('btnSound').addEventListener('click',function(){AU.init();AU.setMute(!settings.mute);});
$('btnZoomIn').addEventListener('click',function(){S.zoomT=clamp(S.zoomT*1.2,.55,2.2);if(KJ.Settings)KJ.Settings.sync();});
$('btnZoomOut').addEventListener('click',function(){S.zoomT=clamp(S.zoomT/1.2,.55,2.2);if(KJ.Settings)KJ.Settings.sync();});
$('btnSettings').addEventListener('click',function(){if(S.state==='play')setState('paused');else if(S.state==='paused')setState('play');});

/* ---------- управление игроком ---------- */
function rescueRobot(r){if(!r||r.dead)return;var p=r.grp.position,spot=nearestFreeCell(p.x,p.z,7)||world.spawn;
  p.x=spot[0];p.z=spot[1];p.y=heightAt(spot[0],spot[1])+(isFlying(r)?1.15:0);
  r.vel.x=r.vel.z=0;r.wx=p.x;r.wz=p.z;r.wt=0;teleBeam(p.x,p.z,C.cyan,heightAt(p.x,p.z));}
function ensurePlayersFree(){players.forEach(function(r){if(r.dead||isFlying(r))return;
  var p=r.grp.position,h=heightAt(p.x,p.z),free=0;
  [[1,0],[-1,0],[0,1],[0,-1]].forEach(function(d){if(canStand(p.x+d[0]*1.1,p.z+d[1]*1.1,h,false))free++;});
  if(free<2)rescueRobot(r);});}
function updateHuman(r,dt){
  if(!r||r.dead)return;
  var p=r.grp.position,ix=0,iz=0,mouseCtrl=(controlPlayer()===r);
  if(r.pIndex===0){
    if(keys.KeyW||(settings.mode==='solo'&&keys.ArrowUp))iz-=1;
    if(keys.KeyS||(settings.mode==='solo'&&keys.ArrowDown))iz+=1;
    if(keys.KeyA||(settings.mode==='solo'&&keys.ArrowLeft))ix-=1;
    if(keys.KeyD||(settings.mode==='solo'&&keys.ArrowRight))ix+=1;
    if(mouseCtrl){ix+=joyVec.x;iz+=joyVec.y;}
  }else{
    if(keys.ArrowUp)iz-=1;if(keys.ArrowDown)iz+=1;
    if(keys.ArrowLeft)ix-=1;if(keys.ArrowRight)ix+=1;}
  var il=Math.hypot(ix,iz);if(il>1){ix/=il;iz/=il;}
  var dx=0,dz=0;
  if(il>.1){if(moveOrder&&moveOrder.owner===r)moveOrder=null;
    var fwd={x:-Math.SQRT1_2,z:-Math.SQRT1_2},rgt={x:Math.SQRT1_2,z:-Math.SQRT1_2};
    dx=rgt.x*ix+fwd.x*(-iz);dz=rgt.z*ix+fwd.z*(-iz);}
  else if(moveOrder&&moveOrder.owner===r&&!moveOrder.owner.dead){
    var gx,gz,valid=true;
    if(moveOrder.type==='chase'){var mo=moveOrder.robot;
      if(!mo||mo.dead||mo.captured)valid=false;
      else{gx=mo.grp.position.x;gz=mo.grp.position.z;moveOrder.x=gx;moveOrder.z=gz;
        if(dist2(p.x,p.z,gx,gz)>17)valid=false;}}
    else{gx=moveOrder.x;gz=moveOrder.z;if(dist2(p.x,p.z,gx,gz)<.45)valid=false;}
    if(!valid)moveOrder=null;
    else{var ddx=gx-p.x,ddz=gz-p.z,dl=Math.hypot(ddx,ddz)||1;ddx/=dl;ddz/=dl;
      var hh=heightAt(p.x,p.z),fly=isFlying(r);
      if(!canStand(p.x+ddx*.85,p.z+ddz*.85,hh,fly)){
        var aa=Math.atan2(ddx,ddz),ok=false,offs=[.7,-.7,1.4,-1.4,2.2,-2.2],oi;
        for(oi=0;oi<offs.length;oi++){var a2=aa+offs[oi];
          if(canStand(p.x+Math.sin(a2)*.85,p.z+Math.cos(a2)*.85,hh,fly)){ddx=Math.sin(a2);ddz=Math.cos(a2);ok=true;break;}}
        if(!ok){moveOrder=null;ddx=0;ddz=0;}}
      dx=ddx;dz=ddz;}}
  var cand=pushCandidate(r);
  if(mouseCtrl&&shoveAssist&&cand){var ax=cand.grp.position.x-p.x,az=cand.grp.position.z-p.z,ad=Math.hypot(ax,az)||1;dx=ax/ad;dz=az/ad;}
  var moving=Math.hypot(dx,dz)>.1,sp=speedOf(r);
  r.vel.x=lerp(r.vel.x,dx*sp,clamp(10*dt,0,1));r.vel.z=lerp(r.vel.z,dz*sp,clamp(10*dt,0,1));
  if(moving){r.energy=Math.max(0,r.energy-.9*dt);r.facing=angLerp(r.facing,Math.atan2(dx,dz),clamp(10*dt,0,1));}
  var t=nearestFoe(r,weaponOf(r).range);
  r.target=(t&&losClear(p.x,p.z,t.grp.position.x,t.grp.position.z,p.y+.85))?t:null;
  var fired=false;
  if(mouseCtrl&&mouseFire&&mouseFireOwner===r&&mouseAim){
    r.turretAng=angLerp(r.turretAng,Math.atan2(mouseAim.x-p.x,mouseAim.z-p.z)-r.facing,clamp(14*dt,0,1));
    r.aimPoint={x:mouseAim.x,z:mouseAim.z};tryFire(r);r.aimPoint=null;fired=true;}
  if(!fired){
    if(r.target){var tp=r.target.grp.position;r.turretAng=angLerp(r.turretAng,Math.atan2(tp.x-p.x,tp.z-p.z)-r.facing,clamp(12*dt,0,1));}
    else r.turretAng=angLerp(r.turretAng,0,clamp(6*dt,0,1));
    var fireKey=r.pIndex===0?(keys.KeyF||(mouseCtrl&&touchFire)):(keys.ShiftRight||keys.Enter||keys.NumpadEnter);
    if(fireKey)tryFire(r);}
  if(moving&&!r.pushTarget){r.wt+=dt;
    if(r.wt>.9){if(dist2(p.x,p.z,r.wx,r.wz)<.1){if(moveOrder&&moveOrder.owner===r)moveOrder=null;else rescueRobot(r);}
      r.wx=p.x;r.wz=p.z;r.wt=0;}}
  else{r.wt=0;r.wx=p.x;r.wz=p.z;}
  var pushNeed=pushTimeOf(r),pushing=false;
  if(cand&&r.boardCd<=0){
    var tox=cand.grp.position.x-p.x,toz=cand.grp.position.z-p.z,td=Math.hypot(tox,toz)||1;
    var dot=(dx*tox+dz*toz)/((Math.hypot(dx,dz)||1)*td);
    if(td<PUSH_RANGE&&(dot>-.1||(mouseCtrl&&shoveAssist))&&(moving||(mouseCtrl&&shoveAssist))){
      pushing=true;
      if(r.pushTarget!==cand){r.pushTarget=cand;r.pushT=0;}
      r.pushGrace=.7;var prev=r.pushT;r.pushT+=dt;
      cand.grappleT=Math.max(cand.grappleT,.25);
      if(td>1.0){cand.vel.x-=tox/td*1.6*dt;cand.vel.z-=toz/td*1.6*dt;}
      else{cand.vel.x+=tox/td*1.2*dt;cand.vel.z+=toz/td*1.2*dt;}
      if(Math.floor(prev*3)!==Math.floor(r.pushT*3))AU.grapple(r.pushT/pushNeed);
      if(r.pushT>=pushNeed){r.pushT=0;r.pushTarget=null;startBoarding(r,cand);return;}}}
  if(!pushing&&r.pushTarget){r.pushGrace-=dt;
    if(r.pushGrace<=0)r.pushT=Math.max(0,r.pushT-dt*.5);
    var pd=dist2(p.x,p.z,r.pushTarget.grp.position.x,r.pushTarget.grp.position.z);
    if(r.pushTarget.dead||pd>2.3||r.pushT<=0){r.pushTarget=null;r.pushT=0;}}
  var onT=-1,i;
  for(i=0;i<tuns.length;i++){var tun=tuns[i];
    if(tun.active&&dist2(p.x,p.z,tun.x,tun.z)<.95&&Math.abs(heightAt(p.x,p.z)-tun.h)<.6){onT=i;break;}}
  if(onT!==r.onTunnel){r.onTunnel=onT;r.tunT=0;if(onT<0)S.lastAutoTunnel=-1;}
  if(onT>=0)r.tunT+=dt;else r.tunT=0;
  if(onT>=0&&r.tunT>.2&&S.mapCooldown<=0&&S.lastAutoTunnel!==onT&&!r.pushTarget){
    S.lastAutoTunnel=onT;moveOrder=null;KJ.Tunnel.open(tuns[onT].tunnel);return;}
  if(r.energy/maxEnergy(r)<.15){S.lowBeepT-=dt;if(S.lowBeepT<=0){S.lowBeepT=2;AU.tone(330,.1,'square',.06);}}
  if(r.target){reticle.visible=true;var tp2=r.target.grp.position;
    reticle.position.set(tp2.x,heightAt(tp2.x,tp2.z)+.07,tp2.z);
    var rs=1+.08*Math.sin(performance.now()/120);reticle.scale.set(rs,rs,1);reticle.rotation.z+=dt*1.5;}
  else if(r.pIndex===0)reticle.visible=false;}
function updatePrompt(){
  var pr=$('prompt');if(S.state!=='play'){pr.hidden=true;return;}
  var html=null,cls='',i;
  for(i=0;i<players.length;i++){var r=players[i];if(r.dead)continue;
    if(r.pushTarget&&r.pushT>0){var need=pushTimeOf(r);
      cls=need<2?'fast':'push';
      html=r.name+': ЗАХВАТ '+Math.round(clamp(r.pushT/need,0,1)*100)+'%'+(need<2?' · ЭКСПРЕСС':'');break;}}
  if(!html){for(i=0;i<players.length;i++){var q=players[i];if(q.dead)continue;
    if(q.onTunnel>=0){cls='tunnel';html='T — КАРТА ГОРОДОВ';break;}}}
  if(!html){for(i=0;i<players.length;i++){var r2=players[i];if(r2.dead)continue;
    var cand=pushCandidate(r2);
    if(cand&&r2.boardCd<=0){
      var fast=r2.specT.express>0;cls=fast?'fast':'';
      html=(fast?'ЭКСПРЕСС · ТОЛКАЙТЕ 1с':'ТОЛКАЙТЕ 3с')+' — АБОРДАЖ · '+cand.name;
      if(!fast&&hasSpec(r2,'express')&&(r2.specCd.express||0)<=0&&r2.specLock<=0)html+=' · КЛАВИША '+(r2.specs.indexOf('express')+1);
      break;}}}
  if(!html&&moveOrder&&moveOrder.owner&&!moveOrder.owner.dead){cls='push';
    html=moveOrder.type==='chase'?('ТАРАН: '+moveOrder.robot.name):'ДВИЖЕНИЕ К ТОЧКЕ';}
  if(html){pr.hidden=false;pr.className=cls;pr.innerHTML=html;}else pr.hidden=true;}
function robotTick(r,dt){
  var p=r.grp.position;
  r.cooldown=Math.max(0,r.cooldown-dt);r.stunT=Math.max(0,r.stunT-dt);
  r.invulnT=Math.max(0,r.invulnT-dt);r.boardCd=Math.max(0,r.boardCd-dt);
  r.spawnT=Math.max(0,r.spawnT-dt);r.recoil=Math.max(0,r.recoil-dt);
  r.grappleT=Math.max(0,r.grappleT-dt);r.noDamageT+=dt;
  if(r.flashT>0){r.flashT-=dt;if(r.flashT<=0)r.meshes.forEach(function(m){m.material=r.dead?huskMat:m.userData.baseMat;});}
  if(r.dead){r.huskT-=dt;
    if(r.captured){p.y-=dt*1.4;if(r.huskT<=0)removeRobot(r);}
    else if(r.huskT<=0){teleBeam(p.x,p.z,C.green,heightAt(p.x,p.z));removeRobot(r);}
    return;}
  specTick(r,dt);
  r.energy=Math.max(0,r.energy-.12*dt);
  if(r.stunT>0){r.vel.x*=.8;r.vel.z*=.8;}
  var fly=isFlying(r),h=heightAt(p.x,p.z);
  var nx=p.x+r.vel.x*dt,nz=p.z+r.vel.z*dt;
  if(canStand(nx,p.z,h,fly))p.x=nx;else r.vel.x=0;
  var h2=heightAt(p.x,p.z);
  if(canStand(p.x,nz,h2,fly))p.z=nz;else r.vel.z=0;
  var ground=heightAt(p.x,p.z);
  p.y=ground+(fly?1.15+Math.sin(S.time*2.2+r.id)*.12:0);
  r.shadow.position.y=-(p.y-ground)+.02;
  r.ring.position.y=-(p.y-ground)+.06;
  r.shadow.material.opacity=fly?.35:1;
  var charging=false;
  for(var i=0;i<pads.length;i++){var pad=pads[i];if(!pad.active)continue;
    if(dist2(p.x,p.z,pad.x,pad.z)<.95&&Math.abs(ground-pad.h)<.6){charging=true;break;}}
  if(charging){
    var me=maxEnergy(r),mh=maxHull(r);
    if(r.energy<me){r.energy=Math.min(me,r.energy+14*dt);
      r.chargeSndT-=dt;if(r.chargeSndT<=0){r.chargeSndT=.55;if(r.isPlayer)AU.charge();}}
    if(r.hull<mh)r.hull=Math.min(mh,r.hull+(mh/REPAIR_FULL)*dt);
    if(r.mind<100)r.mind=Math.min(100,r.mind+2*dt);
    if(r.isPlayer){r.chgFt-=dt;if(r.chgFt<=0){r.chgFt=.9;addFloater(p.x,p.y+1.7,p.z,'ЗАРЯД+РЕМОНТ',C.green,9);}}}
  if(r.isPlayer&&r.pIndex===0)document.body.classList.toggle('charging',charging);
  for(var q=0;q<pickups.length;q++){var pk=pickups[q];if(!pk.active)continue;
    if(dist2(p.x,p.z,pk.x,pk.z)<.7){pk.active=false;pk.grp.visible=false;
      r.energy=Math.min(maxEnergy(r),r.energy+25);AU.coin();}}
  var ef=clamp(r.energy/maxEnergy(r),0,1);
  r.disc.rotation.y+=(0.4+7*ef)*dt;
  var dc=ef>.5?C.green:(ef>.22?C.amber:C.red);
  r.discTop.color.set(dc);r.discTop.emissive.set(dc);r.discGlow.material.color.set(dc);
  var spd=Math.hypot(r.vel.x,r.vel.z);
  r.grp.rotation.y=r.facing;
  r.body.position.y=Math.sin(S.time*9+r.id)*.03*(spd>.3?1:.3)+(r.spawnT>0?-r.spawnT*1.6:0);
  r.turret.rotation.y=r.turretAng;
  if(r.barrel)r.barrel.position.z=-r.recoil*1.2;
  r.grp.visible=r.spawnT<.3;
  var ringOp=0,ringCol=null;
  if(r.isPlayer){
    if(r.specLock>0){ringOp=.3+.2*Math.sin(S.time*8);ringCol=0xff4655;}
    else if(r.specT.express>0){ringOp=.45+.25*Math.sin(S.time*10);ringCol=0xffb300;}
    else if(charging){ringOp=.5;ringCol=0x39ff6b;}}
  else{var nearP=null;
    players.forEach(function(pl){if(pl.dead)return;var d=dist2(p.x,p.z,pl.grp.position.x,pl.grp.position.z);if(d<PUSH_RANGE&&pl.boardCd<=0)nearP=pl;});
    if(r.contactT>.4&&r.target&&r.target.isPlayer){ringOp=.5+.4*Math.sin(S.time*16);ringCol=0xff4655;}
    else if(nearP){ringOp=.35+.2*Math.sin(S.time*6);ringCol=0x39ff6b;}
    else if(r.cls==='N'){ringOp=.22+.12*Math.sin(S.time*3);ringCol=0x9d4dff;}
    else if(charging){ringOp=.4;ringCol=0x39ff6b;}}
  if(ringCol!==null)r.ring.material.color.setHex(ringCol);
  r.ring.material.opacity=ringOp;
  var rs=1.15+.06*Math.sin(S.time*5);r.ring.scale.set(rs,rs,1);}

/* ---------- поток игры ---------- */
function clearEnemies(){
  robots.slice().forEach(function(r){if(!r.isPlayer)robotRoot.remove(r.grp);});
  for(var i=robots.length-1;i>=0;i--){if(!robots[i].isPlayer)robots.splice(i,1);}
  projs.forEach(function(p){p.active=false;p.m.visible=false;});
  pickups.forEach(function(p){p.active=false;p.grp.visible=false;});
  moveOrder=null;marker.visible=false;mouseFire=false;mouseFireOwner=null;
  players.forEach(function(pl){if(pl.dead)return;
    pl.target=null;pl.pushT=0;pl.pushTarget=null;pl.vel.x=0;pl.vel.z=0;
    pl.onTunnel=-1;pl.tunT=0;pl.contactT=0;pl.stunT=0;pl.wander=null;pl.grappleT=0;});}
function loadCity(idx,keepPlayers){
  S.city=idx;clearEnemies();genCity(idx);
  S.lastAutoTunnel=-1;S.mapCooldown=1.2;
  if(keepPlayers&&players.length){
    players.forEach(function(pl,pi){if(pl.dead)return;
      if(robots.indexOf(pl)<0)robots.push(pl);robotRoot.add(pl.grp);
      var sx=world.spawn[0]+(pi?1.8:0),sz=world.spawn[1]+(pi?1.2:0);
      var h=heightAt(sx,sz);
      if(!canStand(sx,sz,h,isFlying(pl))){var alt=nearestFreeCell(world.spawn[0],world.spawn[1],8)||world.spawn;sx=alt[0];sz=alt[1];h=heightAt(sx,sz);}
      pl.grp.position.set(sx,h+(isFlying(pl)?1.15:0),sz);
      pl.wx=sx;pl.wz=sz;pl.wt=0;pl.invulnT=1.2;clampVitals(pl);
      teleBeam(sx,sz,C.cyan,h);});
    ensurePlayersFree();
    var d=DIFFS[settings.diff],n=idx===31?Math.max(2,d.count-2):d.count+(idx%3===2?1:0);
    for(var i=0;i<n;i++)spawnEnemy(idx);
    if(idx===31&&!S.bossDefeated)spawnBoss();
    if(!S.visited[idx]){S.visited[idx]=1;S.visitedCount++;addScore(60,null);
      addLog('НОВЫЙ ГОРОД: '+CITY_NAMES[idx],'tun');}
    toast(CITY_NAMES[idx]);refreshHUD();drawMini();}
  else{for(var j=0;j<6;j++)spawnEnemy(idx);}}
function createPlayers(){
  players.length=0;
  var p1=spawnRobot(0,0,makePlayerSubs(),C.cyan,true,cleanName(settings.name,'КЛЕПТО'),'U',false,0);
  addSpec(p1,'express');players.push(p1);
  if(settings.mode==='coop'){
    var p2=spawnRobot(0,0,makePlayerSubs(),C.green,true,cleanName(settings.name2,'АРГО-7'),'U',false,1);
    addSpec(p2,'express');players.push(p2);}
  player=players[0];
  buildSquadHUD();renderSpecBar();}
function setLegend(){
  var coop=settings.mode==='coop',h='';
  if(coop)h+='<span><span class="k">P1 WASD+F</span>ИГРОК 1</span><span><span class="k">P2 СТРЕЛКИ+RSHIFT</span>ИГРОК 2</span><span><span class="k">X</span>ОБМЕН</span>';
  else h+='<span><span class="k">ЛКМ</span>ЕХАТЬ/ТАРАН</span><span><span class="k">ПКМ</span>ОГОНЬ</span><span><span class="k">W A S D</span>РУЧНОЕ</span>';
  h+='<span><span class="k">1–9</span>СПЕЦСИСТЕМЫ</span><span><span class="k">T</span>КАРТА</span><span><span class="k">ESC</span>НАСТРОЙКИ</span>';
  $('legend').innerHTML=h;
  $('btnTrade').hidden=!coop;}
function resetRun(){
  robots.slice().forEach(function(r){robotRoot.remove(r.grp);});robots.length=0;players.length=0;player=null;lootFoe=null;storageOwner=null;
  parts.forEach(function(p,i){p.life=0;pAlpha[i]=0;});
  beams.forEach(function(b){b.life=0;b.m.visible=false;});
  fxBeams.forEach(function(b){b.life=0;b.m.visible=false;});
  waves.forEach(function(w){w.life=0;w.m.visible=false;});
  muzzles.forEach(function(m){m.life=0;m.s.visible=false;});
  floaters.length=0;logs.forEach(function(l){l.el.remove();});logs.length=0;
  KJ.Boarding.active=false;KJ.Boarding.result=null;
  reticle.visible=false;marker.visible=false;moveOrder=null;mouseFire=false;
  S.time=0;S.score=0;S.dispScore=0;S.visited={0:1};S.visitedCount=1;S.bossDefeated=false;
  S.respawnT=6;S.dmgFlash=0;S.shake=0;S.mapCooldown=0;S.lastAutoTunnel=-1;S.deathCause='';S.mindFlash=0;
  document.body.classList.remove('charging');
  createPlayers();loadCity(0,true);S.zoomT=1.15;setLegend();
  addLog('Клавиша 1 — ЭКСПРЕСС-ТАРАН (30⚡): толчок 1 с, затем блокировка всех спецсистем 15 с.','sys');
  addLog('Ремонт корпуса на зарядке ускорен: полный цикл ≈40 с.','chg');
  if(settings.mode==='coop')addLog('Кооператив: клавиша X — обмен схемами с напарником.','chg');}
function beginLoad(){
  if(S.state!=='boot')return;
  if(KJ.Boot)KJ.Boot.commit();
  AU.init();AU.resume();AU.loader();setState('loading');S.loadT=.95;}
function startGame(){resetRun();setState('play');if(KJ.Boot)KJ.Boot.resetLabel();}
function restart(){startGame();}
function toMenu(){
  robots.slice().forEach(function(r){robotRoot.remove(r.grp);});robots.length=0;players.length=0;player=null;lootFoe=null;storageOwner=null;
  floaters.length=0;logs.forEach(function(l){l.el.remove();});logs.length=0;
  moveOrder=null;marker.visible=false;
  buildSquadHUD();renderSpecBar();loadCity(0,false);setState('boot');S.zoomT=.85;
  if(KJ.Boot)KJ.Boot.resetLabel();}
function travelTo(idx){S.pendingCity=idx;S.travelT=.85;setState('travel');AU.teleport();}
function fillStats(p){var kills=0,caps=0;players.forEach(function(r){kills+=r.stats.kills;caps+=r.stats.captures;});
  $(p+'Time').textContent=fmtT(S.time);$(p+'Caps').textContent=caps;$(p+'Kills').textContent=kills;$(p+'Cities').textContent=S.visitedCount+'/32';}
function buildEndScreens(){
  $('scrOver').innerHTML='<div class="card" style="max-width:520px">'+
    '<div class="h2 lose">РОБОТ УНИЧТОЖЕН</div><div class="h2sub" id="overCause">…</div>'+
    '<div class="bigscore" id="overScore">0</div><div class="statgrid">'+
    '<div class="stat"><div class="sv" id="overTime">00:00</div><div class="sl">ВРЕМЯ</div></div>'+
    '<div class="stat"><div class="sv" id="overKills">0</div><div class="sl">УНИЧТОЖЕНО</div></div>'+
    '<div class="stat"><div class="sv" id="overCaps">0</div><div class="sl">ЗАХВАЧЕНО</div></div>'+
    '<div class="stat"><div class="sv" id="overCities">1/32</div><div class="sl">ГОРОДОВ</div></div></div>'+
    '<div class="btnrow"><button class="btn primary" id="btnRestartOver">СНОВА (R)</button><button class="btn ghost" id="btnMenuOver">В МЕНЮ</button></div></div>';
  $('scrVictory').innerHTML='<div class="card" style="max-width:520px">'+
    '<div class="h2 win">СЕТЬ ПОДЧИНЕНА</div><div class="h2sub">ПРАЙМ-0 пал</div>'+
    '<div class="bigscore" id="vicScore">0</div><div class="statgrid">'+
    '<div class="stat"><div class="sv" id="vicTime">00:00</div><div class="sl">ВРЕМЯ</div></div>'+
    '<div class="stat"><div class="sv" id="vicKills">0</div><div class="sl">УНИЧТОЖЕНО</div></div>'+
    '<div class="stat"><div class="sv" id="vicCaps">0</div><div class="sl">ЗАХВАЧЕНО</div></div>'+
    '<div class="stat"><div class="sv" id="vicCities">1/32</div><div class="sl">ГОРОДОВ</div></div></div>'+
    '<div class="btnrow"><button class="btn primary" id="btnContinue">СВОБОДНАЯ ОХОТА</button><button class="btn" id="btnRestartVic">ЗАНОВО</button><button class="btn ghost" id="btnMenuVic">В МЕНЮ</button></div></div>';
  $('btnRestartOver').addEventListener('click',restart);
  $('btnMenuOver').addEventListener('click',toMenu);
  $('btnRestartVic').addEventListener('click',restart);
  $('btnMenuVic').addEventListener('click',toMenu);
  $('btnContinue').addEventListener('click',function(){setState('play');addLog('СВОБОДНАЯ ОХОТА','sys');});}
function buildHelp(){
  var h='<div class="card" style="max-width:880px">';
  h+='<div class="h2" style="color:var(--amber);font-size:26px">БОРТОВОЙ СПРАВОЧНИК</div><div style="height:14px"></div>';
  h+='<div class="helpsec"><h4>ПОДСИСТЕМЫ</h4><table>';
  SUBS.forEach(function(k){var d=SUB_DEF[k];
    h+='<tr><td><span class="c">'+d.fam+'</span></td><td>'+d.slot+' · '+d.role+'. '+d.desc+'</td></tr>';});
  h+='<tr><td><span class="v">'+SD.mind.fam+'</span></td><td>'+SD.mind.desc+'</td></tr></table>Марка Mk.I…Mk.V = уровень модуля.</div>';
  h+='<div class="helpsec"><h4>ОРУЖИЕ</h4><table>';
  Object.keys(WEAPONS).forEach(function(k){var w=WEAPONS[k];
    h+='<tr><td><span class="a">'+w.ru+'</span></td><td>'+w.desc+' Расход '+w.cost+'⚡, темп '+(1/w.cd).toFixed(1)+'/с.</td></tr>';});
  h+='</table></div>';
  h+='<div class="helpsec"><h4>СПЕЦСИСТЕМЫ · ЭНЕРГИЯ И БЛОКИРОВКА</h4><table>';
  SD.specOrder.forEach(function(k){var s=SPECS[k];
    h+='<tr><td style="color:'+s.color+'">'+s.icon+' '+s.ru+'</td><td>'+s.desc+'<br>цена <span class="g">'+s.energy+'⚡</span> · КД '+s.cd+'с'+(s.lock?' · <span class="r">блокирует ВСЕ спецсистемы на '+s.lock+' с</span>':'')+'</td></tr>';});
  h+='</table></div>';
  h+='<div class="helpsec"><h4>СХЕМЫ АБОРДАЖА</h4><table>'+CI.helpRows()+'</table>'+
    'Ток на линии держится <span class="a">'+CI.timings.wire+' с</span>, захваченная схема — до конца раунда. Чужой ток перебивается двумя кликами.</div>';
  h+='<div class="helpsec"><h4>КЛАССЫ</h4>';
  Object.keys(CLASSES).forEach(function(k){h+='<span class="'+(k==='N'?'n':'c')+'">'+k+'</span> '+CLASSES[k].desc+' · ';});
  h+='</div>';
  h+='<div class="helpsec"><h4>ТАРАН И ТРОФЕИ</h4>Толкайте врага <span class="a">3 с</span> (с экспрессом — 1 с). Победа открывает окно трофеев: целостность модулей зависит от <span class="r">состояния корпуса жертвы в момент абордажа</span>, доли захваченных схем и уровня модуля. Равный счёт — ничья. Проигрыш — ожог Схемы сознания.</div>';
  h+='<div class="helpsec"><h4>ЗАРЯДКА</h4>Клетка ⚡ быстро даёт энергию, чинит корпус за <span class="g">≈'+REPAIR_FULL+' с</span> и медленно восстанавливает сознание.</div>';
  h+='<div class="btnrow"><button class="btn primary" id="btnHelpClose">ПОНЯТНО</button></div></div>';
  $('scrHelp').innerHTML=h;
  $('btnHelpClose').addEventListener('click',function(){$('scrHelp').hidden=true;});}
function openHelp(){$('scrHelp').hidden=false;}

/* ---------- цикл ---------- */
function resize(){var w=stage.clientWidth,h=stage.clientHeight;aspect=w/h;
  renderer.setSize(w,h,false);
  camera.left=-VIEW_H*aspect;camera.right=VIEW_H*aspect;camera.top=VIEW_H;camera.bottom=-VIEW_H;
  camera.updateProjectionMatrix();
  fxCanvas.width=w*DPR;fxCanvas.height=h*DPR;
  setupMiniCanvases();drawMiniStatic();
  if(S.state==='boarding')KJ.Boarding.layout();
  if(S.state==='map')KJ.Tunnel.layout();}
window.addEventListener('resize',resize);
var lastT=performance.now(),hudT=0;
function loop(now){
  requestAnimationFrame(loop);
  var dt=(now-lastT)/1000;lastT=now;dt=Math.min(dt,.05);
  S.emaDt=lerp(S.emaDt,dt,.05);
  if(!S.eco&&S.emaDt>.045){S.ecoFrames++;
    if(S.ecoFrames>120){S.eco=true;DPR=1;renderer.setPixelRatio(1);resize();toast('РЕЖИМ ЭКО');}}
  else S.ecoFrames=Math.max(0,S.ecoFrames-2);
  AU.schedule();
  var st=S.state,i,j;
  if(st==='loading'){S.loadT-=dt;if(S.loadT<=0)startGame();}
  if(st==='travel'){S.travelT-=dt;
    $('travelV').style.opacity=Math.sin(clamp(1-S.travelT/.85,0,1)*Math.PI);
    if(S.travelT<=0){$('travelV').style.opacity=0;
      try{loadCity(S.pendingCity,true);}catch(e){}
      setState('play');S.mapCooldown=1.2;S.lastAutoTunnel=-1;ensurePlayersFree();}}
  if(st==='play'||st==='boot'||st==='loading'){
    if(st==='play')S.time+=dt;
    S.mapCooldown=Math.max(0,S.mapCooldown-dt);
    player=alivePlayers()[0]||players[0]||null;
    if(st==='play'){
      for(i=0;i<players.length;i++){if(!players[i].dead)updateHuman(players[i],dt);}
      updatePrompt();
      if(moveOrder&&moveOrder.owner&&!moveOrder.owner.dead){
        marker.visible=true;marker.position.set(moveOrder.x,heightAt(moveOrder.x,moveOrder.z)+.09,moveOrder.z);
        marker.material.color.set(moveOrder.type==='chase'?0xffb300:0x39ff6b);
        var ms=1.1+.18*Math.sin(performance.now()/160);marker.scale.set(ms,ms,1);}
      else marker.visible=false;}
    for(i=0;i<robots.length;i++){var r=robots[i];if(!r.isPlayer&&!r.dead&&r.stunT<=0&&r.spawnT<=0)aiUpdate(r,dt);}
    for(i=0;i<robots.length;i++)robotTick(robots[i],dt);
    for(i=0;i<robots.length;i++)for(j=i+1;j<robots.length;j++){
      var a=robots[i],b=robots[j];if(a.dead||b.dead)continue;
      var dx=b.grp.position.x-a.grp.position.x,dz=b.grp.position.z-a.grp.position.z,d=Math.hypot(dx,dz);
      var minD=(a.pushTarget===b||b.pushTarget===a||a.contactT>.3||b.contactT>.3)?.72:.9;
      if(d<minD&&d>.001&&Math.abs(a.grp.position.y-b.grp.position.y)<1.4){
        var push=(minD-d)*.4,nx=dx/d*push,nz=dz/d*push;
        var ha=heightAt(a.grp.position.x,a.grp.position.z),hb=heightAt(b.grp.position.x,b.grp.position.z);
        if(canStand(a.grp.position.x-nx,a.grp.position.z-nz,ha,isFlying(a))){a.grp.position.x-=nx;a.grp.position.z-=nz;}
        if(canStand(b.grp.position.x+nx,b.grp.position.z+nz,hb,isFlying(b))){b.grp.position.x+=nx;b.grp.position.z+=nz;}}}
    updateProjs(dt);updateParts(dt);updateFx(dt);
    pickups.forEach(function(pk){if(!pk.active)return;pk.life-=dt;
      if(pk.life<=0){pk.active=false;pk.grp.visible=false;return;}
      pk.grp.position.set(pk.x,pk.h+.5+Math.sin(now/300)*.12,pk.z);pk.grp.rotation.y+=dt*2;});
    S.respawnT-=dt;
    var cap=st==='play'?DIFFS[settings.diff].count:6;
    var alive=robots.filter(function(r){return!r.dead&&!r.isPlayer&&!r.boss;}).length;
    if(S.respawnT<=0&&alive<cap&&!(S.city===31&&!S.bossDefeated&&st==='play')){spawnEnemy(S.city);S.respawnT=rand(6,10);}
    for(i=floaters.length-1;i>=0;i--){var fl=floaters[i];fl.life-=dt;fl.y+=dt*1.1;if(fl.life<=0)floaters.splice(i,1);}
    for(i=logs.length-1;i>=0;i--){var lg=logs[i];lg.t-=dt;if(lg.t<1)lg.el.style.opacity=Math.max(0,lg.t);if(lg.t<=0){lg.el.remove();logs.splice(i,1);}}
    if(S.toastT>0){S.toastT-=dt;if(S.toastT<=0)$('toast').style.opacity=0;}
    if(st!=='play'){reticle.visible=false;marker.visible=false;}
    var danger=0;
    robots.forEach(function(o){if(o.isPlayer||o.dead||!o.target||!o.target.isPlayer)return;
      if(o.contactT>danger)danger=o.contactT;});
    S.danger=lerp(S.danger,clamp(danger/DIFFS[settings.diff].boardTime,0,1),clamp(8*dt,0,1));
    $('dangerV').style.opacity=st==='play'?S.danger*.9:0;
    S.mindFlash=Math.max(0,S.mindFlash-dt*1.2);
    $('mindV').style.opacity=S.mindFlash*.8;
    hudT-=dt;
    if(hudT<=0&&st==='play'){hudT=.12;refreshHUD();drawMini();}
    S.dispScore=lerp(S.dispScore,S.score,clamp(8*dt,0,1));
    $('scoreVal').textContent=String(Math.round(S.dispScore)).padStart(6,'0');}
  if(st==='dying'){S.dieT-=dt;updateParts(dt);updateFx(dt);updateProjs(dt);
    robots.forEach(function(r){if(!r.isPlayer&&!r.dead)aiUpdate(r,dt);robotTick(r,dt);});
    if(S.dieT<=0){fillStats('over');$('overScore').textContent=S.score;
      $('overCause').textContent=S.deathCause||'Схема сознания сожжена.';setState('over');}}
  if(st==='boarding'){KJ.Boarding.update(dt);updateParts(dt);updateFx(dt);}
  if(st==='map')KJ.Tunnel.draw();
  var t=now/1000;
  pads.forEach(function(p,i2){if(!p.active)return;
    var s=3+.5*Math.sin(t*3+i2);p.ring.scale.set(s,s,1);p.ring.material.opacity=.4+.2*Math.sin(t*3+i2);
    p.bolt.position.y=1.5+.2*Math.sin(t*2+i2);});
  tuns.forEach(function(p,i2){if(!p.active)return;
    var s=3.4+.6*Math.sin(t*2.5+i2);p.ring.scale.set(s,s,1);p.ring.material.opacity=.45+.25*Math.sin(t*2.5+i2);
    p.ic.position.y=1.7+.2*Math.sin(t*2+i2);});
  drones.forEach(function(d){var a=t*d.sp+d.ph;
    d.grp.position.set(Math.cos(a)*d.r,d.h+Math.sin(t*1.7+d.ph)*.5,Math.sin(a)*d.r);d.grp.rotation.y=t*2;});
  if(Math.random()<dt*2)spawnP(rand(-HALF,HALF),rand(-4,-1),rand(-HALF,HALF),0,rand(.5,1.5),0,rand(1,2),rand(3,6),choice([C.cyan,C.violet]),0,.999);
  if(st==='boot'||st==='loading'){var ca=t*.07;camTarget.set(Math.cos(ca)*7,1,Math.sin(ca)*7);}
  else{var ap=alivePlayers();
    if(ap.length){var ax=0,ay=0,az=0;
      ap.forEach(function(p){ax+=p.grp.position.x;ay+=p.grp.position.y;az+=p.grp.position.z;});
      camTarget.lerp(new THREE.Vector3(ax/ap.length,(ay/ap.length)*.7,az/ap.length),clamp(5*dt,0,1));}
    else if(players.length)camTarget.lerp(new THREE.Vector3(players[0].grp.position.x,players[0].grp.position.y*.7,players[0].grp.position.z),clamp(5*dt,0,1));}
  S.zoom=lerp(S.zoom,S.zoomT,clamp(6*dt,0,1));camera.zoom=S.zoom;camera.updateProjectionMatrix();
  S.shake=Math.max(0,S.shake-dt*2.2);
  var shx=(Math.random()-.5)*S.shake*.7,shz=(Math.random()-.5)*S.shake*.7;
  camera.position.set(camTarget.x+camOff.x+shx,camTarget.y+camOff.y,camTarget.z+camOff.z+shz);
  camera.lookAt(camTarget.x+shx,camTarget.y,camTarget.z+shz);
  pMat.uniforms.uPx.value=DPR*S.zoom*(stage.clientHeight/900);
  S.dmgFlash=Math.max(0,S.dmgFlash-dt*1.6);$('dmgV').style.opacity=S.dmgFlash;
  renderer.render(scene,camera);
  drawOverlay();}

function init(){
  try{
    buildEndScreens();buildHelp();
    KJ.Boarding.init();KJ.Tunnel.init();KJ.Boot.init();KJ.Settings.init();
    document.body.classList.toggle('no-crt',!settings.crt);
    $('icoSndOn').hidden=settings.mute;$('icoSndOff').hidden=!settings.mute;$('btnSound').classList.toggle('off',settings.mute);
    resize();setupMiniCanvases();buildSquadHUD();renderSpecBar();
    loadCity(0,false);setState('boot');
    S.zoom=.85;S.zoomT=.85;setLegend();
    requestAnimationFrame(loop);
  }catch(e){fatal('Ошибка инициализации: '+e.message);}
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);
else init();

return {
  S:S,settings:settings,saveSettings:saveSettings,C:C,AU:AU,UI_SCALE:UI_SCALE,coarse:coarse,
  robots:robots,players:players,DIFFS:DIFFS,REPAIR_FULL:REPAIR_FULL,
  CITY_NAMES:CITY_NAMES,TIER_TECH:TIER_TECH,TUNNELS:TUNNELS,PLAYER_NAMES:PLAYER_NAMES,NAMES:NAMES,
  SPECS:SPECS,SPEC_ORDER:SD.specOrder,SUBS:SUBS,SUB_DEF:SUB_DEF,WEAPONS:WEAPONS,CLASSES:CLASSES,
  tunnelsOfCity:tunnelsOfCity,reachableFrom:reachableFrom,tierOf:tierOf,
  setState:setState,toast:toast,addLog:addLog,addScore:addScore,openHelp:openHelp,
  maxHull:maxHull,maxEnergy:maxEnergy,chargesOf:chargesOf,hasSpec:hasSpec,useSpec:useSpec,specBlocked:specBlocked,
  clampVitals:clampVitals,updateTechSkin:updateTechSkin,mark:mark,subName:subName,subFull:subFull,
  onBoardingWin:onBoardingWin,onBoardingLoss:onBoardingLoss,onBoardingDraw:onBoardingDraw,
  travelTo:travelTo,beginLoad:beginLoad,restart:restart,toMenu:toMenu,setLegend:setLegend,
  refreshHUD:refreshHUD,renderSpecBar:renderSpecBar,alivePlayers:alivePlayers,viewPlayer:viewPlayer,
  cleanName:cleanName,setZoom:function(v){S.zoomT=clamp(v,.55,2.2);},getZoom:function(){return S.zoomT;}
};
})();