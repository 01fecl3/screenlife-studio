// App surfaces share one layout coordinate system in the preview and the film.
// The editor converts these hit regions back to canvas coordinates on a double click.
function paintApplication(w,box,time){
  const {x,y,w:width,h:height}=box;
  const scene=AppScenes.scene(w,orderedAppEvents(),time);
  const hits=[];
  ctx.save();ctx.translate(x,y+38);ctx.scale(width/800,(height-38)/420);
  ctx.beginPath();ctx.rect(0,0,800,420);ctx.clip();
  const ink='#202327',muted='#66717d',line='#e1e6ec',blue='#2874ca';
  const rect=(a,b,c,d,col,r=0)=>shape(a,b,c,d,r,col);
  function label(s,a,b,size=15,col=ink,max=720,bold=false){
    ctx.fillStyle=col;ctx.font=(bold?'600 ':'')+size+'px system-ui,sans-serif';
    const value=String(s||'');ctx.save();ctx.beginPath();ctx.rect(a,b-size-4,max,size+10);ctx.clip();ctx.fillText(value,a,b);ctx.restore();
  }
  function hit(op,a,b,c,d,value){hits.push({op,value,x:x+a*width/800,y:y+38+b*(height-38)/420,w:c*width/800,h:d*(height-38)/420});}
  function pill(op,s,a,b,c,bg='#edf1f4',fg=ink){
    rect(a,b,c,30,bg,15);label(s,a+10,b+20,13,fg,c-15,true);hit(op,a,b,c,30);
  }
  function visual(id,a,b,c,d){
    const src=media.get(id);
    if(src&&imgFit(src,a,b,c,d,true))return;
    const grad=ctx.createLinearGradient(a,b,a+c,b+d);
    grad.addColorStop(0,'#264c61');grad.addColorStop(.6,'#699e94');grad.addColorStop(1,'#e6af82');
    rect(a,b,c,d,grad);
    ctx.save();ctx.beginPath();ctx.rect(a,b,c,d);ctx.clip();
    for(let i=0;i<3;i++){
      ctx.fillStyle=['#427577','#365d6d','#203d50'][i];ctx.beginPath();ctx.moveTo(a,b+d);
      for(let j=0;j<=32;j++)ctx.lineTo(a+c*j/32,b+d*(.48+i*.15+.10*Math.sin(j*.32+i)));
      ctx.lineTo(a+c,b+d);ctx.fill();
    }ctx.restore();
  }
  rect(0,0,800,420,'#fff');
  if(w.app==='wechat'){
    rect(0,0,55,420,'#2c3032');rect(11,14,33,33,'#85ae9c',7);label('我',18,37,15,'white');
    label('●',17,86,21,'#6ee190');label('☷',17,126,22,'#bec4c5');label('☆',16,168,22,'#bec4c5');
    rect(55,0,182,420,'#f1f2f3');rect(66,13,151,29,'#e1e4e6',5);label('⌕   搜索',75,33,13,muted);
    scene.contacts.slice(-6).forEach((name,i)=>{const top=55+i*57;rect(55,top,182,55,name===scene.contact?'#dadddf':'#f1f2f3');rect(66,top+9,34,34,'#a5b7ca',6);label(name.slice(0,1),76,top+32);label(name,110,top+23,15,ink,118,true);label('聊天记录',110,top+42,12,muted);hit('contact',55,top,182,55,name);});
    rect(237,0,563,420,'#f6f6f6');label(scene.contact,258,31,19,ink,460,true);rect(237,48,563,1,line);
    const msgs=scene.messages.slice(-4);msgs.forEach((m,i)=>{
      const top=65+i*59;const len=m.image?92:Math.max(70,Math.min(380,Array.from(m.body).length*16+23));
      const left=m.mine?742-len:290;
      rect(m.mine?752:248,top,31,31,m.mine?'#80aa95':'#b1bfcd',6);label((m.mine?'我':scene.contact).slice(0,1),m.mine?760:257,top+21);
      if(m.image){visual(w.asset,left,top,88,49);hit('expand',left,top,88,49);}
      else{rect(left,top,len,36,m.mine?'#9be978':'#fff',7);label(m.body,left+10,top+24,15,ink,len-18);}
    });
    rect(237,311,563,109,'#fff');rect(237,311,563,1,line);label('☺     ▧     ✂',254,336,16,muted);label(scene.draft,255,370,16,ink,500);
    pill('send','发送',719,380,65,'#e7f4e7','#188142');
    if(scene.expanded){rect(237,48,563,263,'#202425');visual(w.asset,277,58,480,241);pill('dismiss','关闭',728,60,58);}
  }else if(w.app==='chrome'){
    rect(0,0,800,40,'#dce5f1');const visibleTabs=scene.tabs.slice(Math.max(0,scene.tab-3),Math.max(0,scene.tab-3)+4);
    visibleTabs.forEach((tab,i)=>{const left=10+i*167;rect(left,6,162,34,tab===scene.tabs[scene.tab]?'white':'#cbd6e4',8);label(tab.history[tab.index],left+11,28,13,ink,125);});
    pill('newtab','＋',692,6,37);visibleTabs.forEach((tab,i)=>hit('picktab',10+i*167,6,162,32,String(scene.tabs.indexOf(tab)+1)));
    label('‹',13,72,28);hit('back',0,41,36,42);label('›',48,72,28);hit('forward',37,41,36,42);
    const tab=scene.tabs[scene.tab],address=tab.history[tab.index],section=tab.offset;
    rect(86,46,666,32,'#edf1f7',16);label(address,109,68,15,ink,610);hit('visit',86,46,666,32);
    rect(0,86,800,1,line);label('阅读记录',35,118,13,blue);label(address,35,164,28,ink,728,true);
    const rows=['概览','相关资料','延伸阅读'];
    visual(w.asset,35,185,308,176);label(rows[section],366,215,22,ink,390,true);
    label(w.person||'本地页面',367,250,16,muted,375);
    const paragraphs=(w.body||'从旧桥出发，沿河向西。\n日落前，桥头还能看见最后一束光。\n镜头笔记：记下时间、天气和机位。').split('\n');
    paragraphs.slice(section,section+4).forEach((s,i)=>label(s,367,280+i*22,14,ink,394));
    pill('scroll','下一段 ↓',676,370,91);
  }else if(w.app==='x'){
    rect(0,0,150,420,'#fafbfc');label('𝕏',24,45,32);['主页','探索','书签','个人资料'].forEach((s,i)=>label(s,26,91+i*41,17));
    pill('post','发布帖子',18,290,110,'#17212a','white');
    rect(150,0,1,420,line);label('为你推荐',177,33,18,ink,170,true);rect(179,44,69,3,'#2797df',2);rect(151,49,649,1,line);
    rect(555,9,219,31,'#f1f4f6',16);label(scene.query||'⌕  搜索',571,31,14,muted,180);hit('search',555,9,219,31);
    const post=scene.feed[scene.offset];if(post){
      rect(171,67,40,40,'#a2b8c4',20);label('●',184,92,15,'white');label(w.person,225,85,16,ink,350,true);
      label('@studio   ·   现在',225,104,13,muted);label(post.body,224,141,18,ink,542);
      visual(w.asset,223,159,520,146);
      pill('like',post.liked?'♥ 已点赞':'♡ 点赞',219,317,104,'#fcf0f4',post.liked?'#c82166':ink);
      pill('bookmark',post.saved?'已收藏':'收藏',340,317,91);
      rect(151,363,649,1,line);label(scene.feed[scene.offset+1]?.body||'已到末尾',222,396,16,muted,525);
    }else label('没有匹配的帖子',222,130,20,muted);
  }else if(w.app==='youtube'){
    rect(19,14,37,25,'#f03',7);label('▶',31,32,13,'white');label('YouTube',64,35,23,ink,140,true);
    rect(272,11,330,32,'#f4f4f4',16);label('⌕   '+(scene.query||'搜索'),291,32,14,muted);hit('search',272,11,330,32);
    if(scene.query){
      label('搜索结果',25,86,16,muted);
      visual(w.asset,25,108,341,192);label(w.text,392,149,22,ink,376,true);
      label(w.person,392,186,16,muted);pill('watch','▶  打开视频',390,223,126);hit('watch',25,108,341,192);
    }else if(!scene.offset){
      rect(20,59,522,238,'#141923',10);visual(w.asset,24,63,514,230);
      const play=AppScenes.clock(AppScenes.spans(p,w),time);
      rect(24,260,514,33,'#20242cd9');rect(35,263,484,2,'#9da2a6');const duration=media.get(w.asset)?.duration;
      rect(35,263,484*clamp(play.position/(duration||p.duration),0,1),3,'#f23');
      label((play.playing?'Ⅱ':'▶')+'     '+Math.floor(Math.min(play.position,duration||Infinity))+' s',40,285,14,'white');hit(play.playing?'pause':'play',24,64,514,230);
      label(w.text,20,331,21,ink,520,true);label(w.person,22,365,15);pill('subscribe',scene.subscribed?'已订阅':'订阅',188,344,86,'#202124','white');pill('like',scene.liked?'♥ 已点赞':'♡ 喜欢',300,344,95);
      const titles=(w.body||'黄昏散步记录\n河岸的另一个角度\n周末剪辑笔记').split('\n');
      titles.slice(0,3).forEach((s,i)=>{const top=64+i*83;visual('',560,top,99,62);rect(623,top+42,33,17,'#12151acc',3);label(['2:14','4:08','3:26'][i],626,top+55,10,'#fff');label(s,668,top+21,13,ink,127,true);label(w.person,668,top+43,12,muted,125);});
      pill('scroll','评论 ↓',691,358,81);
    }else{label('评论  '+scene.comments.length,27,99,25,ink,350,true);pill('comment','添加评论',567,72,112);pill('up','↑ 视频',689,72,83);
      scene.comments.slice(0,5).forEach((s,i)=>{rect(28,132+i*51,31,31,'#a0b6ac',16);label(s,77,155+i*51,17,ink,665);});}
  }else{
    const src=media.get(scene.asset);
    if(src?.naturalWidth){
      const scale=(scene.zoom?1.7:1)*800/src.naturalWidth;
      const h=src.naturalHeight*scale,sw=src.naturalWidth*scale;
      ctx.drawImage(src,(800-sw)/2,-Math.max(0,h-420)*scene.offset/4,sw,h);
    }else{label(w.text||'导入本地截图，在属性中选择画面',40,95,22,muted);}
    hit('zoom',0,0,800,420);
  }
  ctx.restore();return hits;
}
