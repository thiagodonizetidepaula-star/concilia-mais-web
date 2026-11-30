/* ConCiliar+PLUS Web | exportador XLSX sem bibliotecas externas, dados locais no navegador. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;root.ConciliaExcel=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const enc=new TextEncoder();
const asXml=s=>String(s??'').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;');
const text=x=>String(x??'');
const dateBR=d=>String(d||'').split('-').reverse().join('/');
const formulaText=s=>String(s??'').slice(0,32767); // Excel inlineStr: strings never formulas
const number=n=>({n:Number(n)});
function cleanStatementHistory(m){
 // Preservar literalmente o histórico original do banco, incluindo números,
 // barras, datas, agência/conta e identificadores. Nunca retirar dígitos.
 // Para Excel Itaú, acrescentar Razão Social e CPF/CNPJ em vez de omiti-los.
 const bankHistory=String(m.statementHistory||m.history||'').trim();
 const party=String(m.party||'').trim();
 const partyDocument=String(m.partyDocument||'').trim();
 const explicit=String(m.historyFull||'').trim();
 if(explicit&&explicit!==bankHistory)return explicit;
 return [bankHistory,party,partyDocument].filter(Boolean).join(' | ');
}
function report(core,company,period){
 if(!company||!Array.isArray(company.plan)||!company.plan.length)throw Error('Importe o plano de contas desta empresa antes de exportar.');
 if(!/^\d{4}-\d{2}$/.test(period))throw Error('Selecione uma competência válida.');
 const plan=new Map(company.plan.map(a=>[String(a.code),a]));
 const accounts=new Map((company.accounts||[]).map(a=>[a.id,a]));
 const taxSplits=new Map((company.taxSplits||[]).filter(x=>x.period===period&&x.status==='CONFIRMADA').map(x=>[x.movementId,x]));
 // Regra obrigatória da JL INFINITY: DAS com identificação explícita de
 // Simples Nacional é valor integral na contrapartida 479.
 // Nunca classificar "PAGAMENTOS TRIB COD BARRAS" sozinho como DAS.
 const dasAccountCode=m=>{
  if(String(company.cnpj||'').replace(/\D/g,'')!=='28637576000183'||m.cents>=0||m.status==='PENDENTE_DUPLICIDADE')return '';
  if((company.transfers||[]).some(t=>t.status==='CONFIRMADA'&&(t.outId===m.id||t.inId===m.id)))return '';
  const content=[m.history,m.party,m.historyFull,m.financialDescription].filter(Boolean).join(' ');
  if(!/\bSIMPLES\s+NACIONAL\b|\bDAS\b/i.test(content)||/\bDARF\b/i.test(content))return '';
  const bank=accounts.get(m.accountId),bankCode=String(bank?.chartCode||'');
  if(!bankCode||bankCode==='479'||!plan.get(bankCode)?.analytic||!plan.get('479')?.analytic)return '';
  return '479';
 };
 const approvedTaxSplit=(m)=>{
  const split=taxSplits.get(m.id),bank=accounts.get(m.accountId),bankCode=String(bank?.chartCode||'');
  if(!split||String(split.bankCode)!==bankCode||!plan.get(bankCode)?.analytic)return null;
  if(!split.lines?.length||split.lines.some(l=>!l.code||String(l.code)===bankCode||!plan.get(String(l.code))?.analytic||!Number.isInteger(l.cents)||l.cents<=0))return null;
  if(split.lines.reduce((sum,l)=>sum+l.cents,0)!==-m.cents||m.cents>=0)return null;
  return split;
 };

 const moves=core.periodMovements(company,period).slice().sort((a,b)=>a.date.localeCompare(b.date)||a.history.localeCompare(b.history));
 if(!moves.length)throw Error('Nenhuma movimentação nesta competência. Importe o extrato antes de exportar Excel.');
 const transferPairs=new Map(),transferUseCount=new Map();
 for(const t of company.transfers||[]){
  if(t.status!=='CONFIRMADA')continue;
  const outgoing=moves.find(m=>m.id===t.outId),incoming=moves.find(m=>m.id===t.inId);
  if(!outgoing||!incoming)continue;
  for(const id of [outgoing.id,incoming.id])transferUseCount.set(id,(transferUseCount.get(id)||0)+1);
  transferPairs.set(outgoing.id,{other:incoming.id,type:'ORIGEM'});
  transferPairs.set(incoming.id,{other:outgoing.id,type:'DESTINO'});
 }
 const repeatedTransferIds=new Set();
 for(const t of company.transfers||[]){
  if(t.status!=='CONFIRMADA')continue;
  // Se uma ponta reaparece, bloquear o par inteiro, inclusive o destino
  // que apareceu uma única vez. Não apresentar nenhum dos vínculos como válido.
  if((transferUseCount.get(t.outId)||0)>1||(transferUseCount.get(t.inId)||0)>1){
   repeatedTransferIds.add(t.outId);repeatedTransferIds.add(t.inId);
  }
 }
 const rec=core.reconcile(company,period);
 const hasLedger=(company.ledger||[]).some(l=>l.period===period);
 const journalBySource=new Map();
 for(const l of rec.checked)for(const source of l.sources||[])journalBySource.set(source,l);
 const headers=['Data','Cód. Conta Débito','Cód. Conta Crédito','Valor Extrato (R$)','Complemento Histórico','Situação Classificação','Conciliação com Razão','Banco','Código do Banco','Contraparte','Arquivo de Origem','Observações'];
 const confer=[headers];
 let blocked=0,suggested=0,confirmed=0;
 for(const m of moves){
   const split=approvedTaxSplit(m);
   if(split){
    const bank=accounts.get(m.accountId);
    for(const line of split.lines)confer.push([dateBR(m.date),String(line.code),String(split.bankCode),number(-line.cents/100),formulaText(line.description),'TRIBUTO SEPARADO — CONFIRMADO','COMPROVANTE RFB CONFERIDO',bank?.bank||'',String(split.bankCode),'',formulaText(m.origin||''),'Documento '+line.receiptId+' • pagamento original '+(Math.abs(m.cents)/100).toFixed(2)+'; não contabilizar novamente a linha total.']);
    confirmed++;continue;
   }
   const bank=accounts.get(m.accountId);
   const bankCode=bank&&plan.get(String(bank.chartCode))?.analytic?String(bank.chartCode):'';
   const cp=dasAccountCode(m)||String(m.counterpart||'');
   const suggestedCode=String(m.suggested||'');
   const approved=!!((dasAccountCode(m)||m.status==='CONFIRMADO')&&plan.get(cp)?.analytic&&cp!==bankCode);
   const proposed=!!(!approved&&m.status!=='PENDENTE_DUPLICIDADE'&&!(m.historicalCodeConflict||[]).length&&plan.get(suggestedCode)?.analytic);
   const tr=transferPairs.get(m.id);
   const journal=journalBySource.get(m.id);
   // Regra obrigatória independente do Razão: banco no Débito se entrada, Crédito se saída.
   let debit=m.cents>0?bankCode:'',credit=m.cents<0?bankCode:'',situation='',reconStatus='NÃO VERIFICADO',notes='';
   if(!bankCode){situation='BLOQUEADO — BANCO SEM CÓDIGO VÁLIDO';notes='Vincule uma conta analítica do plano desta empresa.';blocked++;}
   else if(m.status==='PENDENTE_DUPLICIDADE'){situation='PENDENTE — POSSÍVEL DUPLICIDADE';notes='Nenhuma contrapartida aprovada até resolver a duplicidade.';blocked++;}
   else if(repeatedTransferIds.has(m.id)){situation='BLOQUEADO — TRANSFERÊNCIA REPETIDA';notes='Este lançamento pertence a mais de uma transferência confirmada; revisar vínculos, sem contabilizar.';blocked++;}
   else if(tr&&journal){debit=String(journal.debit);credit=String(journal.credit);situation='TRANSFERÊNCIA CONFIRMADA';reconStatus=hasLedger?journal.recon.replaceAll('_',' '):'RAZÃO NÃO IMPORTADO';notes=tr.type==='ORIGEM'?'Par bancário vinculado; lançamento único na aba Prontos.':'Movimento correspondente da transferência; não contabilizar novamente.';confirmed++;}
   else if(approved){debit=m.cents>0?bankCode:cp;credit=m.cents>0?cp:bankCode;situation=dasAccountCode(m)?'DAS — SIMPLES NACIONAL (INTEGRAL, CÓD. 479)':'CLASSIFICAÇÃO CONFIRMADA';reconStatus=journal&&hasLedger?journal.recon.replaceAll('_',' '):'SEM CONFERÊNCIA COM RAZÃO';notes=journal?'':'Contrapartida confirmada manualmente; não comparada ao Razão.';confirmed++;}
   else if(proposed){debit=m.cents>0?bankCode:suggestedCode;credit=m.cents>0?suggestedCode:bankCode;situation='SUGERIDA — CONFIRMAR CONTRAPARTIDA';notes='Códigos são sugestão, não lançamento confirmado.';suggested++;}
   else{debit=m.cents>0?bankCode:'';credit=m.cents<0?bankCode:'';situation='PENDENTE — CONTRAPARTIDA NÃO IDENTIFICADA';notes='Campo de contrapartida não preenchido para evitar código fictício.';blocked++;}
   if(journal&&!tr&&journal.recon==='AMBIGUO')notes=(notes?notes+' ':'')+'Correspondência duplicada/ambígua no Razão.';
   confer.push([dateBR(m.date),debit,credit,number(m.cents/100),formulaText(cleanStatementHistory(m)),situation,reconStatus,bank?.bank||'',bankCode,formulaText(m.party||''),formulaText(m.origin||''),notes]);
 }
 // Extrato independente do Razão: códigos só são preenchidos para classificações confirmadas.
 const detalhamento=[['Data','Banco','Código Banco','Extrato Origem','Valor (R$)','Sentido','Histórico Original','Descrição Controle Financeiro','Categoria Controle','Arquivo Controle','Linha Controle','Situação Cruzamento','Código Débito','Código Crédito','Status Contábil','Evidência do Código','Possíveis Correspondências','Conflito no Razão Histórico']];
 for(const m of moves){
  const bank=accounts.get(m.accountId),bankCode=bank&&plan.get(String(bank.chartCode))?.analytic?String(bank.chartCode):'';
  const cp=m.status==='CONFIRMADO'?String(m.counterpart||''):String(m.suggested||'');
  const valid=!!cp&&!!plan.get(cp)?.analytic&&cp!==bankCode&&(m.status==='CONFIRMADO'||!(m.historicalCodeConflict||[]).length);
  const debit=m.cents>0?bankCode:(valid?cp:'');
  const credit=m.cents<0?bankCode:(valid?cp:'');
  const match=m.financialMatch||'NÃO ANALISADO';
  const status=m.status==='CONFIRMADO'?'CONFIRMADO':m.status==='PENDENTE_DUPLICIDADE'?'REVISAR DUPLICIDADE':valid?'CÓDIGO SUGERIDO — CONFERIR':'CÓDIGO PENDENTE';
  const possible=(m.financialCandidates||[]).map(e=>(e.date||'')+' | '+(e.description||'')+' | linha '+e.sourceRow).join('; ');
  detalhamento.push([dateBR(m.date),bank?.bank||'',bankCode,formulaText(m.origin||''),number(m.cents/100),m.cents>=0?'ENTRADA':'SAÍDA',formulaText(m.history),formulaText(m.financialDescription||''),formulaText(m.financialCategory||''),formulaText(m.financialSourceFile||''),m.financialSourceRow||'',match,debit,credit,status,formulaText(m.confidence||''),formulaText(possible),formulaText((m.historicalCodeConflict||[]).join(' / '))]);
 }
 const bankOnly=[['Data','Cód. Conta Débito','Cód. Conta Crédito','Valor Extrato (R$)','Complemento Histórico']];
 const learningMeta=[['ID Lançamento','Data Original','Valor Original (R$)','Código Banco','Histórico Original Completo','Histórico Banco','Razão Social / Contraparte','CPF/CNPJ Contraparte']];
 const taxAudit=[['Data','Histórico no Extrato','Pagamento Original (R$)','Nº Comprovante','Descrição Tributo','Código Receita','Código Débito','Código Crédito','Parcela (R$)','Situação']];
 const taxSummary=[['Data','Histórico bancário','Tipo','Total original (R$)','Soma classificada (R$)','Diferença (R$)','Nº componentes','Documentos RFB','Status — SOMENTE CONFERÊNCIA']];
 for(const m of moves){
  const bank=accounts.get(m.accountId),bankCode=bank&&plan.get(String(bank.chartCode))?.analytic?String(bank.chartCode):'';
  const split=approvedTaxSplit(m);
  if(split){
   // Total do comprovante somente em aba de conferência: nunca entra
   // na soma dos lançamentos classificados ou na importação para o Domínio.
   const classifiedCents=split.lines.reduce((n,l)=>n+l.cents,0);
   const isDas=(split.receiptTypes||[]).length>0&&(split.receiptTypes||[]).every(x=>x==='DAS');
   taxSummary.push([dateBR(m.date),formulaText(cleanStatementHistory(m)),isDas?'DAS — NÃO SEPARAR':'DARF — SEPARADO',number(-m.cents/100),number(classifiedCents/100),number((-m.cents-classifiedCents)/100),number(split.lines.length),formulaText((split.receiptIds||[]).join(' / ')),isDas?'CONFERIDO — VALOR INTEGRAL / NÃO SOMAR NOVAMENTE':'CONFERIDO — TOTAL ORIGINAL NÃO CONTABILIZÁVEL']);
   // Uma única saída bancária produz N linhas de contrapartida. O pagamento
   // original NÃO entra novamente no Excel classificado.
   for(const line of split.lines){
    bankOnly.push([dateBR(m.date),String(line.code),bankCode,number(-line.cents/100),formulaText(line.description)]);
    learningMeta.push([String(m.id),dateBR(m.date),number(m.cents/100),bankCode,formulaText(cleanStatementHistory(m)),formulaText(m.statementHistory||m.history),formulaText(m.party||''),formulaText(m.partyDocument||'')]);
    taxAudit.push([dateBR(m.date),formulaText(m.history),number(m.cents/100),String(line.receiptId),formulaText(line.description),String(line.revenueCode),String(line.code),bankCode,number(-line.cents/100),'CONFIRMADO — LINHA TOTAL SUBSTITUÍDA']);
   }
   continue;
  }
  const cp=dasAccountCode(m)||String(m.counterpart||''),valid=!!plan.get(cp)?.analytic;
  const confirmed=(!!dasAccountCode(m)||m.status==='CONFIRMADO')&&valid&&!!bankCode&&cp!==bankCode&&m.status!=='PENDENTE_DUPLICIDADE';
  // A aba Extrato_Classificado pode ser reutilizada como entrada no Domínio.
  // Nela SOMENTE contrapartidas confirmadas podem preencher códigos; sugestões
  // permanecem na aba Conferencia/Detalhamento_Financeiro para aprovação humana.
  const effectiveCp=confirmed?cp:'';
  const debit=effectiveCp?(m.cents>0?bankCode:effectiveCp):(m.cents>0?bankCode:'');
  const credit=effectiveCp?(m.cents>0?effectiveCp:bankCode):(m.cents<0?bankCode:'');
  bankOnly.push([dateBR(m.date),debit,credit,number(m.cents/100),formulaText(cleanStatementHistory(m))]);
  learningMeta.push([String(m.id),dateBR(m.date),number(m.cents/100),String(bank?.chartCode||''),formulaText(cleanStatementHistory(m)),formulaText(m.statementHistory||m.history),formulaText(m.party||''),formulaText(m.partyDocument||'')]);
 }
 const ready=[['Data','Cód. Conta Débito','Cód. Conta Crédito','Valor','Complemento Histórico']];
 const periodImports=(company.imports||[]).filter(i=>i.type==="EXTRATO"&&i.periods?.includes(period));
 const readiness=typeof module==='object'&&module.exports?require('./assistente.js'):globalThis.ConciliaAssistente;
 const check=readiness.analisar(core,company,period);
 const exportable=check.exportable?core.previewExport(company,period).rows:[];
 for(const j of exportable){
   if(!plan.get(String(j.debit))?.analytic||!plan.get(String(j.credit))?.analytic)continue;
   ready.push([dateBR(j.date),String(j.debit),String(j.credit),number(j.cents/100),formulaText(j.history)]);
 }
 const auditor=(typeof globalThis!=='undefined'&&globalThis.ConciliaAuditoria)||null;
 const auditData=auditor?auditor.audit(core,company,period):null;
 const auditRows=auditor?auditor.excelRows(core,company,period):[['Data','Ocorrência','Banco','Origem','Destino','Cód. Débito','Cód. Crédito','Valor','Histórico','Evidência','Ação','Arquivo','Situação']];
 const entrySum=moves.filter(m=>m.cents>0).reduce((a,m)=>a+m.cents,0);
 const exitSum=moves.filter(m=>m.cents<0).reduce((a,m)=>a+m.cents,0);
 const summary=[['Campo','Informação'],['Empresa',company.name||''],['CNPJ',company.cnpj||'NÃO IDENTIFICADO'],['Competência',period],['Origem dos códigos','Plano de contas importado da empresa (códigos não universais)'],['Movimentações do extrato',number(moves.length)],['Ocorrências para investigar',number(auditData?.events.length||0)],['Sugestões de transferências próprias',number(auditData?.counts.candidates||0)],['Entradas (R$)',number(entrySum/100)],['Saídas (R$)',number(exitSum/100)],['Classificações/transferências confirmadas — linhas bancárias',number(confirmed)],['Sugestões pendentes',number(suggested)],['Sem contrapartida / duplicidades / código inválido',number(blocked)],['Lançamentos prontos para revisão de exportação',number(ready.length-1)],['Razão da competência importado?',hasLedger?'SIM':'NÃO'],['Observação sobre Razão',hasLedger?'Somente confirmados NÃO encontrados no Razão são incluídos em Lançamentos Prontos.':'Sem Razão atualizado, nenhum lançamento é liberado na aba Lançamentos Prontos.'],['Divergências de código',number(rec.errors.length)],['Saldos de TODOS os extratos validados?',check.files&&!check.unverified?'SIM':'NÃO — HÁ EXTRATO SEM CONFERÊNCIA'],['Extratos com saldos indeterminados',number(check.unverified)],['Linhas de leitura pendentes de revisão',number(check.pendingReading)],['Lançamentos bancários do Razão sem par',number(check.orphanBankLedger)],['Bancos sem Razão disponível',check.withoutLedger.length?check.withoutLedger.join(', '):'NENHUM'],['Diferenças contábeis x bancárias',check.ledgerBalanceDifferences.length?check.ledgerBalanceDifferences.map(d=>d.bank+' ('+d.bankCode+'): '+(d.difference/100).toFixed(2).replace('.',',')).join(' | '):'NENHUMA DIFERENÇA APURADA COM DOCUMENTOS DISPONÍVEIS'],['Transferências candidatas / ambíguas',number(check.candidates+check.transferAmbiguous)],['Saldo bancário divergente?',check.balancesBad?'SIM — BLOQUEIA LANÇAMENTOS PRONTOS':'NENHUMA DIVERGÊNCIA DETECTADA NOS EXTRATOS VERIFICADOS'],['Aviso','Planilha de conferência e prévia. Antes de importar no Domínio, confirme contabilidade, layout e duplicidades.'],['Gerado em',new Date().toLocaleString('pt-BR')]];
 const source=[['Código','Classificação','Descrição','Analítica?']];
 for(const a of company.plan)source.push([text(a.code),text(a.classification),formulaText(a.description),a.analytic?'SIM':'NÃO']);
 const imports=[['Arquivo','Banco','Formato','Movimentos','Verificação de Saldos','Diferença (R$)']];
 for(const i of periodImports)imports.push([text(i.name),text(i.bank||accounts.get(i.accountId)?.bank||''),text(i.format),number(i.movementCount||0),text(i.balanceCheck?.status||'NÃO CONFERIDO'),typeof i.balanceCheck?.difference==='number'?number(i.balanceCheck.difference/100):'']);
 const balanceReview=[['Extrato','Banco','Competência','Movimentos','Estado','Diferença (R$)','O que conferir']];
 for(const i of periodImports){
  const check=i.balanceCheck||{},status=check.status||'NÃO CONFERIDO';
  const guidance=status==='DIVERGENTE'?'Diferença entre saldo inicial, movimentos importados e saldo final; não contabilizar antes de corrigir':status==='INDETERMINADO'||status==='NÃO CONFERIDO'?'Conferir todas as páginas e informar os saldos inicial/final no aplicativo':i.reviewCount?'Resolver linhas ignoradas na leitura do PDF':'Saldo conferido; validar quantidade de movimentos no documento';
  balanceReview.push([text(i.name),text(i.bank||accounts.get(i.accountId)?.bank||''),period,number(i.movementCount||0),status,typeof check.difference==='number'?number(check.difference/100):'',guidance]);
 }
 const transferReview=[['Data','Origem','Destino','Valor (R$)','Código Débito','Código Crédito','Status','Observação']];
 const transferSuggestions=core.transferSuggestions(company,period);
 const accountMap=new Map((company.accounts||[]).map(a=>[a.id,a]));
 const moveMap=new Map(moves.map(m=>[m.id,m]));
 for(const t of company.transfers||[]){
  if(t.status!=='CONFIRMADA')continue;
  const out=moveMap.get(t.outId),inn=moveMap.get(t.inId);
  if(!out||!inn)continue;
  const src=accountMap.get(out.accountId),dst=accountMap.get(inn.accountId);
  transferReview.push([dateBR(inn.date),text(src?.bank||''),text(dst?.bank||''),number(inn.cents/100),String(dst?.chartCode||''),String(src?.chartCode||''),'CONFIRMADA — LANÇAMENTO ÚNICO','Não registrar duas vezes; os dois extratos permanecem na conferência']);
 }
 for(const t of transferSuggestions.proposals){
  const out=moveMap.get(t.outId),inn=moveMap.get(t.inId);
  if(!out||!inn)continue;
  transferReview.push([dateBR(inn.date),text(accountMap.get(out.accountId)?.bank||''),text(accountMap.get(inn.accountId)?.bank||''),number(inn.cents/100),'','','SUGERIDA — NÃO CONFIRMADA','Verificar comprovante e titularidade antes de aprovar']);
 }
 for(const m of transferSuggestions.unmatched||[])transferReview.push([dateBR(m.date),m.cents<0?text(accountMap.get(m.accountId)?.bank||''):'',m.cents>0?text(accountMap.get(m.accountId)?.bank||''):'',number(m.cents/100),'','','SEM PAR IDENTIFICADO','Histórico sugere transferência, mas não há reflexo comprovado em outro extrato']);
 const dreReview=[['Data','Banco','Valor (R$)','Histórico do banco','Possíveis descrições DRE','Status']];
 for(const m of moves.filter(m=>['AMBIGUA','AGRUPADA','CATEGORIA_COMPARTILHADA'].includes(m.financialMatch)||(m.historicalCodeConflict||[]).length)){
  dreReview.push([dateBR(m.date),text(accounts.get(m.accountId)?.bank||''),number(m.cents/100),formulaText(m.history||''),formulaText((m.financialCandidates||[]).map(e=>[e.category||e.description,e.date,e.sourceFile,'linha '+e.sourceRow].filter(Boolean).join(' | ')).join('; ')||'Códigos históricos: '+(m.historicalCodeConflict||[]).join(', ')),(m.historicalCodeConflict||[]).length?'CÓDIGO HISTÓRICO CONFLITANTE':m.financialMatch==='AGRUPADA'?'SOMA DE LANÇAMENTOS — CONFERIR':m.financialMatch==='CATEGORIA_COMPARTILHADA'?'CATEGORIA IGUAL — LINHA INDETERMINADA':'DRE AMBÍGUO']);
 }
 return {sheets:[{name:'Extrato_Classificado',rows:bankOnly,widths:[16,24,24,22,100]},{name:'Resumo_Tributos',rows:taxSummary,widths:[17,75,25,25,28,23,21,40,70]},{name:'Tributos_Conferencia',rows:taxAudit,widths:[16,65,24,30,82,18,20,20,21,43]},{name:'Concilia_Identificadores',rows:learningMeta,widths:[43,17,20,18,100,80,75,28]},{name:'Detalhamento_Financeiro',rows:detalhamento,widths:[16,22,16,43,18,14,58,66,52,43,18,26,18,18,36,58,75,28]},{name:'Resumo',rows:summary,widths:[48,82]},{name:'Conferencia',rows:confer,widths:[15,20,20,20,72,46,35,21,19,43,43,66]},{name:'Lancamentos_Prontos',rows:ready,widths:[16,24,24,20,82]},{name:'Plano_de_Contas',rows:source,widths:[18,32,62,16]},{name:'Extratos_Importados',rows:imports,widths:[53,24,16,18,29,22]},{name:'Verificacao_Saldos',rows:balanceReview,widths:[50,22,17,19,30,20,80]},{name:'Transferencias_Conferir',rows:transferReview,widths:[17,24,24,20,18,18,35,75]},{name:'DRE_Ambiguidades',rows:dreReview,widths:[17,24,20,65,100,32]},{name:'Divergencias',rows:auditRows,widths:[16,29,22,21,21,17,17,19,45,78,83,45,27]}],counts:{movements:moves.length,ready:ready.length-1,suggested,blocked,confirmed,hasLedger,codeErrors:rec.errors.length,divergentBalance:!!check.balancesBad,unverifiedBalance:!!check.unverified,unreviewedReadings:check.pendingReading,unmatchedBankLedger:check.orphanBankLedger,missingBankLedger:check.withoutLedger,ledgerBalanceDifferences:check.ledgerBalanceDifferences,blockedReadiness:!check.exportable,auditEvents:auditData?.events.length||0}};
}
function reportStatement(core,company,period){const result=report(core,company,period);return {sheets:result.sheets.filter(s=>['Extrato_Classificado','Resumo_Tributos','Concilia_Identificadores','Tributos_Conferencia'].includes(s.name)),counts:result.counts};}
const colName=n=>{let s='';for(;n;n=Math.floor((n-1)/26))s=String.fromCharCode(65+(n-1)%26)+s;return s};
function sheetXml(sheet){const columns=sheet.widths||[];const out=['<?xml version="1.0" encoding="UTF-8" standalone="yes"?>','<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">','<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>','<sheetFormatPr defaultRowHeight="18"/>','<cols>'+columns.map((w,i)=>`<col min="${i+1}" max="${i+1}" width="${Math.min(w,100)}" customWidth="1"/>`).join('')+'</cols>','<sheetData>'];
 for(let i=0;i<sheet.rows.length;i++){
  const row=sheet.rows[i];const status=i>0?(sheet.name==='Conferencia'?String(row[5]||''):sheet.name==='Extrato_Classificado'?String(row[4]||''):sheet.name==='Divergencias'?String(row[12]||''):''):'';const rowTone=sheet.name==='Resumo_Tributos'&&i>0?(Math.abs(Number(row[5]?.n||0))>0.001?'red':'yellow'):/DIVERG|DUPLIC|INVÁLIDO|INVALIDO/.test(status)?'red':/PENDENTE|SUGERIDA|CONFIRMAR/.test(status)?'yellow':/CONFIRMAD|VALIDAD|TRANSFERÊNCIA/.test(status)?'green':'';
  const cellStyle=rowTone==='red'?5:rowTone==='yellow'?3:rowTone==='green'?7:0;
  const numberStyle=rowTone==='red'?6:rowTone==='yellow'?4:rowTone==='green'?8:2;
  out.push(`<row r="${i+1}"${i===0?' ht="38" customHeight="1"':''}>`);
  for(let j=0;j<row.length;j++){
   const val=row[j];if(val===null||val===undefined||val===''){
     if(cellStyle&&sheet.name==='Conferencia'&&(j===1||j===2))out.push(`<c r="${colName(j+1)+(i+1)}" t="inlineStr" s="${cellStyle}"><is><t></t></is></c>`);
     continue;
   }
   const ref=colName(j+1)+(i+1);
   if(typeof val==='object'&&val.n!==undefined&&Number.isFinite(val.n))out.push(`<c r="${ref}" s="${i===0?1:numberStyle}"><v>${val.n}</v></c>`);
   else out.push(`<c r="${ref}" t="inlineStr" s="${i===0?1:cellStyle}"><is><t xml:space="preserve">${asXml(formulaText(val))}</t></is></c>`);
  }
  out.push('</row>');
 }
 out.push('</sheetData>');
 const last=`${colName(Math.max(1,sheet.rows[0]?.length||1))}${sheet.rows.length}`;
 if(sheet.rows.length>1)out.push(`<autoFilter ref="A1:${last}"/>`);
 out.push('</worksheet>');return out.join('');
}
const contentTypes=names=>'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'+names.map((_,i)=>`<Override PartName="/xl/worksheets/sheet${i+1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')+'</Types>';
const styles='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="6"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF183750"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFFF1C7"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFFDAD2"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE7F8EF"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="9"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf><xf numFmtId="2" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="0" fontId="0" fillId="3" borderId="0" xfId="0" applyFill="1"/><xf numFmtId="2" fontId="0" fillId="3" borderId="0" xfId="0" applyFill="1" applyNumberFormat="1"/><xf numFmtId="0" fontId="0" fillId="4" borderId="0" xfId="0" applyFill="1"/><xf numFmtId="2" fontId="0" fillId="4" borderId="0" xfId="0" applyFill="1" applyNumberFormat="1"/><xf numFmtId="0" fontId="0" fillId="5" borderId="0" xfId="0" applyFill="1"/><xf numFmtId="2" fontId="0" fillId="5" borderId="0" xfId="0" applyFill="1" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
function packBytes(entries){
 const bytes=[],directory=[],timestamp=0,crcTable=[];
 for(let i=0;i<256;i++){let c=i;for(let j=0;j<8;j++)c=c&1?0xEDB88320^(c>>>1):c>>>1;crcTable[i]=c>>>0;}
 const crc=data=>{let c=0xFFFFFFFF;for(const byte of data)c=crcTable[(c^byte)&255]^(c>>>8);return(c^0xFFFFFFFF)>>>0};
 const u16=(arr,v)=>{arr.push(v&255,(v>>>8)&255)};
 const u32=(arr,v)=>{arr.push(v&255,(v>>>8)&255,(v>>>16)&255,(v>>>24)&255)};
 const append=(arr,dat)=>{for(const x of dat)arr.push(x)};
 for(const [name,content] of entries){const nm=enc.encode(name),data=enc.encode(content),check=crc(data),offset=bytes.length;
  u32(bytes,0x04034B50);u16(bytes,20);u16(bytes,0);u16(bytes,0);u16(bytes,0);u16(bytes,0);u32(bytes,check);u32(bytes,data.length);u32(bytes,data.length);u16(bytes,nm.length);u16(bytes,0);append(bytes,nm);append(bytes,data);
  u32(directory,0x02014B50);u16(directory,20);u16(directory,20);u16(directory,0);u16(directory,0);u16(directory,0);u16(directory,0);u32(directory,check);u32(directory,data.length);u32(directory,data.length);u16(directory,nm.length);u16(directory,0);u16(directory,0);u16(directory,0);u16(directory,0);u32(directory,0);u32(directory,offset);append(directory,nm);
 }
 const end=bytes.length;append(bytes,directory);u32(bytes,0x06054B50);u16(bytes,0);u16(bytes,0);u16(bytes,entries.length);u16(bytes,entries.length);u32(bytes,directory.length);u32(bytes,end);u16(bytes,0);return new Uint8Array(bytes);
}
function xlsx(reportData){const sheets=reportData.sheets;if(!sheets?.length)throw Error('Relatório sem abas.');
 const files=[['[Content_Types].xml',contentTypes(sheets)],['_rels/.rels','<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],['xl/workbook.xml','<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>'+sheets.map((s,i)=>`<sheet name="${asXml(s.name)}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join('')+'</sheets></workbook>'],['xl/_rels/workbook.xml.rels','<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+sheets.map((_,i)=>`<Relationship Id="rId${i+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i+1}.xml"/>`).join('')+`<Relationship Id="rId${sheets.length+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>`+'</Relationships>'],['xl/styles.xml',styles],...sheets.map((s,i)=>[`xl/worksheets/sheet${i+1}.xml`,sheetXml(s)])];return packBytes(files);
}
function download(data,name){const blob=new Blob([xlsx(data)],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=name;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),10000);}
return {report,reportStatement,xlsx,download};
});