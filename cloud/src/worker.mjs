const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const fail=(status,message)=>Object.assign(new Error(message),{status});
const random=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');
const hex=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),b=>b.toString(16).padStart(2,'0')).join('');
const bearer=r=>r.headers.get('Authorization')?.match(/^Bearer ([a-f0-9]{64})$/i)?.[1]||'';
const valid=s=>typeof s==='string'&&/^[a-f0-9]{64}$/i.test(s);
const equal=(a,b)=>{if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false;let diff=0;for(let i=0;i<a.length;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i);return diff===0;};
async function body(r){if(!r.headers.get('Content-Type')?.includes('application/json'))throw fail(415,'JSON required');const raw=await r.text();if(raw.length>64000)throw fail(413,'Request too large');const d=JSON.parse(raw);if(!d||typeof d!=='object'||Array.isArray(d))throw fail(400,'Invalid request');return d;}
const sdp=(d,t)=>{if(d?.type!==t||typeof d.sdp!=='string'||!d.sdp.startsWith('v=0')||d.sdp.length>48000)throw fail(400,'Invalid SDP');return {type:t,sdp:d.sdp};};
async function cloud(env,route,method='POST',data){
 if(!env.SFU_APP_ID||!env.SFU_APP_SECRET)throw fail(503,'SFU not configured');
 const r=await fetch('https://rtc.live.cloudflare.com/v1/apps/'+encodeURIComponent(env.SFU_APP_ID)+route,{method,headers:{Authorization:'Bearer '+env.SFU_APP_SECRET,'Content-Type':'application/json'},...(data===undefined?{}:{body:JSON.stringify(data)})});
 const d=await r.json().catch(()=>({}));if(!r.ok||d.errorCode||d.tracks?.some(t=>t.errorCode))throw fail(502,'SFU operation failed');return d;
}
async function ice(env){
 if(!env.TURN_KEY_ID||!env.TURN_KEY_API_TOKEN)throw fail(503,'TURN not configured');
 const r=await fetch('https://rtc.live.cloudflare.com/v1/turn/keys/'+encodeURIComponent(env.TURN_KEY_ID)+'/credentials/generate-ice-servers',{method:'POST',headers:{Authorization:'Bearer '+env.TURN_KEY_API_TOKEN,'Content-Type':'application/json'},body:JSON.stringify({ttl:3600})});
 if(!r.ok)throw fail(502,'TURN unavailable');const d=await r.json();if(!Array.isArray(d.iceServers))throw fail(502,'Invalid TURN response');return {iceServers:d.iceServers};
}
async function licensed(env,key){if(!valid(key))throw fail(401,'License required');const l=await env.DB.prepare('SELECT id FROM licenses WHERE key_hash=? AND revoked=0 AND expires>?').bind(await hex(key),Date.now()).first();if(!l)throw fail(403,'License expired or invalid');return l.id;}
async function admin(env,r){if(!valid(env.ADMIN_KEY)||!equal(bearer(r),env.ADMIN_KEY))throw fail(403,'Administrator required');}
export default {async fetch(r,env){
 try{
 const u=new URL(r.url);
 if(!u.pathname.startsWith('/api/'))return env.ASSETS.fetch(r);
 if(r.method==='POST'&&r.headers.get('Origin')&&r.headers.get('Origin')!==u.origin)throw fail(403,'Origin rejected');
 if(u.pathname==='/api/health'&&r.method==='GET')return json({service:'Blueback Sync Cloud',sfuConfigured:!!(env.SFU_APP_ID&&env.SFU_APP_SECRET),turnConfigured:!!(env.TURN_KEY_ID&&env.TURN_KEY_API_TOKEN)});
 if(u.pathname==='/api/admin/license'&&r.method==='POST'){
   await admin(env,r);const d=await body(r),days=Number(d.days);if(!Number.isInteger(days)||days<1||days>366||typeof d.label!=='string'||!d.label.trim()||d.label.length>100)throw fail(400,'Label and 1–366 days required');
   const key=random(),id=crypto.randomUUID(),expires=Date.now()+days*86400000;
   await env.DB.prepare('INSERT INTO licenses(id,key_hash,label,expires) VALUES(?,?,?,?)').bind(id,await hex(key),d.label,expires).run();return json({id,key,expires},201);
 }
 if(u.pathname==='/api/admin/revoke'&&r.method==='POST'){await admin(env,r);const d=await body(r);await env.DB.prepare('UPDATE licenses SET revoked=1 WHERE id=?').bind(String(d.id||'')).run();return json({ok:true});}
 if(u.pathname==='/api/license/check'&&r.method==='POST')return json({valid:true,id:await licensed(env,bearer(r))});
 if(u.pathname==='/api/room'&&r.method==='POST'){
   const license=await licensed(env,bearer(r)),room=crypto.randomUUID(),sender=random(),viewer=random();
   const stub=env.CAMERAS.get(env.CAMERAS.idFromName(room));
   const init=await stub.fetch('https://internal/init',{method:'POST',body:JSON.stringify({license,sender:await hex(sender),viewer:await hex(viewer)})});
   if(!init.ok)throw fail(503,'Room initialization failed');
   return json({room,sender,viewer,expires:Date.now()+3600000},201);
 }
 const m=u.pathname.match(/^\/api\/room\/([a-f0-9-]{36})\/([a-z-]+)$/);
 if(m&&r.method==='POST'){if(m[2]==='init')throw fail(404,'Not found');if(!valid(bearer(r)))throw fail(401,'Invitation required');return env.CAMERAS.get(env.CAMERAS.idFromName(m[1])).fetch('https://internal/'+m[2],{method:'POST',headers:{Authorization:r.headers.get('Authorization'),'Content-Type':'application/json'},body:JSON.stringify(await body(r))});}
 if(u.pathname==='/api/admin/release'&&r.method==='POST'){
   await admin(env,r);const d=await body(r);if(!['windows-x64','macos-arm64','macos-x64','linux-x64','pi-arm64'].includes(d.platform)||!['stable','beta'].includes(d.channel)||!/^\d+\.\d+\.\d+(?:-[a-z0-9.-]+)?$/i.test(d.version||'')||!/^[a-f0-9]{64}$/.test(d.sha256||'')||!/^[a-f0-9]{128}$/.test(d.signature||'')||!/^releases\/[a-zA-Z0-9._/-]+$/.test(d.object_key||'')||d.object_key.includes('..'))throw fail(400,'Invalid release metadata');
   if(!await env.RELEASES.head(d.object_key))throw fail(404,'Upload artifact to R2 first');
   await env.DB.prepare('INSERT INTO releases VALUES(?,?,?,?,?,?) ON CONFLICT(platform,channel) DO UPDATE SET version=excluded.version,object_key=excluded.object_key,sha256=excluded.sha256,signature=excluded.signature').bind(d.platform,d.channel,d.version,d.object_key,d.sha256,d.signature).run();return json({ok:true});
 }
 if(u.pathname==='/api/updates'&&r.method==='GET'){await licensed(env,bearer(r));const d=await env.DB.prepare('SELECT * FROM releases WHERE platform=? AND channel=?').bind(u.searchParams.get('platform'),u.searchParams.get('channel')||'stable').first();return d?json(d):json({error:'No release'},404);}
 if(u.pathname==='/api/download'&&r.method==='GET'){await licensed(env,bearer(r));const d=await env.DB.prepare('SELECT object_key FROM releases WHERE platform=? AND channel=?').bind(u.searchParams.get('platform'),u.searchParams.get('channel')||'stable').first();if(!d)throw fail(404,'No release');const obj=await env.RELEASES.get(d.object_key);if(!obj)throw fail(404,'Artifact missing');return new Response(obj.body,{headers:{'Content-Type':'application/octet-stream','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});}
 return json({error:'Not found'},404);
 }catch(e){return json({error:e.status?e.message:'Request failed'},e.status||400);}
}};
export class CameraSession {
 constructor(state,env){this.state=state;this.env=env;this.queue=Promise.resolve();}
 fetch(r){const p=this.queue.then(()=>this.handle(r));this.queue=p.catch(()=>{});return p.catch(e=>json({error:e.status?e.message:'Camera operation failed'},e.status||500));}
 async handle(r){
 const path=new URL(r.url).pathname,store=this.state.storage;
 if(path==='/init'){if(await store.get('room'))throw fail(409,'Already initialized');const d=await r.json();await store.put('room',{...d,expires:Date.now()+3600000,viewerState:null,publisher:null,iceCounts:{sender:0,viewer:0}});await store.setAlarm(Date.now()+3600000);return json({ok:true});}
 const room=await store.get('room');if(!room||room.expires<=Date.now())throw fail(410,'Room expired');
 const key=await hex(bearer(r)),role=equal(key,room.sender)?'sender':equal(key,room.viewer)?'viewer':null;if(!role)throw fail(403,'Invalid invitation');
 const l=await this.env.DB.prepare('SELECT id FROM licenses WHERE id=? AND revoked=0 AND expires>?').bind(room.license,Date.now()).first();if(!l)throw fail(403,'License revoked or expired');
 const d=await r.json();
 const save=()=>store.put('room',room);
 if(path==='/ice'){if(room.iceCounts[role]>=6)throw fail(429,'Credential limit');room.iceCounts[role]++;await save();return json(await ice(this.env));}
 if(path==='/publish'&&role==='sender'){
   if(room.publisher)throw fail(409,'Camera already published; close first');
   const tracks=d.tracks;if(!Array.isArray(tracks)||!tracks.length||tracks.length>2||new Set(tracks.map(t=>t.name)).size!==tracks.length||tracks.some(t=>!['camera','mic'].includes(t.name)||!/^\d{1,4}$/.test(t.mid)))throw fail(400,'Invalid tracks');
   const offer=sdp(d.description,'offer'),session=(await cloud(this.env,'/sessions/new')).sessionId;
   if(!session)throw fail(502,'Missing SFU session');
   const response=await cloud(this.env,'/sessions/'+encodeURIComponent(session)+'/tracks/new','POST',{sessionDescription:offer,tracks:tracks.map(t=>({location:'local',mid:t.mid,trackName:t.name}))});
   if(response.tracks?.length!==tracks.length||!response.sessionDescription)throw fail(502,'Incomplete publish');
   room.publisher={session,tracks:tracks.map(t=>({name:t.name,mid:t.mid})),ready:false};await save();return json({description:response.sessionDescription});
 }
 if(path==='/ready'&&role==='sender'&&room.publisher){room.publisher.ready=true;await save();return json({ok:true});}
 if(path==='/status'&&role==='viewer')return json({ready:!!room.publisher?.ready});
 if(path==='/subscribe'&&role==='viewer'){
   if(!room.publisher?.ready)throw fail(409,'Camera not ready');if(room.viewerState)throw fail(409,'Receiver already subscribed');
   const session=(await cloud(this.env,'/sessions/new')).sessionId;
   const response=await cloud(this.env,'/sessions/'+encodeURIComponent(session)+'/tracks/new','POST',{tracks:room.publisher.tracks.map(t=>({location:'remote',sessionId:room.publisher.session,trackName:t.name}))});
   if(!response.sessionDescription||response.tracks?.length!==room.publisher.tracks.length)throw fail(502,'Incomplete subscription');
   room.viewerState={session,mids:response.tracks.map(t=>t.mid),answered:false};await save();return json({description:response.sessionDescription});
 }
 if(path==='/answer'&&role==='viewer'&&room.viewerState&&!room.viewerState.answered){await cloud(this.env,'/sessions/'+encodeURIComponent(room.viewerState.session)+'/renegotiate','PUT',{sessionDescription:sdp(d.description,'answer')});room.viewerState.answered=true;await save();return json({ok:true});}
 if(path==='/close'){if(role==='sender'){await this.close(room.publisher,room.publisher?.tracks.map(t=>t.mid));room.publisher=null;await this.close(room.viewerState,room.viewerState?.mids);room.viewerState=null;}else{await this.close(room.viewerState,room.viewerState?.mids);room.viewerState=null;}await save();return json({ok:true});}
 throw fail(403,'Operation not authorized');
 }
 async close(session,mids){if(session&&mids?.length)await cloud(this.env,'/sessions/'+encodeURIComponent(session.session)+'/tracks/close','PUT',{tracks:mids.map(mid=>({mid})),force:true});}
 async alarm(){const room=await this.state.storage.get('room');if(room){await Promise.allSettled([this.close(room.publisher,room.publisher?.tracks.map(t=>t.mid)),this.close(room.viewerState,room.viewerState?.mids)]);}await this.state.storage.deleteAll();}
}
