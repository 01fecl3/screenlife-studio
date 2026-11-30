const {app,BrowserWindow,ipcMain,dialog,session}=require('electron');
const fs=require('node:fs/promises'), path=require('node:path'), os=require('node:os');
const {spawn}=require('node:child_process');
const {validate,W,H,FPS}=require('./engine');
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
  if(j){await j.handle?.close().catch(()=>{});await fs.rm(j.dir,{recursive:true,force:true});}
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
  try{job.handle=await fs.open(path.join(dir,'frames.pngstream'),'wx');}
  catch(e){await clean();throw e;}
  return true;
}
async function frame(buf){
  if(!job||job.n>=job.count||buf.byteLength<8||buf.byteLength>W*H*5)throw Error('无效导出画面');
  await job.handle.writeFile(Buffer.from(buf));job.n++;
}
async function finish(){
  const j=job;
  if(!j||j.n!==j.count)throw Error('导出帧数不完整');
  const destTmp=path.join(path.dirname(j.out),'.screenlife-'+crypto.randomUUID()+'.mp4');
  try{
    await j.handle.close();j.handle=null;
    const args=['-nostdin','-hide_banner','-loglevel','error','-y','-f','image2pipe','-framerate',String(FPS),'-c:v','png','-i',path.join(j.dir,'frames.pngstream')];
    const filters=[],mix=[];
    const audioCache=new Map();
    for(const w of j.p.windows){
      const a=j.p.assets.find(x=>x.id===w.asset);
      if(a?.type!=='video'||w.volume<=0||w.start>=j.p.duration)continue;
      if(!audioCache.has(a.id)){
        const i=audioCache.size,f=path.join(j.dir,'source'+i),wav=f+'.wav';
        await fs.writeFile(f,Buffer.from(a.url.split(',')[1],'base64'));
        try{await run(['-nostdin','-loglevel','error','-y','-i',f,'-vn','-map','0:a:0','-ar','48000','-ac','2',wav]);audioCache.set(a.id,wav);}
        catch(e){if(!String(e).includes('matches no streams'))throw e;audioCache.set(a.id,null);}
      }
      const wav=audioCache.get(a.id);if(!wav)continue;
      const ms=Math.round(w.start*1000), i=mix.length+1;
      args.push('-i',wav);
      filters.push('['+i+':a]volume='+w.volume+',adelay='+ms+'|'+ms+'[a'+i+']');
      mix.push('[a'+i+']');
    }
    args.push('-map','0:v');
    if(mix.length) args.push('-filter_complex',filters.join(';')+';'+mix.join('')+'amix=inputs='+mix.length+':normalize=0,alimiter,apad[a]','-map','[a]','-c:a','aac');
    await run([...args,'-t',String(j.p.duration),'-c:v','h264_videotoolbox','-b:v','4M','-pix_fmt','yuv420p','-movflags','+faststart',destTmp]);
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
      if(process.env.STUDIO_SMOKE_EXAMPLE)await fs.writeFile(process.env.STUDIO_SMOKE_EXAMPLE,await win.webContents.executeJavaScript('StudioSmoke.example()'));
      const shot=process.env.STUDIO_SMOKE_SCREENSHOT;
      if(shot){
        await win.webContents.executeJavaScript('StudioSmoke.ready()');
        await fs.writeFile(shot,(await win.webContents.capturePage()).toPNG());
      }
      const input=process.env.STUDIO_SMOKE_VIDEO;
      const url=input?'data:video/mp4;base64,'+(await fs.readFile(input)).toString('base64'):'';
      const p=await win.webContents.executeJavaScript('StudioSmoke.project('+JSON.stringify(url)+')');
      const copy=validate(JSON.parse(check(p)));
      await win.webContents.executeJavaScript('StudioSmoke.reopen('+JSON.stringify(copy)+')');
      await start(p,process.env.STUDIO_SMOKE_OUT);
      for(let i=0;i<job.count;i++){
        const b64=await win.webContents.executeJavaScript('StudioSmoke.frame('+i+')');
        await frame(Buffer.from(b64,'base64'));
      }
      await finish(); console.log('STUDIO_SMOKE_OK');app.exit(0);
    }catch(e){console.error(e);await clean();app.exit(1);}
  }
});
app.on('window-all-closed',()=>app.quit());
