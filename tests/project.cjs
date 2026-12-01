const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const E=require('../engine');

function sample(){
  return JSON.parse(fs.readFileSync(path.join(__dirname,'../examples/WindowStudy.screenlife'),'utf8'));
}
test('v0.2.0 example survives a JSON round trip',()=>{
  const original=sample();
  assert.deepEqual(E.validate(JSON.parse(JSON.stringify(original))),original);
});
test('media type, payload and unique video placement are validated',()=>{
  const p=sample();const image=p.windows.find(w=>w.type==='image');
  image.type='video';assert.throws(()=>E.validate(p),/不匹配/);
  image.type='image';p.assets[0].url='data:image/jpeg;base64,';assert.throws(()=>E.validate(p),/不完整/);
  Object.assign(p.assets[0],{type:'video',url:'data:video/mp4;base64,AAAA'});
  image.type='video';p.wallpaper=p.assets[0].id;assert.throws(()=>E.validate(p),/壁纸/);
  p.wallpaper='';p.windows.push({...image,id:'second'});assert.throws(()=>E.validate(p),/多个播放窗口/);
});
test('typing preserves existing graphemes when appending, deleting or replacing text',()=>{
  const p=E.blank(),w=E.win();const base='我👩‍👧';w.text=base;p.windows=[w];
  p.events=[E.event(w.id,'type',1,2,{text:base+'到了'}),E.event(w.id,'type',3,2,{text:base+'好'})];
  const at=t=>E.state(p,t)[0].text;
  assert.equal(at(1),base);assert.equal(at(2),base+'到');assert.equal(at(3),base+'到了');
  assert.equal(at(4.5),base);assert.equal(at(5),base+'好');
  assert.equal(at(2),base+'到');
  p.events.push(E.event(w.id,'type',5,2,{text:'我'}));
  assert.equal(at(6),base);assert.equal(at(7),'我');
});
test('overlapping edits resume from the visible text',()=>{
  const p=E.blank(),w=E.win();w.text='回';p.windows=[w];
  p.events=[E.event(w.id,'type',0,4,{text:'回到家里了'}),E.event(w.id,'type',2,2,{text:'回到学校'})];
  assert.equal(E.state(p,2)[0].text,'回到家');
  assert.equal(E.state(p,4)[0].text,'回到学校');
});
