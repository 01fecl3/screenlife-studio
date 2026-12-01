const {test}=require('node:test');
const assert=require('node:assert/strict');
const A=require('../apps'), E=require('../engine');
const win={...E.win('app'),app:'wechat',person:'阿青',text:'你好'};
test('提前发送时只发送已经打出的字，回拖后草稿仍按原时间显示',()=>{
  const list=[E.event(win.id,'app',0,2,{op:'draft',value:'到了门口'}),E.event(win.id,'app',1,0,{op:'send',value:''})];
  assert.equal(A.scene(win,list,2).messages.at(-1).body,'到了');
  assert.equal(A.scene(win,list,.5).draft,'到');
});
test('自定义应用切图重置滚动；更换后的截图可回拖还原',()=>{
  const w={...win,app:'custom',asset:'first'},list=ops([[1,'scroll'],[2,'screen','second']]);
  assert.equal(A.scene(w,list,1).asset,'first');assert.equal(A.scene(w,list,1).offset,1);
  assert.equal(A.scene(w,list,2).asset,'second');assert.equal(A.scene(w,list,2).offset,0);
});
function ops(list){
  return list.map(([t,op,value=''])=>E.event(win.id,'app',t,0,{op,value}));
}
test('联系人各自保留草稿和消息；回拖可以重建原状',()=>{
  const list=ops([[1,'draft','正在路上'],[2,'contact','小林'],[3,'receive','到了吗'],[4,'contact','阿青'],[5,'send']]);
  assert.equal(A.scene(win,list,4).draft,'正在路上');
  assert.equal(A.scene(win,list,5).messages.at(-1).body,'正在路上');
  assert.equal(A.scene(win,list,2.5).messages.length,0);
});
test('标签各自保留历史，后退后重新访问会丢弃前进记录',()=>{
  const list=ops([[1,'visit','A'],[2,'visit','B'],[3,'back'],[4,'visit','C'],[5,'newtab','D'],[6,'nexttab'],[7,'forward']]);
  const {tabs,tab}=A.scene({...win,app:'chrome'},list,7);
  assert.equal(tab,0);assert.deepEqual(tabs[0].history,['你好','A','C']);
  assert.deepEqual(tabs[1].history,['D']);
});
test('YouTube 的暂停、重复播放指令和恢复共用音画时间',()=>{
  const w={...win,app:'youtube'},p=E.blank();p.events=ops([[1,'play'],[2,'play'],[3,'pause'],[5,'play'],[6,'pause']]);
  const spans=A.spans(p,w);
  assert.deepEqual(spans,[{at:1,source:0,length:2},{at:5,source:2,length:1}]);
  assert.deepEqual(A.clock(spans,4),{position:2,playing:false});assert.deepEqual(A.clock(spans,5.5),{position:2.5,playing:true});
});
test('信息流点赞针对当时的帖子，筛选不改变原帖',()=>{
  const w={...win,app:'x'},list=ops([[1,'post','蓝色日常'],[2,'search','蓝色'],[3,'like'],[4,'clear'],[5,'scroll']]);
  const before=A.scene(w,list,3),after=A.scene(w,list,5);
  assert.equal(before.feed.length,1);assert.equal(before.feed[0].liked,true);
  assert.equal(after.feed[0].liked,true);assert.equal(after.feed[after.offset].liked,false);
});
