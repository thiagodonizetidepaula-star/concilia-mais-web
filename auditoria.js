/* Concilia+ — painel de divergências por lançamento. Somente leitura, nenhum lançamento automático. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;root.ConciliaAuditoria=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const abs=x=>Math.abs(Number(x)||0);
const norm=s=>String(s??'');
const byDate=(a,b)=>norm(a.date).localeCompare(norm(b.date))||abs(b.cents)-abs(a.cents);
function audit(Core,company,period){
 if(!company||!Array.isArray(company.plan)||!Core)return {events:[],counts:{},banks:[],complete:false};
 const plan=new Map(company.plan.filter(p=>p.analytic).map(p=>[String(p.code),p]));
 const accounts=(company.accounts||[]).slice(),byId=new Map(accounts.map(a=>[a.id,a]));
 const movements=Core.periodMovements(company,period).slice();
 const versions=(company.ledger||[]).filter(v=>v.period===period);
 const events=[],summary=[];
 const comparison=Core.reconcile(company,period);
 const checkedByMovement=new Map(comparison.checked.flatMap(row=>row.sources.map(id=>[id,row])));
 const matchedLedger=new Set(comparison.checked.filter(row=>row.recon==='CONCILIADO').map(row=>row.matchedId));
 const canCompareByHistory=m=>m.status!=='CONFIRMADO'&&m.status!=='PENDENTE_DUPLICIDADE'&&!checkedByMovement.has(m.id);
 const knownCode=x=>plan.has(String(x||''))?String(x):'';
 const identifier=(m)=>m?.id||m?.line||'';
 // Preserva o histórico completo original, identificação do favorecido e documento.
 // O relatório de divergências precisa permitir localizar a linha exata no extrato.
 const detail=m=>{
  const full=String(m.historyFull||m.statementHistory||m.history||'').trim();
  const party=String(m.party||'').trim();
  const document=String(m.partyDocument||m.document||m.documentNo||'').trim();
  return [full,party&&!full.includes(party)?party:'',document&&!full.includes(document)?document:''].filter(Boolean).join(' • ').slice(0,700);
 };
 const sourceOf=m=>[m.origin,m.line?'linha '+m.line:''].filter(Boolean).join(' • ');
 const candidateOf=(m)=>{const b=byId.get(m.accountId),bankCode=knownCode(b?.chartCode),cp=knownCode(m.status==='CONFIRMADO'?m.counterpart:'');return {debit:m.cents>0?bankCode:cp,credit:m.cents<0?bankCode:cp};};
 const latestFor=(code)=>{const targeted=versions.filter(v=>String(v.accountCode||'')===String(code)).at(-1);if(targeted)return{entries:(targeted.entries||[]).filter(e=>String(e.debit)===code||String(e.credit)===code),source:targeted.file,version:targeted};
  const general=versions.filter(v=>!v.accountCode).at(-1);return general?{entries:(general.entries||[]).filter(e=>String(e.debit)===code||String(e.credit)===code),source:general.file,version:general}:null;
 };
 const guidance=e=>{
  const bank=knownCode(e.bankCode),debit=knownCode(e.debit),credit=knownCode(e.credit);
  const both=!!debit&&!!credit&&debit!==credit;
  if(e.type==='EXTRATO_SEM_RAZAO')return {debit,credit,description:both?'Possível lançamento a conferir no Domínio: débito '+debit+' ('+(plan.get(debit)?.description||'')+'), crédito '+credit+' ('+(plan.get(credit)?.description||'')+'). Confirmar primeiro que não existe em outra data, conta ou lote.':'Movimento bancário identificado, mas falta contrapartida validada. Confira plano, documento e classificação antes de indicar débito e crédito.',status:both?'PROPOSTA — REVISAR':'INCOMPLETO — NÃO LANÇAR'};
  if(e.type==='RAZAO_SEM_EXTRATO')return {debit,credit,description:'O Razão já contém este lançamento. Não relançar. Investigue duplicidade, data ou conta incorreta. Se confirmado erro, planeje estorno ou reclassificação após validar o lançamento original.',status:'INVESTIGAR — NÃO RELANÇAR'};
  if(e.type==='SALDO_DIVERGENTE')return {debit:'',credit:'',description:'Diferença de saldo não determina lançamento. Verifique saldo inicial e diferenças item a item; não faça ajuste para forçar fechamento.',status:'INVESTIGAR SALDOS'};
  return {debit:debit||'',credit:credit||'',description:'Correspondência não comprovada. Conferir documento original, banco, datas, valores e contas antes de qualquer lançamento ou estorno.',status:'REVISÃO OBRIGATÓRIA'};
 };
 const add=e=>{const ev={bank:'',bankCode:'',sourceBank:'',targetBank:'',debit:'',credit:'',date:'',cents:0,document:'',evidence:'',action:'Conferir documentos antes de lançar.',tone:'yellow',...e};ev.guidance=guidance(ev);events.push(ev);};
 const periodAccounts=accounts.filter(a=>movements.some(m=>m.accountId===a.id)||versions.some(v=>String(v.accountCode)===String(a.chartCode)));
 for(const account of periodAccounts){
  const code=String(account.chartCode||''),codeSafe=knownCode(code),bank=account.bank||account.label||'Banco',statement=movements.filter(m=>m.accountId===account.id).sort(byDate),ledgerData=latestFor(code);
  const lm=ledgerData?.entries||[],amountKey=(dt,cent,side)=>[dt,abs(cent),side].join('|');
  const mg=new Map(),lg=new Map();
  for(const m of statement){if(checkedByMovement.get(m.id)?.recon==='CONCILIADO')continue;const key=amountKey(m.date,m.cents,m.cents>0?'D':'C');mg.set(key,[...(mg.get(key)||[]),m]);}
  for(const l of lm){if(matchedLedger.has(l.id))continue;const side=String(l.debit)===code?'D':String(l.credit)===code?'C':'';if(!side)continue;const key=amountKey(l.date,l.cents,side);lg.set(key,[...(lg.get(key)||[]),l]);}
  let matched=statement.filter(m=>checkedByMovement.get(m.id)?.recon==='CONCILIADO').length,missingBank=0,missingLedger=0,ambiguous=0;
  if(!ledgerData){if(statement.length)add({type:'RAZAO_AUSENTE',tone:'yellow',bank,bankCode:codeSafe,evidence:statement.length+' movimentações sem Razão importado para esta conta.',action:'Importe o Razão da conta '+code+' do mês '+period+'.'});}
  else{
   const keys=new Set([...mg.keys(),...lg.keys()]);
   for(const key of keys){
    const ms=mg.get(key)||[],ls=lg.get(key)||[];
    if(ms.length&&ls.length){
     const simplify=t=>String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^A-Z0-9 ]/g,' ').replace(/\s+/g,' ').trim();
     const nameTokens=m=>simplify(m.party||'').split(' ').filter(t=>t.length>=4);
     const pendingM=[...ms],pendingL=[...ls];
     const matchedPairs=[];
     for(const m of ms){
      if(!canCompareByHistory(m))continue;
      const tokens=nameTokens(m);
      if(tokens.length<2)continue;
      const possible=pendingL.filter(l=>tokens.every(t=>simplify(l.history).split(' ').includes(t)));
      if(possible.length!==1)continue;
      const ledger=possible[0];
      const competing=pendingM.filter(other=>other!==m&&nameTokens(other).length>=2&&nameTokens(other).every(t=>simplify(ledger.history).split(' ').includes(t)));
      if(competing.length)continue;
      pendingM.splice(pendingM.indexOf(m),1);pendingL.splice(pendingL.indexOf(ledger),1);matchedPairs.push([m,ledger]);
      add({type:'CORRESPONDENCIA_PARA_REVISAO',bank,bankCode:codeSafe,date:m.date,cents:m.cents,history:detail(m),document:sourceOf(m),evidence:'Nome, data e valor compatíveis. Falta validar a contrapartida.',action:'Confira o documento e confirme a classificação para conciliar.'});
     }
     if(pendingM.length===1&&pendingL.length===0){
      const m=pendingM[0],codes=candidateOf(m);missingLedger++;
      add({type:'EXTRATO_SEM_RAZAO',tone:'red',bank,bankCode:codeSafe,date:m.date,cents:m.cents,history:detail(m),document:sourceOf(m),debit:codes.debit,credit:codes.credit,movementId:identifier(m),evidence:'Movimento individual não localizado no Razão após '+matchedPairs.length+' correspondência(s) identificada(s) pelo nome. Conferir histórico original.',action:'Verificar o favorecido e confirmar que este Pix não foi contabilizado em outro lançamento antes de incluir no Domínio.'});
     }else if(pendingM.length===0&&pendingL.length===1){
      const l=pendingL[0];missingBank++;
      add({type:'RAZAO_SEM_EXTRATO',tone:'red',bank,bankCode:codeSafe,date:l.date,cents:l.cents,history:l.history||'',document:ledgerData.source||'',debit:knownCode(l.debit),credit:knownCode(l.credit),evidence:'Lançamento individual do Razão sem par após comparar os favorecidos.',action:'Conferir possível contabilização adicional antes de corrigir.'});
     }else if(pendingM.length||pendingL.length){
      ambiguous+=pendingM.length+pendingL.length;
      const extratos=pendingM.map(m=>[m.date,m.party||m.history,m.origin].filter(Boolean).join(' • ')).join(' | ');
      const razoes=pendingL.map(l=>[l.date,l.history||'Sem histórico'].join(' • ')).join(' | ');
      add({type:'AMBIGUIDADE',tone:'red',bank,bankCode:codeSafe,date:pendingM[0]?.date||pendingL[0]?.date||'',cents:pendingM[0]?.cents||pendingL[0]?.cents||0,history:extratos,document:ledgerData.source||'',evidence:'Comparação individual inconclusiva. EXTRATO: '+extratos+'. RAZÃO: '+razoes+'.',action:'Comparar nome do destinatário e identificação de cada lançamento no Domínio; data/valor iguais não comprovam correspondência.'});
     }
     continue;
    }
    for(const m of ms){
     missingLedger++;const codes=candidateOf(m);
     add({type:'EXTRATO_SEM_RAZAO',tone:'red',bank,bankCode:codeSafe,sourceBank:m.cents<0?bank:'',targetBank:m.cents>0?bank:'',debit:codes.debit,credit:codes.credit,date:m.date,cents:m.cents,history:detail(m),document:sourceOf(m),movementId:identifier(m),evidence:'Movimento do extrato sem correspondência exata por data, valor e natureza no Razão '+code+'.',action:'Localizar lançamento contábil correspondente; conferir data, agrupamentos e contrapartida. Não criar lançamento duplicado.'});
    }
    for(const l of ls){
     missingBank++;const sameSignMovements=movements.filter(m=>m.accountId!==account.id&&m.date===l.date&&abs(m.cents)===abs(l.cents)&&(m.cents>0)===(String(l.debit)===code));
     const candidates=[...new Set(sameSignMovements.map(m=>byId.get(m.accountId)?.bank+' (cód. '+byId.get(m.accountId)?.chartCode+')'))].filter(x=>!x.startsWith('undefined'));
     add({type:'RAZAO_SEM_EXTRATO',tone:'red',bank,bankCode:codeSafe,sourceBank:String(l.credit)===code?bank:'',targetBank:String(l.debit)===code?bank:'',debit:knownCode(l.debit),credit:knownCode(l.credit),date:l.date,cents:String(l.credit)===code?-abs(l.cents):abs(l.cents),history:l.history||'',document:ledgerData.source||'',documentNo:l.documentNo||'',evidence:'Lançamento do Razão '+(l.documentNo?'nº '+l.documentNo+' ':'')+'sem movimento bancário correspondente nesta conta.'+(candidates.length?' Mesmo valor/data/sentido aparece em '+candidates.join(', ')+'.':''),action:candidates.length?'Verificar se o banco contábil foi escolhido incorretamente; confirmar comprovante antes de corrigir.':'Conferir Razão, data, valor e possível ausência de extrato; não excluir automaticamente.'});
    }
   }
  }
  summary.push({bank,bankCode:code,movements:statement.length,ledger:ledgerData?.entries.length??0,matched,missingBank,missingLedger,ambiguous,ledgerSource:ledgerData?.source||''});
 }
 // Transferências próprias são CANDIDATAS até a pessoa responsável conferir ambas as contas.
 const transfers=Core.transferSuggestions(company,period);
 for(const p of transfers.proposals||[]){
  const out=movements.find(m=>m.id===p.outId),inn=movements.find(m=>m.id===p.inId);if(!out||!inn)continue;
  const source=byId.get(out.accountId),target=byId.get(inn.accountId),deb=knownCode(target?.chartCode),cred=knownCode(source?.chartCode);
  add({type:'TRANSFERENCIA_CANDIDATA',tone:'yellow',date:out.date,cents:out.cents,bank:source?.bank||'',bankCode:cred,sourceBank:source?.bank||'',targetBank:target?.bank||'',debit:deb,credit:cred,history:detail(out),document:(out.origin||'')+' ↔ '+(inn.origin||''),evidence:'Saída e entrada de mesmo valor em contas cadastradas desta empresa, com intervalo de até dois dias. Titularidade e finalidade ainda não confirmadas.',action:'Conferir titularidade, comprovantes e Razões das duas contas. Confirmar ou rejeitar a transferência no aplicativo; nunca lançar duas vezes.'});
 }
 for(const p of transfers.ambiguous||[]){const m=movements.find(x=>x.id===p.outId);if(!m)continue;const account=byId.get(m.accountId);
  add({type:'TRANSFERENCIA_AMBIGUA',tone:'red',date:m.date,cents:m.cents,bank:account?.bank||'',bankCode:knownCode(account?.chartCode),document:sourceOf(m),history:detail(m),evidence:'Mais de uma entrada bancária pode corresponder à mesma saída.',action:'Conferir comprovantes, contas e números Pix antes de vincular.'});
 }
 // Saldos somente quando existe saldo final identificável no documento e Razão com saldo anterior.
 for(const account of accounts){
  const code=String(account.chartCode||''),lv=versions.filter(v=>String(v.accountCode||'')===code&&typeof v.openingBalance==='number').at(-1);
  if(!lv)continue;
  const imports=(company.imports||[]).filter(i=>i.type==='EXTRATO'&&i.accountId===account.id&&(i.periods||[]).includes(period)&&typeof i.balanceCheck?.final==='number');
  if(imports.length!==1)continue; // vários arquivos segmentados exigem conferir primeiro os limites do período
  const imp=imports[0],sum=(lv.entries||[]).reduce((v,l)=>v+(String(l.debit)===code?l.cents:0)-(String(l.credit)===code?l.cents:0),0);
  const accounting=lv.openingBalance+sum,bank=imp.balanceCheck.final,diff=accounting-bank;
  if(abs(diff)>1)add({type:'SALDO_DIVERGENTE',tone:'red',bank:account.bank||'',bankCode:knownCode(code),cents:diff,date:imp.balanceCheck.endDate||period+'-30',document:(lv.file||'Razão')+' / '+imp.name,evidence:'Saldo final do Razão '+moneyBR(accounting)+' × saldo do extrato '+moneyBR(bank)+'; diferença '+moneyBR(diff)+'.',action:'Conferir saldo inicial, lançamentos sem par e arquivos de períodos sobrepostos. Não ajustar saldo automaticamente.'});
 }
 const priority={SALDO_DIVERGENTE:0,RAZAO_SEM_EXTRATO:1,EXTRATO_SEM_RAZAO:2,AMBIGUIDADE:3,TRANSFERENCIA_AMBIGUA:4,TRANSFERENCIA_CANDIDATA:5,RAZAO_AUSENTE:6};
 events.sort((a,b)=>(priority[a.type]??10)-(priority[b.type]??10)||a.date.localeCompare(b.date));
 const types={};for(const e of events)types[e.type]=(types[e.type]||0)+1;
 return{events,counts:{...types,review:events.filter(e=>e.tone==='red').length,candidates:types.TRANSFERENCIA_CANDIDATA||0,matched:summary.reduce((s,x)=>s+x.matched,0)},banks:summary,period,complete:events.length===0&&movements.length>0};
}
function moneyBR(c){return new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format((Number(c)||0)/100)}
function dateBR(d){return/^\d{4}-\d{2}-\d{2}$/.test(d||'')?d.split('-').reverse().join('/'):(d||'')}
const header=['Data','Tipo de ocorrência','Banco','Origem provável','Destino provável','Cód. Débito','Cód. Crédito','Valor (R$)','Histórico / Referência','Evidência','Ação necessária','Arquivos de origem','Situação','Como corrigir no Domínio','Condição da orientação'];
function excelRows(Core,company,period){const r=audit(Core,company,period);return[header,...r.events.map(e=>[dateBR(e.date),e.type.replaceAll('_',' '),e.bank,e.sourceBank,e.targetBank,e.debit,e.credit,{n:e.cents/100},e.history||e.documentNo||'',e.evidence,e.action,e.document,e.tone==='red'?'DIVERGÊNCIA — REVISAR':'PENDENTE — CONFERIR',e.guidance.description,e.guidance.status])]}
return {audit,excelRows,header,moneyBR,dateBR};
});
