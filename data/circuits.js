/* Описания логических схем экрана абордажа и их тайминги. */
window.KJ = window.KJ || {};
KJ.Circuits = (function(){
  'use strict';

  var timings = {
    round:40,      /* длительность раунда взлома */
    wire:8,        /* обычная активация линии (было 10, −2) */
    reg:16,        /* выход регистра памяти (было 20, −4) */
    mux:10,        /* выход мультиплексора */
    tmr:5,         /* задержка таймера */
    dly:1.2,       /* задержка регистра задержки */
    clkPeriod:2,   /* период тактового генератора */
    clkOn:1,       /* длительность импульса генератора */
    cntMax:4       /* счётчик считает 0..4 */
  };

  var types = {
    or:{sym:'1', name:'ИЛИ', label:'ИЛИ', color:'#00f0ff',
      rule:'Не менее двух входов. Достаточно любого одного активного входа.'},
    and:{sym:'&', name:'И', label:'И', color:'#ffb300',
      rule:'Не менее двух входов. Активируется только когда активны ВСЕ входы.'},
    not:{sym:'!', name:'НЕ', label:'НЕ', color:'#ff2bd6',
      rule:'Инвертор: берётся чужим током и гаснет, если подать свой.'},
    reg:{sym:'REG', name:'РЕГИСТР ПАМЯТИ', label:'ПАМЯТЬ 16с', color:'#00f0ff',
      rule:'После захвата сам питает свою выходную линию 16 секунд.'},
    dly:{sym:'DLY', name:'РЕГИСТР ЗАДЕРЖКИ', label:'ЗАДЕРЖКА 1.2с', color:'#39ff6b',
      rule:'Включается через 1.2 с непрерывного питания.'},
    tmr:{sym:'TMR', name:'ТАЙМЕР', label:'ТАЙМЕР 5с', color:'#39ff6b',
      rule:'Получив ток, отсчитывает 5 с и только затем выдаёт активацию.'},
    mux:{sym:'MUX', name:'МУЛЬТИПЛЕКСОР', label:'РАЗВЕТВ. 10с', color:'#9d4dff',
      rule:'Разветвитель: бесплатно питает все свои выходы 10 секунд.'},
    clk:{sym:'CLK', name:'ТАКТОВЫЙ ГЕНЕРАТОР', label:'ГЕНЕРАТОР 1с', color:'#ffb300',
      rule:'После захвата выдаёт импульс на выход: 1 с активно, 1 с пауза, и так по кругу.'},
    cnt:{sym:'CNT', name:'СЧЁТЧИК 0–4', label:'СЧЁТ 0–4', color:'#9d4dff',
      rule:'Вход П — питание, вход Т — такт. По фронту такта считает 0…4 и сбрасывается. Выходы 1·2·4 несут разряды текущего числа.'}
  };

  var order = ['or','and','not','reg','dly','tmr','mux','clk','cnt'];

  function legendHTML(){
    return '<b>&amp;</b> все входы · <b>1</b> любой из ≥2 · <b>!</b> чужой ток · <b>REG</b> '+timings.reg+'с · <b>MUX</b> '+timings.mux+'с · <b>TMR</b> '+timings.tmr+'с · <b>DLY</b> '+timings.dly+'с<br>'+
      '<i>CLK</i> импульс '+timings.clkOn+'с/'+timings.clkOn+'с · <i>CNT</i> счёт 0–'+timings.cntMax+', входы <b>П</b> питание и <b>Т</b> такт, выходы <b>1·2·4</b>';
  }

  function helpRows(){
    var h='';
    order.forEach(function(k){
      var t=types[k];
      h+='<tr><td style="color:'+t.color+'">'+t.sym+' '+t.name+'</td><td>'+t.rule+'</td></tr>';
    });
    return h;
  }

  return {timings:timings, types:types, order:order, legendHTML:legendHTML, helpRows:helpRows};
})();