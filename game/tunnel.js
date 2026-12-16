/* Логика окна туннеля: карта 32 городов, узлы-хабы и переходы. */
window.KJ = window.KJ || {};
KJ.Tunnel = (function(){
'use strict';
var G=KJ.Game;
function $(id){return document.getElementById(id);}
function clamp(v,a,b){return v<a?a:(v>b?b:v);}

var M={
canvas:null,ctx:null,W:0,H:0,cw:0,ch:0,rects:[],junc:[],
hover:-1,hoverJ:-1,mouse:{x:-99,y:-99},activeTunnel:null,reach:[],

init:function(){
  var h='<div class="mappanel">';
  h+='<div class="mhead"><div class="mt">КАРТА СЕТИ · 32 ГОРОДА<small id="mapSub">ТУННЕЛИ ВАШЕГО ГОРОДА</small></div>';
  h+='<button class="btn ghost" id="btnMapClose" style="font-size:7px;padding:10px 14px">ОСТАТЬСЯ (ESC)</button></div>';
  h+='<div id="mapCanvasWrap"><canvas id="mapCanvas"></canvas></div>';
  h+='<div class="mfoot"><div id="tunnelList"></div>';
  h+='<div class="mlegend"><i style="background:var(--amber)"></i>ВЫ ЗДЕСЬ<br><i style="background:var(--green)"></i>ДОСТУПЕН ПЕРЕХОД<br>'+
     '<i style="background:var(--cyan)"></i>ВАШ ТУННЕЛЬ<br><i style="background:var(--violet)"></i>УЗЕЛ ТУННЕЛЯ</div></div></div>';
  $('scrMap').innerHTML=h;
  this.canvas=$('mapCanvas');this.ctx=this.canvas.getContext('2d');
  var self=this;
  $('btnMapClose').addEventListener('click',function(){self.close();});
  this.canvas.addEventListener('pointermove',function(e){
    var r=self.canvas.getBoundingClientRect();
    self.mouse.x=(e.clientX-r.left)/G.UI_SCALE;self.mouse.y=(e.clientY-r.top)/G.UI_SCALE;
    self.hoverJ=self.hitJ(self.mouse.x,self.mouse.y);
    self.hover=self.hoverJ>=0?-1:self.hit(self.mouse.x,self.mouse.y);
    self.canvas.style.cursor=(self.hoverJ>=0||(self.hover>=0&&self.reach.indexOf(self.hover)>=0))?'pointer':'default';
    if(G.S.state==='map')self.draw();});
  this.canvas.addEventListener('pointerdown',function(e){
    if(G.S.state!=='map')return;
    var r=self.canvas.getBoundingClientRect();
    var mx=(e.clientX-r.left)/G.UI_SCALE,my=(e.clientY-r.top)/G.UI_SCALE;
    var ji=self.hitJ(mx,my);
    if(ji>=0){self.activeTunnel=self.junc[ji].t;self.renderList();self.draw();G.AU.tone(760,.06,'square',.07);return;}
    var i=self.hit(mx,my);
    if(i>=0&&self.reach.indexOf(i)>=0)G.travelTo(i);
    else if(i>=0&&i!==G.S.city)G.toast('НЕТ ТУННЕЛЯ В ЭТОТ ГОРОД');});
  if(window.ResizeObserver)new ResizeObserver(function(){if(G.S.state==='map')self.layout();}).observe($('mapCanvasWrap'));
},

open:function(tunnel){
  this.activeTunnel=tunnel;this.reach=G.reachableFrom(G.S.city);
  var ts=G.tunnelsOfCity(G.S.city);
  $('mapSub').textContent='ГОРОД '+G.CITY_NAMES[G.S.city]+' · ТУННЕЛЕЙ: '+ts.length;
  this.renderList();
  G.setState('map');
  var self=this;requestAnimationFrame(function(){self.layout();self.draw();});
  G.AU.tone(660,.08,'square',.08);},
close:function(){
  G.setState('play');G.S.mapCooldown=1.5;
  var tp=G.viewPlayer();if(tp)G.S.lastAutoTunnel=tp.onTunnel;},

renderList:function(){
  var el=$('tunnelList');if(!el)return;
  el.innerHTML='';
  var self=this,ts=G.tunnelsOfCity(G.S.city);
  ts.forEach(function(tn){
    var row=document.createElement('div');
    row.className='trow'+(self.activeTunnel&&self.activeTunnel.id===tn.id?' act':'');
    var lab=document.createElement('div');lab.className='tlab';
    lab.textContent=tn.label+' · '+tn.members.length+' ГОРОДА';
    row.appendChild(lab);
    var chips=document.createElement('div');chips.className='tchips';
    tn.members.forEach(function(m){
      var b=document.createElement('button');
      b.className='tchip'+(m===G.S.city?' cur':'');
      b.textContent=G.CITY_NAMES[m];
      if(m===G.S.city)b.disabled=true;
      else b.addEventListener('click',function(){G.travelTo(m);});
      chips.appendChild(b);});
    row.appendChild(chips);
    row.addEventListener('pointerenter',function(){self.activeTunnel=tn;self.draw();});
    el.appendChild(row);});},

layout:function(){
  var wrap=$('mapCanvasWrap');if(!wrap)return;
  var w=wrap.clientWidth,h=wrap.clientHeight;if(w<=0||h<=0)return;
  this.cw=w;this.ch=h;
  var dpr=Math.min(window.devicePixelRatio||1,2)*G.UI_SCALE;
  this.canvas.width=w*dpr;this.canvas.height=h*dpr;this.ctx.setTransform(dpr,0,0,dpr,0,0);
  this.W=w;this.H=h;
  var pw=clamp((w-140)/4-26,84,164),ph=24;
  this.rects=[];
  var i,t,s;
  for(i=0;i<32;i++){t=G.tierOf(i);s=i%4;
    this.rects.push({i:i,x:70+s*(w-140-pw)/3+((t%2)?9:-9),y:h-46-t*(h-96)/7,w:pw,h:ph});}
  this.junc=[];
  var self=this;
  for(i=0;i<G.TUNNELS.length;i++){
    var tn=G.TUNNELS[i],sx=0,sy=0;
    tn.members.forEach(function(m){var r=self.rects[m];sx+=r.x+r.w/2;sy+=r.y+r.h/2;});
    var n=tn.members.length,off=((tn.id%5)-2)*7;
    this.junc.push({t:tn,x:sx/n+off,y:sy/n});}},

ladder:function(g,x0,y0,x1,y1,col,lw,anim,t){
  g.strokeStyle=col;g.lineWidth=lw;
  g.beginPath();g.moveTo(x0,y0);g.lineTo(x1,y1);g.stroke();
  var dx=x1-x0,dy=y1-y0,L=Math.hypot(dx,dy);
  if(L<16)return;
  var ux=dx/L,uy=dy/L,px=-uy,py=ux,step=11,off=anim?(t*16)%step:0;
  g.lineWidth=Math.max(1,lw*.6);
  for(var d=off;d<L;d+=step){
    var cx=x0+ux*d,cy=y0+uy*d;
    g.beginPath();g.moveTo(cx-px*4,cy-py*4);g.lineTo(cx+px*4,cy+py*4);g.stroke();}},

draw:function(){
  var wrap=$('mapCanvasWrap');if(!wrap)return;
  if(this.W<=0||wrap.clientWidth!==this.cw||wrap.clientHeight!==this.ch)this.layout();
  var g=this.ctx,W=this.W,H=this.H;if(!g||W<=0||!this.rects.length)return;
  var C=G.C,self=this,t=performance.now()/1000;
  g.clearRect(0,0,W,H);
  g.font='7px "Press Start 2P",monospace';g.textAlign='left';g.textBaseline='middle';g.fillStyle='#5a628f';
  for(var tier=0;tier<8;tier++)
    g.fillText('ТЕХ '+G.TIER_TECH[tier][0]+'-'+G.TIER_TECH[tier][1],6,H-46-tier*(H-96)/7+12);
  this.junc.forEach(function(j,ji){
    var tn=j.t,mine=tn.members.indexOf(G.S.city)>=0;
    var active=(self.activeTunnel&&self.activeTunnel.id===tn.id)||self.hoverJ===ji;
    var col=active?C.cyan:(mine?'rgba(157,77,255,.85)':'rgba(157,77,255,.16)');
    tn.members.forEach(function(m){
      var r=self.rects[m];
      self.ladder(g,r.x+r.w/2,r.y+r.h/2,j.x,j.y,col,active?2.6:(mine?2:1.2),mine,t);});});
  this.junc.forEach(function(j,ji){
    var tn=j.t,mine=tn.members.indexOf(G.S.city)>=0;
    var active=(self.activeTunnel&&self.activeTunnel.id===tn.id)||self.hoverJ===ji;
    if(!mine&&!active)return;
    var rr=active?8:6;
    g.shadowColor=active?C.cyan:C.violet;g.shadowBlur=active?16:8;
    g.fillStyle='rgba(8,12,30,.95)';g.strokeStyle=active?C.cyan:C.violet;g.lineWidth=2;
    g.beginPath();g.moveTo(j.x,j.y-rr);g.lineTo(j.x+rr,j.y);g.lineTo(j.x,j.y+rr);g.lineTo(j.x-rr,j.y);g.closePath();
    g.fill();g.stroke();g.shadowBlur=0;
    g.fillStyle=active?C.cyan:C.violet;g.font='7px monospace';g.textAlign='center';g.textBaseline='middle';
    g.fillText(String(tn.members.length),j.x,j.y+.5);});
  this.rects.forEach(function(r){
    var i=r.i,isCur=i===G.S.city,can=self.reach.indexOf(i)>=0,vis=!!G.S.visited[i],boss=i===31&&!G.S.bossDefeated;
    var border=can?C.green:(vis?'#3a4380':'#252c55'),fill=can?'rgba(57,255,107,.12)':'rgba(14,18,38,.97)';
    if(isCur){border=C.amber;fill='rgba(255,179,0,.16)';}
    if(boss){border=C.red;fill='rgba(255,70,85,.14)';}
    var pulse=(can&&!isCur)?(.65+.35*Math.sin(t*4+i)):1,k=7;
    g.shadowColor=border;g.shadowBlur=(isCur||can||boss)?14:0;
    g.globalAlpha=pulse;g.fillStyle=fill;g.strokeStyle=border;g.lineWidth=isCur?2.6:2;
    g.beginPath();g.moveTo(r.x+k,r.y);g.lineTo(r.x+r.w,r.y);g.lineTo(r.x+r.w,r.y+r.h-k);g.lineTo(r.x+r.w-k,r.y+r.h);g.lineTo(r.x,r.y+r.h);g.lineTo(r.x,r.y+k);g.closePath();
    g.fill();g.stroke();g.shadowBlur=0;g.globalAlpha=1;
    if(self.hover===i){g.strokeStyle='#fff';g.lineWidth=1;g.strokeRect(r.x-3,r.y-3,r.w+6,r.h+6);}
    g.font='7px "Press Start 2P",monospace';g.textAlign='center';g.textBaseline='middle';
    g.fillStyle=isCur?C.amber:(can?C.green:(boss?C.red:(vis?'#c8d0f8':'#8b93c8')));
    g.fillText(G.CITY_NAMES[i],r.x+r.w/2,r.y+r.h/2);
    g.font='6px "Press Start 2P",monospace';
    if(isCur){g.fillStyle=C.amber;g.fillText('ВЫ',r.x+r.w/2,r.y-9);}
    else if(can){g.fillStyle=C.green;g.fillText('ПЕРЕХОД',r.x+r.w/2,r.y+r.h+8);}
    if(boss){g.fillStyle=C.red;g.fillText('ЦЕЛЬ',r.x+r.w/2,r.y-9);}});
  var tip=null;
  if(this.hoverJ>=0&&this.junc[this.hoverJ]){
    var jt=this.junc[this.hoverJ].t;
    tip=jt.label+' ('+jt.members.length+'): '+jt.members.map(function(m){return G.CITY_NAMES[m];}).join(', ');}
  else if(this.hover>=0){
    var tr=G.tierOf(this.hover);
    tip=G.CITY_NAMES[this.hover]+' · ТЕХ '+G.TIER_TECH[tr][0]+'-'+G.TIER_TECH[tr][1]+(this.reach.indexOf(this.hover)>=0?' · КЛИК = ПЕРЕХОД':'');}
  if(tip&&this.mouse.x>0){
    g.font='9px monospace';var tw=g.measureText(tip).width+16;
    var tx=clamp(this.mouse.x+14,4,W-tw-4),ty=clamp(this.mouse.y-28,4,H-26);
    g.fillStyle='rgba(5,8,20,.96)';g.strokeStyle=C.violet;g.lineWidth=1;
    g.fillRect(tx,ty,tw,22);g.strokeRect(tx,ty,tw,22);
    g.fillStyle='#c8d0f8';g.textAlign='left';g.textBaseline='middle';g.fillText(tip,tx+8,ty+11);}},

hit:function(x,y){
  for(var i=0;i<this.rects.length;i++){var r=this.rects[i];
    if(x>r.x-5&&x<r.x+r.w+5&&y>r.y-7&&y<r.y+r.h+7)return r.i;}
  return -1;},
hitJ:function(x,y){
  for(var i=0;i<this.junc.length;i++){var j=this.junc[i];
    if(j.t.members.indexOf(G.S.city)<0)continue;
    if(Math.hypot(x-j.x,y-j.y)<11)return i;}
  return -1;}
};
return M;
})();