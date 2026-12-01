const {app,BrowserWindow,ipcMain,dialog,session}=require('electron');
const fs=require('node:fs/promises'), path=require('node:path'), os=require('node:os');
const {spawn}=require('node:child_process');
const {validate,W,H,FPS}=require('./engine');
const {startEncoder}=require('./encoder.cjs');
const {spans}=require('./apps');
const bundled=path.join(process.resourcesPath,'ffmpeg');
const ff=require('node:fs').existsSync(bundled)?bundled:
  (process.env.STUDIO_FFMPEG||path.join(__dirname,'build/encoder/ffmpeg'));
const mime={'.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.mp4':'video/mp4','.webm':'video/webm','.mov':'video/quicktime'};
const limit=120*1024*1024;
let job, win;
function run(args){
  return new Promise((res,rej)=>{
    const child=spawn(ff,args,{stdio:['ignore','ignore','pipe']});let log='';
    child.stderr.on('data',d=>{log=(log+d).slice(-5000)});
    child.once('error',rej);child.once('close',c=>c===0?res():rej(Error(log||'编码失败')));
  });
}
function register(name,fn){
  ipcMain.handle(name,(e,...args)=>{
    if(e.sender!==win?.webContents||e.senderFrame!==e.sender.mainFrame)throw Error('无效请求');
    return fn(...args);
  });
}
async function clean(){
  const j=job; job=null;
  if(j){await j.encoder?.dispose();await fs.rm(j.dir,{recursive:true,force:true});}
}
register('import',async()=>{
  const r=await dialog.showOpenDialog(win,{properties:['openFile','multiSelections'],filters:[{name:'图片与视频',extensions:Object.keys(mime).map(x=>x.slice(1))}]});
  const out=[]; let bytes=0;
  for(const f of r.filePaths){
    const type=mime[path.extname(f).toLowerCase()]; if(!type)continue;
    bytes+=(await fs.stat(f)).size;
    if(bytes>70*1024*1024)throw Error('单次导入最多 70 MB');
    out.push({id:crypto.randomUUID(),name:path.basename(f),type:type.split('/')[0],url:'data:'+type+';base64,'+(await fs.readFile(f)).toString('base64')});
  }
  return out;
});
register('open',async()=>{
  const r=await dialog.showOpenDialog(win,{properties:['openFile'],filters:[{name:'桌面影像工程',extensions:['screenlife']}]});
  if(r.canceled)return;
  const f=r.filePaths[0];if((await fs.stat(f)).size>limit)throw Error('工程体积超过 120 MB');
  return validate(JSON.parse(await fs.readFile(f,'utf8')));
});
function check(p){
  validate(p);
  const json=JSON.stringify(p);
  if(Buffer.byteLength(json)>limit)throw Error('工程体积超过 120 MB');
  return json;
}
register('save',async(p)=>{
  const json=check(p);
  const r=await dialog.showSaveDialog(win,{defaultPath:'桌面影像.screenlife',filters:[{name:'桌面影像工程',extensions:['screenlife']}]});
  if(r.canceled)return false;
  const tmp=r.filePath+'.'+crypto.randomUUID()+'.tmp';
  try{await fs.writeFile(tmp,json,{flag:'wx'});await fs.rename(tmp,r.filePath);}finally{await fs.unlink(tmp).catch(()=>{});}
  return true;
});
async function start(p,out){
  check(p);
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'screenlife-'));
  job={p,out,dir,n:0,count:Math.ceil(p.duration*FPS)};
  try{job.video=path.join(dir,'video.mp4');job.encoder=startEncoder(ff,job.video,FPS);}
  catch(e){await clean();throw e;}
  return true;
}
async function frame(buf){
  if(!job||job.n>=job.count||buf.byteLength<8||buf.byteLength>W*H*5)throw Error('无效导出画面');
  await job.encoder.write(Buffer.from(buf));job.n++;
}
async function finish(){
  const j=job;
  if(!j||j.n!==j.count)throw Error('导出帧数不完整');
  const destTmp=path.join(path.dirname(j.out),'.screenlife-'+crypto.randomUUID()+'.mp4');
  try{
    await j.encoder.finish();
    const args=['-nostdin','-hide_banner','-loglevel','error','-y','-i',j.video];
    const filters=[],mix=[];
    const audioCache=new Map();
    for(const w of j.p.windows){
      const a=j.p.assets.find(x=>x.id===w.asset);
      const segments=spans(j.p,w);
      if(!segments.length||a?.type!=='video'||w.volume<=0)continue;
      if(!audioCache.has(a.id)){
        const i=audioCache.size,f=path.join(j.dir,'source'+i),wav=f+'.wav';
        await fs.writeFile(f,Buffer.from(a.url.split(',')[1],'base64'));
        try{await run(['-nostdin','-loglevel','error','-y','-i',f,'-vn','-map','0:a:0','-t',String(j.p.duration-w.start),'-ar','48000','-ac','2',wav]);audioCache.set(a.id,wav);}
        catch(e){if(!String(e).includes('matches no streams'))throw e;audioCache.set(a.id,null);}
      }
      const wav=audioCache.get(a.id);if(!wav)continue;
      for(const segment of segments){
        const ms=Math.round(segment.at*1000), i=mix.length+1;
        args.push('-ss',String(segment.source),'-t',String(segment.length),'-i',wav);
        filters.push('['+i+':a]volume='+w.volume+',adelay='+ms+'|'+ms+'[a'+i+']');
        mix.push('[a'+i+']');
      }
    }
    args.push('-map','0:v');
    if(mix.length) args.push('-filter_complex',filters.join(';')+';'+mix.join('')+'amix=inputs='+mix.length+':normalize=0,alimiter,apad[a]','-map','[a]','-c:a','aac');
    await run([...args,'-t',String(j.p.duration),'-c:v','copy','-movflags','+faststart',destTmp]);
    await fs.rename(destTmp,j.out);
  }finally{await fs.unlink(destTmp).catch(()=>{});await clean();}
  return j.out;
}
register('begin',async(p)=>{
  if(job)throw Error('已有导出任务');
  await fs.access(ff);
  const r=await dialog.showSaveDialog(win,{defaultPath:'桌面影像.mp4',filters:[{name:'MP4 视频',extensions:['mp4']}]});
  return !r.canceled&&start(p,r.filePath);
});
register('frame',frame);
register('finish',finish);
register('abort',clean);
register('tour',async()=>validate(JSON.parse(await fs.readFile(path.join(__dirname,'examples','ApplicationTour.screenlife'),'utf8'))));
app.whenReady().then(async()=>{
  session.defaultSession.webRequest.onBeforeRequest({urls:['http://*/*','https://*/*','ws://*/*','wss://*/*']},(_d,cb)=>cb({cancel:true}));
  win=new BrowserWindow({width:1440,height:960,minWidth:1000,minHeight:710,title:'桌面影像工作台',webPreferences:{
    preload:path.join(__dirname,'preload.cjs'),sandbox:true,contextIsolation:true,nodeIntegration:false,backgroundThrottling:false
  }});
  win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  win.webContents.on('will-navigate',e=>e.preventDefault());
  win.webContents.on('will-prevent-unload',event=>{
    if(dialog.showMessageBoxSync(win,{type:'question',message:'关闭工程并放弃未保存的修改？',buttons:['继续编辑','放弃修改'],defaultId:0,cancelId:0})===1)event.preventDefault();
  });
  win.on('close',e=>{if(job)e.preventDefault();});
  await win.loadFile('index.html');
  if(process.env.STUDIO_SMOKE_OUT&&process.argv.includes('--studio-smoke')){
    try{
      await win.webContents.executeJavaScript('StudioSmoke.authoring()');
      if(process.env.STUDIO_SMOKE_EXAMPLE)await fs.writeFile(process.env.STUDIO_SMOKE_EXAMPLE,await win.webContents.executeJavaScript('StudioSmoke.example()'));
      const shot=process.env.STUDIO_SMOKE_SCREENSHOT;
      if(shot){
        await win.webContents.executeJavaScript('StudioSmoke.ready()');
        await fs.writeFile(shot,(await win.webContents.capturePage()).toPNG());
      }
      const input=process.env.STUDIO_SMOKE_VIDEO;
      const url=input?'data:video/mp4;base64,'+(await fs.readFile(input)).toString('base64'):'';
      const temp=await fs.mkdtemp(path.join(os.tmpdir(),'studio-check-'));
      try{
        const projectFile=path.join(temp,'roundtrip.screenlife');
        const output=process.env.STUDIO_SMOKE_OUT;
        // Only the native file picker is substituted. The renderer uses the
        // normal preload API, disk IO, PNG transfer and encoder.
        dialog.showSaveDialog=async(_parent,options)=>({canceled:false,filePath:options.filters[0].extensions[0]==='mp4'?output:projectFile});
        dialog.showOpenDialog=async()=>({canceled:false,filePaths:[projectFile]});
        if(process.env.STUDIO_SMOKE_PROJECT){
          const fixture=validate(JSON.parse(await fs.readFile(process.env.STUDIO_SMOKE_PROJECT,'utf8')));
          await win.webContents.executeJavaScript('StudioSmoke.reopen('+JSON.stringify(fixture)+')');
        }else await win.webContents.executeJavaScript('StudioSmoke.project('+JSON.stringify(url)+')');
        await win.webContents.executeJavaScript('StudioSmoke.roundTrip()');
        if(!(await fs.stat(output)).size)throw Error('导出文件为空');
      }finally{await fs.rm(temp,{recursive:true,force:true});}
      console.log('STUDIO_SMOKE_OK');app.exit(0);
    }catch(e){console.error(e);await clean();app.exit(1);}
  }
});
app.on('window-all-closed',()=>app.quit());
