'use strict';
let session;
let notebook={sessions:{},cards:[]};
try{
 const saved=JSON.parse(localStorage.getItem('naqla-academy-v2'));
 if(saved?.sessions && Array.isArray(saved.cards))notebook=saved;
}catch{}
function saveNotebook(){try{localStorage.setItem('naqla-academy-v2',JSON.stringify(notebook))}catch{}}
function setStage(stage,text){
 session.stage=stage;session.text=text;selected=null;render();
}
function canTrainMove(){return ['question','play','review'].includes(session.stage)}
function lessonKey(course,side){return course.eco+'-'+side}
function openCourses(){
 const side=$('side').value,track=$('track').selectedIndex;
 const order=[[0,2,1],[2,1,0],[1,0,2]][track];
 $('courseList').replaceChildren(...order.map((id,i)=>{
  const c=COURSES[id],key=lessonKey(c,side);
  const b=button(c.name,()=>startTraining(c));b.className='course';
  const sub=document.createElement('span');
  sub.textContent=(i===0?'البداية المقترحة · ':'')+'جلسات مكتملة: '+ar(notebook.sessions[key]||0);
  b.append(sub);return b;
 }));
 $('saved').replaceChildren(...notebook.cards.map(card=>button(card.name+' · '+(card.side==='w'?'أبيض':'أسود')+' · مرات الحل '+ar(card.solved||0),()=>openReview(card))));
 if(!notebook.cards.length)$('saved').textContent='بعد أول مباراة تدريبية ستجد مواقف من لعبك هنا.';
 if(!$('courses').open)$('courses').showModal();
}
function startTraining(course){
 $('courses').close();stop();
 const side=$('side').value,lesson=course[side==='w'?'white':'black'];
 session={course,side,lesson,skill:+$('strength').value,track:$('track').selectedIndex,turns:[],hints:0,stage:'question',text:lesson.question};
 game=new Chess();for(const s of lesson.start.split(' '))game.move(s);
 mode='training';flipped=side==='b';selected=null;render();$('board').scrollIntoView({block:'nearest'});
}
function quitTraining(){study(entry,ply);openCourses()}
function addAction(label,fn){$('trainingActions').append(button(label,fn))}
function drawTraining(){
 document.body.classList.add('guided');board();
 const s=session;
 $('opening').textContent=s.course?.name||s.card.name;
 $('eco').textContent='أكاديمية نقلة  /  '+(s.side==='w'?'الأبيض':'الأسود');
 $('stage').textContent=({question:'١ / درس على الرقعة',choice:'١ / تفسير القرار',play:'٢ / مباراة بهدف',feedback:'٢ / راجع قرارك',counter:'٢ / رد الخصم',finish:'٣ / حصيلة المباراة',review:'٣ / تمرين شخصي',reviewed:'٣ / نتيجة المحاولة',busy:'تحليل الوضع',error:'تعذّر التحليل'})[s.stage];
 $('trainingTitle').textContent=({question:'ما خطتك؟',choice:'من هنا تبدأ مباراتك',play:'دورك على الرقعة',feedback:'ماذا غيّرت نقلتك؟',counter:'جرّب قراءة الرد',finish:'مواقف تستحق العودة',review:'اختر نقلة من جديد',reviewed:'مراجعة قرارك',busy:'Stockfish يفكّر…',error:'أعد المحاولة'})[s.stage];
 $('task').textContent=s.text;$('trainingActions').replaceChildren();
 $('prev').hidden=$('next').hidden=true;$('count').textContent=s.lesson?'نقلاتك في التدريب: '+ar(s.turns.length)+' / ٨':'إعادة حل الموقف';
 if(s.stage==='question'){
  if(s.hints<s.lesson.hints.length)addAction('تلميح '+ar(s.hints+1),()=>{s.hints++;setStage('question',s.lesson.question+'\n'+s.lesson.hints.slice(0,s.hints).join('\n'))});
  else addAction('شاهد مثالًا على الرقعة',()=>trainMove(game.moves({verbose:true}).find(m=>m.san in s.lesson.choices)));
 }
 if(s.stage==='choice'){
  addAction('ابدأ المباراة من هنا',()=>computerTurn(true));addAction('جرّب خطة أخرى',()=>{game.undo();setStage('question',s.lesson.question)});
 }
 if(s.stage==='feedback'){
  addAction('تابع المباراة',()=>computerTurn(false));addAction('أعد المحاولة',retryTurn);
  if(s.turns.at(-1).reply)addAction('شاهد ردًا ممكنًا',showCounter);
 }
 if(s.stage==='counter')addAction('ارجع إلى قرارك',()=>{game.undo();feedback()});
 if(s.stage==='finish')for(const [i,c] of s.highlights.entries())addAction('حلّ الموقف '+ar(i+1),()=>openReview(c));
 if(s.stage==='reviewed')addAction('جرّب نقلة أخرى',()=>openReview(s.card));
 if(s.stage==='error')addAction('أعد تشغيل التحليل',s.retry);
 addAction('مسار التدريب',quitTraining);
}
function checkedSearch(fen,skill,done){
 const retry=()=>checkedSearch(fen,skill,done);
 setStage('busy','يحسب المحرك استمرار اللعب من هذا الوضع.');
 searchEngine(skill,(best,pv,score,value)=>done(best,value,pv),fen,()=>{
  session.retry=retry;setStage('error','تعذّر تشغيل المحرك على هذا الجهاز.');
 });
}
function evaluate(position,done){
 if(position.in_checkmate()){done({value:-100000,best:null});return}
 if(position.in_draw()){done({value:0,best:null});return}
 checkedSearch(position.fen(),20,(best,value)=>{
  const trial=new Chess(position.fen());const m=trial.move(uciMove(best));
  if(!m||value===null){session.retry=()=>evaluate(position,done);setStage('error','تعذّر تقييم هذا الوضع.');return}
  done({value,best:m.san});
 });
}
function inspectMove(move,done){
 const fen=game.fen(),before=new Chess(fen);
 evaluate(before,base=>{
  const played=game.move(move.san);
  evaluate(game,after=>{
   const loss=base.best===played.san?0:Math.max(0,base.value+after.value);
   done({fen,san:played.san,best:base.best,reply:after.best,loss,idea:explain(played,game)});
  });
 });
}
function assessment(turn){
 if(turn.loss>=10000)return 'تغيّر تقدير المحرك لإمكانية المات في هذا الوضع.';
 if(turn.loss>=80)return 'يفضّل المحرك '+turn.best+' بفارق تقريبي '+(turn.loss/100).toFixed(1)+' بيدق.';
 return 'نقلة قابلة للعب وفق التحليل القصير. '+(turn.san!==turn.best?'بديل المحرك '+turn.best+'.':'اختار المحرك النقلة نفسها.');
}
function trainMove(move){
 const s=session;selected=null;
 if(s.stage==='question'){
  if(s.lesson.choices[move.san]){
   game.move(move.san);setStage('choice',s.lesson.choices[move.san]+'\nهدف المباراة: '+s.lesson.goal);return;
  }
  inspectMove(move,t=>setStage('choice',assessment(t)+'\n'+t.idea+'\n'+(t.reply?'رد محتمل: '+t.reply+'.\n':'')+'هدف المباراة: '+s.lesson.goal));return;
 }
 if(s.stage==='review'){
  inspectMove(move,t=>{
   if(t.loss<80){s.card.solved=(s.card.solved||0)+1;saveNotebook()}
   setStage('reviewed','محاولتك: '+t.san+'\n'+assessment(t)+'\n'+t.idea+'\nفي المباراة الأصلية لعبت '+s.card.san+'.'+(t.reply?' رد محتمل الآن: '+t.reply+'.':''));
  });return;
 }
 if(s.stage==='play'){
  inspectMove(move,t=>{s.turns.push(t);feedback()});
 }
}
function feedback(){
 const t=session.turns.at(-1);setStage('feedback',assessment(t)+'\n'+t.idea);
}
function retryTurn(){game.undo();session.turns.pop();setStage('play',session.lesson.goal)}
function showCounter(){
 const t=session.turns.at(-1),m=game.move(t.reply);if(!m)return;
 setStage('counter','بعد '+t.san+' يستطيع الخصم لعب '+m.san+'.\n'+explain(m,game));
}
function computerTurn(first){
 const s=session;
 function resume(){
  if(game.game_over()||s.turns.length>=8){finishTraining();return}
  setStage('play','هدفك: '+s.lesson.goal+'\nآخر نقلة للخصم: '+game.history().at(-1));
 }
 if(game.game_over()){finishTraining();return}
 const options=first?s.lesson.replies[game.history().at(-1)]:null;
 if(options?.length){
  const visit=notebook.sessions[lessonKey(s.course,s.side)]||0;
  const san=options[(visit+s.track)%options.length];game.move(san);resume();return;
 }
 checkedSearch(game.fen(),s.skill,best=>{game.move(uciMove(best));resume()});
}
function finishTraining(){
 const s=session,key=lessonKey(s.course,s.side);
 const sorted=[...s.turns].sort((a,b)=>b.loss-a.loss);
 s.highlights=[];
 for(const t of sorted){
  if(s.highlights.some(c=>c.fen===t.fen))continue;
  const prior=notebook.cards.find(c=>c.fen===t.fen);
  const c=Object.assign(prior||{solved:0},t,{name:s.course.name,side:s.side});
  notebook.cards=[c,...notebook.cards.filter(old=>old!==c)];s.highlights.push(c);
  if(s.highlights.length===2)break;
 }
 notebook.cards=notebook.cards.slice(0,80);notebook.sessions[key]=(notebook.sessions[key]||0)+1;saveNotebook();
 const goal=s.turns.find(t=>s.lesson.targets.includes(t.san.replace(/[+#]$/,'')));
 const text=[result()||'اكتملت المباراة القصيرة.',s.lesson.goal,goal?'حققت الهدف بنقلة '+goal.san+'.':'انتهى التدريب قبل تنفيذ إحدى النقلات المستهدفة. راجع إن كان الخصم قد فرض خطة أخرى.'];
 if(s.custom){
  const accurate=s.turns.filter(t=>t.loss<80).length;
  text[2]='قرارات حافظت على التقييم ضمن هامش التدريب: '+ar(accurate)+' من '+ar(s.turns.length)+'.';
 }
 for(const [i,t] of s.highlights.entries())text.push(ar(i+1)+' · '+t.san+' — '+assessment(t));
 setStage('finish',text.join('\n'));
}
function openReview(card){
 if($('courses').open)$('courses').close();stop();game=new Chess(card.fen);
 mode='training';flipped=card.side==='b';session={side:card.side,card};setStage('review','هذه الوضعية من مباراتك. افحص التهديدات واختر نقلة قبل أن ترى المقارنة.');
}
$('academy').onclick=openCourses;$('closeCourses').onclick=()=>$('courses').close();
$('side').onchange=openCourses;
$('track').onchange=()=>{$('strength').value=[2,8,16][$('track').selectedIndex];openCourses()};
for(const opt of $('level').options)$('strength').add(new Option(opt.text,opt.value));
$('strength').value=2;

$('custom').onclick=()=>{
 if(game.game_over())return;
 stop();
 const side=$('color').value;
 const lesson={goal:'ابحث عن تهديد الخصم قبل كل نقلة. حاول إبقاء خسارة التقييم دون ٠٫٨ بيدق مقارنة باقتراح المحرك.',targets:[]};
 session={course:{name:entry.title,eco:entry.eco},side,skill:+$('level').value,custom:true,lesson,turns:[],stage:'play',text:lesson.goal};
 mode='training';flipped=side==='b';selected=null;
 if(game.turn()===side)render();else computerTurn(false);
};
