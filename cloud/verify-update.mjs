// Download a licensed release and verify its offline Ed25519 signature and SHA-256.
// Usage: BLUEBACK_LICENSE=<key> node verify-update.mjs https://host platform channel public-key.pem output-file
import {readFile,writeFile,rename,unlink} from 'node:fs/promises';
import {createHash,verify} from 'node:crypto';
import {createWriteStream} from 'node:fs';
import {Readable,Transform} from 'node:stream';
import {pipeline} from 'node:stream/promises';
const [origin,platform,channel,pub,output]=process.argv.slice(2);
if(!origin?.startsWith('https://')||!pub||!output||!process.env.BLUEBACK_LICENSE)throw Error('Missing arguments or license');
const url=new URL(origin);if(url.protocol!=='https:'||url.username||url.password||url.pathname!=='/'||url.search||url.hash)throw Error('Use HTTPS origin only');
const headers={Authorization:'Bearer '+process.env.BLUEBACK_LICENSE},query=new URLSearchParams({platform,channel});
const r=await fetch(url.origin+'/api/updates?'+query,{headers,redirect:'error'});if(!r.ok)throw Error('No authorized release');const d=await r.json();
if(d.platform!==platform||d.channel!==channel||!/^[a-f0-9]{64}$/.test(d.sha256)||!/^[a-f0-9]{128}$/.test(d.signature))throw Error('Invalid manifest');
const signed=JSON.stringify([d.platform,d.channel,d.version,d.object_key,d.sha256]);
if(!verify(null,Buffer.from(signed),await readFile(pub),Buffer.from(d.signature,'hex')))throw Error('Invalid release signature');
const download=await fetch(url.origin+'/api/download?'+query,{headers,redirect:'error'});if(!download.ok||!download.body)throw Error('Download failed');
const h=createHash('sha256'),tmp=output+'.partial';
try{await pipeline(Readable.fromWeb(download.body),new Transform({transform(chunk,enc,cb){h.update(chunk);cb(null,chunk);}}),createWriteStream(tmp,{flags:'wx'}));if(h.digest('hex')!==d.sha256)throw Error('Hash mismatch');await rename(tmp,output);console.log('Verified artifact:',output,'version',d.version);}catch(e){await unlink(tmp).catch(()=>{});throw e;}
