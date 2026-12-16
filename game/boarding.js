/* Логика процесса абордажа: схема взлома, активации, ИИ противника, исход. */
window.KJ = window.KJ || {};
KJ.Boarding = (function(){
'use strict';
var G=KJ.Game, CI=KJ.Circuits, T=CI.timings, TYPES=CI.types;
function $(id){return document.getElementById(id);}
function clamp(v,a,b){return v<a?a:(v>b?b:v);}
function rand(a,b){return a+Math.random()*(b-a);}
function randi(a,b){return Math.floor(rand(a,b+1));}
function choice(a){return a[Math.floor(Math.random()*a.length)];}

var B={
active:false,canvas:null,ctx:null,
nodes:[],wires:[],charges:[0,0],maxCharges:[0,0],bonus:[0,0],
time:T.round,dur:T.wire,regOut:T.reg,muxOut:T.mux,timerDur:T.tmr,dlyDur:T.dly,
clkPeriod:T.clkPeriod,clkOn:T.clkOn,cntMax:T.cntMax,
cols:4,rows:3,hover:-1,mouse:{x:-99,y:-99},robots:[null,null],helper:null,
result:null,endT:0,aiT:1.4,scores:[0,0],W:0,H:0,cw:0,ch:0,lastTick:-1,nodeR:38,termW:80,termH:180,

init:function(){
  var h='<div class="boardpanel">';
  h+='<div class="bhead">';
  h+='<div class="bside you"><div class="bn" id="bYouName">КЛЕПТО</div><div class="bs" id="bYouScore">0</div><div class="bl" id="bYouLogic">ЛОГИКА</div></div>';
  h+='<div class="bmid"><div class="bt">АБОРДАЖ // ВЗЛОМ</div><div id="bTimer">'+T.round+'</div>'+
     '<div class="br">РАВНЫЙ СЧЁТ = НИЧЬЯ · ТОК '+T.wire+'с · REG '+T.reg+'с · ПЕРЕХВАТ = 2 КЛИКА</div></div>';
  h+='<div class="bside foe"><div class="bn" id="bFoeName">ГРЮ-7</div><div class="bs" id="bFoeScore">0</div><div class="bl" id="bFoeLogic">ЛОГИКА</div></div>';
  h+='</div>';
  h+='<div id="bCanvasWrap"><canvas id="bCanvas"></canvas><div id="bBanner" hidden><div class="bt1"></div><div class="bt2"></div><div class="bt3"></div></div></div>';
  h+='<div class="bfoot">';
  h+='<div class="charges you"><div class="cl">ВАШИ ЗАРЯДЫ</div><div class="cp" id="bYouPips"></div></div>';
  h+='<div id="bSpecs"></div>';
  h+='<div class="blegend">'+CI.legendHTML()+'</div>';
  h+='<div class="charges foe"><div class="cl" style="text-align:right">ЗАРЯДЫ ВРАГА</div><div class="cp" id="bFoePips"></div></div>';
  h+='<button class="btn danger" id="btnAbort" style="font-size:7px;padding:10px 14px">СДАТЬСЯ</button>';
  h+='</div></div>';
  $('scrBoard').innerHTML=h;
  this.canvas=$('bCanvas');this.ctx=this.canvas.getContext('2d');
  var self=this;
  this.canvas.addEventListener('pointermove',function(e){
    var r=self.canvas.getBoundingClientRect();
    self.mouse.x=(e.clientX-r.left)/G.UI_SCALE;self.mouse.y=(e.clientY-r.top)/G.UI_SCALE;
    self.hover=self.hitWire(self.mouse.x,self.mouse.y);
    self.canvas.style.cursor=(self.hover>=0&&self.canBase(self.hover,0))?'pointer':'crosshair';});
  this.canvas.addEventListener('pointerdown',function(e){
    if(G.S.state!=='boarding'||self.result!==null)return;
    var r=self.canvas.getBoundingClientRect();
    var wi=self.hitWire((e.clientX-r.left)/G.UI_SCALE,(e.clientY-r.top)/G.UI_SCALE);
    if(wi>=0&&!self.activate(wi,0))G.AU.tone(160,.08,'square',.08);
    G.AU.resume();});
  $('btnAbort').addEventListener('click',function(){if(G.S.state==='boarding'&&self.result===null)self.resolve(true);});
  if(window.ResizeObserver)new ResizeObserver(function(){if(G.S.state==='boarding')self.layout();}).observe($('bCanvasWrap'));
},

start:function(attacker,defender,helper){
  this.robots=[attacker.isPlayer?attacker:defender,attacker.isPlayer?defender:attacker];
  this.helper=helper||null;
  var you=this.robots[0],foe=this.robots[1];
  foe._hullFrac=clamp(foe.hull/Math.max(1,G.maxHull(foe)),0,1);
  var ch0=G.chargesOf(you);if(this.helper)ch0+=G.chargesOf(this.helper);
  this.charges=[ch0,G.chargesOf(foe)];this.maxCharges=this.charges.slice();
  this.bonus=[0,0];
  if(you.specT&&you.specT.extend>0)this.bonus[0]=2;
  this.time=T.round;this.result=null;this.endT=0;this.hover=-1;this.aiT=rand(1,1.8);this.active=true;this.lastTick=-1;
  this.gen();
  $('bYouName').textContent=this.helper?(you.name+' + '+this.helper.name):you.name;
  $('bFoeName').textContent=foe.name+' '+foe.cls+'·'+foe.tech;
  $('bYouLogic').textContent='КОГНИТОР Mk.'+G.mark(you.subs.logic.lvl)+(this.helper?' + НАПАРНИК':'');
  $('bFoeLogic').textContent='КОГНИТОР Mk.'+G.mark(foe.subs.logic.lvl)+' · КОРПУС '+Math.round(foe._hullFrac*100)+'%';
  var bn=$('bBanner');bn.hidden=true;bn.querySelector('.bt3').textContent='';
  $('bYouScore').textContent='0';$('bFoeScore').textContent='0';
  this.renderPips();this.renderSpecs();
  G.setState('boarding');
  var self=this;requestAnimationFrame(function(){self.layout();self.compute(0);self.draw();});
  G.AU.loader();G.addLog('АБОРДАЖ: '+you.name+' против '+foe.name,'cap');
},

gen:function(){
  var gm=Math.sqrt(Math.max(1,this.charges[0]*this.charges[1]));
  var target=clamp(Math.round(gm),6,15);
  this.rows=3;
  this.cols=clamp(Math.round(target/3),3,5);
  var self=this,c,r;
  this.nodes=[];this.wires=[];
  for(c=0;c<this.cols;c++)for(r=0;r<this.rows;r++)
    this.nodes.push({id:this.nodes.length,col:c,row:r,x:0,y:0,type:'or',holder:-1,pulse:0,
      regT:0,muxT:0,tmr:[0,0],dly:[0,0],clkPhase:0,clkOn:false,cnt:[0,0],clkPrev:[false,false],
      ins:[[],[]],outs:[[],[]],inCount:[0,0],roles:null,both:false});
  function at(cc,rr){return self.nodes[cc*self.rows+rr];}
  function link(a,b){
    for(var i=0;i<self.wires.length;i++){var w=self.wires[i];if(w.a===a&&w.b===b)return;}
    self.wires.push({a:a,b:b,mOwner:-1,mT:0,auto:-1,autoT:0,jamT:0,flash:0});}
  for(c=0;c<this.cols-1;c++)for(r=0;r<this.rows;r++){
    link(at(c,r).id,at(c+1,randi(0,this.rows-1)).id);
    if(Math.random()<.4)link(at(c,r).id,at(c+1,randi(0,this.rows-1)).id);}
  for(c=1;c<this.cols;c++)for(r=0;r<this.rows;r++){
    var n0=at(c,r),has=false;
    for(var q=0;q<this.wires.length;q++){if(this.wires[q].b===n0.id&&this.colOf(this.wires[q].a)===c-1){has=true;break;}}
    if(!has)link(at(c-1,randi(0,this.rows-1)).id,n0.id);}
  for(r=0;r<this.rows;r++){link('L',at(0,r).id);link(at(this.cols-1,r).id,'R');}
  this.nodes.forEach(function(n){
    var edge=(n.col===0||n.col===self.cols-1),rr=Math.random(),t;
    if(edge){t=rr<.24?'reg':rr<.46?'dly':rr<.66?'tmr':rr<.84?'clk':'not';
      if(n.col===self.cols-1&&t==='clk')t='reg';}
    else{t=rr<.20?'and':rr<.44?'or':rr<.55?'reg':rr<.64?'dly':rr<.72?'tmr':rr<.82?'clk':rr<.91?'mux':'not';}
    n.type=t;});
  var mid=this.nodes.filter(function(n){return n.col>0&&n.col<self.cols-1;});
  if(mid.length)choice(mid).type='cnt';
  if(!this.nodes.some(function(n){return n.type==='clk';})){
    var c2=this.nodes.filter(function(n){return n.col<self.cols-1&&n.type!=='cnt';});
    if(c2.length)choice(c2).type='clk';}
  if(!this.nodes.some(function(n){return n.type==='reg';})){
    var c3=this.nodes.filter(function(n){return n.type==='or';});
    if(c3.length)choice(c3).type='reg';}
  function ensureIn(n,dir,count){
    var col=n.col+dir;if(col<0||col>=self.cols)return;
    var tries=0;
    while(tries<24){
      tries++;
      var have=0,i,w;
      for(i=0;i<self.wires.length;i++){w=self.wires[i];
        if(dir<0){if(w.b===n.id&&self.colOf(w.a)===n.col-1)have++;}
        else{if(w.a===n.id&&self.colOf(w.b)===n.col+1)have++;}}
      if(have>=count)return;
      var other=at(col,randi(0,self.rows-1)).id;
      if(dir<0)link(other,n.id);else link(n.id,other);}}
  this.nodes.forEach(function(n){
    if(n.type==='and'||n.type==='or'){ensureIn(n,-1,2);ensureIn(n,1,2);}
    if(n.type==='cnt'){ensureIn(n,-1,3);ensureIn(n,1,3);}});
  this.wires.forEach(function(w,i){
    var aL=(w.a==='L'),bR=(w.b==='R');
    if(!bR){var nb=self.nodes[w.b];nb.ins[0].push(i);nb.outs[1].push(i);}
    if(!aL){var na=self.nodes[w.a];na.outs[0].push(i);na.ins[1].push(i);}});
  this.nodes.forEach(function(n){
    function srt(a,b){return a-b;}
    n.ins[0].sort(srt);n.ins[1].sort(srt);n.outs[0].sort(srt);n.outs[1].sort(srt);
    n.inCount=[n.ins[0].length,n.ins[1].length];
    if(n.type==='cnt')n.roles=[0,1].map(function(s){
      return {pwr:n.ins[s][0],clk:n.ins[s][1],out:n.outs[s].slice(0,3)};});});
},

colOf:function(id){return id==='L'?-1:(id==='R'?this.cols:this.nodes[id].col);},
layout:function(){
  var wrap=$('bCanvasWrap');if(!wrap)return;
  var w=wrap.clientWidth,h=wrap.clientHeight;if(w<=0||h<=0)return;
  this.cw=w;this.ch=h;
  var dpr=Math.min(window.devicePixelRatio||1,2)*G.UI_SCALE;
  this.canvas.width=w*dpr;this.canvas.height=h*dpr;this.ctx.setTransform(dpr,0,0,dpr,0,0);
  this.W=w;this.H=h;
  var mx=Math.max(64,w*.11),my=Math.max(34,h*.1);
  var colW=(w-2*mx)/this.cols,rowH=(h-2*my)/this.rows;
  this.nodeR=clamp(Math.min(colW,rowH)*.42,12,46);
  this.termW=Math.min(mx*.8,this.nodeR*1.8);
  this.termH=Math.min(h*.6,this.nodeR*4.2);
  this.nodes.forEach(function(n){n.x=mx+(n.col+.5)*colW;n.y=my+(n.row+.5)*rowH;});
  this.L={x:mx*.45,y:h/2};this.R={x:w-mx*.45,y:h/2};},
endPos:function(id){return id==='L'?this.L:(id==='R'?this.R:this.nodes[id]);},
eff:function(w){if(w.mT>0)return w.mOwner;if(w.jamT>0)return -1;if(w.autoT>0)return w.auto;return -1;},

compute:function(dt){
  var self=this;
  this.wires.forEach(function(w){
    w.auto=-1;
    if(w.mT>0){w.mT-=dt;if(w.mT<=0){w.mT=0;w.mOwner=-1;}}
    if(w.autoT>0)w.autoT=Math.max(0,w.autoT-dt);
    if(w.jamT>0)w.jamT=Math.max(0,w.jamT-dt);});
  this.nodes.forEach(function(n){
    if(n.regT>0)n.regT=Math.max(0,n.regT-dt);
    if(n.muxT>0)n.muxT=Math.max(0,n.muxT-dt);
    if(n.type==='clk'&&n.holder>=0)n.clkPhase+=dt;});
  function srcOK(w,s){var src=s===0?w.a:w.b;
    if(s===0&&src==='L')return true;
    if(s===1&&src==='R')return true;
    if(src==='L'||src==='R')return false;
    return self.nodes[src].holder===s;}
  function live(w,s){return self.eff(w)===s&&srcOK(w,s);}
  function feed(n,s){var c=0;for(var i=0;i<n.ins[s].length;i++){if(live(self.wires[n.ins[s][i]],s))c++;}return c;}
  var ok=[new Set(),new Set()];
  for(var s=0;s<2;s++){
    for(var q=0;q<this.nodes.length;q++){
      var n=this.nodes[q],mine=feed(n,s),opp=feed(n,1-s),good=false;
      if(n.type==='and')good=n.inCount[s]>0&&mine===n.inCount[s];
      else if(n.type==='or')good=mine>=1;
      else if(n.type==='not')good=opp>=1&&mine===0;
      else if(n.type==='dly'){if(mine>=1)n.dly[s]+=dt;good=n.dly[s]>=this.dlyDur;}
      else if(n.type==='tmr'){if(mine>=1&&n.tmr[s]<this.timerDur)n.tmr[s]+=dt;good=n.tmr[s]>=this.timerDur;}
      else if(n.type==='cnt'){var pw=n.roles[s].pwr;good=pw!==undefined&&live(this.wires[pw],s);}
      else good=mine>=1;
      if(good)ok[s].add(n.id);}}
  this.nodes.forEach(function(n){
    var a=ok[0].has(n.id),b=ok[1].has(n.id);
    n.both=a&&b;
    var nh=a?0:(b?1:n.holder);
    if(nh!==n.holder){n.holder=nh;n.pulse=1;if(nh===0)G.AU.cap();else if(nh===1)G.AU.steal();}
    if(n.holder<0)return;
    var fired=(n.holder===0&&a)||(n.holder===1&&b);
    if(!fired)return;
    if(n.type==='reg')n.regT=self.regOut+self.bonus[n.holder];
    if(n.type==='mux')n.muxT=self.muxOut+self.bonus[n.holder];});
  function emit(list,s,t){
    for(var i=0;i<list.length;i++){
      var w=self.wires[list[i]];
      if(w.jamT>0)continue;
      w.auto=s;w.autoT=Math.max(w.autoT,t);}}
  this.nodes.forEach(function(n){
    if(n.holder<0)return;
    if(n.type==='reg'){if(n.regT>0)emit(n.outs[n.holder],n.holder,n.regT);return;}
    if(n.type==='mux'){if(n.muxT>0)emit(n.outs[n.holder],n.holder,n.muxT);return;}
    if(n.type==='clk'){
      var on=(n.clkPhase%self.clkPeriod)<self.clkOn;
      if(on!==n.clkOn){n.clkOn=on;if(on)G.AU.tick();}
      if(on)emit(n.outs[n.holder],n.holder,.09);
      return;}
    if(n.type==='cnt'){
      for(var s=0;s<2;s++){
        var R=n.roles[s];
        var pw=R.pwr!==undefined&&live(self.wires[R.pwr],s);
        var ck=R.clk!==undefined&&live(self.wires[R.clk],s);
        if(!pw){n.cnt[s]=0;n.clkPrev[s]=false;continue;}
        if(ck&&!n.clkPrev[s]){
          n.cnt[s]=n.cnt[s]>=self.cntMax?0:n.cnt[s]+1;
          n.pulse=Math.max(n.pulse,.7);G.AU.tick();}
        n.clkPrev[s]=ck;
        if(n.holder!==s)continue;
        for(var k=0;k<R.out.length&&k<3;k++){
          if((n.cnt[s]>>k)&1){
            var w=self.wires[R.out[k]];
            if(w.jamT>0)continue;
            w.auto=s;w.autoT=Math.max(w.autoT,.09);}}}}});
  this.scores=[0,0];
  this.nodes.forEach(function(n){if(n.holder===0)self.scores[0]++;else if(n.holder===1)self.scores[1]++;});
},

prolong:function(r){
  var s=-1;
  if(this.robots[0]===r||this.helper===r)s=0;else if(this.robots[1]===r)s=1;
  if(s<0)return;
  this.bonus[s]=2;
  var self=this;
  this.wires.forEach(function(w){if(self.eff(w)===s){if(w.mT>0)w.mT+=2;if(w.autoT>0)w.autoT+=2;}});
  this.nodes.forEach(function(n){if(n.holder===s){if(n.regT>0)n.regT+=2;if(n.muxT>0)n.muxT+=2;}});
  this.compute(0);
  G.toast('ПРОЛОНГАЦИЯ: +2 с ко всем активациям');},

canBase:function(wi,s){var w=this.wires[wi];if(this.charges[s]<=0)return false;
  var near=s===0?w.a:w.b;
  if(s===0&&near==='L')return true;if(s===1&&near==='R')return true;
  if(near==='L'||near==='R')return false;
  return this.nodes[near].holder===s;},
activate:function(wi,s){
  if(this.result!==null)return false;
  if(!this.canBase(wi,s))return false;
  var w=this.wires[wi],eo=this.eff(w);
  if(eo===1-s){
    this.charges[s]--;w.mOwner=-1;w.mT=0;w.auto=-1;w.autoT=0;w.jamT=this.dur;w.flash=1;
    G.AU.tone(300,.08,'square',.09);this.compute(0);this.renderPips();return true;}
  if(eo===s&&w.mT>this.dur-.45)return false;
  this.charges[s]--;w.mOwner=s;w.mT=this.dur+this.bonus[s];w.jamT=0;w.flash=1;
  G.AU.zap();this.compute(0);this.renderPips();return true;},

aiThink:function(){
  var s=1;if(this.charges[s]<=0)return;
  var best=-1,bestV=0,self=this;
  var val={reg:4.2,mux:3.6,tmr:3.2,dly:2.4,or:2.4,and:2.0,not:.4,clk:3.4,cnt:3.8};
  this.wires.forEach(function(w,i){
    if(!self.canBase(i,s))return;
    var farId=w.a;if(farId==='L'||farId==='R')return;
    var n=self.nodes[farId],v;
    if(n.holder===-1)v=val[n.type]||2;
    else if(n.holder===0)v=(val[n.type]||2)+1.4;
    else v=.15;
    if(self.eff(w)===0)v+=1.6;
    if(n.type==='and'){
      var tot=n.inCount[1],act=0;
      for(var k=0;k<n.ins[1].length;k++){if(self.eff(self.wires[n.ins[1][k]])===s)act++;}
      if(act<tot-1)v*=.3;}
    if(n.type==='cnt'&&n.roles&&n.roles[1].clk===i)v+=1.2;
    v+=rand(0,.9)+(self.cols-1-n.col)*.12;
    if(v>bestV){bestV=v;best=i;}});
  if(best>=0)this.activate(best,s);},

update:function(dt){
  var wrap=$('bCanvasWrap');if(!wrap)return;
  if(this.W<=0||wrap.clientWidth!==this.cw||wrap.clientHeight!==this.ch)this.layout();
  if(!this.nodes.length)return;
  if(this.result!==null){this.endT-=dt;this.draw();if(this.endT<=0)this.finish();return;}
  this.time-=dt;
  this.wires.forEach(function(w){w.flash=Math.max(0,w.flash-dt*3);});
  this.nodes.forEach(function(n){n.pulse=Math.max(0,n.pulse-dt*2.5);});
  this.compute(dt);
  this.aiT-=dt;
  if(this.aiT<=0){this.aiThink();var d=G.DIFFS[G.settings.diff];
    this.aiT=rand(d===G.DIFFS.hard?.9:(d===G.DIFFS.easy?1.9:1.3),d===G.DIFFS.hard?1.6:(d===G.DIFFS.easy?2.8:2.2));}
  $('bYouScore').textContent=this.scores[0];$('bFoeScore').textContent=this.scores[1];
  var tEl=$('bTimer');tEl.textContent=Math.max(0,Math.ceil(this.time));tEl.classList.toggle('hot',this.time<6);
  if(this.time<6&&Math.ceil(this.time)!==this.lastTick){this.lastTick=Math.ceil(this.time);G.AU.tone(880,.05,'square',.06);}
  this.updateSpecTiles();
  var noActive=true,i;
  for(i=0;i<this.wires.length;i++){if(this.wires[i].mT>0||this.wires[i].autoT>0){noActive=false;break;}}
  var live=this.nodes.some(function(n){return n.holder>=0&&(n.type==='clk'||n.type==='cnt'||n.regT>0||n.muxT>0);});
  var dom=this.scores[0]===this.nodes.length||this.scores[1]===this.nodes.length;
  if(this.time<=0)this.resolve(false);
  else if(dom)this.resolve(false);
  else if(this.charges[0]<=0&&this.charges[1]<=0&&noActive&&!live)this.resolve(false);
  this.draw();},

resolve:function(forfeit){
  if(this.result!==null)return;
  var winner;
  if(forfeit)winner=1;
  else if(this.scores[0]===this.scores[1])winner=-1;
  else winner=this.scores[0]>this.scores[1]?0:1;
  this.result=winner;this.endT=1.8;
  var b=$('bBanner');b.hidden=false;b.className=winner===0?'win':(winner===-1?'draw':'lose');
  b.querySelector('.bt1').textContent=winner===0?'ВЗЛОМ УСПЕШЕН':(winner===-1?'НИЧЬЯ':'СИСТЕМА ВЗЛОМАНА');
  b.querySelector('.bt2').textContent=this.scores[0]+' : '+this.scores[1]+(winner===-1?' · равный счёт — корпуса целы':'');
  b.querySelector('.bt3').textContent=winner===0?'ВСКРЫВАЕМ КОРПУС · ОКНО ТРОФЕЕВ…':(winner===-1?'ВОЗВРАТ В ГОРОД…':'ОЖОГ СХЕМЫ СОЗНАНИЯ…');
  if(winner===0)G.AU.win();else if(winner===-1)G.AU.tone(440,.2,'triangle',.08);else G.AU.lose();},

finish:function(){
  this.active=false;
  var you=this.robots[0],foe=this.robots[1],res=this.result,scores=this.scores.slice(),total=this.nodes.length;
  this.result=null;
  if(res===-1){G.onBoardingDraw(you,foe,scores);return;}
  if(res===0){G.onBoardingWin(you,foe,scores[0],total);return;}
  G.onBoardingLoss(you,foe,this.helper);},

renderPips:function(){
  function mk(el,n,max){el.innerHTML='';for(var i=0;i<max;i++){var b=document.createElement('b');if(i<n)b.className='on';el.appendChild(b);}}
  mk($('bYouPips'),this.charges[0],this.maxCharges[0]);
  mk($('bFoePips'),this.charges[1],this.maxCharges[1]);},
renderSpecs:function(){
  var bar=$('bSpecs');bar.innerHTML='';
  var you=this.robots[0];
  if(!you||!you.isPlayer)return;
  var any=false;
  you.specs.forEach(function(key,i){
    var def=G.SPECS[key];if(!def.board)return;
    any=true;
    var d=document.createElement('div');d.className='spc';d.dataset.key=key;
    d.title=def.ru+' — '+def.desc+' · '+def.energy+'⚡ ['+(i+1)+']';
    d.innerHTML='<div class="ic" style="color:'+def.color+'">'+def.icon+'</div><div class="num">'+(i+1)+'</div><div class="cov" style="height:0%"></div>';
    d.addEventListener('click',function(){G.useSpec(you,key);});
    bar.appendChild(d);});
  if(G.hasSpec(you,'express')){
    var w=document.createElement('div');w.className='spc world';
    w.title='АБОРДАЖ-ЭКСПРЕСС ускоряет таран в городе, во взломе не действует';
    w.innerHTML='<div class="ic" style="color:'+G.C.amber+'">X</div><div class="num">мир</div>';
    bar.appendChild(w);}
  if(!any){
    var h=document.createElement('div');h.className='hint';
    h.textContent=G.hasSpec(you,'express')?'ЭКСПРЕСС — ДЛЯ ТАРАНА В ГОРОДЕ':'НЕТ СПЕЦСИСТЕМ ДЛЯ ВЗЛОМА';
    bar.appendChild(h);}},
updateSpecTiles:function(){
  var you=this.robots[0];if(!you)return;
  var items=$('bSpecs').querySelectorAll('.spc');
  items.forEach(function(el){
    var key=el.dataset.key;if(!key)return;
    var cd=you.specCd[key]||0,def=G.SPECS[key];
    var frac=def.cd>0?clamp(cd/def.cd,0,1):0;
    var cov=el.querySelector('.cov');if(cov)cov.style.height=(frac*100)+'%';
    el.classList.toggle('locked',you.specLock>0);
    el.classList.toggle('off',you.specLock<=0&&cd>0);});},

wireXY:function(w){return[this.endPos(w.a),this.endPos(w.b)];},
hitWire:function(x,y){var best=-1,bd=G.coarse?28:20;
  for(var i=0;i<this.wires.length;i++){var p=this.wireXY(this.wires[i]),a=p[0],b=p[1];
    var dx=b.x-a.x,dy=b.y-a.y,L2=dx*dx+dy*dy||1,t=clamp(((x-a.x)*dx+(y-a.y)*dy)/L2,0,1);
    var d=Math.hypot(x-(a.x+dx*t),y-(a.y+dy*t));if(d<bd){bd=d;best=i;}}return best;},

draw:function(){
  var g=this.ctx,W=this.W,H=this.H;if(!g||W<=0)return;
  var C=G.C,self=this,open=this.result===null;
  g.clearRect(0,0,W,H);
  g.strokeStyle='rgba(0,240,255,.05)';g.lineWidth=1;
  var x,y;
  for(x=0;x<W;x+=32){g.beginPath();g.moveTo(x,0);g.lineTo(x,H);g.stroke();}
  for(y=0;y<H;y+=32){g.beginPath();g.moveTo(0,y);g.lineTo(W,y);g.stroke();}
  var t=performance.now()/1000;
  this.wires.forEach(function(w,i){
    var p=self.wireXY(w),a=p[0],b=p[1],eo=self.eff(w),can=self.canBase(i,0);
    g.setLineDash([]);g.shadowBlur=0;g.strokeStyle='#252c55';g.lineWidth=5;
    g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);g.stroke();
    if(can&&open){g.strokeStyle='rgba(0,240,255,'+(.12+.08*Math.sin(t*4+i))+')';g.lineWidth=16;
      g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);g.stroke();}
    if(eo!==-1){
      var col=eo===0?C.cyan:C.magenta;
      var life=w.mT>0?w.mT:w.autoT,full=w.mT>0?(self.dur+self.bonus[eo]):(self.regOut+self.bonus[eo]);
      var fade=(w.mT>0&&w.mT<1.1)?(Math.sin(t*14)>0?1:.35):1;
      g.shadowColor=col;g.shadowBlur=20;g.strokeStyle=col;g.globalAlpha=fade;g.lineWidth=7;
      g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);g.stroke();
      g.shadowBlur=0;g.strokeStyle='#fff';g.lineWidth=3.5;g.setLineDash([11,17]);g.lineDashOffset=(eo===0?-1:1)*t*110;
      g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);g.stroke();g.setLineDash([]);g.globalAlpha=1;
      if(w.mT>0){
        var mx=(a.x+b.x)/2,my=(a.y+b.y)/2;
        g.fillStyle='rgba(5,8,20,.92)';g.beginPath();g.arc(mx,my,13,0,7);g.fill();
        g.strokeStyle=col;g.lineWidth=4;g.beginPath();g.arc(mx,my,10,-Math.PI/2,-Math.PI/2+Math.PI*2*clamp(life/full,0,1));g.stroke();}}
    if(w.jamT>0){var jx=(a.x+b.x)/2,jy=(a.y+b.y)/2;g.strokeStyle=C.red;g.lineWidth=2;
      g.beginPath();g.arc(jx,jy,16,0,7);g.stroke();}
    if(w.flash>0){g.globalAlpha=w.flash;g.strokeStyle='#fff';g.lineWidth=11;
      g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);g.stroke();g.globalAlpha=1;}
    if(i===self.hover&&open){var ok=self.canBase(i,0);
      g.strokeStyle=ok?'rgba(255,255,255,.85)':'rgba(255,70,85,.5)';g.lineWidth=3;g.setLineDash([8,8]);
      g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);g.stroke();g.setLineDash([]);}});

  this.nodes.forEach(function(n){
    var col=n.holder===0?C.cyan:(n.holder===1?C.magenta:'#3a4380');
    var fill=n.holder===0?'rgba(0,60,70,.95)':(n.holder===1?'rgba(70,8,60,.95)':'rgba(16,20,44,.95)');
    var r=self.nodeR*(1+n.pulse*.2),k=r*.4;
    g.shadowColor=col;g.shadowBlur=n.holder>=0?22:6;
    g.fillStyle=fill;g.strokeStyle=col;g.lineWidth=3;
    g.beginPath();
    g.moveTo(n.x-r+k,n.y-r);g.lineTo(n.x+r,n.y-r);g.lineTo(n.x+r,n.y+r-k);g.lineTo(n.x+r-k,n.y+r);g.lineTo(n.x-r,n.y+r);g.lineTo(n.x-r,n.y-r+k);g.closePath();
    g.fill();g.stroke();g.shadowBlur=0;
    if(n.holder>=0){g.fillStyle=col;g.globalAlpha=.22;g.fillRect(n.x-r+4,n.y-r+4,r*2-8,r*2-8);g.globalAlpha=1;}
    if(n.both){g.strokeStyle='#fff';g.lineWidth=2;g.beginPath();g.arc(n.x,n.y,r*.16,0,7);g.stroke();}
    if(n.type==='reg'){
      g.strokeStyle=col;g.lineWidth=2;g.strokeRect(n.x-r+6,n.y-r+6,r*2-12,r*2-12);
      if(n.regT>0){g.strokeStyle=col;g.lineWidth=4;
        g.beginPath();g.arc(n.x,n.y,r+8,-Math.PI/2,-Math.PI/2+Math.PI*2*(n.regT/self.regOut));g.stroke();}}
    if(n.type==='mux'&&n.muxT>0){g.strokeStyle=col;g.lineWidth=4;
      g.beginPath();g.arc(n.x,n.y,r+8,-Math.PI/2,-Math.PI/2+Math.PI*2*(n.muxT/self.muxOut));g.stroke();}
    if(n.type==='tmr'){var tt=Math.max(n.tmr[0],n.tmr[1]);
      if(tt>0&&n.holder<0){var tc=n.tmr[0]>=n.tmr[1]?C.cyan:C.magenta;
        g.strokeStyle=tc;g.lineWidth=4;g.beginPath();g.arc(n.x,n.y,r+8,-Math.PI/2,-Math.PI/2+Math.PI*2*(tt/self.timerDur));g.stroke();}}
    if(n.type==='dly'){var ch=Math.max(n.dly[0],n.dly[1]);
      if(ch>0&&n.holder<0){g.strokeStyle=n.dly[0]>=n.dly[1]?C.cyan:C.magenta;g.lineWidth=4;
        g.beginPath();g.arc(n.x,n.y,r+8,-Math.PI/2,-Math.PI/2+Math.PI*2*(ch/self.dlyDur));g.stroke();}}
    if(n.type==='clk'&&n.holder>=0){
      var ph=(n.clkPhase%self.clkPeriod)/self.clkPeriod;
      g.strokeStyle=n.clkOn?col:'#3a4380';g.lineWidth=n.clkOn?5:2;
      g.beginPath();g.arc(n.x,n.y,r+8,-Math.PI/2,-Math.PI/2+Math.PI*2*ph);g.stroke();
      if(n.clkOn){g.globalAlpha=.35;g.fillStyle=col;g.beginPath();g.arc(n.x,n.y,r*.9,0,7);g.fill();g.globalAlpha=1;}}
    if(n.type==='not'){g.fillStyle=fill;g.strokeStyle=col;g.lineWidth=3;g.beginPath();g.arc(n.x+r+6,n.y,6,0,7);g.fill();g.stroke();}
    var def=TYPES[n.type]||TYPES.or;
    var sym=def.sym,lbl=def.label;
    if(n.type==='cnt')sym=String(n.cnt[n.holder>=0?n.holder:0]);
    if(n.type==='and')lbl='И · ВСЕ '+n.inCount[n.holder>=0?n.holder:0];
    if(n.type==='or')lbl='ИЛИ · '+n.inCount[n.holder>=0?n.holder:0]+' ВХ';
    g.fillStyle=n.holder>=0?'#fff':'#8b93c8';g.textAlign='center';g.textBaseline='middle';
    g.font='bold '+Math.round(r*(sym.length>2?.4:.66))+'px monospace';
    g.fillText(sym,n.x,n.y-r*.2);
    g.font=Math.round(r*.24)+'px monospace';g.fillStyle=n.holder>=0?col:'#5a628f';
    g.fillText(lbl,n.x,n.y+r*.34);
    if(n.type==='cnt'){
      var s2=n.holder>=0?n.holder:0,v=n.cnt[s2];
      for(var b=0;b<3;b++){
        var bx=n.x-r*.5+b*r*.5,by=n.y+r*.66,on=n.holder>=0&&((v>>b)&1);
        g.fillStyle=on?col:'#20264a';g.beginPath();g.arc(bx,by,r*.14,0,7);g.fill();
        g.fillStyle=on?'#04101a':'#4a5488';g.font='bold '+Math.round(r*.17)+'px monospace';
        g.fillText(String(1<<b),bx,by+1);}}
    if(n.pulse>0){g.globalAlpha=n.pulse;g.strokeStyle='#fff';g.lineWidth=3;
      g.beginPath();g.arc(n.x,n.y,r*(1.3+(1-n.pulse)*.6),0,7);g.stroke();g.globalAlpha=1;}});

  this.nodes.forEach(function(n){
    if(n.type!=='cnt')return;
    var s=n.holder>=0?n.holder:0,R=n.roles[s];
    function lab(wi,txt,colr){
      if(wi===undefined)return;
      var w=self.wires[wi],p=self.wireXY(w),a=p[0],b=p[1];
      var fr=(w.a===n.id)?.24:.76;
      var x=a.x+(b.x-a.x)*fr,y=a.y+(b.y-a.y)*fr;
      g.fillStyle='rgba(5,8,20,.94)';g.fillRect(x-8,y-8,16,16);
      g.strokeStyle=colr;g.lineWidth=1.5;g.strokeRect(x-8,y-8,16,16);
      g.fillStyle=colr;g.font='bold 10px monospace';g.textAlign='center';g.textBaseline='middle';
      g.fillText(txt,x,y+1);}
    lab(R.pwr,'П',C.green);lab(R.clk,'Т',C.amber);
    for(var k=0;k<R.out.length&&k<3;k++)lab(R.out[k],String(1<<k),C.cyan);});

  function term(pos,col,label,charges,side){
    var tw=self.termW,th=self.termH;
    g.shadowColor=col;g.shadowBlur=22;g.fillStyle='rgba(8,12,30,.95)';g.strokeStyle=col;g.lineWidth=3;
    g.fillRect(pos.x-tw/2,pos.y-th/2,tw,th);g.strokeRect(pos.x-tw/2,pos.y-th/2,tw,th);g.shadowBlur=0;
    g.fillStyle=col;g.textAlign='center';g.textBaseline='middle';
    g.font='bold '+Math.round(tw*.18)+'px monospace';g.fillText(label,pos.x,pos.y-th*.3);
    g.font=Math.round(tw*.3)+'px monospace';g.fillText(side===0?'>':'<',pos.x,pos.y-th*.06);
    g.font=Math.round(tw*.22)+'px monospace';g.fillText('E'+charges,pos.x,pos.y+th*.18);
    g.font=Math.round(tw*.17)+'px monospace';g.fillStyle='#8b93c8';g.fillText(side===0?'ВЫ':'ВРАГ',pos.x,pos.y+th*.36);}
  var youLbl=this.helper?'КОМАНДА':(this.robots[0]?this.robots[0].name:'ВЫ');
  term(this.L,C.cyan,youLbl.slice(0,6),this.charges[0],0);
  term(this.R,C.magenta,(this.robots[1]?this.robots[1].name:'ВРАГ').slice(0,6),this.charges[1],1);

  if(this.hover>=0&&open&&this.mouse.x>0){
    var can=this.canBase(this.hover,0),w=this.wires[this.hover],eo=this.eff(w);
    var txt;
    if(can)txt=(eo===1)?'ПЕРЕХВАТ: 1-й клик СБЬЁТ':(eo===0?'ОБНОВИТЬ ТОК':'ПОДАТЬ ТОК '+(this.dur+this.bonus[0])+'с');
    else txt=this.charges[0]<=0?'НЕТ ЗАРЯДОВ':'НУЖНА ВАША ЗОНА';
    g.font='13px monospace';var tw2=g.measureText(txt).width+20;
    var tx=clamp(this.mouse.x+18,4,W-tw2-4),ty=clamp(this.mouse.y-34,4,H-32);
    g.fillStyle='rgba(5,8,20,.95)';g.strokeStyle=can?C.cyan:C.red;g.lineWidth=2;
    g.fillRect(tx,ty,tw2,28);g.strokeRect(tx,ty,tw2,28);
    g.fillStyle=can?C.cyan:C.red;g.textAlign='left';g.textBaseline='middle';g.fillText(txt,tx+10,ty+15);}
}
};
return B;
})();