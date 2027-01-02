import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderActivitySvg, SAMPLE_DATA } from './generate.mjs';
import { planSnake } from './snake.mjs';
import { verifySnakeSvg } from './verify-snake.mjs';

function makeBoard(count) {
  const calendarWeeks = Array.from({length:52}, (_,x)=>({
    contributionDays:Array.from({length:7}, (_,y)=>({
      date:new Date(Date.UTC(2025,0,5+x*7+y)).toISOString().slice(0,10),
      weekday:y, contributionCount:count(x,y),
    })),
  }));
  return {...SAMPLE_DATA,calendarWeeks};
}
const check = svg => verifySnakeSvg(svg,{quiet:true});

for (const [name,board] of [
  ['sample',SAMPLE_DATA],
  ['empty',makeBoard(()=>0)],
  ['entry',makeBoard((x,y)=>Number(x===0 && y===6))],
  ['last day',makeBoard((x,y)=>Number(x===51 && y===6))],
  ['full with ties',makeBoard(()=>1)],
  ['dense',makeBoard((x,y)=>(x*73+y*37)%97+1)],
  ['alternating corners',makeBoard((x,y)=>y===(x%2)*6 ? x+1 : 0)],
  ['partial week',{...SAMPLE_DATA,calendarWeeks:[{contributionDays:[{weekday:3,contributionCount:14}]}]}],
]) {
  test(name,()=>{
    const counts=board.calendarWeeks.flatMap(w=>w.contributionDays.map(d=>d.contributionCount));
    const result=renderActivitySvg(board);
    const {ok,stats,failures}=check(result.svg);
    assert.ok(ok,JSON.stringify(failures));
    assert.equal(stats.activeDays,counts.filter(Boolean).length);
    assert.equal(stats.score,counts.reduce((a,b)=>a+b,0));
    assert.equal(stats.uneaten,0);
    assert.equal(stats.finalLength,3+stats.activeDays);
    assert.equal(stats.stepMs,90);
    assert.ok(stats.byteSize<1024*1024);
  });
}
test('smaller count first, oldest date breaks ties, en-route meals score once',()=>{
  const cells=[{col:3,row:1,count:1,date:'2026-01-04'}, {col:2,row:4,count:1,date:'2026-01-02'},
    {col:1,row:4,count:9,date:'2026-01-01'}];
  const frames=planSnake(cells);
  assert.equal(frames[0].target,cells[1]);
  assert.equal(frames.find(f=>f.food).food,cells[2]);
  assert.equal(frames.find(f=>f.food===cells[1]).target,cells[0]);
  assert.equal(frames.at(-1).score,11);
});
test('reject corrupted target, score, body and clock',()=>{
  const {svg}=renderActivitySvg(SAMPLE_DATA);
  for (const id of ['target','score-5','segment-2']) {
    const broken=svg.replace(new RegExp('(<g id="'+id+'"[^>]+>\\s*<animateTransform [^>]*values=")[^;]+;'),'$1-100 0;');
    assert.equal(check(broken).ok,false,id);
  }
  assert.equal(check(svg.replace(/dur="\d+ms"/,'dur="10ms"')).ok,false);
});

test('a meal keeps the tail still and adds exactly one segment even after 13',()=>{
  const cells=Array.from({length:40},(_,col)=>({col,row:3,count:1+col,date:String(col)}));
  const frames=planSnake(cells);
  assert.equal(frames[0].body.length,3);
  for (let i=1;i<frames.length;i++) {
    const {body,food,eaten}=frames[i];
    assert.equal(body.length,3+eaten);
    assert.equal(body.length-frames[i-1].body.length,food?1:0);
    if (food) assert.deepEqual(body.slice(1),frames[i-1].body);
  }
  assert.equal(frames.at(-1).body.length,43);
});

test('reject missing tail animation',()=>{
  const {svg}=renderActivitySvg(SAMPLE_DATA);
  const broken=svg.replace(/<rect id="tail-.*?<\/rect>/,'');
  assert.equal(check(broken).ok,false);
});
