const {spawn}=require('node:child_process');

// Wait for each write before accepting another frame. This bounds the pipe even
// when PNG generation is much faster than the video encoder.
function startEncoder(binary, filename, fps){
  const child=spawn(binary,['-nostdin','-hide_banner','-loglevel','error',
    '-f','image2pipe','-framerate',String(fps),'-c:v','png','-i','pipe:0',
    '-an','-c:v','h264_videotoolbox','-allow_sw','1','-b:v','4M','-pix_fmt','yuv420p',filename],
    {stdio:['pipe','ignore','pipe']});
  let diagnostics='',failure;
  child.stderr.on('data',chunk=>{diagnostics=(diagnostics+chunk).slice(-5000);});
  child.on('error',error=>{failure=error;});
  child.stdin.on('error',error=>{failure=error;});
  const closed=new Promise(resolve=>child.once('close',code=>{
    if(code!==0)failure=new Error(diagnostics||failure?.message||'视频编码中断');
    resolve();
  }));
  return {
    async write(bytes){
      if(failure)throw failure;
      await new Promise((resolve,reject)=>child.stdin.write(bytes,error=>error?reject(error):resolve()));
    },
    async finish(){
      child.stdin.end();
      await closed;
      if(failure)throw failure;
    },
    async dispose(){
      if(child.exitCode===null&&child.signalCode===null)child.kill();
      await closed;
    }
  };
}
module.exports={startEncoder};
