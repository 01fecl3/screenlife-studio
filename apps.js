(function(root){
  const names={wechat:'微信',chrome:'Google Chrome',x:'X',youtube:'YouTube',custom:'自定义应用'};
  const actions={
    contact:'切换会话',draft:'输入草稿',send:'发送消息',receive:'收到消息',photo:'收到图片',
    expand:'放大图片',dismiss:'关闭预览',visit:'访问地址',back:'后退',forward:'前进',
    newtab:'新建标签',nexttab:'下一标签',picktab:'选择标签',closeTab:'关闭标签',scroll:'向下滚动',up:'向上滚动',
    post:'发布帖子',like:'点赞 / 取消',bookmark:'收藏 / 取消',search:'搜索',clear:'清除搜索',
    play:'播放视频',pause:'暂停视频',subscribe:'订阅 / 取消',comment:'发表评论',watch:'打开视频',
    screen:'更换截图',zoom:'放大 / 还原'
  };
  const available={
    wechat:['contact','draft','send','receive','photo','expand','dismiss'],
    chrome:['visit','back','forward','newtab','nexttab','picktab','closeTab','scroll','up'],
    x:['post','like','bookmark','search','clear','scroll','up'],
    youtube:['search','watch','play','pause','subscribe','like','comment','scroll','up'],
    custom:['screen','zoom','scroll','up']
  };
  const defaults={contact:'摄影小组',draft:'路上见。',send:'',receive:'到哪里了？',visit:'travel.example/notes',newtab:'地图',picktab:'1',post:'刚刚路过这里。',search:'日常',comment:'喜欢这个镜头。'};
  const page=value=>({history:[value],index:0,offset:0});
  function scene(w,events,time){
    let contact=w.person||'家里', query='',draft='',typing=null,expanded=false,tab=0,offset=0,zoom=false,asset=w.asset;
    const chats=new Map([[contact,[{body:w.text,mine:false}]]]),drafts=new Map();
    const tabs=[page(w.text||'新标签页')], posts=[w.text,'沿河散步时，看见了昨天拍照的地方。','把一路的照片整理在这里。'].map(body=>({body,liked:false,saved:false}));
    const comments=[];let liked=false,subscribed=false;
    function advanceDraft(at){
      if(!typing)return;
      const count=typing.letters.length;
      const progress=Math.max(0,Math.min(1,(at-typing.t)/typing.d));
      draft=typing.letters.slice(0,Math.floor(count*progress)).join('');
      if(progress===1)typing=null;
    }
    for(const e of events){
      if(e.kind!=='app'||e.target!==w.id||e.t>time)continue;
      advanceDraft(e.t);
      const value=e.value,active=tabs[tab];
      const feed=posts.filter(post=>!query||post.body.includes(query));
      const current=feed[Math.min(offset,feed.length-1)];
      switch(e.op){
        case 'contact': typing=null;drafts.set(contact,draft);contact=value||contact;draft=drafts.get(contact)||'';if(!chats.has(contact))chats.set(contact,[]);expanded=false;break;
        case 'draft':
          typing=e.d>0?{t:e.t,d:e.d,letters:Array.from(new Intl.Segmenter().segment(value),s=>s.segment)}:null;
          draft=typing?'':value;break;
        case 'send':typing=null;if(value||draft){chats.get(contact).push({body:value||draft,mine:true});draft='';}break;
        case 'receive':chats.get(contact).push({body:value,mine:false});break;
        case 'photo':chats.get(contact).push({image:true,mine:false});break;
        case 'expand':expanded=true;break;
        case 'dismiss':expanded=false;break;
        case 'visit':active.history.splice(active.index+1,Infinity,value);active.index++;active.offset=0;break;
        case 'back':active.index=Math.max(0,active.index-1);active.offset=0;break;
        case 'forward':active.index=Math.min(active.history.length-1,active.index+1);active.offset=0;break;
        case 'newtab':tabs.push(page(value||'新标签页'));tab=tabs.length-1;break;
        case 'nexttab':tab=(tab+1)%tabs.length;break;
        case 'picktab':tab=Math.max(0,Math.min(tabs.length-1,(parseInt(value,10)||1)-1));break;
        case 'closeTab':tabs.splice(tab,1);if(!tabs.length)tabs.push(page('新标签页'));tab=Math.min(tab,tabs.length-1);break;
        case 'post':posts.unshift({body:value,liked:false,saved:false});offset=0;break;
        case 'like':if(w.app==='youtube')liked=!liked;else if(current)current.liked=!current.liked;break;
        case 'bookmark':if(current)current.saved=!current.saved;break;
        case 'search':query=value;offset=0;break;
        case 'clear':query='';offset=0;break;
        case 'watch':query='';offset=0;break;
        case 'scroll':case 'up':{
          const delta=e.op==='up'?-1:1;
          if(w.app==='chrome')active.offset=Math.max(0,Math.min(2,active.offset+delta));
          else offset=Math.max(0,Math.min(w.app==='x'?Math.max(0,feed.length-1):w.app==='youtube'?1:4,offset+delta));
          break;
        }
        case 'subscribe':subscribed=!subscribed;break;
        case 'comment':comments.unshift(value);offset=1;break;
        case 'screen':asset=value;offset=0;break;
        case 'zoom':zoom=!zoom;break;
      }
    }
    advanceDraft(time);
    const feed=posts.filter(post=>!query||post.body.includes(query));
    return {contact,contacts:[...chats.keys()],messages:chats.get(contact),draft,expanded,tabs,tab,feed,offset,query,liked,subscribed,comments,asset,zoom};
  }
  function spans(p,w){
    if(w.type==='video')return w.start<p.duration?[{at:w.start,source:0,length:p.duration-w.start}]:[];
    if(w.app!=='youtube')return [];
    const list=p.events.filter(e=>e.target===w.id&&e.kind==='app'&&['play','pause','search','watch'].includes(e.op)).sort((a,b)=>a.t-b.t);
    let start=null,source=0;const result=[];
    for(const e of [...list,{op:'pause',t:p.duration}]){
      const end=Math.min(p.duration,Math.max(w.start,e.t));
      if((e.op==='play'||e.op==='watch')&&start===null)start=end;
      if((e.op==='pause'||e.op==='search')&&start!==null){
        if(end>start){result.push({at:start,source,length:end-start});source+=end-start;}
        start=null;
      }
    }
    return result;
  }
  function clock(spans,time){
    let position=0;
    for(const s of spans){
      if(time<s.at)break;
      position=s.source+Math.min(s.length,time-s.at);
      if(time<s.at+s.length)return {position,playing:true};
    }
    return {position,playing:false};
  }
  const api={names,actions,available,defaults,scene,spans,clock};
  if(typeof module!=='undefined')module.exports=api;else root.AppScenes=api;
})(globalThis);
