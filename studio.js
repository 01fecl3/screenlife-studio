const E=Engine, {W,H,FPS,clamp}=E, $=id=>document.getElementById(id);
const canvas=$('view'), ctx=canvas.getContext('2d',{alpha:false});
let appHits=[];
const orderedAppEvents=()=>p.events.filter(e=>e.kind==='app').sort((a,b)=>a.t-b.t);
const videoWindow=w=>w.type==='video'||(w.type==='app'&&w.app==='youtube');
new ResizeObserver(([entry])=>{
  const ring=entry.contentRect, scale=Math.min(ring.width/W,ring.height/H);
  canvas.style.width=Math.floor(W*scale)+'px';canvas.style.height=Math.floor(H*scale)+'px';
}).observe($('canvas-box'));
let p,t=0,sel='',eid='',playing=false,busy=false,drag=null,history=[],media=new Map(),dirty=false,playGeneration=0;
function element(tag,text='',cls=''){
  const el=document.createElement(tag);el.textContent=text;el.className=cls;return el;
}
function btn(text,fn,cls=''){
  const b=element('button',text,cls); b.onclick=fn; return b;
}
function msg(s){$('status').textContent=s;}
function attempt(fn){
  return async(...args)=>{if(busy)return;try{await fn(...args);}catch(e){msg(e.message);}};
}
function poster(){
  const c=document.createElement('canvas');c.width=800;c.height=450;
  const x=c.getContext('2d'),g=x.createLinearGradient(0,0,0,450);
  g.addColorStop(0,'#263852');g.addColorStop(.65,'#b57976');g.addColorStop(1,'#e7ae87');
  x.fillStyle=g;x.fillRect(0,0,800,450);x.fillStyle='#ffe3b4';x.beginPath();x.arc(589,142,35,0,Math.PI*2);x.fill();
  for(let j=0;j<4;j++){
    x.fillStyle=['#696b81','#4f526a','#3c485d','#243744'][j];
    x.beginPath();x.moveTo(0,450);
    for(let i=0;i<=800;i+=10)x.lineTo(i,235+j*41+Math.sin(i/(53+j*11)+j)*35+Math.sin(i/(29+j*7))*12);
    x.lineTo(800,450);x.fill();
  }
  return c.toDataURL('image/jpeg',.85);
}
function demo(){
  const q=E.blank();q.title='示例 · 窗口遮挡与再显露';q.duration=12;
  const a={id:E.uid(),type:'image',name:'傍晚 · 原创示意图',url:poster()};
  const first={...E.win('image'),title:'窗外 · 照片',asset:a.id,x:410,y:115,w:700,h:470};
  const second={...E.win('chat'),title:'聊天 · 家里',x:82,y:188,w:430,h:340,
    text:'妈：到了以后给我发条消息。'};
  q.assets=[a];q.windows=[first,second];
  q.events=[
    E.event(second.id,'click',1,.65,{anchorX:.48,anchorY:.07}),
    E.event(second.id,'move',2,1.4,{x:595,y:157,w:430,h:340}),
    E.event(second.id,'type',3.5,1.7,{text:'我：我到了。窗外天快黑了。'}),
    E.event(second.id,'move',6,1.4,{x:84,y:188,w:430,h:340}),
    E.event(second.id,'type',8,1.4,{text:'我：我到了。'})
  ];return q;
}
const redoStack=[];
function hasEventSpace(count){
  if(p.events.length+count<=1200)return true;
  msg('时间线最多容纳 1200 个事件。可删除已有事件后重试。');
  return false;
}
function snapshot(){
  return {...p,assets:[...p.assets],windows:p.windows.map(w=>({...w})),events:p.events.map(e=>({...e}))};
}
function saveUndo(){history.push(snapshot());if(history.length>25)history.shift();redoStack.length=0;dirty=true;}
function restore(from,to){
  if(!from.length)return;
  stop();to.push(snapshot());p=from.pop();dirty=true;t=Math.min(t,p.duration);eid='';
  if(!p.windows.some(w=>w.id===sel))sel=p.windows.at(-1)?.id||'';
  syncMedia();refresh();
}
function undo(){restore(history,redoStack);}
function discard(){return !dirty||confirm('当前有未保存的修改，确定继续？');}
function setProject(q){stop();p=E.validate(q);t=0;sel=p.windows.at(-1)?.id||'';eid='';history=[];redoStack.length=0;dirty=false;syncMedia();refresh();}
function syncMedia(){
  const live=new Set(p.assets.map(a=>a.id));
  for(const [id,v] of media)if(!live.has(id)){v.pause?.();v.removeAttribute('src');media.delete(id);}
  for(const a of p.assets){
    if(media.get(a.id)?.src===a.url)continue;
    media.get(a.id)?.pause?.();
    const v=element(a.type==='video'?'video':'img');
    if(a.type==='video'){v.preload='auto';v.playsInline=true;v.addEventListener('seeked',render);v.addEventListener('loadeddata',render);}
    else v.onload=render;
    v.onerror=()=>msg('无法解码：'+a.name);
    v.src=a.url;media.set(a.id,v);
  }
}
function shape(x,y,w,h,r,color){
  ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill();
}
function text(s,x,y,color='#f6f7f9',size=21,max){
  ctx.fillStyle=color;ctx.font=size+'px system-ui,sans-serif';
  if(max===undefined)ctx.fillText(s,x,y);else if(max>0)ctx.fillText(s,x,y,max);
}
function imgFit(v,x,y,w,h,cover=false){
  const iw=v.videoWidth||v.naturalWidth, ih=v.videoHeight||v.naturalHeight;
  if(!iw||!ih||(v.tagName==='VIDEO'&&v.readyState<2))return false;
  const s=(cover?Math.max:Math.min)(w/iw,h/ih);
  ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();
  ctx.drawImage(v,x+(w-iw*s)/2,y+(h-ih*s)/2,iw*s,ih*s);ctx.restore();return true;
}
function draw(time, editing){
  appHits=[];
  const g=ctx.createLinearGradient(0,0,W,H);g.addColorStop(0,'#405699');g.addColorStop(.53,'#434671');g.addColorStop(1,'#122b46');
  ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
  const wall=media.get(p.wallpaper);if(wall)imgFit(wall,0,0,W,H,true);
  else{
    ctx.fillStyle='#a29be730';ctx.beginPath();ctx.moveTo(0,570);ctx.bezierCurveTo(420,80,775,660,1280,165);ctx.lineTo(1280,720);ctx.lineTo(0,720);ctx.fill();
    ctx.fillStyle='#8cd6da2b';ctx.beginPath();ctx.moveTo(0,645);ctx.bezierCurveTo(565,235,850,735,1280,372);ctx.lineTo(1280,720);ctx.lineTo(0,720);ctx.fill();
  }
  ctx.fillStyle='#172139a9';ctx.fillRect(0,0,W,34);
  text('◈   桌面     文件     显示',21,23,'#f4f6fb',16);text('21:16',1210,23,'#f4f6fb',16);
  for(let i=0;i<4;i++)shape(554+i*47,654,38,39,11,['#77badc','#a194e8','#72c9a8','#dfad72'][i]);
  const layout=E.state(p,time);
  for(const w of layout){
    if(!w.visible)continue;
    const {x,y,w:ww,h}=editing&&drag?.win===w.id?drag.box:w;
    ctx.save();ctx.shadowColor='#0a1029a3';ctx.shadowBlur=30;ctx.shadowOffsetY=12;
    shape(x,y,ww,h,13,'#eaeef3');ctx.restore();
    ctx.save();ctx.beginPath();ctx.roundRect(x,y,ww,h,13);ctx.clip();
    shape(x,y,ww,38,0,'#d8dee9');
    for(let i=0;i<3;i++){ctx.fillStyle=['#ed7873','#f2bd65','#72c596'][i];ctx.beginPath();ctx.arc(x+15+i*17,y+19,5,0,2*Math.PI);ctx.fill();}
    text(w.title,x+70,y+25,'#27314a',16,ww-76);
    if(w.type==='app'){
      const zones=paintApplication(w,{x,y,w:ww,h},time);
      if(editing)appHits.push(...zones.map(zone=>({...zone,id:w.id})));
    }else if(w.type==='image'||w.type==='video'){
      shape(x,y+38,ww,h-38,0,'#151d29');
      if(!media.has(w.asset)||!imgFit(media.get(w.asset),x,y+38,ww,h-38))text('素材预览',x+17,y+69,'#cbd7e4',17);
    }else{
      shape(x,y+38,ww,h-38,0,w.type==='chat'?'#eef2f1':'#fbf7ee');
      if(w.type==='chat')shape(x+13,y+55,ww-26,Math.min(h-58,75),11,'#cbeed8');
      const lines=[];let line='';
      ctx.font='20px system-ui';
      for(const ch of w.text){if(ch==='\n'||ctx.measureText(line+ch).width>ww-48){lines.push(line);line=ch==='\n'?'':ch;}else line+=ch;}
      lines.push(line);
      lines.forEach((s,i)=>text(s,x+24,y+83+i*27,'#263349',20));
    }
    if(editing&&w.id===sel){
      ctx.strokeStyle='#71e3c8';ctx.lineWidth=4;ctx.strokeRect(x+2,y+2,ww-4,h-4);
      shape(x+ww-18,y+h-18,15,15,2,'#71e3c8');
    }
    ctx.restore();
  }
  const click=p.events.filter(e=>e.kind==='click'&&time>=e.t&&time<e.t+e.d).sort((a,b)=>b.t-a.t)[0];
  const target=click&&layout.find(w=>w.visible&&w.id===click.target);
  if(target){
    const x=target.x+click.anchorX*target.w,y=target.y+click.anchorY*target.h;
    const f=(time-click.t)/click.d;
    ctx.save();ctx.translate(x,y);
    ctx.strokeStyle='rgba(255,255,255,'+(1-f)+')';ctx.lineWidth=2.5;
    ctx.beginPath();ctx.arc(0,0,7+21*f,0,2*Math.PI);ctx.stroke();
    ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(0,22);ctx.lineTo(6,16);ctx.lineTo(11,25);ctx.lineTo(15,23);ctx.lineTo(10,14);ctx.lineTo(18,14);ctx.closePath();
    ctx.fillStyle='#15202b';ctx.strokeStyle='white';ctx.stroke();ctx.fill();ctx.restore();
  }
}
function syncVideos(time,run){
  const used=new Set();
  for(const w of p.windows){
    const v=media.get(w.asset);
    if(v?.tagName!=='VIDEO'||used.has(w.asset))continue;
    used.add(w.asset);v.volume=w.volume;
    if(!Number.isFinite(v.duration))continue;
    const playback=AppScenes.clock(AppScenes.spans(p,w),time);
    const at=clamp(playback.position,0,Math.max(0,v.duration-0.01));
    if(Math.abs(v.currentTime-at)>(run?.23:.025))v.currentTime=at;
    if(run&&playback.playing&&playback.position<v.duration){if(v.paused)v.play().catch(()=>{});}else v.pause();
  }
  for(const [id,video] of media)if(video.tagName==='VIDEO'&&!used.has(id))video.pause();
}
function render(){if(p&&!busy)draw(t,!playing);}
function marker(){
  $('seek').value=t;
  $('clock').value=Math.floor(t/60).toString().padStart(2,'0')+':'+(t%60).toFixed(2).padStart(5,'0');
  document.querySelectorAll('.needle').forEach(n=>n.style.left=(100*t/p.duration)+'%');
}
function seek(value){t=clamp(value,0,p.duration);syncVideos(t,false);marker();render();}
function stop(){
  playing=false;playGeneration++;$('play').textContent='▶ 播放';
  for(const m of media.values())m.pause?.();
}
function play(){
  if(playing){stop();render();return;}
  if(t>=p.duration)seek(0);
  playing=true;$('play').textContent='Ⅱ 暂停';
  const from=t,s=performance.now(),generation=++playGeneration;
  function step(now){
    if(!playing||generation!==playGeneration)return;
    t=Math.min(p.duration,from+(now-s)/1000);syncVideos(t,true);marker();render();
    if(t<p.duration)requestAnimationFrame(step);else{stop();render();}
  }
  requestAnimationFrame(step);
}
function showLists(){
  const a=$('assets'), w=$('windows');a.replaceChildren();w.replaceChildren();
  if(!p.assets.length)a.append(element('p','导入本地图片或短视频。','hint'));
  for(const item of p.assets){
    const row=element('div','','asset-row');
    row.append(btn((item.type==='video'?'▶ ':'▧ ')+item.name,()=>add(item.type,item.id)));
    if(item.type==='image')row.append(btn('壁纸',()=>{saveUndo();p.wallpaper=item.id;refresh();},p.wallpaper===item.id?'active':''));
    a.append(row);
  }
  for(const item of p.windows){
    const row=element('div','','win-row');
    row.append(btn(item.title,()=>select(item.id),item.id===sel?'active':''));w.append(row);
  }
}
function add(type,asset=''){
  if(p.windows.length>=32)return msg('样品最多支持 32 个窗口');
  if(p.assets.find(a=>a.id===asset)?.type==='video'&&p.windows.some(w=>w.asset===asset))
    return msg('样品中同一视频素材仅支持一个播放窗口，可再导入一份副本。');
  saveUndo();const w=E.win(type,p.windows.length%5);w.asset=asset;w.start=t;
  if(type==='chat')w.text='联系人：';
  if(type==='text')w.text='在属性面板修改文字。';
  p.windows.push(w);select(w.id);msg('窗口已添加；左侧素材可继续添加。');
}
function select(id,eventId=''){sel=id;eid=eventId;refresh();}
function addApplication(app){
  if(p.windows.length>=32)return msg('最多支持 32 个窗口');
  stop();saveUndo();const w=E.win('app');Object.assign(w,{app,title:AppScenes.names[app],start:t,x:110,y:81,w:930,h:530,
    person:app==='wechat'?'家里':'影像手记',
    text:({wechat:'到家给我发个消息。',chrome:'journal.example/首页',x:'日常记录：黄昏，河边的第一盏灯亮了。',youtube:'下班以后，沿河走一会儿',custom:'请选择本地界面截图'})[app]});
  p.windows.push(w);select(w.id);
}
function appAction(w,op,initial){
  if(!hasEventSpace(1))return;
  const value=initial??(op==='screen'?p.assets.find(a=>a.type==='image')?.id:AppScenes.defaults[op]||'');
  if(value==null)return msg('请先导入一张界面截图。');
  stop();saveUndo();
  const e=E.event(w.id,'app',t,op==='draft'?1:0,{op,value});p.events.push(e);select(w.id,e.id);
}
function assetSelect(title,w,type){
  const label=element('label',title,'field'),s=element('select');
  s.add(new Option('无', ''));
  for(const a of p.assets.filter(a=>a.type===type))s.add(new Option(a.name,a.id));
  s.value=w.asset;
  s.onchange=()=>{
    if(type==='video'&&s.value&&p.windows.some(other=>other.id!==w.id&&other.asset===s.value)){
      s.value=w.asset;return msg('该视频已绑定另一个窗口。');
    }
    saveUndo();w.asset=s.value;refresh();
  };
  label.append(s);return label;
}
function fld(label,val,fn,{min,max,step=.1,type='text'}={}){
  const l=element('label',label,'field'),i=element(type==='area'?'textarea':'input');
  if(type!=='area')i.type=type;
  if(type==='number'){i.min=min;i.max=max;i.step=step;}
  i.value=val;
  i.onchange=()=>{if(type==='number'&&(i.value===''||!Number.isFinite(Number(i.value)))){i.value=val;return;}saveUndo();fn(type==='number'?clamp(Number(i.value),min,max):i.value);refresh();};
  l.append(i);return l;
}
const num=(l,v,f,min,max)=>fld(l,v,f,{type:'number',min,max});
function ins(){
  const at=$('inspector'),w=p.windows.find(w=>w.id===sel),e=p.events.find(e=>e.id===eid);
  at.replaceChildren();
  if(!w){at.append(fld('工程名称',p.title,v=>p.title=v),element('p','选中画面或时间线上的窗口进行编辑。','hint'));return;}
  at.append(element('div',w.title,'badge'),fld('窗口名称',w.title,v=>w.title=v));
  if(w.type==='app'){
    at.append(fld(w.app==='wechat'?'联系人':'作者 / 来源',w.person,v=>w.person=v),
      fld(w.app==='chrome'?'起始地址':'初始内容',w.text,v=>w.text=v,{type:'area'}),
      assetSelect(videoWindow(w)?'本地视频':'配图 / 截图',w,videoWindow(w)?'video':'image'));
    if(['chrome','youtube'].includes(w.app))at.append(fld(w.app==='chrome'?'页面正文（每行一段）':'推荐视频标题（每行一条）',w.body||'',v=>w.body=v,{type:'area'}));
    const group=element('div','','event-tools');
    for(const op of AppScenes.available[w.app])group.append(btn(AppScenes.actions[op],()=>appAction(w,op)));
    at.append(group);
  }
  if(w.type==='text'||w.type==='chat')at.append(fld('初始文字',w.text,v=>w.text=v,{type:'area'}));
  if(w.type==='video'||w.type==='image'){
    const list=element('label','替换素材','field'),s=element('select');
    for(const a of p.assets.filter(a=>a.type===w.type)){
      const opt=element('option',a.name);opt.value=a.id;s.append(opt);
    }
    s.value=w.asset;
    s.onchange=()=>{if(w.type==='video'&&p.windows.some(x=>x.id!==w.id&&x.asset===s.value)){s.value=w.asset;return msg('这个视频已在另一窗口中使用。');}saveUndo();w.asset=s.value;refresh();};list.append(s);at.append(list);
  }
  if(videoWindow(w))at.append(num('音量（0–1）',w.volume,v=>w.volume=v,0,1));
  at.append(num('初次出现（秒）',w.start,v=>w.start=v,0,p.duration));
  const tools=element('div','','event-tools');
  for(const k of ['front','back','show','hide','click',...(w.type==='text'||w.type==='chat'?['type']:[])]){
    tools.append(btn(E.kinds[k],()=>{
      if(!hasEventSpace(1))return;
      saveUndo();const v=k==='click'?E.event(w.id,k,t,.65,{anchorX:.5,anchorY:.5}):E.event(w.id,k,t,k==='type'?1.4:0,k==='type'?{text:w.text+'…'}:{});
      p.events.push(v);select(w.id,v.id);msg('事件已插入播放头位置。');
    }));
  }
  at.append(tools,btn('删除窗口',()=>{saveUndo();p.windows=p.windows.filter(q=>q.id!==w.id);p.events=p.events.filter(q=>q.target!==w.id);select('');},'danger'));
  if(!e) {at.append(element('p','在 0 秒拖动会修改初始布局；在其他时间拖动会添加一个移动事件。','hint'));return;}
  at.append(element('hr'),element('div',e.kind==='app'?AppScenes.actions[e.op]:E.kinds[e.kind],'badge'));
  if(e.kind==='app'&&Object.hasOwn(AppScenes.defaults,e.op))at.append(fld('操作内容',e.value,v=>e.value=v,{type:'area'}));
  if(e.kind==='app'&&e.op==='screen'){
    const l=element('label','切换后的截图','field'),s=element('select');
    for(const a of p.assets.filter(a=>a.type==='image'))s.add(new Option(a.name,a.id));
    s.value=e.value;s.onchange=()=>{saveUndo();e.value=s.value;refresh();};l.append(s);at.append(l);
  }
  const fields=element('div','','fields');
  fields.append(num('起始秒',e.t,v=>e.t=v,0,p.duration));
  if(['move','type','click'].includes(e.kind)||e.op==='draft')fields.append(num('持续秒',e.d,v=>e.d=v,0,p.duration));
  if(e.kind==='click')for(const [k,label] of [['anchorX','横向位置 %'],['anchorY','纵向位置 %']])fields.append(num(label,Math.round(e[k]*100),v=>e[k]=v/100,0,100));
  if(e.kind==='move')for(const [k,label,min,max] of [['x','目标 X',-900,1270],['y','目标 Y',0,700],['w','宽',90,1280],['h','高',70,720]])fields.append(num(label,Math.round(e[k]),v=>e[k]=v,min,max));
  at.append(fields);
  if(e.kind==='type')at.append(fld('结束时的文字',e.text,v=>e.text=v,{type:'area'}));
  at.append(btn('删除此事件',()=>{saveUndo();p.events=p.events.filter(x=>x.id!==e.id);select(w.id);},'danger'));
}
function tracks(){
  const tl=$('timeline');tl.replaceChildren();
  function lane(name,cls,id){
    const row=element('div','','lane '+cls),label=element('div',name,'lane-name'),body=element('div','','lane-body');
    if(id)label.onclick=()=>select(id);
    row.append(label,body);tl.append(row);
    const needle=element('span','','needle');body.append(needle);
    body.onpointerdown=(ev)=>{
      if(ev.target.closest('.event'))return;
      stop();body.setPointerCapture(ev.pointerId);
      const jump=e=>{const r=body.getBoundingClientRect();seek((e.clientX-r.left)/r.width*p.duration);};
      jump(ev);body.onpointermove=jump;body.onlostpointercapture=()=>body.onpointermove=null;
    };
    return body;
  }
  const ruler=lane('时间 / 秒','ruler','');
  for(let i=0;i<10;i++){const tick=element('span',(p.duration*i/10).toFixed(1),'tick');tick.style.left=i*10+'%';ruler.append(tick);}
  for(const w of [...p.windows].reverse()){
    const items=p.events.filter(e=>e.target===w.id).sort((a,b)=>a.t-b.t),rows=[];
    for(const e of items){
      let row=rows.find(x=>x.end<=e.t);
      if(!row){row={end:0,events:[]};rows.push(row);}
      row.end=e.t+Math.max(p.duration*.027,e.d);row.events.push(e);
    }
    for(const [i,row] of (rows.length?rows:[{events:[]}]).entries()){
      const body=lane(i?'↳ '+w.title:w.title,'',w.id);
      for(const e of row.events){
        const b=btn(e.kind==='app'?AppScenes.actions[e.op]:E.kinds[e.kind],()=>{},'event '+e.kind+(e.id===eid?' selected':''));
        const style=()=>{b.style.left=clamp(e.t/p.duration*100,0,99)+'%';b.style.width=Math.min(100*(1-e.t/p.duration),e.d/p.duration*100)+'%';};
        style();b.title=E.kinds[e.kind]+' · '+e.t+' 秒';body.append(b);
        const edge=element('span','','edge');if(['move','type','click'].includes(e.kind)||e.op==='draft')b.append(edge);
        b.onpointerdown=ev=>{
          if(ev.button!==0)return;
          ev.stopPropagation();stop();sel=w.id;eid=e.id;ins();
          b.focus();b.setPointerCapture(ev.pointerId);const x=ev.clientX,ot=e.t,od=e.d,resize=ev.target===edge;
          let changed=false;
          b.onpointermove=mv=>{
            const d=(mv.clientX-x)/body.getBoundingClientRect().width*p.duration;
            if(Math.abs(mv.clientX-x)<3&&!changed)return;
            if(!changed){saveUndo();changed=true;}
            if(resize)e.d=clamp(Math.round((od+d)*FPS)/FPS,0,p.duration-e.t);
            else e.t=clamp(Math.round((ot+d)*FPS)/FPS,0,Math.max(0,p.duration-e.d));
            style();seek(e.t);ins();
          };
          b.onlostpointercapture=()=>{b.onpointermove=null;seek(e.t);refresh();};
        };
        b.onkeydown=ev=>{if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();seek(e.t);select(w.id,e.id);}};
      }
    }
  }
}
function refresh(){
  $('undo').disabled=!history.length;$('redo').disabled=!redoStack.length;
  const partner=$('partner'),prior=partner.value;
  partner.replaceChildren(...p.windows.filter(w=>w.id!==sel).map(w=>{
    const option=element('option',w.title);option.value=w.id;return option;
  }));
  if([...partner.options].some(o=>o.value===prior))partner.value=prior;
  $('project-name').textContent=p.title;
  $('duration').value=p.duration;$('seek').max=p.duration;
  showLists();ins();tracks();marker();syncVideos(t,playing);render();
}
function xy(ev){const r=canvas.getBoundingClientRect();return {x:(ev.clientX-r.left)*W/r.width,y:(ev.clientY-r.top)*H/r.height};}
canvas.ondblclick=ev=>{
  if(busy||playing)return;
  const {x,y}=xy(ev),w=p.windows.find(w=>w.id===sel);
  const area=appHits.findLast(h=>h.id===sel&&x>=h.x&&x<h.x+h.w&&y>=h.y&&y<h.y+h.h);
  if(area&&w)appAction(w,area.op,area.value);
};
canvas.onpointerdown=ev=>{
  if(ev.button!==0||busy)return;
  stop();const {x,y}=xy(ev);
  const w=E.state(p,t).reverse().find(w=>w.visible&&x>=w.x&&x<=w.x+w.w&&y>=w.y&&y<=w.y+w.h);
  if(!w){select('');return;}
  select(w.id);canvas.setPointerCapture(ev.pointerId);
  drag={win:w.id,resize:x>=w.x+w.w-24&&y>=w.y+w.h-24,x,y,from:w,box:{...w},moved:false};
};
canvas.onpointermove=ev=>{
  if(!drag)return;
  const {x,y}=xy(ev), dx=x-drag.x,dy=y-drag.y,f=drag.from;
  if(Math.hypot(dx,dy)<3&&!drag.moved)return;
  drag.moved=true;
  drag.box=drag.resize?{...f,w:clamp(f.w+dx,90,W),h:clamp(f.h+dy,70,H)}:{...f,x:clamp(f.x+dx,45-f.w,W-45),y:clamp(f.y+dy,34,H-40)};
  render();
};
canvas.onlostpointercapture=()=>{
  if(!drag)return;
  const {win,box,moved}=drag;drag=null;
  if(!moved){render();return;}
  const w=p.windows.find(w=>w.id===win),g={x:Math.round(box.x),y:Math.round(box.y),w:Math.round(box.w),h:Math.round(box.h)};
  const initial=t<.015&&!p.events.some(e=>e.target===win&&e.kind==='move'&&e.t===0);
  if(!initial&&!hasEventSpace(1)){render();return;}
  saveUndo();
  if(initial)Object.assign(w,g);
  else{
    const d=Math.min(.6,p.duration-t),e=E.event(win,'move',t,d,g);p.events.push(e);eid=e.id;seek(t+d);
  }
  refresh();
};
function preset(kind){
  stop();const current=E.state(p,t),a=current.find(w=>w.id===sel&&w.visible),b=current.find(w=>w.id===$('partner').value&&w.visible);
  if(!a||(!b&&kind!=='stack'))return msg('请选中可见窗口，并准备另一扇可见窗口。');
  if(kind==='stack'&&videoWindow(a)&&a.asset)return msg('含视频的窗口需分别绑定素材。');
  const span=kind==='cover'?3.6:1.3;
  if(t+span>p.duration&&t+span>120)return msg('样品的时间线最长 120 秒。');
  if(kind==='stack'&&p.windows.length>29)return msg('窗口数量已接近上限。');
  if(!hasEventSpace(kind==='cover'?3:kind==='side'?2:0))return;
  saveUndo();p.duration=Math.max(p.duration,Math.ceil(t+span));
  const go=(w,at,d,x,y,ww=w.w,h=w.h)=>E.event(w.id,'move',at,d,{x,y,w:ww,h});
  if(kind==='cover'){
    const x=clamp(b.x+b.w*.25,24,W-a.w-16),y=clamp(b.y+26,34,Math.max(34,H-a.h-16));
    const target=Math.abs(a.x-x)+Math.abs(a.y-y)<25?{x:b.x+b.w-54,y:b.y+45}:{x:a.x,y:a.y};
    p.events.push(E.event(a.id,'front',t),go(a,t,.75,x,y),go(a,t+2.5,.85,target.x,target.y));
  }else if(kind==='side'){
    p.events.push(go(a,t,.75,45,125,575,450),go(b,t,.75,660,125,575,450));
  }else for(let i=1;i<=3;i++){
    const id=E.uid();
    p.windows.push({...a,id,title:a.title+' · '+(i+1),start:t+i*.32,x:clamp(a.x+35*i,10,W-80),y:clamp(a.y+24*i,35,H-45)});
  }
  refresh();msg('预设已插入。可在时间线上继续修改。');
}
async function videoAt(v,at){
  if(v.error)throw Error('有视频无法解码');
  if(v.readyState<2){
    await waitEvent(v,'loadeddata');
  }
  const goal=clamp(at,0,Math.max(0,v.duration-.015));
  if(Math.abs(v.currentTime-goal)>.008){const done=waitEvent(v,'seeked');v.currentTime=goal;await done;}
  else if(v.seeking)await waitEvent(v,'seeked');
}
function waitEvent(v,name){
  return new Promise((res,rej)=>{
    const fin=e=>{clearTimeout(timer);v.removeEventListener(name,fin);v.removeEventListener('error',fin);e?.type===name?res():rej(Error('读取视频帧失败：请尝试 H.264 MP4'));};
    const timer=setTimeout(fin,3500);v.addEventListener(name,fin);v.addEventListener('error',fin);
  });
}
async function prepareFrame(time){
  await Promise.all(p.windows.map(async w=>{
    const v=media.get(w.asset);
    if(videoWindow(w)&&v)await videoAt(v,AppScenes.clock(AppScenes.spans(p,w),time).position);
  }));
  draw(time,false);
}
async function exportFilm(){
  stop();E.validate(p);const pos=t;
  busy=true;document.querySelector('main').inert=true;document.querySelector('header').inert=true;
  const progress=$('progress');let started=false;
  try{
    started=await local.begin(p);if(!started)return;
    const images=new Set([p.wallpaper,...p.windows.filter(w=>w.type==='image'||(w.type==='app'&&!videoWindow(w))).map(w=>w.asset),...p.events.filter(e=>e.kind==='app'&&e.op==='screen').map(e=>e.value)]);
    for(const id of images){
      if(!id)continue;
      try{await media.get(id).decode();}
      catch{throw Error('无法导出图片：'+p.assets.find(a=>a.id===id)?.name);}
    }
    progress.hidden=false;
    const n=Math.ceil(p.duration*FPS);
    for(let i=0;i<n;i++){
      await prepareFrame(i/FPS);
      const png=await new Promise(r=>canvas.toBlob(r,'image/png'));
      await local.frame(await png.arrayBuffer());
      progress.value=(i+1)/n;
      if(i%15===0)msg('正在生成画面 '+(i+1)+' / '+n);
    }
    msg('正在编码与混音…');const out=await local.finish();
    msg('已导出：'+out);
  }catch(e){if(started)await local.abort().catch(()=>{});throw e;}
  finally{busy=false;progress.hidden=true;document.querySelector('main').inert=false;document.querySelector('header').inert=false;seek(pos);}
}
$('new').onclick=()=>{if(discard())setProject(E.blank());};
$('demo').onclick=()=>{if(discard())setProject(demo());};
$('tour').onclick=attempt(async()=>{if(discard()){setProject(await local.tour());msg('播放演示，或在时间线上选择应用操作进行修改。');}});
$('open').onclick=attempt(async()=>{if(!discard())return;const q=await local.open();if(q){setProject(q);msg('已打开工程。');}});
$('save').onclick=attempt(async()=>{if(await local.save(p)){dirty=false;msg('工程已保存，包含所选素材。');}});
$('undo').onclick=undo;$('export').onclick=attempt(exportFilm);
$('redo').onclick=()=>restore(redoStack,history);
window.addEventListener('beforeunload',event=>{if(dirty){event.preventDefault();event.returnValue=false;}});
$('import').onclick=attempt(async()=>{
  const assets=await local.import();if(!assets.length)return;
  if(p.assets.length+assets.length>32||JSON.stringify(p).length+JSON.stringify(assets).length>117*1024*1024)throw Error('素材已超过样品工程容量');
  saveUndo();p.assets.push(...assets);syncMedia();refresh();msg('点击左侧素材即可添加到当前画面。');
});
$('seek').oninput=e=>{stop();seek(+e.target.value);};
$('home').onclick=()=>{stop();seek(0);};$('play').onclick=play;
$('duration').onchange=e=>{
  const v=Number(e.target.value);
  if(v>=1&&v<=120){saveUndo();p.duration=v;t=Math.min(t,v);}refresh();
};
document.querySelectorAll('[data-add]').forEach(b=>b.onclick=()=>add(b.dataset.add));
for(const [key,title] of Object.entries(AppScenes.names))$('app-library').append(btn(title,()=>addApplication(key)));
for(const k of ['cover','side','stack'])$(k).onclick=()=>preset(k);
window.addEventListener('keydown',ev=>{
  if(busy||/^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(ev.target.tagName))return;
  if(ev.code==='Space'){ev.preventDefault();play();}
  if((ev.metaKey||ev.ctrlKey)&&ev.key.toLowerCase()==='z'){ev.preventDefault();ev.shiftKey?restore(redoStack,history):undo();}
});
setProject(demo());
globalThis.StudioSmoke={
  async authoring(){
    for(const [key,title] of Object.entries(AppScenes.names)){
      [...$('app-library').children].find(button=>button.textContent===title).click();
      const window=p.windows.at(-1);
      if(window.app!==key)throw Error('新建应用失败：'+title);
      const op=AppScenes.available[key].find(op=>op!=='screen');
      [...$('inspector').querySelectorAll('button')].find(button=>button.textContent===AppScenes.actions[op]).click();
      if(p.events.at(-1).op!==op)throw Error('应用事件未写入：'+title);
    }
    const tour=await local.tour();setProject(tour);
    seek(11.5);
    if(!E.state(p,t).find(w=>w.app==='youtube'&&w.visible))throw Error('内置演示工程未恢复');
    setProject(demo());
  },
  ready:async()=>{
    await media.get(p.assets[0].id).decode();draw(0,true);
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  },
  project:url=>{
    if(url){
      const a={id:E.uid(),type:'video',name:'test.mp4',url};
      p.assets.push(a);Object.assign(p.windows[0],{type:'video',asset:a.id});
    }
    const base=p.assets[0];p.wallpaper=base.id;
    $('cover').click();const last=p.events.at(-1);
    if(last?.kind!=='move'||last.t!==2.5)throw Error('叠放预设没有生成事件');
    const total=p.events.length;
    $('undo').click();$('redo').click();
    if(p.events.length!==total||p.events.at(-1).id!==last.id)throw Error('重做未恢复预设');
    p.events=p.events.slice(-3);p.duration=4;refresh();
    $('seek').value=1.2;$('seek').dispatchEvent(new Event('input'));
    if(Math.abs(t-1.2)>.04||document.querySelectorAll('.event').length!==3)throw Error('时间线未显示生成的动作');
    seek(0);return p;
  },
  reopen:q=>setProject(q),
  async roundTrip(){
    if(!await local.save(p))throw Error('测试工程保存失败');
    const restored=await local.open();
    if(JSON.stringify(restored)!==JSON.stringify(p))throw Error('重新打开后的工程不同');
    setProject(restored);
    await exportFilm();
  },
  example:()=>JSON.stringify(demo(),null,2),
  frame:async i=>{await prepareFrame(i/FPS);return canvas.toDataURL('image/png').split(',')[1];}
};
