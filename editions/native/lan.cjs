const https=require('node:https'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),QR=require('qrcode');
const makeCert=require('./cert.cjs'),{Signals}=require('./signals.cjs');
const equal=(a,b)=>typeof a==='string'&&Buffer.byteLength(a)===Buffer.byteLength(b)&&crypto.timingSafeEqual(Buffer.from(a),Buffer.from(b));
function privateIP(ip){ const a=ip.split('.').map(Number);return a.length===4&&a.every(n=>Number.isInteger(n)&&n>=0&&n<=255)&&(a[0]===10||(a[0]===172&&a[1]>=16&&a[1]<=31)||(a[0]===192&&a[1]===168)); }
async function start(ip,dir,web) {
  if(!privateIP(ip)) throw Error('Choose a private LAN IPv4 address.');
  const cert=makeCert(dir,ip), key=crypto.randomBytes(24).toString('hex'), origin='https://'+ip+':8443', sessions=new Map(),attempts=new Map(),signals=new Signals();
  const send=(res,status,data,mime='application/json',cookie)=>{const b=Buffer.isBuffer(data)?data:Buffer.from(JSON.stringify(data));res.writeHead(status,{'Content-Type':mime,'Content-Length':b.length,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Permissions-Policy':'camera=(self), microphone=(self)','Content-Security-Policy':"default-src 'self'; img-src 'self' data:; media-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",...(cookie?{'Set-Cookie':cookie}: {})});res.end(b);};
  const handler=async(req,res)=>{
    try {
      const url=new URL(req.url,origin), now=Date.now();
      if(req.headers.host!==ip+':8443')return send(res,403,{error:'Use the configured address'});
      const sid=(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('cinepi='))?.slice(7);
      for(const [k,v] of sessions)if(v<=now)sessions.delete(k);
      const auth=sessions.has(sid);
      if(req.method==='GET'){
        if(url.pathname==='/health')return send(res,200,{ok:true});
        let f;
        if(url.pathname==='/'||url.pathname==='/phone')f=auth?'phone.html':'login.html';
        else if(['/login.js','/style.css'].includes(url.pathname)||(auth&&url.pathname==='/phone.js'))f=url.pathname.slice(1);
        else if(auth&&/^\/qr\/[a-f0-9]{8}$/i.test(url.pathname))return send(res,200,await QR.toBuffer(origin+'/phone?code='+url.pathname.slice(4)),'image/png');
        else return send(res,404,{error:'Not found'});
        return send(res,200,fs.readFileSync(path.join(web,f)),{'.js':'text/javascript; charset=utf-8','.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8'}[path.extname(f)]);
      }
      if(req.method!=='POST'||req.headers.origin!==origin||!String(req.headers['content-type']).startsWith('application/json'))return send(res,403,{error:'Invalid origin or method'});
      let body='',size=0;for await(const chunk of req){size+=chunk.length;if(size>65536){req.destroy();return;}body+=chunk.toString();}
      const d=JSON.parse(body);if(!d||typeof d!=='object')return send(res,400,{error:'Invalid request'});
      if(url.pathname==='/api/login'){
        const addr=req.socket.remoteAddress;
        for(const [k,v] of attempts)if(v.until<=now)attempts.delete(k);
        const a=attempts.get(addr)||{until:now+60000,n:0};if(++a.n>10||attempts.size>=2048&&!attempts.has(addr))return send(res,429,{error:'Try again later'});attempts.set(addr,a);
        if(!equal(d.key,key))return send(res,401,{error:'Invalid operator key'});
        if(sessions.size>=128)return send(res,429,{error:'Session limit'});
        const t=crypto.randomBytes(24).toString('hex');sessions.set(t,now+28800000);
        return send(res,200,{ok:true},'application/json','cinepi='+t+'; Secure; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800');
      }
      if(!auth)return send(res,401,{error:'Sign in to CinePi5'});
      if(url.pathname==='/api/logout'){sessions.delete(sid);return send(res,200,{ok:true},'application/json','cinepi=; Secure; HttpOnly; SameSite=Strict; Path=/; Max-Age=0');}
      if(url.pathname==='/api/phone')return send(res,200,signals.handle(d));
      return send(res,404,{error:'Not found'});
    } catch(e){if(!res.headersSent)send(res,e.status||400,{error:e.status?e.message:'Invalid request'});}
  };
  const server=https.createServer({key:cert.key,cert:cert.cert,minVersion:'TLSv1.2',requestTimeout:15000,headersTimeout:10000},handler);
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(8443,ip,resolve);});
  return {server,origin,key,signals,caPath:cert.caPath};
}
module.exports={start,privateIP};
