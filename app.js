'use strict';
const $ = id => document.getElementById(id);
const ar = n => n.toLocaleString('ar-EG');
const pieces = {p:'البيدق',n:'الحصان',b:'الفيل',r:'الرخ',q:'الوزير',k:'الملك'};
const families = {
 'Italian Game':'الافتتاح الإيطالي','Sicilian Defense':'الدفاع الصقلي','Ruy Lopez':'الافتتاح الإسباني','French Defense':'الدفاع الفرنسي','Caro-Kann Defense':'دفاع كارو كان','English Opening':'الافتتاح الإنجليزي',"Queen's Gambit":'جامبيت الوزير',"Queen's Gambit Declined":'جامبيت الوزير المرفوض',"Queen's Gambit Accepted":'جامبيت الوزير المقبول',"King's Indian Defense":'الدفاع الهندي للملك','Nimzo-Indian Defense':'الدفاع النيمزو هندي','Slav Defense':'الدفاع السلافي','Semi-Slav Defense':'الدفاع شبه السلافي','Scotch Game':'الافتتاح الاسكتلندي','Four Knights Game':'افتتاح الأحصنة الأربعة','Vienna Game':'افتتاح فيينا','London System':'نظام لندن','Dutch Defense':'الدفاع الهولندي','Scandinavian Defense':'الدفاع الإسكندنافي',"Petrov's Defense":'دفاع بتروف','Catalan Opening':'الافتتاح الكتالوني','Réti Opening':'افتتاح ريتي','Pirc Defense':'دفاع بيرك','Alekhine Defense':'دفاع أليخين','Grünfeld Defense':'دفاع غرونفيلد'
};
const plans={
 'Italian Game':'تابع الفيل المتجه إلى c4. متى يظل قطره نحو f7 مفتوحًا؟ قارن إعداد c3 ثم d4 باللعب الهادئ d3 والتبييت أولًا.',
 'Sicilian Defense':'قارن أثر c5 بأثر e5 في الرد على e4. في الصقلي المفتوح يتبادل الأسود بيدق الجناح ببيدق d الأبيض. راقب عمود c ونشاط قطع الأبيض قبل التبييت.',
 'French Defense':'بعد e4 وe6 ثم d4 وd5، قارن التقدم e5 بالتبادل على d5. عند إغلاق الوسط، راقب ضربة c5 على قاعدة السلسلة ومصير فيل c8.',
 'Caro-Kann Defense':'يدعم c6 التقدم d5. لاحظ متى يستطيع فيل c8 الخروج قبل أن يلعب الأسود e6، وما الذي يتغير إذا بادر الأبيض بالتبادل في الوسط.',
 'Ruy Lopez':'يضع Bb5 حصان c6 تحت الضغط. قبل مبادلة الفيل، احسب هل يستطيع الأبيض فعلًا كسب بيدق e5، وما الموارد التي يحصل عليها الأسود مقابل تشويه بيادقه.',
 "Queen's Gambit Declined":'يضغط c4 على بيدق d5 الذي يدعمه e6. تتبّع فيل الأسود على c8، وابحث عن اللحظة التي تحرر فيها ضربة c5 أو e5 قطعه.',
 "Queen's Gambit Accepted":'بعد الأخذ على c4، افحص كيف يستعيد الأبيض البيدق أثناء تطوير قطعه. قارن الاحتفاظ بالبيدق بإعادته مقابل ضربة في المركز.',
 "King's Indian Defense":'راقب قطر فيل g7 وحدود مركز الأبيض. اختيار الأسود بين e5 وc5 يغيّر اتجاه اللعب وبنية البيادق.',
 'English Opening':'يهاجم بيدق c4 مربع d5 من الجناح. راقب كيف يحدد رد الأسود إن كان الأبيض سيدفع d4 قريبًا أو يواصل الضغط بقطع خفيفة.',
 'Scotch Game':'يطلب d4 حسم التوتر مبكرًا. بعد التبادل، راقب القطع التي تكسب وقتًا بمهاجمة الحصان على d4.',
 'Slav Defense':'يدافع c6 عن d5 ويترك قطر فيل c8 مفتوحًا. افحص ما إذا كان خروج الفيل سيترك b7 أو وسط الأسود معرضًا للضغط.'
};
const splitMoves = pgn => pgn.replace(/\d+\.(?:\.\.)?/g,'').trim().split(/\s+/);
const lines = OPENINGS.map(([eco,name,pgn],id)=>{
 const [family,...variant] = name.split(': ');
 const title = (families[family] || family)+(variant.length?' · '+variant.join(': '):'');
 return {id,eco,name,pgn,title,moves:splitMoves(pgn)};
});
let entry,ply,game,mode='study',selected=null,flipped=false,worker=null,filter='',limit=35;
let progress={};
try{progress=JSON.parse(localStorage.getItem('naqla-study'))||{}}catch{}
function remember(){try{localStorage.setItem('naqla-study',JSON.stringify({id:entry.id,ply}))}catch{}}
let engineTimer=null;
function stop(){clearTimeout(engineTimer);engineTimer=null;if(worker)worker.terminate();worker=null;$('analysis').textContent='';$('analyze').disabled=false}
function study(record,index){
 stop();entry=record;ply=Math.max(0,Math.min(index,entry.moves.length));game=new Chess();
 for(const move of entry.moves.slice(0,ply))game.move(move);
 selected=null;mode='study';$('status').textContent='';remember();render();
}
function attacks(piece,from,to,position=game){
 const dx=to.charCodeAt(0)-from.charCodeAt(0),dy=Number(to[1])-Number(from[1]);
 if(!dx&&!dy)return false;
 const x=Math.abs(dx),y=Math.abs(dy);
 if(piece.type==='n')return x*y===2;
 if(piece.type==='p')return x===1&&dy===(piece.color==='w'?1:-1);
 if(piece.type==='k')return Math.max(x,y)===1;
 const diagonal=x===y,straight=!x||!y;
 if(!(diagonal&&'bq'.includes(piece.type)||straight&&'rq'.includes(piece.type)))return false;
 for(let i=1;i<Math.max(x,y);i++){
  const sq=String.fromCharCode(from.charCodeAt(0)+i*Math.sign(dx))+(Number(from[1])+i*Math.sign(dy));
  if(position.get(sq))return false;
 }
 return true;
}
function explain(move,position=game){
 if(!move)return 'ابدأ من وضع البداية. تقدّم نقلةً نقلة، وراقب كيف يتغيّر الصراع على وسط الرقعة.';
 const piece=position.get(move.to);
 let parts=[pieces[move.piece]+' من '+move.from+' إلى '+move.to+'.'];
 if(move.flags.includes('k')||move.flags.includes('q'))parts.push('بالتبييت ينتقل الملك إلى الجناح ويدخل الرخ إلى اللعب.');
 if(move.captured)parts.push('أخذ '+pieces[move.captured]+(move.flags.includes('e')?' بالتجاوز.':'.'));
 if(move.promotion)parts.push('ترقّى البيدق إلى '+pieces[move.promotion]+'.');
 if('nb'.includes(move.piece)&&move.from[1]===(move.color==='w'?'1':'8'))parts.push('تخرج قطعة خفيفة من صفّها الأول.');
 const center=['d4','e4','d5','e5'];
 if(center.includes(move.to))parts.push('تحتل القطعة مربعًا مركزيًا.');
 const targets=center.filter(sq=>attacks(piece,move.to,sq,position));
 if(targets.length)parts.push('تراقب القطعة الآن '+targets.join(' و')+' في الوسط.');
 const threats='abcdefgh'.split('').flatMap(f=>[1,2,3,4,5,6,7,8].map(n=>f+n)).map(square=>({square,...position.get(square)})).filter(p=>p.type&&p&&p.color!==piece.color&&p.type!=='p'&&attacks(piece,move.to,p.square,position));
 if(threats.length)parts.push('تهاجم مباشرةً '+threats.map(p=>pieces[p.type]+' على '+p.square).join(' و')+'.');
 if(position.in_check())parts.push('الملك تحت الكش، ويجب أن تعالج النقلة التالية التهديد.');
 return parts.join(' ');
}
function branchOptions(){
 const prefix=entry.moves.slice(0,ply).join(' ');
 const groups=new Map();
 for(const r of lines){
  if(r.moves.length<=ply||r.moves.slice(0,ply).join(' ')!==prefix)continue;
  const san=r.moves[ply],old=groups.get(san);
  if(!old||old.moves.length>r.moves.length)groups.set(san,r);
 }
 return groups;
}
function button(text,fn){const b=document.createElement('button');b.textContent=text;b.onclick=fn;return b}
function board(){
 const root=$('board');root.replaceChildren();
 const width=root.clientWidth; if(width)root.style.height=width+'px';
 const hist=game.history({verbose:true}),last=hist.at(-1);
 const legal=selected?game.moves({square:selected,verbose:true}).map(m=>m.to):[];
 const files=flipped?'hgfedcba':'abcdefgh', ranks=flipped?'12345678':'87654321';
 for(const rank of ranks)for(const file of files){
  const sq=file+rank,p=game.get(sq),b=button('',()=>tap(sq));
  b.dataset.square=sq;b.setAttribute('aria-label',sq+' '+(p?(p.color==='w'?'أبيض ':'أسود ')+pieces[p.type]:'فارغ'));
  b.classList.toggle('dark',(file.charCodeAt(0)-97+Number(rank))%2===1);
  b.style.left=(files.indexOf(file)*12.5)+'%';b.style.top=(ranks.indexOf(rank)*12.5)+'%';
  b.classList.toggle('last',!!last&&[last.from,last.to].includes(sq));b.classList.toggle('sel',selected===sq);
  if(p){const img=new Image();img.src='pieces/'+p.color+p.type.toUpperCase()+'.svg';img.alt='';b.append(img)}
  if(legal.includes(sq)){const dot=document.createElement('i');if(p)dot.className='capture';b.append(dot)}
  if(p&&p.type==='k'&&p.color===game.turn()&&game.in_check())b.classList.add('check');
  for(const [show,label,cls] of [[file===files[0],rank,'rank'],[rank===ranks[7],file,'file']]){
   if(show){const t=document.createElement('b');t.className=cls;t.textContent=label;b.append(t)}
  }
  root.append(b);
 }
}
function render(){
 const playing=mode==='match';$('undoMatch').disabled=!playing||!game.history({verbose:true}).some(m=>m.color===$('color').value);for(const id of ['matchStatus','matchMoves','matchActions'])$(id).hidden=!playing;
 const training=mode==='training';
 document.body.classList.toggle('guided',training);document.body.classList.toggle('playing',mode==='match');$('prev').hidden=$('next').hidden=training;
 $('trainingPanel').hidden=!training;
 for(const panel of document.querySelectorAll('aside > :not(#trainingPanel)'))panel.hidden=training;
 if(training){drawTraining();return}

 board();const h=game.history({verbose:true}),last=h.at(-1),studyMode=mode==='study';
 $('eco').textContent=playing?'مباراة مستقلة ضد الكمبيوتر':'دليل الافتتاحيات  /  '+entry.eco;$('opening').textContent=playing?'أنت ضد الكمبيوتر':entry.title;if(playing)$('matchMoves').textContent=h.map((m,i)=>(i%2===0?(i/2+1)+'. ':'')+m.san).join(' ');
 $('lesson').textContent=mode==='quiz'?'ما النقلة التالية؟':last?'فكرة النقلة '+last.san:'الوضع الابتدائي';
 $('explain').textContent=mode==='quiz'?'المس القطعة ثم مربع الوصول لتلعب النقلة التي درستها.':explain(last);
 const plan=plans[entry.name.split(':')[0]];
 $('plan').hidden=!studyMode||!plan;$('plantext').textContent=plan||'';
 $('line').replaceChildren();
 (studyMode?entry.moves:h.map(m=>m.san)).forEach((s,i)=>{
  const chip=studyMode?button('',()=>study(entry,i+1)):document.createElement('span');
  chip.className='chip'+(i===h.length-1?' active':'');chip.textContent=(i%2===0?(i/2+1)+'. ':'')+s;$('line').append(chip);
 });
 $('count').textContent=studyMode?ar(ply)+' / '+ar(entry.moves.length):mode==='quiz'?'اختبار التفريعة':'مباراة تدريبية';
 $('prev').disabled=!studyMode||!ply;$('next').disabled=!studyMode||ply>=entry.moves.length;
 $('custom').disabled=!studyMode||game.game_over();$('back').hidden=studyMode;$('match').disabled=!studyMode;$('quiz').disabled=!studyMode;
 $('level').disabled=!studyMode;$('color').disabled=!studyMode;$('analyze').hidden=!studyMode;
 $('branches').replaceChildren();
 if(studyMode){for(const [san,r] of branchOptions()){
  const b=button(san,()=>study(r,ply+1));b.title=r.title;$('branches').append(b);
 }}
 if(!$('branches').children.length)$('branches').textContent=studyMode?'وصلت إلى نهاية هذا المسار. يمكنك متابعة اللعب ضد الكمبيوتر.':'تظهر التفريعات أثناء دراسة الافتتاحية.';
}
function result(){
 if(game.in_checkmate())return 'كش مات. فاز '+(game.turn()==='w'?'الأسود':'الأبيض')+'.';
 if(game.in_stalemate())return 'تعادل بالردب.';
 if(game.in_threefold_repetition())return 'تعادل بتكرار الوضع.';
 if(game.insufficient_material())return 'تعادل لعدم كفاية القطع.';
 if(game.in_draw())return 'تعادل بقاعدة الخمسين نقلة.';
 return '';
}
function searchEngine(skill,onbest,fen,onerror){
 stop();let engine;let pv=[],score='',value=null;
 try{engine=new Worker('vendor/stockfish.js')}catch(e){if(onerror)onerror();else $('analysis').textContent='تعذّر تشغيل المحرك.';return}
 worker=engine;
 function failed(){if(worker!==engine)return;stop();if(onerror){onerror();return}$('status').textContent='تعذّر تشغيل المحرك. أعد فتح التطبيق من رابط HTTPS أو خادم محلي.'}
 engine.onerror=failed;engine.onmessageerror=failed;engineTimer=setTimeout(failed,15000);
 engine.onmessage=e=>{
  if(worker!==engine)return;
  const msg=String(e.data).trim();
  if(msg==='uciok'){engine.postMessage('setoption name Skill Level value '+skill);engine.postMessage('isready')}
  if(msg==='readyok'){clearTimeout(engineTimer);engineTimer=setTimeout(failed,15000);const seq=game.history({verbose:true}).map(m=>m.from+m.to+(m.promotion||'')).join(' ');
   engine.postMessage('position fen '+(fen||game.fen()));engine.postMessage(fen && skill===20?'go depth 9':'go movetime '+(200+skill*65));}
  if(msg.startsWith('info ')&&msg.includes(' pv ')){pv=msg.split(' pv ')[1].trim().split(/\s+/);const m=msg.match(/score (cp|mate) (-?\d+)/);if(m)value=m[1]==='cp'?+m[2]:Math.sign(+m[2])*(100000-Math.abs(+m[2]));if(m)score=m[1]==='mate'?'مات خلال '+Math.abs(+m[2])+' لصالح '+((+m[2]>0)===(game.turn()==='w')?'الأبيض':'الأسود'):'تقييم الأبيض '+((game.turn()==='w'?1:-1)*Number(m[2])/100).toFixed(2);}
  if(msg.startsWith('bestmove ')){clearTimeout(engineTimer);engineTimer=null;engine.terminate();worker=null;onbest(msg.split(' ')[1],pv,score,value)}
 };engine.postMessage('uci');
}
const uciMove=s=>({from:s.slice(0,2),to:s.slice(2,4),promotion:s[4]});
function opponent(){
 const end=result();if(end){$('status').textContent=end;return}
 if(game.turn()===$('color').value){$('status').textContent='دورك الآن.';return}
 $('status').textContent='الكمبيوتر يفكّر…';searchEngine(Number($('level').value),(best)=>{
  if(!game.move(uciMove(best))){fallback();return}
  render();$('status').textContent=result()||'دورك الآن.';
 },null,fallback);
 function fallback(){if(mode!=='match')return;const moves=game.moves({verbose:true});if(!moves.length)return;const values={p:100,n:320,b:330,r:500,q:900,k:0};const skill=Number($('level').value);const ranked=moves.map(m=>{game.move(m.san);let score=game.in_checkmate()?100000:(values[m.captured]||0)+(m.promotion?values[m.promotion]-100:0);if(!game.in_checkmate())score-=Math.max(0,...game.moves({verbose:true}).map(x=>values[x.captured]||0))*(skill/20);game.undo();return {m,score:score+Math.random()*(21-skill)*12}}).sort((a,b)=>b.score-a.score);game.move(ranked[0].m.san);selected=null;render();$('status').textContent=result()||'دورك الآن — المحرك الاحتياطي يعمل.'; }
}
function playMove(move){
 if(mode==='training'){trainMove(move);return}
 if(mode==='quiz'&&move.san!==entry.moves[ply]){$('status').textContent='نقلة قانونية. جرّب نقلة أخرى من التفريعة التي اخترتها.';selected=null;board();return}
 game.move(move.san);selected=null;
 if(mode==='quiz'){ply++;
  if(ply===entry.moves.length){study(entry,ply);$('status').textContent='أحسنت! أكملت التفريعة.';return}
  game.move(entry.moves[ply++]);if(ply===entry.moves.length){study(entry,ply);$('status').textContent='أحسنت! أكملت التفريعة.';return}
  $('status').textContent='صحيح. لُعب رد الخصم، ودورك من جديد.';
 }
 if(mode==='match'){try{render()}finally{opponent()}}else render();
}
function tap(sq){
 if(mode==='training'&&!canTrainMove())return;
 if(mode==='study'){$('status').textContent='اختر «اختبر حفظك» أو «العب ضد الكمبيوتر» لتحريك القطع.';return}
 if(game.game_over()||mode==='match'&&(worker||game.turn()!==$('color').value))return;
 const options=selected?game.moves({square:selected,verbose:true}).filter(m=>m.to===sq):[];
 if(options.length>1){$('choices').replaceChildren(...options.map(m=>button(pieces[m.promotion],()=>{$('promotion').close();playMove(m)})));$('promotion').showModal();return}
 if(options.length){playMove(options[0]);return}
 selected=selected!==sq&&game.get(sq)?.color===game.turn()?sq:null;board();
}
$('analyze').onclick=()=>{
 if(result()){$('analysis').textContent=result();return}
 searchEngine(20,(best,pv,score)=>{
  const trial=new Chess(game.fen());const seq=[];let idea='';
  for(const s of (pv.length?pv:[best]).slice(0,6)){const m=trial.move(uciMove(s));if(!m)break;if(!seq.length)idea=explain(m,trial);seq.push(m.san)}
  $('analysis').textContent='اقتراح المحرك: '+seq[0]+'\n'+idea+'\n'+score+'\nالمتابعة المتوقعة: '+seq.join(' → ');$('analyze').disabled=false;
 });$('analyze').disabled=true;$('analysis').textContent='يحلّل Stockfish الوضع…';
};
let returnPly=0;
function startFreeMatch(){stop();if(mode==='study')returnPly=ply;game=new Chess();mode='match';selected=null;flipped=$('color').value==='b';render();$('board').scrollIntoView({block:'center'});opponent()}
function setupMatch(){ $('matchColor').value=$('color').value;$('matchLevel').value=$('level').value;$('matchSetup').showModal() }
$('undoMatch').onclick=()=>{if(mode!=='match'||!game.history({verbose:true}).some(m=>m.color===$('color').value))return;stop();let m;do{m=game.undo()}while(m&&m.color!==$('color').value);selected=null;render();opponent()};
$('freePlay').onclick=setupMatch;$('restartMatch').onclick=setupMatch;$('closeMatchSetup').onclick=()=>$('matchSetup').close();$('exitMatch').onclick=()=>study(entry,returnPly);$('startMatch').onclick=()=>{$('color').value=$('matchColor').value;$('level').value=$('matchLevel').value;$('matchSetup').close();startFreeMatch()};
new MutationObserver(()=>{$('matchStatus').textContent=$('status').textContent}).observe($('status'),{childList:true,subtree:true,characterData:true});
$('match').onclick=startFreeMatch;
$('quiz').onclick=()=>{stop();returnPly=ply;ply=0;game=new Chess();mode='quiz';flipped=$('color').value==='b';
 if(flipped){game.move(entry.moves[ply++]);if(ply===entry.moves.length){study(entry,returnPly);$('status').textContent='هذا الخط ينتهي قبل نقلة الأسود. اختر تفريعة أطول أو تدرب بالأبيض.';return}}
 render();$('status').textContent='أعد بناء التفريعة من البداية.'};
$('back').onclick=()=>study(entry,returnPly);$('prev').onclick=()=>study(entry,ply-1);$('next').onclick=()=>study(entry,ply+1);$('flip').onclick=()=>{flipped=!flipped;board()};
for(let n=0;n<=20;n++){const o=new Option(ar(n)+' · '+(n<4?'مبتدئ':n<10?'متوسط':n<17?'متقدم':'خبير'),n);$('level').add(o)}$('level').value=8;for(const opt of $('level').options)$('matchLevel').add(new Option(opt.text,opt.value));
function list(){
 const q=$('query').value.trim().toLowerCase();const found=lines.filter(r=>(!filter||r.eco.startsWith(filter))&&(r.eco+' '+r.name+' '+r.title+' '+r.pgn).toLowerCase().includes(q));
 $('results').textContent=ar(found.length)+' افتتاحية وتفريعة';$('items').replaceChildren();
 for(const r of found.slice(0,limit)){const b=button(r.title,()=>{$('catalog').close();study(r,0)});b.className='item';const t=document.createElement('small');t.dir='ltr';t.textContent=r.eco+'  /  '+r.pgn;b.append(t);$('items').append(b)}
 $('more').hidden=found.length<=limit;
}
for(const f of ['','A','B','C','D','E']){const b=button(f||'الكل',()=>{filter=f;limit=35;for(const x of $('filters').children)x.classList.remove('chosen');b.classList.add('chosen');list()});if(!f)b.className='chosen';$('filters').append(b)}
$('query').oninput=()=>{limit=35;list()};$('more').onclick=()=>{limit+=35;list()};
$('browse').onclick=$('library').onclick=()=>{list();$('catalog').showModal()};$('close').onclick=()=>$('catalog').close();$('studio').onclick=()=>{if(mode!=='study')study(entry,returnPly);window.scrollTo({top:0,behavior:'smooth'})};
study(lines[progress.id]||lines.find(r=>r.name==='Italian Game'),Number.isInteger(progress.ply)?progress.ply:5);
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});

window.addEventListener('resize',()=>{const b=$('board');if(b.clientWidth)b.style.height=b.clientWidth+'px'});
