const forge=require('node-forge'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
function certificate(keys, cn, days, extensions, issuer, signer) {
  const c=forge.pki.createCertificate(); c.publicKey=keys.publicKey;
  c.serialNumber='01'+crypto.randomBytes(15).toString('hex'); c.validity.notBefore=new Date(Date.now()-86400000);
  c.validity.notAfter=new Date(Date.now()+days*86400000);
  c.setSubject([{name:'commonName',value:cn}]); c.setIssuer(issuer?issuer.subject.attributes:c.subject.attributes);
  c.setExtensions(extensions); c.sign(signer||keys.privateKey,forge.md.sha256.create()); return c;
}
module.exports=function(dir,ip) {
  fs.mkdirSync(dir,{recursive:true,mode:0o700});
  const caPath=path.join(dir,'cinepi5-ca.crt'), keyPath=path.join(dir,'ca-private.pem');
  let ca, caKey;
  if (fs.existsSync(caPath)&&fs.existsSync(keyPath)) {
    ca=forge.pki.certificateFromPem(fs.readFileSync(caPath,'utf8'));
    caKey=forge.pki.privateKeyFromPem(fs.readFileSync(keyPath,'utf8'));
  } else {
    const keys=forge.pki.rsa.generateKeyPair(3072); caKey=keys.privateKey;
    ca=certificate(keys,'CinePi5 Desktop Local CA',3650,[{name:'basicConstraints',cA:true,critical:true},{name:'keyUsage',keyCertSign:true,cRLSign:true,critical:true},{name:'subjectKeyIdentifier'}]);
    fs.writeFileSync(keyPath,forge.pki.privateKeyToPem(caKey),{mode:0o600});
    fs.writeFileSync(caPath,forge.pki.certificateToPem(ca),{mode:0o644});
  }
  const keys=forge.pki.rsa.generateKeyPair(2048);
  const leaf=certificate(keys,ip,365,[{name:'basicConstraints',cA:false,critical:true},{name:'keyUsage',digitalSignature:true,keyEncipherment:true,critical:true},{name:'extKeyUsage',serverAuth:true},{name:'subjectAltName',altNames:[{type:7,ip}]},{name:'subjectKeyIdentifier'}],ca,caKey);
  return {caPath,key:forge.pki.privateKeyToPem(keys.privateKey),cert:forge.pki.certificateToPem(leaf)};
};
