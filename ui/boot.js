/* Стартовое окно: режим, имена, сложность, оружие, запуск. */
window.KJ = window.KJ || {};
KJ.Boot = (function(){
'use strict';
var G=KJ.Game;
function $(id){return document.getElementById(id);}
function choice(a){return a[Math.floor(Math.random()*a.length)];}
function randi(a,b){return Math.floor(a+Math.random()*(b-a+1));}

var Boot={
init:function(){
  var s=G.settings,SD=KJ.Subsystems;
  var h='<div class="card" id="bootCard">';
  h+='<div class="gtitle">КИБЕРЖИЗНЬ</div>';
  h+='<div class="gsub">32 ГОРОДА · АБОРДАЖ ТОЛЧКОМ · <b>СПЕЦСИСТЕМЫ ЖРУТ ЭНЕРГИЮ</b></div>';
  h+='<div class="flavor"><span class="n">КЛАСС N — НЕЙРО</span><span class="a">ЛАЗЕР −50%</span><span class="g">РЕМОНТ 40с</span>'+
     '<span class="v">ЭКСПРЕСС = БЛОКИРОВКА</span><span>CLK · CNT</span></div>';

  h+='<div class="sect-label">РЕЖИМ</div><div class="cards2" id="modeCards">';
  h+='<button class="pick'+(s.mode==='solo'?' sel':'')+'" data-mode="solo"><div class="pn">ОДИНОЧНЫЙ</div><div class="pd">WASD + мышь · спецсистемы 1–9</div></button>';
  h+='<button class="pick'+(s.mode==='coop'?' sel':'')+'" data-mode="coop"><div class="pn">КООПЕРАТИВ</div><div class="pd">2 игрока · обмен схемами (X)</div></button></div>';

  h+='<div class="sect-label">ИМЕНА РОБОТОВ</div><div class="namerow">';
  h+='<label class="namefield"><span>ИГРОК 1</span><input id="nameInput" maxlength="14" placeholder="КЛЕПТО" autocomplete="off" spellcheck="false"></label>';
  h+='<label class="namefield" id="name2Wrap"'+(s.mode==='coop'?'':' hidden')+'><span>ИГРОК 2</span><input id="nameInput2" maxlength="14" placeholder="АРГО-7" autocomplete="off" spellcheck="false"></label>';
  h+='<button class="btn ghost" id="btnRandName" style="font-size:8px">СЛУЧАЙНО</button></div>';

  h+='<div class="sect-label">СЛОЖНОСТЬ</div><div class="cards3" id="diffCards">';
  ['easy','normal','hard'].forEach(function(k){
    var d=G.DIFFS[k];
    var extra=k==='easy'?'меньше нейрокластеров':(k==='normal'?'N в верхних городах':'N охотятся всюду');
    h+='<button class="pick'+(s.diff===k?' sel':'')+'" data-diff="'+k+'"><div class="pn">'+d.ru+'</div><div class="pd">'+d.count+' роботов<br>'+extra+'</div></button>';});
  h+='</div>';

  h+='<div class="sect-label">СТАРТОВОЕ ОРУЖИЕ</div><div class="cards3" id="wpnCards">';
  ['laser','plasma','rocket'].forEach(function(k){
    var w=G.WEAPONS[k];
    h+='<button class="pick'+(s.wpn===k?' sel':'')+'" data-wpn="'+k+'"><div class="pn">'+w.ru+'</div><div class="pd">'+w.desc+'<br>расход <b>'+w.cost+'⚡</b></div></button>';});
  h+='</div>';

  h+='<div class="sect-label">СПЕЦСИСТЕМЫ · ЦЕНА В ЭНЕРГИИ</div>';
  h+='<div class="helpsec"><table class="costtable"><tr><th>модуль</th><th>цена</th><th>КД</th><th>эффект</th></tr>';
  SD.specOrder.slice(0,6).forEach(function(k){
    var sp=G.SPECS[k];
    h+='<tr><td style="color:'+sp.color+'">'+sp.icon+' '+sp.ru+'</td><td class="e">'+sp.energy+'⚡</td><td>'+sp.cd+'с</td><td>'+sp.desc+(sp.lock?' <span class="l">Блок '+sp.lock+'с</span>':'')+'</td></tr>';});
  h+='</table>Полный список — в справке и в настройках игры.</div>';

  h+='<div class="keysrow"><span><span class="k">1–9</span>спецсистемы</span><span><span class="k">ЛКМ</span>ехать/таран</span>'+
     '<span><span class="k">ПКМ</span>огонь</span><span><span class="k">ESC</span>настройки</span></div>';
  h+='<div class="btnrow"><button class="btn primary" id="btnStart">ЗАПУСК СИСТЕМЫ</button>'+
     '<button class="btn ghost" id="btnHelpBoot">СПРАВКА</button></div>';
  h+='<div class="zxstripes"></div></div>';
  $('scrBoot').innerHTML=h;

  $('nameInput').value=s.name;
  $('nameInput2').value=s.name2;

  var self=this;
  document.querySelectorAll('#modeCards .pick').forEach(function(b){
    b.addEventListener('click',function(){
      document.querySelectorAll('#modeCards .pick').forEach(function(x){x.classList.remove('sel');});
      b.classList.add('sel');G.settings.mode=b.dataset.mode;G.saveSettings();
      $('name2Wrap').hidden=G.settings.mode!=='coop';G.setLegend();G.AU.tone(720,.05,'square',.06);});});
  document.querySelectorAll('#diffCards .pick').forEach(function(b){
    b.addEventListener('click',function(){
      document.querySelectorAll('#diffCards .pick').forEach(function(x){x.classList.remove('sel');});
      b.classList.add('sel');G.settings.diff=b.dataset.diff;G.saveSettings();G.AU.tone(660,.05,'square',.06);
      if(KJ.Settings)KJ.Settings.sync();});});
  document.querySelectorAll('#wpnCards .pick').forEach(function(b){
    b.addEventListener('click',function(){
      document.querySelectorAll('#wpnCards .pick').forEach(function(x){x.classList.remove('sel');});
      b.classList.add('sel');G.settings.wpn=b.dataset.wpn;G.saveSettings();G.AU.tone(880,.05,'square',.06);});});
  $('nameInput').addEventListener('change',function(){
    G.settings.name=G.cleanName(this.value,'КЛЕПТО');this.value=G.settings.name;G.saveSettings();});
  $('nameInput2').addEventListener('change',function(){
    G.settings.name2=G.cleanName(this.value,'АРГО-7');this.value=G.settings.name2;G.saveSettings();});
  $('btnRandName').addEventListener('click',function(){
    G.settings.name=choice(G.PLAYER_NAMES);$('nameInput').value=G.settings.name;
    if(G.settings.mode==='coop'){G.settings.name2=choice(G.NAMES)+'-'+randi(2,98);$('nameInput2').value=G.settings.name2;}
    G.saveSettings();G.AU.init();G.AU.tone(980,.06,'square',.07);});
  $('btnStart').addEventListener('click',function(){self.commit();G.beginLoad();});
  $('btnHelpBoot').addEventListener('click',function(){G.openHelp();});
  $('scrBoot').addEventListener('wheel',function(e){
    var card=$('bootCard');
    if(!card||card.contains(e.target))return;
    card.scrollTop+=e.deltaY;},{passive:true});
},
commit:function(){
  var n1=$('nameInput'),n2=$('nameInput2');
  if(n1){G.settings.name=G.cleanName(n1.value,'КЛЕПТО');n1.value=G.settings.name;}
  if(n2){G.settings.name2=G.cleanName(n2.value,'АРГО-7');n2.value=G.settings.name2;}
  G.saveSettings();
},
resetLabel:function(){var b=$('btnStart');if(b)b.textContent='ЗАПУСК СИСТЕМЫ';},
sync:function(){
  var s=G.settings;
  document.querySelectorAll('#modeCards .pick').forEach(function(x){x.classList.toggle('sel',x.dataset.mode===s.mode);});
  document.querySelectorAll('#diffCards .pick').forEach(function(x){x.classList.toggle('sel',x.dataset.diff===s.diff);});
  document.querySelectorAll('#wpnCards .pick').forEach(function(x){x.classList.toggle('sel',x.dataset.wpn===s.wpn);});
  var w=$('name2Wrap');if(w)w.hidden=s.mode!=='coop';
  var n1=$('nameInput'),n2=$('nameInput2');
  if(n1)n1.value=s.name;if(n2)n2.value=s.name2;
}
};
return Boot;
})();