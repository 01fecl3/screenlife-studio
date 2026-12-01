const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('local',Object.fromEntries(
  ['import','open','save','begin','frame','finish','abort','tour'].map(k=>[k,(...args)=>ipcRenderer.invoke(k,...args)])
));
