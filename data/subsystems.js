/* Описания подсистем робота: слоты, семейства, оружие и спецсистемы. */
window.KJ = window.KJ || {};
KJ.Subsystems = (function(){
  'use strict';
  var order = ['chassis','power','weapon','logic','armor'];

  var defs = {
    chassis:{slot:'ШАССИ', fam:'ГРАВИАКС', role:'скорость хода',
      desc:'Магнитогравитационный тракт. Каждый уровень добавляет скорость и устойчивость на подъёмах.',
      icon:'<svg viewBox="0 0 24 24"><rect x="3" y="9" width="18" height="7" rx="3.5"/><circle cx="8" cy="12.5" r="1.4"/><circle cx="16" cy="12.5" r="1.4"/><path d="M7 9V6h10v3"/></svg>'},
    power:{slot:'ПИТАНИЕ', fam:'ВОЛЬТАР', role:'запас энергии',
      desc:'Ионная батарея. Питает ход, выстрелы и спецсистемы; восстанавливается на клетках зарядки.',
      icon:'<svg viewBox="0 0 24 24"><rect x="5" y="7" width="14" height="12" rx="2"/><path d="M9 7V4h6v3M12 10l-2 3h4l-2 3"/></svg>'},
    weapon:{slot:'ОРУЖИЕ', fam:'АРБАЛЕТ', role:'ствол и урон',
      desc:'Боевой модуль. Тип ствола определяет темп, дальность и характер поражения.',
      icon:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="7"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/><circle cx="12" cy="12" r="1.5"/></svg>'},
    logic:{slot:'ЛОГИКА', fam:'КОГНИТОР', role:'заряды взлома',
      desc:'Дешифратор абордажа. Уровень задаёт число активаций линий на схеме взлома.',
      icon:'<svg viewBox="0 0 24 24"><rect x="7" y="7" width="10" height="10" rx="1"/><path d="M10 7V3M14 7V3M10 21v-4M14 21v-4M7 10H3M7 14H3M21 10h-4M21 14h-4"/></svg>'},
    armor:{slot:'БРОНЯ', fam:'ЭГИДОКС', role:'прочность корпуса',
      desc:'Композитный карапас. Целостность корпуса в момент абордажа определяет качество трофеев.',
      icon:'<svg viewBox="0 0 24 24"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3z"/></svg>'}
  };

  var mind = {slot:'СОЗНАНИЕ', fam:'СХЕМА СОЗНАНИЯ', role:'личность робота',
    desc:'Незаменяемая схема. Сгорает при проигрыше в абордаже; при нуле робот гибнет. Медленно восстанавливается на зарядке.',
    icon:'<svg viewBox="0 0 24 24"><path d="M12 4a4 4 0 0 0-4 4v1a3 3 0 0 0 0 6v1a4 4 0 0 0 8 0v-1a3 3 0 0 0 0-6V8a4 4 0 0 0-4-4z"/><path d="M12 8v8"/></svg>'};

  /* Лазер ослаблен вдвое относительно прежней калибровки. */
  var weapons = {
    laser:{ru:'ЛАЗЕР ЛЧ-7', code:'ЛЧ-7', cd:.45, cost:4, range:7.5,
      dmg:function(l){return (8+3*l)*0.5;}, speed:0, color:'#00f0ff', glyph:'L',
      desc:'Мгновенный луч, высокий темп, ослаблен на 50%.'},
    plasma:{ru:'ПЛАЗМА ПЗ-3', code:'ПЗ-3', cd:.9, cost:7, range:8.5,
      dmg:function(l){return 13+5*l;}, speed:9, splash:1.35, color:'#9d4dff', glyph:'P',
      desc:'Сгусток плазмы со взрывом по площади.'},
    rocket:{ru:'РАКЕТЫ РК-9', code:'РК-9', cd:1.6, cost:10, range:10,
      dmg:function(l){return 20+7*l;}, speed:6.5, splash:1.15, homing:true, color:'#ffb300', glyph:'R',
      desc:'Самонаводящиеся ракеты, тяжёлый урон.'},
    scatter:{ru:'ДРОБЬ ДР-2', code:'ДР-2', cd:1.1, cost:6, range:4.6,
      dmg:function(l){return 4+2*l;}, speed:11, pellets:5, color:'#ff4655', glyph:'D',
      desc:'Веер из пяти дробин, только вплотную.'}
  };

  /* Спецсистемы: энергия — значимая цена, lock — глобальная блокировка всех спецсистем. */
  var specs = {
    express:{ru:'АБОРДАЖ-ЭКСПРЕСС', icon:'X', color:'#ffb300', cd:15, dur:20, energy:30, lock:15, board:false,
      desc:'Таран за 1 с вместо 3 с на 20 с. После запуска ВСЕ спецсистемы блокируются на 15 с.'},
    extend:{ru:'ПРОЛОНГАЦИЯ', icon:'P', color:'#00f0ff', cd:18, dur:15, energy:26, board:true,
      desc:'+2 с ко всем вашим активациям на схеме взлома. Единственная система, работающая в абордаже.'},
    storage:{ru:'ХРАНИЛИЩЕ СХЕМЫ', icon:'M', color:'#9d4dff', cd:1, dur:0, energy:8, board:false,
      desc:'Держит одну трофейную схему и меняет её местами с установленной.'},
    fly:{ru:'ПОЛЁТ', icon:'F', color:'#00f0ff', cd:15, dur:6, energy:28, board:false,
      desc:'6 с парит над платформами, обрывами и укрытиями.'},
    fast:{ru:'ПЕРЕЗАРЯДКА', icon:'Z', color:'#39ff6b', cd:14, dur:0, energy:6, gain:48, board:false,
      desc:'Разгон батареи: +48⚡ за цену 6⚡. Чистый плюс 42⚡.'},
    regen:{ru:'РЕГЕНЕРАЦИЯ', icon:'H', color:'#39ff6b', cd:15, dur:5, energy:24, board:false,
      desc:'Ремонт корпуса 5 с (около 30 единиц).'},
    eshield:{ru:'ЭНЕРГОЩИТ', icon:'S', color:'#3d7bff', cd:1, dur:0, energy:18, toggle:true, board:false,
      desc:'Вкл/выкл: попадания съедают энергию вместо корпуса, плюс постоянный расход 2⚡/с.'},
    cloak:{ru:'МАСКИРОВКА', icon:'K', color:'#9d4dff', cd:12, dur:4, energy:26, board:false,
      desc:'4 с невидимости: враги теряют вас из прицелов.'},
    emp:{ru:'ЭМИ-ИМПУЛЬС', icon:'E', color:'#ffb300', cd:15, dur:0, energy:32, board:false,
      desc:'Оглушает и обесточивает всех соседей в радиусе 3.6.'},
    boost:{ru:'УСКОРИТЕЛЬ', icon:'B', color:'#ff7a1a', cd:8, dur:3, energy:20, board:false,
      desc:'3 с скорость ×1.8.'},
    blink:{ru:'БЛИНК', icon:'T', color:'#ff2bd6', cd:10, dur:0, energy:22, board:false,
      desc:'Короткий телепорт на 3 единицы по курсу.'},
    siphon:{ru:'ВАМПИР', icon:'V', color:'#ff4655', cd:15, dur:5, energy:24, board:false,
      desc:'5 с лечит корпус на половину нанесённого урона.'}
  };

  var specOrder = ['express','extend','storage','fly','fast','regen','eshield','cloak','emp','boost','blink','siphon'];

  var classes = {
    U:{ru:'UTILITY',  w:['laser','scatter','laser'],       desc:'универсал'},
    C:{ru:'COMBAT',   w:['laser','plasma','rocket','scatter'], desc:'боевик, охотно идёт на абордаж'},
    R:{ru:'REPAIR',   w:['laser','laser','scatter'],       desc:'чинит соседей'},
    T:{ru:'TRANSPORT',w:['scatter','laser'],               desc:'быстрый, роняет энергию'},
    B:{ru:'BUILD',    w:['scatter','plasma'],              desc:'строит укрытия'},
    N:{ru:'NEURAL',   w:['rocket','plasma','laser'],       desc:'нейрокластер: полуторный корпус, абордаж вдвое быстрее'}
  };

  function mark(l){return ['I','II','III','IV','V'][Math.max(1,Math.min(5,Math.round(l)))-1];}
  function name(k,m){
    if(k==='weapon')return weapons[m.type||'laser'].code+' Mk.'+mark(m.lvl);
    return defs[k].fam+' Mk.'+mark(m.lvl);
  }
  function full(k,m){return defs[k].slot+' · '+name(k,m);}

  return {order:order, defs:defs, mind:mind, weapons:weapons, specs:specs, specOrder:specOrder,
    classes:classes, mark:mark, name:name, full:full};
})();