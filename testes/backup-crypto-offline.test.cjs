'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {crypt,MAGIC}=require('../scripts/backup-crypto.js');
const password='chave de teste ficticia somente para laboratorio';
async function lab(fn){
 const folder=fs.mkdtempSync(path.join(os.tmpdir(),'concilia-crypto-lab-'));
 const prior=process.env.CONCILIAR_BACKUP_PASSPHRASE;
 process.env.CONCILIAR_BACKUP_PASSPHRASE=password;
 try{return await fn(folder);}finally{
  if(prior===undefined)delete process.env.CONCILIAR_BACKUP_PASSPHRASE;
  else process.env.CONCILIAR_BACKUP_PASSPHRASE=prior;
  fs.rmSync(folder,{recursive:true,force:true});
 }
}
test('arquivo fictício de dados recuperado byte por byte',()=>lab(async dir=>{
 const source=path.join(dir,'fake.dump'),encrypted=path.join(dir,'fake.cplbk'),restored=path.join(dir,'restored.dump');
 const bytes=Buffer.concat([Buffer.from('arquivo sintético de homologação'),Buffer.alloc(1024*512,0x4b)]);
 fs.writeFileSync(source,bytes);
 const result=await crypt('encrypt',source,encrypted);
 assert.equal(result.algorithm,'AES-256-GCM');
 assert.ok(fs.readFileSync(encrypted).subarray(0,8).equals(MAGIC));
 assert.notDeepEqual(fs.readFileSync(encrypted).subarray(36,65),bytes.subarray(0,29));
 await crypt('decrypt',encrypted,restored);
 assert.deepEqual(fs.readFileSync(restored),bytes);
}));
test('senha errada: não deixa arquivo parcialmente recuperado',()=>lab(async dir=>{
 const a=path.join(dir,'fake'),b=path.join(dir,'encrypted'),c=path.join(dir,'restored');
 fs.writeFileSync(a,'FICTICIO');await crypt('encrypt',a,b);
 process.env.CONCILIAR_BACKUP_PASSPHRASE='esta tambem e senha falsa e diferente';
 await assert.rejects(()=>crypt('decrypt',b,c),/authenticate|unable to authenticate/i);
 assert.equal(fs.existsSync(c),false);
}));
test('backup adulterado ou truncado rejeitado sem arquivo parcial',()=>lab(async dir=>{
 const a=path.join(dir,'fake'),b=path.join(dir,'encrypted'),c=path.join(dir,'corrupt'),out=path.join(dir,'out');
 fs.writeFileSync(a,Buffer.alloc(16384,42));await crypt('encrypt',a,b);
 const bytes=fs.readFileSync(b);bytes[50]^=1;fs.writeFileSync(c,bytes);
 await assert.rejects(()=>crypt('decrypt',c,out),/authenticate|unable to authenticate/i);
 assert.equal(fs.existsSync(out),false);
 fs.writeFileSync(c,bytes.subarray(0,40));
 await assert.rejects(()=>crypt('decrypt',c,out),/truncado/i);
}));
test('não sobrescreve origens nem destinos existentes',()=>lab(async dir=>{
 const a=path.join(dir,'fake'),b=path.join(dir,'encrypted');
 fs.writeFileSync(a,'FICTICIO');
 await assert.rejects(()=>crypt('encrypt',a,a),/diferentes/);
 await crypt('encrypt',a,b);
 await assert.rejects(()=>crypt('encrypt',a,b),/já existe/);
 assert.equal(fs.readFileSync(a,'utf8'),'FICTICIO');
}));
test('senha ausente ou fraca impede criação',()=>lab(async dir=>{
 const a=path.join(dir,'fake'),b=path.join(dir,'encrypted');
 fs.writeFileSync(a,'FICTICIO');
 delete process.env.CONCILIAR_BACKUP_PASSPHRASE;
 await assert.rejects(()=>crypt('encrypt',a,b),/senha forte/);
 assert.equal(fs.existsSync(b),false);
}));

test('arquivo vazio rejeitado como backup inválido',()=>lab(async dir=>{
 const empty=path.join(dir,'empty'),destination=path.join(dir,'encrypted');
 fs.writeFileSync(empty,'');
 await assert.rejects(()=>crypt('encrypt',empty,destination),/backup vazio/);
 assert.equal(fs.existsSync(destination),false);
}));

test('duas criptografias concorrentes nunca sobrescrevem o mesmo destino',()=>lab(async dir=>{
 const a=path.join(dir,'fake'),b=path.join(dir,'encrypted');
 fs.writeFileSync(a,Buffer.alloc(131072,7));
 const results=await Promise.allSettled([crypt('encrypt',a,b),crypt('encrypt',a,b)]);
 assert.equal(results.filter(x=>x.status==='fulfilled').length,1);
 assert.equal(results.filter(x=>x.status==='rejected').length,1);
 assert.match(String(results.find(x=>x.status==='rejected').reason),/EEXIST|já existe/);
 const restored=path.join(dir,'restore');
 await crypt('decrypt',b,restored);
 assert.deepEqual(fs.readFileSync(restored),fs.readFileSync(a));
}));
test('origem e destino ligados ao mesmo inode são rejeitados',()=>lab(async dir=>{
 const a=path.join(dir,'fake'),alias=path.join(dir,'alias');
 fs.writeFileSync(a,'FICTICIO');
 fs.linkSync(a,alias);
 await assert.rejects(()=>crypt('encrypt',a,alias),/mesmo arquivo/);
 assert.equal(fs.readFileSync(alias,'utf8'),'FICTICIO');
}));
test('arquivo de origem simbólico é rejeitado',()=>lab(async dir=>{
 const a=path.join(dir,'fake'),alias=path.join(dir,'alias'),b=path.join(dir,'encrypted');
 fs.writeFileSync(a,'FICTICIO');
 fs.symlinkSync(a,alias);
 await assert.rejects(()=>crypt('encrypt',alias,b),/arquivo local regular/);
 assert.equal(fs.existsSync(b),false);
}));
