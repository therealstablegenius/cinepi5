import {readFileSync,writeFileSync} from 'node:fs';
const id=process.argv[2];
if(!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id||''))throw Error('Usage: node configure.mjs <D1 UUID>');
const url=new URL('./wrangler.toml',import.meta.url),s=readFileSync(url,'utf8');
writeFileSync(url,s.replace(/database_id = "[^"]+"/,'database_id = "'+id+'"'));
