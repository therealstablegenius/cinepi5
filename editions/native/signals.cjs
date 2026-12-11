const crypto = require('node:crypto');
const token = () => crypto.randomBytes(24).toString('base64url');
const err = (status,message) => Object.assign(new Error(message),{status});
class Signals {
  constructor(clock = Date.now) { this.rooms = new Map(); this.clock = clock; }
  handle(d) {
    const now = this.clock();
    for (const [id,r] of this.rooms) if (r.expires <= now) this.rooms.delete(id);
    if (!d || typeof d !== 'object') throw err(400,'Invalid request');
    if (d.action === 'create') {
      if (this.rooms.size >= 32) throw err(429,'Receiver limit reached');
      let code; do { code = crypto.randomBytes(4).toString('hex'); } while (this.rooms.has(code));
      const key = token();
      this.rooms.set(code,{receiver:key,sender:null,offer:null,answer:null,expires:now+90000,seen:0});
      return {code,key};
    }
    const code = String(d.code || '').trim().toLowerCase(), r = this.rooms.get(code);
    if (!r) throw err(404,'Receiver expired or closed');
    const description = type => {
      const v = d.description;
      if (!v || v.type !== type || typeof v.sdp !== 'string' || !v.sdp.startsWith('v=0') || v.sdp.length > 24000) throw err(400,'Invalid session description');
      return {type,sdp:v.sdp};
    };
    if (d.action === 'offer') {
      if (r.sender && now-r.seen < 90000) throw err(409,'Camera already connected');
      r.offer=description('offer'); r.answer=null; r.sender=token(); r.seen=now;
      return {key:r.sender};
    }
    if (typeof d.key === 'string' && d.key === r.receiver) {
      r.expires=now+90000;
      if (d.action==='close') { this.rooms.delete(code); return {closed:true}; }
      if (d.action==='answer') { if (d.sender!==r.sender) throw err(409,'Sender changed'); r.answer=description('answer'); return {ok:true}; }
      if (d.action==='poll') {
        if (now-r.seen>90000) Object.assign(r,{sender:null,offer:null,answer:null});
        return {offer:r.offer,sender:r.sender};
      }
    } else if (r.sender && d.key===r.sender) {
      r.seen=now;
      if (d.action==='close') { Object.assign(r,{sender:null,offer:null,answer:null}); return {closed:true}; }
      if (d.action==='poll') return {answer:r.answer};
    }
    throw err(403,'Device does not control this feed');
  }
}
module.exports={Signals};
