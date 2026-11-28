'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'..','client-wallet.js'),'utf8');
const a={id:'a',name:'Alfa',cnpj:'11222333000181',dominio:'001',plan:[],partners:[],relatedCompanies:[]};
const b={id:'b',name:'Beta',cnpj:'12345678000195',dominio:'002',plan:[],partners:[],relatedCompanies:[]};
function fixture(){
 const panel={innerHTML:'',listeners:{},addEventListener(type,fn){this.listeners[type]=fn;}};
 const ctx={window:{ConciliaCloud:{accountId:()=> 'user-a',authenticated:()=>true},lucide:{createIcons(){}}},state:{companies:[a,b]},document:{readyState:'complete',querySelector:s=>s==='#walletPanel'?panel:null,addEventListener(){}},showPage(){},renderSelection(){},say(){},console,Intl};
 vm.runInNewContext(source,ctx);
 return {panel,api:ctx.window.ConciliaWallet};
}
test('lista todas empresas autorizadas sem digitar e sem abrir cartões',()=>{
 const {panel,api}=fixture();api.render();
 assert.match(panel.innerHTML,/id="walletPick"/);
 assert.match(panel.innerHTML,/Alfa/);
 assert.match(panel.innerHTML,/Beta/);
 assert.doesNotMatch(panel.innerHTML,/class="wallet-client-card"/);
});
test('selecionar pela seta mostra apenas um cartão',()=>{
 const {panel,api}=fixture();api.render();
 panel.listeners.change({target:{id:'walletPick',value:'b'}});
 assert.match(panel.innerHTML,/class="wallet-client-card"/);
 assert.match(panel.innerHTML,/Beta/);
 assert.equal((panel.innerHTML.match(/class="wallet-client-card"/g)||[]).length,1);
 assert.ok(!panel.innerHTML.includes('Alfa</h3>'));
});
test('busca por nome CNPJ ou código permanece disponível',()=>{
 const {panel,api}=fixture();api.render();
 assert.match(panel.innerHTML,/Nome, CNPJ ou código Domínio/);
 assert.match(panel.innerHTML,/Selecione uma empresa pela seta/);
 assert.match(source,/onlyDigits\(term\)/);
});
