const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('cinepi',{interfaces:()=>ipcRenderer.invoke('interfaces'),host:ip=>ipcRenderer.invoke('host',ip),exportCA:()=>ipcRenderer.invoke('export-ca'),signal:d=>ipcRenderer.invoke('signal',d),save:(data,ext)=>ipcRenderer.invoke('save-recording',data,ext)});
