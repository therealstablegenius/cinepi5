const {test}=require('node:test');
const assert=require('node:assert/strict');
const {Signals}=require('./signals.cjs');
test('pair, answer, close, expire',()=>{
  let now=100000; const s=new Signals(()=>now);
  const rx=s.handle({action:'create'}), offer={type:'offer',sdp:'v=0\r\n'}, answer={type:'answer',sdp:'v=0\r\n'};
  const tx=s.handle({action:'offer',code:rx.code,description:offer});
  assert.deepEqual(s.handle({action:'poll',...rx}).offer,offer);
  assert.throws(()=>s.handle({action:'offer',code:rx.code,description:offer}),{status:409});
  assert.throws(()=>s.handle({action:'close',code:rx.code,key:'wrong'}),{status:403});
  s.handle({action:'answer',...rx,sender:tx.key,description:answer});
  assert.deepEqual(s.handle({action:'poll',code:rx.code,...tx}).answer,answer);
  s.handle({action:'close',code:rx.code,...tx});
  assert.equal(s.handle({action:'poll',...rx}).offer,null);
  now+=90001; assert.throws(()=>s.handle({action:'poll',...rx}),{status:404});
});
