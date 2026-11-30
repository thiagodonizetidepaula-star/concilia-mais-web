'use strict';
// Generates only fake movements to independently validate the real XLSX bytes.
const fs=require('node:fs'),path=require('node:path');
const Core=require('../core.js'),Excel=require('../excel-export.js');
const dir=process.argv[2];
if(!dir)throw Error('Informar diretório efêmero de testes');
fs.mkdirSync(dir,{recursive:true});
function fake(n){
 const plan=['536','192','1211'].map(code=>({code,analytic:true,description:'CONTA FICTICIA '+code}));
 const accounts=[{id:'itau',chartCode:'536',bank:'Itaú'},{id:'stone',chartCode:'1211',bank:'Stone'}];
 const movements=[];
 for(let i=0;i<n;i++){
  const cents=i%3===0?10000+i:-(10000+i);
  const history=i===17?'=HYPERLINK("https://example.invalid";"NÃO EXECUTAR")':i===18?'PIX A & B <C> "test"':('HISTORICO FICTICIO '+String(i).padStart(5,'0'));
  movements.push({id:'synthetic-'+i,date:'2026-11-'+String(1+i%28).padStart(2,'0'),cents,
   history,statementHistory:history,accountId:i%2===0?'itau':'stone',origin:'ARQUIVO_FICTICIO.csv',
   line:i+2,status:i%11===0?'CONFIRMADO':'PENDENTE',counterpart:i%11===0?'192':'',suggested:i%5===0?'192':''});
 }
 return {name:'EMPRESA DE HOMOLOGACAO FICTICIA',cnpj:'00000000000000',plan,accounts,movements,
  imports:[],ledger:[],transfers:[],taxSplits:[],rules:[]};
}
for(const n of [147,1200]){
 const company=fake(n),result=Excel.report(Core,company,'2026-11');
 if(result.counts.movements!==n)throw Error('Perda de linhas no relatório em memória');
 const main=path.join(dir,'concilia-fixture-'+n+'.xlsx');
 fs.writeFileSync(main,Buffer.from(Excel.xlsx(result)));
 const statement=path.join(dir,'concilia-fixture-extrato-'+n+'.xlsx');
 fs.writeFileSync(statement,Buffer.from(Excel.xlsx(Excel.reportStatement(Core,company,'2026-11'))));
 console.log(JSON.stringify({scope:'fixtures fictícias',movements:n,workbook:main,statement,reportSheets:result.sheets.length}));
}
