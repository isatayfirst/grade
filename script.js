// Интерфейс: есептеу ядросы grade-core.js файлында (forecast, finalScore, letterOf ...)
{
const $=id=>document.getElementById(id);
const out=$('out');
const fmt=v=>String(v).replace('.',',');
const NAMES={audi:'Аудиториялық',m1:'Модуль 1',m2:'Модуль 2',exam:'Емтихан',target:'Қалаған баға'};
const VARY={modulesAvg:'Модульдер (орташа)',m1:'Модуль 1',m2:'Модуль 2'};
const NEED={exam:'емтиханнан',modulesAvg:'модульдердің орташасы',m1:'модуль 1-ден',m2:'модуль 2-ден'};
const ERR={range:'0-ден 100-ге дейінгі сан жаз',required:{audi:'Аудиториялық баллды жаз',target:'Қалаған бағаны жаз — сонда не керек екенін есептейміз'}};
const empty=out.innerHTML;
const wide=matchMedia('(min-width:820px)');

function clearErrors(){for(const f of FIELDS){$(f).removeAttribute('aria-invalid');$(f+'-e').textContent=''}}
function show(html){
  out.innerHTML=html;out.classList.remove('blank');out.classList.remove('fresh');void out.offsetWidth;out.classList.add('fresh');
  if(!wide.matches)out.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth',block:'nearest'});
}
function reset(){out.innerHTML=empty;out.classList.add('blank')}

// Ауқым ережесі: мақсатқа жететін ең аз мәннен (дәл шекара) бастап 100-ге дейін,
// «жұмыр» қадаммен, 7 жолдан аспайды. Шекарадан төменгі жолдар көрсетілмейді.
function steps(lo){
  lo=Math.max(0,lo);
  const step=[1,2,5,10,20,25].find(st=>Math.ceil((100-lo)/st)<=6)||25;
  const xs=[lo];
  for(let x=(Math.floor(lo/step)+1)*step;x<=100;x+=step)xs.push(x);
  if(xs[xs.length-1]<100-1e-9)xs.push(100);
  return xs.map(round2);
}
const L=s=>letterOf(s).letter;
const vals=()=>{const v={};for(const f of FIELDS)v[f]=parse($(f).value);return v};
const WHO={exam:'Емтиханнан',modulesAvg:'Модульдерден орташа',m1:'Модуль 1-ден',m2:'Модуль 2-ден'};
const IF=(f,x)=>f==='modulesAvg'?`Модульдер орташа <b>${fmt(x)}</b> болса`:`${WHO[f]} <b>${fmt(x)}</b> алсаң`;
// Бір белгісіз баллдың мәні x болғанда қорытынды
function finalAt(v,field,x){
  const m1=field==='m1'||field==='modulesAvg'?x:v.m1, m2=field==='m2'||field==='modulesAvg'?x:v.m2, ex=field==='exam'?x:v.exam;
  return finalScore(v.audi,m1,m2,ex).score;
}
function render(r,t){
  const v=vals();
  if(r.kind==='final'){
    const avg=round2((v.m1+v.m2)/2);
    const say=r.reached===undefined?'':r.reached?`<span class="badge ok">Жеттің</span><p class="say">Қалаған ${fmt(t)} бағаға жеттің.</p>`:`<span class="badge bad">Жетпеді</span><p class="say">${fmt(t)} бағаға ${fmt(round2(t-r.score))} балл жетпейді.</p>`;
    return `<p class="k">Қорытынды баға</p><p class="big">${fmt(r.score)} <small>${r.letter} · GPA ${r.gpa.toFixed(2)}</small></p>${say}
      <h3>Баға қалай құралды</h3><ul class="list">
      <li><span>Аудиториялық ${fmt(v.audi)} × 0,4</span><span class="res"><b>${fmt(round2(v.audi*.4))}</b></span></li>
      <li><span>Модульдер орташасы ${fmt(avg)} × 0,2</span><span class="res"><b>${fmt(round2(avg*.2))}</b></span></li>
      <li><span>Емтихан ${fmt(v.exam)} × 0,4</span><span class="res"><b>${fmt(round2(v.exam*.4))}</b></span></li>
      <li class="sum"><span>Барлығы</span><span class="res"><b>${fmt(r.score)}</b></span></li></ul>`;
  }
  if(r.kind==='impossible'){
    return `<span class="badge bad">Мүмкін емес</span><p class="say">Қалған баллдардың бәрінен 100 алсаң да, ${fmt(t)} бағаға жете алмайсың.</p>
      <p class="k gap">Ең жоғары мүмкін баға</p><p class="big">${fmt(r.best)} <small>${L(r.best)}</small></p>
      <p class="note">Қалаған бағаны ${fmt(r.best)} немесе одан төмен қойып, қайта есептеп көр.</p>`;
  }
  if(r.kind==='need'){
    if(r.status==='done')return `<span class="badge ok">Жетеді</span><p class="say">${WHO[r.field]} қанша алсаң да, ${fmt(t)} бағаға жетесің.</p>`;
    const rows=steps(r.value).map((x,i)=>{const s=finalAt(v,r.field,x);
      return `<li class="${i?'':'hl'}"><span>${IF(r.field,x)}</span><span class="res">қорытынды <b>${fmt(s)}</b> ${L(s)}</span></li>`}).join('');
    return `<p class="k">${WHO[r.field]} кемінде</p><p class="big">${fmt(r.value)} <small>балл</small></p>
      <p class="note">Одан аз алсаң, ${fmt(t)} бағаға жетпейсің.</p><ul class="list">${rows}</ul>`;
  }
  // Емтихан да, модуль(дер) де белгісіз: модульдің ең аз «жететін» мәнінен бастаймыз
  const both=r.vary==='modulesAvg', known=v.m1??v.m2;
  const examFor=x=>examNeeded(v.audi,both?x:(known+x)/2,t);
  // емтихан = 100 болғанда модульге керек ең аз мән
  const avgMin=avgNeeded(v.audi,100,t), lo=Math.max(0,ceil2(both?avgMin:2*avgMin-known));
  const out=[];
  for(const x of steps(lo)){const n=examFor(x);out.push([x,n]);if(n<=0)break}
  const rows=out.map(([x,n])=>`<li><span>${IF(r.vary,x)}</span><span class="res">${n<=0?'емтихан қандай болса да жетеді':`емтихан кемінде <b>${fmt(Math.min(100,ceil2(n)))}</b>`}</span></li>`).join('');
  const below=lo>0?`<p class="note">${both?'Модульдер орташа':WHO[r.vary]} ${fmt(lo)} баллдан ${both?'төмен болса':'аз алсаң'}, емтиханнан 100 алсаң да ${fmt(t)} бағаға жетпейсің.</p>`:'';
  return `<p class="k">${fmt(t)} бағаға жетудің жолдары</p><ul class="list">${rows}</ul>${below}`;
}

function run(e){
  e&&e.preventDefault();
  clearErrors();
  const input={};for(const f of FIELDS)input[f]=$(f).value;
  const r=forecast(input);
  if(r.kind==='error'){
    $(r.field).setAttribute('aria-invalid','true');
    $(r.field+'-e').textContent=r.reason==='range'?ERR.range:ERR.required[r.field];
    $(r.field).focus();reset();return;
  }
  try{localStorage.setItem('grade:simple:v1',JSON.stringify(input))}catch(_){}
  show(render(r,parse(input.target)));
}
function syncChips(){const v=parse($('target').value);document.querySelectorAll('.chips button').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.v)===v)))}

$('calc').addEventListener('submit',run);
$('target').addEventListener('input',syncChips);
document.querySelectorAll('.chips button').forEach(b=>b.addEventListener('click',()=>{$('target').value=b.dataset.v;syncChips();clearErrors();$('target').removeAttribute('aria-invalid')}));
$('clear').addEventListener('click',()=>{for(const f of FIELDS)$(f).value='';clearErrors();syncChips();reset();try{localStorage.removeItem('grade:simple:v1')}catch(_){};$('audi').focus()});
try{const s=JSON.parse(localStorage.getItem('grade:simple:v1')||'null');if(s)for(const f of FIELDS)if(typeof s[f]==='string')$(f).value=s[f]}catch(_){}
syncChips();

/* ---------- Тақырыптар ---------- */
const THEMES=[
  {id:'base',name:'Негізгі',sw:'linear-gradient(135deg,#1a1b1f 50%,#5b8ff0 50%)'},
  {id:'glass',name:'Шыны',sw:'radial-gradient(circle at 25% 25%,#2b6cf6,transparent 60%),radial-gradient(circle at 80% 30%,#e8578f,transparent 55%),radial-gradient(circle at 50% 100%,#12b5a6,transparent 60%),#0b1020'},
  {id:'peach',name:'Шабдалы',glass:1,sw:'radial-gradient(circle at 30% 30%,#ff9a7b,transparent 60%),radial-gradient(circle at 80% 70%,#ff5f6d,transparent 60%),#ffc3a0'},
  {id:'coral',name:'Маржан',glass:1,sw:'radial-gradient(circle at 30% 30%,#ff6a4d,transparent 60%),radial-gradient(circle at 75% 75%,#ff9f80,transparent 55%),#2a0f12'},
  {id:'ice',name:'Мұз',glass:1,sw:'radial-gradient(circle at 25% 25%,#b9c8ff,transparent 60%),radial-gradient(circle at 80% 40%,#e2c6ff,transparent 55%),#a8e6ff'},
  {id:'aurora',name:'Аврора',glass:1,sw:'radial-gradient(circle at 25% 20%,#18c38a,transparent 60%),radial-gradient(circle at 85% 50%,#6d4bff,transparent 55%),#060b12'},
  {id:'lime',name:'Лайм',sw:'linear-gradient(135deg,#eef0ea 50%,#c6f24e 50%)'},
  {id:'sport',name:'Спорт',sw:'linear-gradient(135deg,#0d0d0d 50%,#e3231b 50%)'},
  {id:'gold',name:'Алтын',sw:'linear-gradient(135deg,#07080a 50%,#e8b931 50%)'},
  {id:'forest',name:'Орман',sw:'linear-gradient(135deg,#18231c 50%,#f5d547 50%)'},
  {id:'sky',name:'Аспан',sw:'linear-gradient(135deg,#dfe9ff 50%,#2f6bff 50%)'},
  {id:'pastel',name:'Пастель',sw:'linear-gradient(135deg,#fde9df 33%,#efe9ff 33% 66%,#e7f3ff 66%)'},
  {id:'villa',name:'Вилла',sw:'linear-gradient(135deg,#ece6dc 50%,#3e4a32 50%)'},
  {id:'terminal',name:'Терминал',sw:'linear-gradient(135deg,#050605 50%,#39ff88 50%)'},
  {id:'clean',name:'Таза',sw:'linear-gradient(135deg,#ffffff 50%,#4f46e5 50%)'},
  {id:'rose',name:'Раушан',sw:'linear-gradient(135deg,#f6eeee 50%,#7d2e44 50%)'},
];
const SKIN_KEY='grade:theme';
function applySkin(id){
  if(!THEMES.some(t=>t.id===id))id='base';
  const t=THEMES.find(x=>x.id===id),root=document.documentElement;
  if(id==='base')delete root.dataset.skin;else root.dataset.skin=id;
  root.classList.toggle('gl',!!t.glass);
  $('tmob-n').textContent=t.name;$('tmob-i').style.background=t.sw;
  document.querySelectorAll('.sw').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.skin===id)));
}
document.querySelectorAll('[data-sws]').forEach(box=>{
  box.innerHTML=THEMES.map(t=>`<button type="button" class="sw" data-skin="${t.id}" aria-pressed="false"><i style="background:${t.sw}"></i>${t.name}</button>`).join('');
});
const tmob=$('tmob'),tmlist=$('tmlist');
tmob.addEventListener('click',()=>{tmlist.hidden=!tmlist.hidden;tmob.setAttribute('aria-expanded',String(!tmlist.hidden));if(!tmlist.hidden)tmlist.scrollIntoView({block:'nearest',behavior:'smooth'})});
document.querySelectorAll('.sw').forEach(b=>b.addEventListener('click',()=>{applySkin(b.dataset.skin);try{localStorage.setItem(SKIN_KEY,b.dataset.skin)}catch(_){}
  if(tmlist.contains(b)){tmlist.hidden=true;tmob.setAttribute('aria-expanded','false')}}));
const tbtn=$('tbtn'),tpop=$('tpop');
const closePop=()=>{tpop.hidden=true;tbtn.setAttribute('aria-expanded','false')};
tbtn.addEventListener('click',e=>{e.stopPropagation();tpop.hidden=!tpop.hidden;tbtn.setAttribute('aria-expanded',String(!tpop.hidden))});
document.addEventListener('click',e=>{if(!tpop.hidden&&!tpop.contains(e.target))closePop()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!tpop.hidden){closePop();tbtn.focus()}});
let saved='base';try{saved=localStorage.getItem(SKIN_KEY)||'base'}catch(_){}
applySkin(saved);
}
