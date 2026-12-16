/* Окно настроек игры: сложность, звук, CRT, камера, перезапуск, справочник цен. */
window.KJ = window.KJ || {};
KJ.Settings = (function(){
'use strict';
var G=KJ.Game;
function $(id){return document.getElementById(id);}

var Settings={
init:function(){
  var h='<div class="card" style="max-width:760px">';
  h+='<div class="h2" style="color:var(--cyan);font-size:28px">НАСТРОЙКИ ИГРЫ</div>';
  h+='<div class="h2sub" id="setSub">город замер в ожидании…</div>';

  h+='<div class="sect-label">БАЛАНС</div>';
  h+='<div class="setrow"><div class="lbl">СЛОЖНОСТЬ</div><div class="opts" id="setDiff"></div><div class="val" id="setDiffVal"></div></div>';
  h+='<div class="setrow"><div class="lbl">РЕЖИМ<br><span style="color:#5a628f">меняется в меню</span></div><div class="opts" id="setMode"></div><div class="val" id="setModeVal"></div></div>';

  h+='<div class="sect-label">ЗВУК И КАРТИНКА</div>';
  h+='<div class="setrow"><div class="lbl">ЗВУК</div><div class="opts"><button id="setMute">ВЫКЛЮЧИТЬ ВСЁ</button></div><div class="val" id="setMuteVal"></div></div>';
  h+='<div class="setrow"><div class="lbl">ГРОМКОСТЬ</div><input type="range" id="setVol" min="0" max="100" step="1"><div class="val" id="setVolVal"></div></div>';
  h+='<div class="setrow"><div class="lbl">ЭФФЕКТ CRT</div><div class="opts"><button id="setCrt">ПЕРЕКЛЮЧИТЬ</button></div><div class="val" id="setCrtVal"></div></div>';
  h+='<div class="setrow"><div class="lbl">ЗУМ КАМЕРЫ</div><input type="range" id="setZoom" min="55" max="220" step="1"><div class="val" id="setZoomVal"></div></div>';

  h+='<div class="sect-label">ЦЕНА СПЕЦСИСТЕМ</div>';
  h+='<div class="helpsec"><table class="costtable" id="setCosts"></table>'+
     'После <span class="a">АБОРДАЖ-ЭКСПРЕССА</span> все спецсистемы робота блокируются на время кулдауна.</div>';

  h+='<div class="sect-label">ТЕКУЩИЙ ЗАБЕГ</div>';
  h+='<div class="statgrid" id="setStats"></div>';

  h+='<div class="btnrow">'+
     '<button class="btn primary" id="setResume">ПРОДОЛЖИТЬ</button>'+
     '<button class="btn" id="setTrade" hidden>ОБМЕН СХЕМАМИ</button>'+
     '<button class="btn" id="setHelp">СПРАВКА</button>'+
     '<button class="btn danger" id="setRestart">НАЧАТЬ ЗАНОВО</button>'+
     '<button class="btn ghost" id="setMenu">В МЕНЮ</button></div>';
  h+='</div>';
  $('scrSettings').innerHTML=h;

  var diffWrap=$('setDiff');
  ['easy','normal','hard'].forEach(function(k){
    var b=document.createElement('button');b.dataset.diff=k;b.textContent=G.DIFFS[k].ru;
    b.addEventListener('click',function(){
      G.settings.diff=k;G.saveSettings();G.AU.tone(660,.05,'square',.06);
      G.toast('СЛОЖНОСТЬ: '+G.DIFFS[k].ru);
      Settings.sync();if(KJ.Boot)KJ.Boot.sync();});
    diffWrap.appendChild(b);});

  var modeWrap=$('setMode');
  ['solo','coop'].forEach(function(k){
    var b=document.createElement('button');b.textContent=k==='solo'?'ОДИН':'КООП';
    b.disabled=true;b.dataset.mode=k;modeWrap.appendChild(b);});

  $('setMute').addEventListener('click',function(){G.AU.init();G.AU.setMute(!G.settings.mute);Settings.sync();});
  $('setVol').addEventListener('input',function(){
    G.settings.vol=clamp(parseInt(this.value,10)/100,0,1);G.saveSettings();
    G.AU.init();G.AU.applyVolume();Settings.sync();});
  $('setCrt').addEventListener('click',function(){
    G.settings.crt=!G.settings.crt;G.saveSettings();
    document.body.classList.toggle('no-crt',!G.settings.crt);
    G.AU.tone(520,.05,'square',.06);Settings.sync();});
  $('setZoom').addEventListener('input',function(){
    G.setZoom(parseInt(this.value,10)/100);Settings.sync();});
  $('setResume').addEventListener('click',function(){G.setState('play');});
  $('setRestart').addEventListener('click',function(){G.restart();});
  $('setMenu').addEventListener('click',function(){G.toMenu();});
  $('setHelp').addEventListener('click',function(){G.openHelp();});
  $('setTrade').addEventListener('click',function(){
    G.setState('play');
    var ev=new KeyboardEvent('keydown',{code:'KeyX'});window.dispatchEvent(ev);});

  var rows='<tr><th>модуль</th><th>цена</th><th>КД</th><th>блок</th></tr>';
  G.SPEC_ORDER.forEach(function(k){
    var s=G.SPECS[k];
    rows+='<tr><td style="color:'+s.color+'">'+s.icon+' '+s.ru+'</td><td class="e">'+s.energy+'⚡</td><td>'+s.cd+'с</td>'+
      '<td class="'+(s.lock?'l':'')+'">'+(s.lock?s.lock+'с ВСЕ':'—')+'</td></tr>';});
  $('setCosts').innerHTML=rows;
  this.sync();
},
sync:function(){
  var s=G.settings,el;
  el=$('setDiff');if(!el)return;
  el.querySelectorAll('button').forEach(function(b){b.classList.toggle('on',b.dataset.diff===s.diff);});
  $('setDiffVal').textContent=G.DIFFS[s.diff].count+' роб.';
  $('setMode').querySelectorAll('button').forEach(function(b){b.classList.toggle('on',b.dataset.mode===s.mode);});
  $('setModeVal').textContent=s.mode==='coop'?'2 ИГРОКА':'1 ИГРОК';
  $('setMute').textContent=s.mute?'ВКЛЮЧИТЬ ЗВУК':'ВЫКЛЮЧИТЬ ВСЁ';
  $('setMute').classList.toggle('on',!s.mute);
  $('setMuteVal').textContent=s.mute?'ВЫКЛ':'ВКЛ';
  var vol=$('setVol');vol.value=Math.round(s.vol*100);
  $('setVolVal').textContent=Math.round(s.vol*100)+'%';
  $('setCrt').classList.toggle('on',s.crt);
  $('setCrtVal').textContent=s.crt?'ВКЛ':'ВЫКЛ';
  var z=$('setZoom');z.value=Math.round(G.getZoom()*100);
  $('setZoomVal').textContent=G.getZoom().toFixed(2)+'×';
  $('setTrade').hidden=s.mode!=='coop';
  var st=$('setStats');
  var kills=0,caps=0;G.players.forEach(function(p){kills+=p.stats.kills;caps+=p.stats.captures;});
  st.innerHTML=
    '<div class="stat"><div class="sv">'+G.S.visitedCount+'/32</div><div class="sl">ГОРОДОВ</div></div>'+
    '<div class="stat"><div class="sv">'+Math.round(G.S.score)+'</div><div class="sl">СЧЁТ</div></div>'+
    '<div class="stat"><div class="sv">'+kills+'</div><div class="sl">УНИЧТОЖЕНО</div></div>'+
    '<div class="stat"><div class="sv">'+caps+'</div><div class="sl">ЗАХВАЧЕНО</div></div>';
  $('setSub').textContent='ГОРОД '+G.CITY_NAMES[G.S.city]+' · ремонт корпуса на зарядке ≈'+G.REPAIR_FULL+' с';
}
};
function clamp(v,a,b){return v<a?a:(v>b?b:v);}
return Settings;
})();