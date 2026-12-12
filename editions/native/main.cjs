const {app,BrowserWindow,ipcMain,dialog,session}=require('electron');
const path=require('node:path'),fs=require('node:fs/promises'),os=require('node:os'),QR=require('qrcode');
const lan=require('./lan.cjs');
let win,host;
const here=path.join(__dirname,'studio.html');
const interfaces=()=>Object.values(os.networkInterfaces()).flat().filter(x=>x&&x.family==='IPv4'&&!x.internal&&lan.privateIP(x.address)).map(x=>x.address);
function guard(event){if(!win||event.sender!==win.webContents||event.senderFrame.url!==require('node:url').pathToFileURL(here).href)throw Error('Invalid sender');}
function handle(name,fn){ipcMain.handle(name,async(e,...args)=>{guard(e);return fn(...args);});}
app.whenReady().then(()=>{
  session.defaultSession.setPermissionRequestHandler((wc,permission,cb,details)=>cb(wc===win?.webContents&&permission==='media'&&details.requestingUrl===require('node:url').pathToFileURL(here).href));
  session.defaultSession.setPermissionCheckHandler((wc,p,origin)=>wc===win?.webContents&&p==='media');
  handle('interfaces',interfaces);
  handle('host',async ip=>{
    if(!interfaces().includes(ip))throw Error('Choose a listed network interface.');
    if(host)throw Error('Server already running. Restart the app to change interfaces.');
    const web=app.isPackaged?path.join(process.resourcesPath,'phone-web'):path.resolve(__dirname,'../../iphone-sync/web');
    host=await lan.start(ip,path.join(app.getPath('userData'),'certificates'),web);
    return {origin:host.origin,key:host.key};
  });
  handle('export-ca',async()=>{if(!host)throw Error('Start phone sync first.');const d=await dialog.showSaveDialog(win,{defaultPath:'cinepi5-ca.crt'});if(!d.canceled){await fs.copyFile(host.caPath,d.filePath);return true;}return false;});
  handle('signal',async d=>{if(!host)throw Error('Start phone sync first.');const result=host.signals.handle(d);if(d.action==='create')result.qr=await QR.toDataURL(host.origin+'/phone?code='+result.code);return result;});
  handle('save-recording',async(data,ext)=>{if(!(data instanceof Uint8Array)||data.byteLength>550*1024*1024)throw Error('Invalid recording');if(!['webm','mp4'].includes(ext))throw Error('Unsupported format');const d=await dialog.showSaveDialog(win,{defaultPath:'Blueback-Broadcast-'+Date.now()+'.'+ext,filters:[{name:'Video',extensions:[ext]}]});if(d.canceled)return false;await fs.writeFile(d.filePath,data,{flag:'w'});return true;});
  win=new BrowserWindow({width:1440,height:960,minWidth:840,minHeight:620,title:'Blueback Broadcast Native',webPreferences:{preload:path.join(__dirname,'preload.cjs'),contextIsolation:true,sandbox:true,nodeIntegration:false}});
  win.webContents.setWindowOpenHandler(()=>({action:'deny'}));win.webContents.on('will-navigate',e=>e.preventDefault());
  win.loadFile(here);
});
app.on('window-all-closed',()=>app.quit());
app.on('before-quit',()=>host?.server.close());
