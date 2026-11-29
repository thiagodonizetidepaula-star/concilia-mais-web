#!/usr/bin/env node
'use strict';
// Ferramenta LOCAL/offline, sem integração ao Supabase ou upload automático.
// Formato: MAGIC (8) + salt (16) + nonce (12) + ciphertext + tag GCM (16).
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const {promisify}=require('node:util');
const {pipeline}=require('node:stream/promises');
const scrypt=promisify(crypto.scrypt);
const MAGIC=Buffer.from('CPLBK001'),HEADER=36,TAG=16;
const PASS_ENV='CONCILIAR_BACKUP_PASSPHRASE';
function reject(message){throw new Error(message);}
async function key(pass,salt){
 return scrypt(pass,salt,32,{N:32768,r:8,p:1,maxmem:64*1024*1024});
}
async function validate(input,output){
 if(!input||!output)reject('Uso: node scripts/backup-crypto.js encrypt|decrypt entrada saida');
 const a=path.resolve(input),b=path.resolve(output);
 if(a===b)reject('Origem e destino devem ser arquivos diferentes.');
 const stat=await fs.promises.lstat(a);
 if(!stat.isFile()||stat.isSymbolicLink())reject('Origem precisa ser arquivo local regular.');
 try{const target=await fs.promises.lstat(b);if(target.dev===stat.dev&&target.ino===stat.ino)reject('Origem e destino não podem apontar ao mesmo arquivo.');reject('Destino já existe. Nenhum arquivo será substituído.');}
 catch(err){if(err.code!=='ENOENT')throw err;}
 return {a,b,stat};
}
async function crypt(mode,input,output){
 if(mode!=='encrypt'&&mode!=='decrypt')reject('Ação permitida: encrypt ou decrypt');
 const pass=process.env[PASS_ENV];
 if(!pass||Buffer.byteLength(pass,'utf8')<16)reject('Defina senha forte (mínimo 16 bytes) em '+PASS_ENV+'. Não informe a senha na linha de comando.');
 const {a,b,stat}=await validate(input,output);
 if(mode==='encrypt'&&stat.size===0)reject('Não é permitido criptografar um backup vazio.');
 if(mode==='decrypt'&&stat.size<=HEADER+TAG)reject('Backup truncado ou sem conteúdo.');
 const tmp=b+'.partial-'+crypto.randomBytes(8).toString('hex');
 let created=false;
 try{
  const ws=fs.createWriteStream(tmp,{flags:'wx',mode:0o600});created=true;
  try{
   if(mode==='encrypt'){
    const salt=crypto.randomBytes(16),nonce=crypto.randomBytes(12);
    const derived=await key(pass,salt),cipher=crypto.createCipheriv('aes-256-gcm',derived,nonce);
    const header=Buffer.concat([MAGIC,salt,nonce]);
    cipher.setAAD(header);
    ws.write(header);
    await pipeline(fs.createReadStream(a),cipher,ws,{end:false});
    await new Promise((resolve,reject)=>ws.end(cipher.getAuthTag(),err=>err?reject(err):resolve()));
   } else {
    const fd=await fs.promises.open(a,'r');
    let header=Buffer.alloc(HEADER),tag=Buffer.alloc(TAG);
    try{
     const h=await fd.read(header,0,HEADER,0),t=await fd.read(tag,0,TAG,stat.size-TAG);
     if(h.bytesRead!==HEADER||t.bytesRead!==TAG||!header.subarray(0,8).equals(MAGIC))reject('Arquivo não é um backup ConCiliar+PLUS válido.');
    }finally{await fd.close();}
    const derived=await key(pass,header.subarray(8,24)),decipher=crypto.createDecipheriv('aes-256-gcm',derived,header.subarray(24,36));
    decipher.setAAD(header);decipher.setAuthTag(tag);
    await pipeline(fs.createReadStream(a,{start:HEADER,end:stat.size-TAG-1}),decipher,ws);
   }
  }catch(e){ws.destroy();throw e;}
  // Publicação exclusiva: rename() substituiria um destino criado após validate().
  // link() falha com EEXIST mesmo em condições de corrida; tudo fica na mesma pasta.
  await fs.promises.link(tmp,b);
  await fs.promises.unlink(tmp);
  return {mode,size:(await fs.promises.stat(b)).size,algorithm:'AES-256-GCM',format:MAGIC.toString()};
 }catch(e){
  if(created)await fs.promises.rm(tmp,{force:true}).catch(()=>{});
  throw e;
 }
}
if(require.main===module){
 crypt(process.argv[2],process.argv[3],process.argv[4]).then(r=>console.log(JSON.stringify(r))).catch(e=>{console.error('Operação não concluída: '+e.message);process.exitCode=1;});
}
module.exports={crypt,MAGIC,HEADER,TAG};
