import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {runInNewContext} from 'node:vm';
import {studentSummary} from '../server/progress.mjs';

const source=['content','engine'].map(name=>readFileSync(new URL('../src/'+name+'.js',import.meta.url),'utf8')).join('\n');
const {lessons,routes,tutorialPlans,written}=runInNewContext(source+'\n({lessons,routes,tutorialPlans,written})');

test('short tutorials retain visual explanations and formula recall for every skill',()=>{
  for(const [sec,steps] of lessons.entries()){
    const quick=tutorialPlans.quick[sec];
    const guided=tutorialPlans.guided[sec];
    const full=tutorialPlans.extended[sec];
    if(sec!==7)assert.ok(quick.length<guided.length&&guided.length<full.length);
    assert.ok(quick.every(index=>guided.includes(index)));
    assert.ok(full.every(index=>!steps[index].quiz));
  }
  for(const route of routes){
    const short=tutorialPlans.quick[route.sec].map(index=>lessons[route.sec][index]).filter(step=>step.r===route.id);
    assert.equal(short.map(step=>step.kind).join(','),'question,why,memory',route.id);
  }
  const pyramid=tutorialPlans.quick[2].map(index=>lessons[2][index]).find(step=>step.r==='pyr');
  assert.equal(pyramid.q.pic,'split');
  assert.equal(pyramid.q.ans,'One third');
});

test('teacher summary uses the chosen tutorial path and counts all quiz questions',()=>{
  const [picture, omitted]=lessons[1];
  const quiz=lessons[1].find(step=>step.quiz);
  const row={code:'S01',saved_at:null,progress:{sec:1,tutorialPace:'quick',pos:{1:picture.i},events:[
    {key:picture.key,ok:true},{key:omitted.key,ok:true},{key:quiz.key,ok:true}
  ]}};
  const quick=studentSummary(row).sections[1];
  assert.equal(quick.completed,2);
  assert.equal(quick.total,tutorialPlans.quick[1].length+quick.quizTotal);
  assert.equal(quick.quizCompleted,1);
  row.progress.tutorialPace='extended';
  assert.equal(studentSummary(row).sections[1].completed,3);
});

test('frustum practice accepts cone subtraction in words and keeps the original expression valid',()=>{
  const curved=routes.find(route=>route.id==='fc');
  assert.ok(written(curved,'Curved area = curved surface area of the whole cone minus curved surface area of the tip'));
  assert.ok(written(curved,'Curved area = πr₁l₁ − πr₂l₂'));
  assert.ok(!written(curved,'Curved area = small cone curved area − large cone curved area'));
  const [height,volume]=lessons[6].filter(step=>step.quiz).slice(-2);
  assert.equal(height.q.ans,'12');
  assert.match(height.q.why,/similar right triangles/);
  assert.equal(volume.q.ans,'252');
  assert.match(volume.q.why,/256π.*4π.*252π/);
});
