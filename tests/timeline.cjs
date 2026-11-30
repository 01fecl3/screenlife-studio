const test = require('node:test');
const assert = require('node:assert/strict');
const engine = require('../engine.js');

test('遮挡、显露和回拖播放头可重复计算', () => {
  const project = engine.blank();
  const a = engine.win('text'), b = engine.win('chat');
  project.windows.push(a,b);
  project.events.push(engine.event(a.id,'front',1), engine.event(a.id,'move',1,2,{x:400,y:120,w:500,h:300}),engine.event(a.id,'hide',4));
  assert.equal(engine.state(project,2).at(-1).x,250);
  assert.equal(engine.state(project,4).at(-1).visible,false);
  assert.deepEqual(engine.state(project,0).map(w=>w.id),[a.id,b.id]);
});

test('点击锚点在窗口范围内，旧工程仍可读取', () => {
  const p = engine.blank(), w = engine.win('image');
  p.windows.push(w);
  assert.doesNotThrow(()=>engine.validate(p));
  p.events.push(engine.event(w.id,'click',1,.6,{anchorX:.5,anchorY:1}));
  assert.doesNotThrow(()=>engine.validate(JSON.parse(JSON.stringify(p))));
  p.events[0].anchorY=2;
  assert.throws(()=>engine.validate(p));
});
