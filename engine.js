(function (root) {
  const apps=typeof module!=='undefined'?require('./apps.js'):root.AppScenes;
  const W=1280,H=720,FPS=30;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const uid=()=>globalThis.crypto.randomUUID();
  const kinds={move:'移动 / 缩放',front:'置顶',back:'置底',show:'打开',hide:'关闭',type:'打字 / 删除',click:'光标点击',app:'应用操作'};
  function blank(){
    return {version:1,title:'未命名工程',duration:12,wallpaper:'',assets:[],windows:[],events:[]};
  }
  function win(type='text', i=0){
    return {id:uid(),title:type==='video'?'视频':type==='image'?'照片':type==='chat'?'聊天':'备忘录',type,
      x:100+i*33,y:120+i*25,w:580,h:360,text:'',asset:'',start:0,volume:0.8};
  }
  function event(id,kind,t,d=0,data={}){
    return {id:uid(),target:id,kind,t,d,...data};
  }
  const segmenter=new Intl.Segmenter(undefined,{granularity:'grapheme'});
  function editText(source,destination,fraction){
    if(fraction<=0)return source;
    if(fraction>=1)return destination;
    const split=s=>Array.from(segmenter.segment(s),part=>part.segment);
    const before=split(source),after=split(destination);
    let shared=0;
    while(shared<before.length&&before[shared]===after[shared])shared++;
    const removals=before.length-shared;
    const steps=Math.floor((removals+after.length-shared)*fraction);
    return steps<=removals?before.slice(0,before.length-steps).join(''):after.slice(0,shared+steps-removals).join('');
  }
  function state(p,t){
    const ws=new Map(p.windows.map(w=>[w.id,{...w,visible:t>=w.start}]));
    const order=p.windows.map(w=>w.id);
    const transitions=new Map();
    const fields={move:['x','y','w','h'],type:['text']};
    function advance(to){
      for(const [key,{e,w,from}] of transitions){
        const f=e.d ? clamp((to-e.t)/e.d,0,1):1;
        for(const k of fields[e.kind]){
          if(e[k]===undefined)continue;
          if(k==='text'){
            w[k]=editText(from[k],e[k],f);
          }else w[k]=from[k]+(e[k]-from[k])*(f*f*(3-2*f));
        }
        if(f===1) transitions.delete(key);
      }
    }
    for(const e of [...p.events].sort((a,b)=>a.t-b.t)){
      if(e.t>t) break;
      const w=ws.get(e.target); if(!w)continue;
      advance(e.t);
      if(fields[e.kind]){
        transitions.set(e.target+':'+e.kind,{e,w,from:{...w}});
      }else if(e.kind==='show'||e.kind==='hide') w.visible=e.kind==='show';
      else if(e.kind==='front'||e.kind==='back'){
        order.splice(order.indexOf(w.id),1);
        e.kind==='front'?order.push(w.id):order.unshift(w.id);
      }
    }
    advance(t);
    return order.map(id=>ws.get(id));
  }
  function validate(p){
    if(p?.version!==1||typeof p.title!=='string'||!Number.isFinite(p.duration)||p.duration<1||p.duration>120||
      !Array.isArray(p.assets)||!Array.isArray(p.windows)||!Array.isArray(p.events)||
      p.assets.length>32||p.windows.length>32||p.events.length>1200) throw Error('不支持的工程或超出样品容量');
    const assetIds=new Map();
    for(const a of p.assets){
      if(!a||typeof a.id!=='string'||assetIds.has(a.id)||typeof a.name!=='string'||
        !['image','video'].includes(a.type)||
        !(a.type==='image'?/^data:image\/(png|jpeg|webp|gif);base64,/:/^data:video\/(mp4|webm|quicktime);base64,/).test(a.url))
        throw Error('工程含不受支持的素材');
      const payload=a.url.slice(a.url.indexOf(',')+1);
      if(payload.length===0||payload.length%4!==0||!/^[A-Za-z0-9+/]+={0,2}$/.test(payload))
        throw Error('素材「'+a.name+'」的数据不完整');
      assetIds.set(a.id,a.type);
    }
    if(p.wallpaper&&assetIds.get(p.wallpaper)!=='image')throw Error('壁纸需要引用图片素材');
    const ids=new Set();
    const videos=new Set();
    for(const w of p.windows){
      if(!w||typeof w.id!=='string'||ids.has(w.id)||!['image','video','text','chat','app'].includes(w.type)||
        typeof w.title!=='string'||typeof w.text!=='string'||(w.asset&&!assetIds.has(w.asset))||
        !['x','y','w','h','start','volume'].every(k=>Number.isFinite(w[k]))||
        w.w<90||w.h<70||w.start<0||w.volume<0||w.volume>1) throw Error('工程含无效窗口');
      ids.add(w.id);
      if(['image','video'].includes(w.type)&&assetIds.get(w.asset)!==w.type)
        throw Error('窗口「'+w.title+'」的素材缺失或类型不匹配');
      if(w.type==='app'&&(!Object.hasOwn(apps.names,w.app)||typeof w.person!=='string'||(w.body!==undefined&&typeof w.body!=='string')||
        (w.asset&&assetIds.get(w.asset)!==(w.app==='youtube'?'video':'image'))))throw Error('应用模板名称或素材类型无效');
      if(w.type==='video'||(w.type==='app'&&w.app==='youtube'&&w.asset)){
        if(videos.has(w.asset))throw Error('同一视频不能同时绑定多个播放窗口');
        videos.add(w.asset);
      }
    }
    const evs=new Set();
    for(const e of p.events){
      if(!e||typeof e.id!=='string'||evs.has(e.id)||!ids.has(e.target)||!Object.hasOwn(kinds,e.kind)||
        !Number.isFinite(e.t)||!Number.isFinite(e.d)||e.t<0||e.d<0||e.t>120||e.d>120||
        (e.kind==='move'&&(!['x','y','w','h'].every(k=>Number.isFinite(e[k]))||e.w<90||e.h<70))||
        (e.kind==='type'&&typeof e.text!=='string')||
        (e.kind==='click'&&![e.anchorX,e.anchorY].every(n=>Number.isFinite(n)&&n>=0&&n<=1))) throw Error('工程含无效时间线事件');
      evs.add(e.id);
      if(e.kind==='app'){
        const w=p.windows.find(w=>w.id===e.target);
        if(w.type!=='app'||!apps.available[w.app].includes(e.op)||typeof e.value!=='string'||
          (e.op==='screen'&&assetIds.get(e.value)!=='image'))throw Error('应用事件或截图引用无效');
      }
    }
    return p;
  }
  const api={W,H,FPS,blank,win,event,state,validate,kinds,clamp,uid};
  if(typeof module!=='undefined')module.exports=api; else root.Engine=api;
})(globalThis);
