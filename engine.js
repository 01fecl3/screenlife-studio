(function (root) {
  const W=1280,H=720,FPS=30;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const uid=()=>globalThis.crypto.randomUUID();
  const kinds={move:'移动 / 缩放',front:'置顶',back:'置底',show:'打开',hide:'关闭',type:'打字 / 删除',click:'光标点击'};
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
            const src=Array.from(from[k]||''), dst=Array.from(e[k]);
            w[k]=(dst.length<src.length && from[k].startsWith(e[k])?src.slice(0,src.length-Math.floor((src.length-dst.length)*f)):dst.slice(0,Math.floor(dst.length*f))).join('');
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
    const assetIds=new Set();
    for(const a of p.assets){
      if(!a||typeof a.id!=='string'||assetIds.has(a.id)||typeof a.name!=='string'||
        !['image','video'].includes(a.type)||
        !(a.type==='image'?/^data:image\/(png|jpeg|webp|gif);base64,/:/^data:video\/(mp4|webm|quicktime);base64,/).test(a.url))
        throw Error('工程含不受支持的素材');
      assetIds.add(a.id);
    }
    if(p.wallpaper&&!assetIds.has(p.wallpaper))throw Error('工程缺少壁纸');
    const ids=new Set();
    for(const w of p.windows){
      if(!w||typeof w.id!=='string'||ids.has(w.id)||!['image','video','text','chat'].includes(w.type)||
        typeof w.title!=='string'||typeof w.text!=='string'||(w.asset&&!assetIds.has(w.asset))||
        !['x','y','w','h','start','volume'].every(k=>Number.isFinite(w[k]))||
        w.w<90||w.h<70||w.start<0||w.volume<0||w.volume>1) throw Error('工程含无效窗口');
      ids.add(w.id);
    }
    const evs=new Set();
    for(const e of p.events){
      if(!e||typeof e.id!=='string'||evs.has(e.id)||!ids.has(e.target)||!Object.hasOwn(kinds,e.kind)||
        !Number.isFinite(e.t)||!Number.isFinite(e.d)||e.t<0||e.d<0||e.t>120||e.d>120||
        (e.kind==='move'&&(!['x','y','w','h'].every(k=>Number.isFinite(e[k]))||e.w<90||e.h<70))||
        (e.kind==='type'&&typeof e.text!=='string')||
        (e.kind==='click'&&![e.anchorX,e.anchorY].every(n=>Number.isFinite(n)&&n>=0&&n<=1))) throw Error('工程含无效时间线事件');
      evs.add(e.id);
    }
    return p;
  }
  const api={W,H,FPS,blank,win,event,state,validate,kinds,clamp,uid};
  if(typeof module!=='undefined')module.exports=api; else root.Engine=api;
})(globalThis);
