/* Leitores verificáveis de PDFs digitais: PagBank, Stone, Nubank e Razão Domínio.
   Não confirma contabilizações e não envia documentos para serviços externos. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;root.ConciliaLayouts=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();
const amount=/[+-]?\s*(?:R\$\s*)?(?:\d{1,3}(?:\.\d{3})+|\d+),\d{2}/g;
const dateIso=s=>{let m=String(s).match(/^(\d{2})\/(\d{2})\/(\d{2,4})$/);if(!m)return '';let y=m[3].length===2?'20'+m[3]:m[3];return y+'-'+m[2]+'-'+m[1]};
function bankOf(pdf,name=''){const start=(pdf.lines||[]).filter(x=>x.page===1).slice(0,28).map(x=>x.content).join(' '),all=pdf.text||'',n=norm(start),f=norm(name);
 if(n.includes('GERENCIADOR CAIXA')||n.includes('EXTRATO POR PERIODO')&&n.includes('CLIENTE')||f.includes('EXTRATO CAIXA'))return 'Caixa';
 if(n.includes('SICREDI')||f.includes('SICREDI'))return 'Sicredi';
 if(n.includes('BANCO INTER')||n.includes('INSTITUICAO BANCO INTER')||f.includes('EXTRATO INTER'))return 'Inter';
 if(n.includes('STONE')||f.includes('STONE'))return 'Stone';
 if(n.includes('STONE INSTITUICAO DE PAGAMENTO')||n.includes('STONE INSTITUICAO'))return 'Stone';
 if(n.includes('PAGSEGURO INTERNET')||n.includes('EXTRATO DA CONTA')&&n.includes('PAGSEGURO'))return 'PagBank';
 if(n.includes('TOTAL DE ENTRADAS')&&n.includes('TOTAL DE SAIDAS')&&/SETEMBRO|AGOSTO|OUTUBRO|JANEIRO|FEVEREIRO|MARCO|ABRIL|MAIO|JUNHO|JULHO|NOVEMBRO|DEZEMBRO/.test(n))return 'Nubank';
 if(n.includes('LANCAMENTOS DO PERIODO')&&n.includes('RAZAO SOCIAL')&&n.includes('SALDO'))return 'Itaú';
 if(f.includes('PAGBANK'))return 'PagBank';if(f.includes('STONE'))return 'Stone';
 if(f.includes('BRADESCO'))return 'Bradesco';
 if(f.includes('NUBANK'))return 'Nubank';if(f.includes('ITAU'))return 'Itaú';
 return '';
}
function documentCnpj(pdf){const h=(pdf.lines||[]).filter(x=>x.page===1).slice(0,35).map(x=>x.content).join(' ');return (h.match(/\b\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}\b/)||[])[0]?.replace(/\D/g,'')||''}
function make(Core,origin,accountId,date,cents,history,page,party=''){return{id:Core.id(),date,cents,history:history.trim(),party,accountId,origin,line:'p'+page,status:'PENDENTE',counterpart:'',method:'PDF_LAYOUT_VALIDAVEL',page}}
function money(s,Core){return Core.money(String(s).replace(/R\$\s*/g,'').replace(/\s/g,''))}
function linesOf(pdf){return (pdf.lines||[]).map(x=>({page:x.page||1,line:x.line||'',s:String(x.content||'').replace(/\s+/g,' ').trim()})).filter(x=>x.s)}
function parsePagBank(pdf,origin,accountId,Core){let movements=[],reviews=[],balances=[];
 for(const row of linesOf(pdf)){let match=row.s.match(/^(\d{2}\/\d{2}\/\d{4})\s+(.+)$/);if(!match)continue;
 const date=dateIso(match[1]),rest=match[2],found=[...rest.matchAll(/[+-]?\s*R\$\s*(?:\d{1,3}(?:\.\d{3})+|\d+),\d{2}/g)];
 if(/^SALDO DO DIA/i.test(rest)){if(found.length===1)balances.push({date,cents:money(found[0][0],Core),page:row.page});continue}
 if(found.length!==1){reviews.push({origin,line:row.line,content:row.s,reason:'Valor não localizado ou múltiplo no PagBank'});continue}
 const cents=money(found[0][0],Core),history=rest.slice(0,found[0].index).trim();
 if(!cents||!history){reviews.push({origin,line:row.line,content:row.s,reason:'Movimento sem histórico/valor'});continue}
 movements.push(make(Core,origin,accountId,date,cents,history,row.page));
 }
 const lastBalance=balances.slice().sort((a,b)=>b.date.localeCompare(a.date))[0];const final=lastBalance?.cents;
 return{movements,reviews,balances,balanceCheck:{status:'INDETERMINADO',final,endDate:lastBalance?.date,reason:'Extrato com saldo diário, mas sem saldo inicial declarado; conferir'},format:'PDF_PAGBANK',parsedCount:movements.length};
}
function parseStone(pdf,origin,accountId,Core){
 const rows=linesOf(pdf),movements=[],reviews=[],balances=[];
 // Stone já publicou pelo menos dois modelos:
 // 2025: "Crédito/Débito" + valores sem R$;
 // 2026: "Entrada/Saída" + valores com R$.
 const number=/[-−]?\s*(?:R\$\s*)?(?:\d{1,3}(?:\.\d{3})+|\d+),\d{2}/g;
 const rowStart=/^(\d{2}\/\d{2}\/\d{2,4})\s+(Entrada|Sa[ií]da|Cr[eé]dito|D[eé]bito)\s+(.+)$/i;
 let current=null;
 const flush=()=>{
  if(!current)return;
  const r=current;current=null;
  if(!r.date||!r.value){reviews.push({origin,line:r.line,content:r.raw,reason:'Stone: data ou valor incompleto'});return;}
  const signed=money(r.value,Core);
  const cents=r.out?-Math.abs(signed):Math.abs(signed);
  // Primeiro campo monetário é a movimentação; segundo é o saldo (não importar).
  const history=[r.description,...r.notes].join(' ').replace(/\s+/g,' ').trim();
  if(!cents||!history){reviews.push({origin,line:r.line,content:r.raw,reason:'Stone: lançamento sem valor ou histórico'});return;}
  movements.push(make(Core,origin,accountId,r.date,cents,history,r.page));
  if(r.balance!==null)balances.push({date:r.date,cents:r.balance,page:r.page});
 };
 for(const row of rows){
  const m=row.s.match(rowStart);
  if(m){
   flush();
   const parts=[...m[3].matchAll(number)];
   if(!parts.length){reviews.push({origin,line:row.line,content:row.s,reason:'Stone: linha datada sem valor no layout'});continue;}
   // A data e o tipo delimitam a linha; o valor deve estar nela mesma.
   // Não consumir números de conta/agência em linhas seguintes como valores.
   const first=parts[0],second=parts[1];
   const description=m[3].slice(0,first.index).trim();
   current={date:dateIso(m[1]),out:/^(?:sa[ií]da|d[eé]bito)$/i.test(m[2]),value:first[0],balance:second?money(second[0],Core):null,description,notes:[],page:row.page,line:row.line,raw:row.s};
   continue;
  }
  if(!current)continue;
  if(/^(?:P[AÁ]GINA|EXTRATO|DATA\s+TIPO|OUVIDORIA|INFORMA[CÇ][OÕ]ES|C[OÓ]DIGO\s+DA|D[UÚ]VIDAS|TITULAR|PER[IÍ]ODO|EMITIDO|DOCUMENTO|CONTA|AG[EÊ]NCIA|STONE\s+INSTITUI[CÇ][AÃ]O|DE PAGAMENTO|CNPJ|SAC|REGI[OÕ]ES|ENVIE|WHATSAPP)/i.test(row.s))continue;
  if(current.notes.length<3&&current.notes.join(' ').length<180&&!/^\s*\d+(?:[.,]\d+)*\s*$/.test(row.s)){
   // Texto da linha seguinte pode esclarecer "Transferência | Pix" ou o tipo de cartão.
   current.notes.push(row.s);
  }
 }
 flush();
 const final=balances.length?balances[0].cents:undefined; // PDF Stone é ordenado do mais recente ao mais antigo
 return {movements,reviews,balances,balanceCheck:{status:'INDETERMINADO',final,reason:'Stone: saldos extraídos, conferir abertura e fechamento do período'},format:'PDF_STONE_MULTI_LAYOUT',parsedCount:movements.length};
}
const months={JAN:1,FEV:2,MAR:3,ABR:4,MAI:5,JUN:6,JUL:7,AGO:8,SET:9,OUT:10,NOV:11,DEZ:12};
function parseNubank(pdf,origin,accountId,Core){const movements=[],reviews=[],rows=linesOf(pdf);let currentDate='',direction=0,pending=null;
 const flush=()=>{if(!pending)return;const p=pending;pending=null;const matches=[...p.text.matchAll(/(?:\+|-)?\s*(?:\d{1,3}(?:\.\d{3})+|\d+),\d{2}/g)];if(!matches.length){reviews.push({origin,line:p.line,content:p.text,reason:'Nubank: sem valor no histórico'});return}
 // Valor da transação é o último valor monetário na primeira linha; informações de agência não contam.
 const val=matches[0][0],v=Math.abs(money(val,Core)),cents=v*p.sign;
 if(!currentDate||!v){reviews.push({origin,line:p.line,content:p.text,reason:'Nubank: data/valor incerto'});return}
 movements.push(make(Core,origin,accountId,p.date,cents,p.text.replace(val,'').trim(),p.page));
 };
 for(const row of rows){const dat=row.s.match(/^(\d{2})\s+(JAN|FEV|MAR|ABR|MAI|JUN|JUL|AGO|SET|OUT|NOV|DEZ)\s+(\d{4})\b/i);
 if(dat){flush();currentDate=dat[3]+'-'+String(months[dat[2].toUpperCase()]).padStart(2,'0')+'-'+dat[1];}
 const n=norm(row.s);
 if(/TOTAL DE ENTRADAS/.test(n)){flush();direction=1;continue}
 if(/TOTAL DE SAIDAS/.test(n)){flush();direction=-1;continue}
 if(/^SALDO DO DIA|SALDO FINAL DO PERIODO|RENDIMENTO LIQUIDO|SALDO INICIAL|MOVIMENTACOES|VALORES EM/.test(n)){flush();continue}
 const mt=n.match(/(TRANSFERENCIA RECEBIDA PELO PIX|TRANSFERENCIA ENVIADA PELO PIX|RESGATE DE EMPRESTIMO|PAGAMENTO DE FATURA|RECEBIMENTO|PAGAMENTO DE BOLETO|PAGAMENTO PIX|ESTORNO)/);
 if(mt&&currentDate){flush();const signs=/RECEBIDA|RECEBIMENTO|ESTORNO/.test(mt[1])?1:/ENVIADA|RESGATE|PAGAMENTO/.test(mt[1])?-1:direction;
   pending={date:currentDate,sign:signs||direction,page:row.page,line:row.line,text:row.s};
   if(!pending.sign){reviews.push({origin,line:row.line,content:row.s,reason:'Nubank: direção não conhecida'});pending=null;}
   continue;
 }
 if(pending&&row.s&&!/^(?:PÁGINA|EXTRATO|TARIFAS|SALDO FINAL|TEM ALGUMA DÚVIDA|NU PAGAMENTOS)/i.test(row.s)&&pending.text.length<450)pending.text+=' '+row.s;
 }
 flush();
 const txt=pdf.text||'';
 const ini=txt.match(/Saldo inicial\s*(?:R\$\s*)?([\d.,]+)/i),fim=txt.match(/Saldo final do período\s*(?:R\$\s*)?([\d.,]+)/i);
 let balanceCheck={status:'INDETERMINADO',reason:'Nubank: verificar saldo inicial e final manualmente'};
 if(ini&&fim){const initial=money(ini[1],Core),final=money(fim[1],Core),sum=movements.reduce((a,b)=>a+b.cents,0),diff=initial+sum-final;
 balanceCheck={status:Math.abs(diff)<=1?'OK':'DIVERGENTE',initial,final,net:sum,difference:diff,count:movements.length,reason:'Conferência de totais inicial/final Nubank'};}
 return{movements,reviews,balanceCheck,format:'PDF_NUBANK',parsedCount:movements.length};
}
function parseDominioLedgerPdf(pdf,origin,Core){const all=pdf.items||[],pages=pdf.pages||1,entries=[],reviews=[],partialEntries=[],summary=[];let bankCode='';
 for(let p=1;p<=pages;p++){
 const lines=linesOf(pdf).filter(x=>x.page===p).map(x=>x.s);
 const header=lines.join(' ');
 const bank=header.match(/\bCONTA\s*:\s*(\d{1,8})\s*-/i);
 if(bank)bankCode=bank[1];
 if(!bankCode)throw Error('Razão PDF sem código da conta bancária identificável. Confira o layout do Domínio.');
 const words=all.filter(x=>x.page===p&&x.str?.trim());
 const anchors=words.filter(x=>x.x<55&&/^\d{2}\/\d{2}\/\d{4}$/.test(x.str.trim())).sort((a,b)=>b.y-a.y);
 for(const anchor of anchors){
  const candidates=words.filter(x=>Math.abs(x.y-anchor.y)<3.5);
  const field=(lo,hi)=>candidates.filter(x=>x.x>=lo&&x.x<hi).sort((x,y)=>x.x-y.x).map(x=>x.str.trim()).filter(Boolean).join(' ').trim();
  const number=field(56,80),history=field(80,266),counterpart=field(268,325),debitText=field(328,380),creditText=field(381,441);
  // Alguns Razões do Domínio omitem a Cta.C.Part. na impressão.
  // Reconhecer data/histórico/valor dessas linhas para diagnóstico, mas NUNCA inventar débito/crédito.
  if(!/^\d+$/.test(number)||!/^\d+$/.test(counterpart)){
   const amountText=debitText||creditText,validSide=!!debitText!==!!creditText;
   const date=dateIso(anchor.str);
   let cents=0;try{if(amountText)cents=Math.abs(money(amountText,Core));}catch{}
   const missingCp=/^\d+$/.test(number)&&!counterpart&&validSide&&!!date&&cents>0;
   if(missingCp)partialEntries.push({date,documentNo:number,history,cents,bankCode,side:creditText?'C':'D',page:p,origin,line:'p'+p+'@'+Math.round(anchor.y)});
   reviews.push({origin,line:'p'+p+'@'+Math.round(anchor.y),content:[anchor.str,number,history,amountText,missingCp?'Contrapartida não informada no PDF':''].filter(Boolean).join(' | '),reason:missingCp?'Razão: lançamento identificado, mas coluna Cta.C.Part. vazia; não é possível conciliar sem o código de contrapartida':'Razão: número ou contrapartida ausente'});
   continue;
  }
  if(!!debitText===!!creditText){reviews.push({origin,line:'p'+p+'@'+Math.round(anchor.y),content:[number,history,debitText,creditText].join(' | '),reason:'Razão: débito/crédito ausente ou duplo'});continue}
  const amountText=debitText||creditText;
  try{
   const cents=Math.abs(money(amountText,Core)),date=dateIso(anchor.str);
   if(!cents||!date)throw Error('Razão: valor/data inválido');
   entries.push({id:Core.id(),date,debit:debitText?bankCode:counterpart,credit:creditText?bankCode:counterpart,cents,history:history||'(histórico no PDF)',origin,line:'p'+p+'@'+Math.round(anchor.y),accountCode:bankCode,documentNo:number});
  }catch(e){reviews.push({origin,line:'p'+p,content:amountText,reason:e.message})}
 }
 }
 if(!entries.length&&!partialEntries.length)reviews.push({origin,line:'?',content:'Documento sem lançamentos interpretáveis',reason:'Razão Domínio sem movimentos válidos'});
 const openingText=linesOf(pdf).find(r=>/SALDO ANTERIOR/i.test(r.s))?.s||'';
 const openMatch=openingText.match(/(\d{1,3}(?:\.\d{3})*|\d+),(\d{2})\s*([DC])/i);
 let openingBalance=null;
 if(openMatch){openingBalance=money(openMatch[1]+','+openMatch[2],Core)*(openMatch[3].toUpperCase()==='C'?-1:1)}
 return{entries,reviews,partialEntries,format:'RAZAO_PDF_DOMINIO',accountCode:bankCode,openingBalance};
}
function parseCaixa(pdf,origin,accountId,Core){
 const movements=[],reviews=[],dailyBalances=[];
 const moneyBR=t=>Math.round(Number(String(t).replace(/\./g,'').replace(',','.'))*100);
 const rx=/^(\d{2}\/\d{2}\/\d{4})\s+(\d{5,8})\s+(.+?)\s+([\d.]+,\d{2})\s*([CD])\s+([\d.]+,\d{2})\s*([CD])\s*$/i;
 let previousBalance=null,firstBalance=null;
 for(const row of linesOf(pdf)){
  const line=row.s;
  const m=line.match(rx);
  if(!m){if(/^\d{2}\/\d{2}\/\d{4}\s/.test(line))reviews.push({origin,line:row.line,content:line,reason:'Linha Caixa não reconhecida'});continue;}
  const [,rawDate,documentNo,history,amount,side,balance,balanceSide]=m;
  const date=dateIso(rawDate),cents=moneyBR(amount)*(side.toUpperCase()==='D'?-1:1),running=moneyBR(balance)*(balanceSide.toUpperCase()==='D'?-1:1);
  if(!date||!Number.isFinite(cents)||!Number.isFinite(running)){reviews.push({origin,line:row.line,content:line,reason:'Data ou valor inválido'});continue;}
  if(/^(SALDO DIA|SALDO ANTERIOR|SALDO FINAL)/i.test(history)){dailyBalances.push({date,cents:running});if(firstBalance===null&&/SALDO ANTERIOR/i.test(history))firstBalance=running;continue;}
  movements.push({id:Core.id(),date,cents,history:history.trim()+' • Doc. '+documentNo,documentNo,party:'',accountId,origin,line:row.line,status:'PENDENTE',counterpart:'',method:'PDF_CAIXA_GERENCIADOR',statementBalance:running});
  previousBalance=running;
 }
 const totals=(pdf.lines||[]).filter(x=>/SALDO ANTERIOR/i.test(x.content||''));
 for(const row of totals){const m=String(row.content).match(/SALDO ANTERIOR\s+([\d.]+,\d{2})\s+([\d.]+,\d{2})\s*([CD])/i);if(m){firstBalance=moneyBR(m[2])*(m[3].toUpperCase()==='D'?-1:1);break;}}
 const final=previousBalance;
 const net=movements.reduce((sum,m)=>sum+m.cents,0);
 const difference=firstBalance===null||final===null?null:firstBalance+net-final;
 const balanceCheck=difference===null?{status:'INDETERMINADO',reason:'Saldo inicial ou final não reconhecido'}:{status:Math.abs(difference)<=1?'OK':'DIVERGENTE',initial:firstBalance,final,net,difference,count:movements.length,reason:'Movimentos e saldo do extrato Caixa'};
 if(!movements.length)reviews.push({origin,line:'?',content:'Extrato Caixa sem movimentos interpretáveis',reason:'Verifique texto digital ou exporte em OFX'});
 return {movements,reviews,balanceCheck,format:'PDF_CAIXA_GERENCIADOR',parsedCount:movements.length};
}
function parseInter(pdf,origin,accountId,Core){
 const rows=linesOf(pdf),movements=[],reviews=[],balances=[];
 const monthCodes={JANEIRO:'01',FEVEREIRO:'02',MARCO:'03',ABRIL:'04',MAIO:'05',JUNHO:'06',JULHO:'07',AGOSTO:'08',SETEMBRO:'09',OUTUBRO:'10',NOVEMBRO:'11',DEZEMBRO:'12'};
 const brMoney=/-?\s*R\$\s*(?:\d{1,3}(?:\.\d{3})+|\d+),\d{2}/gi;
 let date='',pending=null,lastBalance=null;
 const flush=()=>{
  if(!pending)return;
  const p=pending;pending=null;
  const vals=[...p.content.matchAll(brMoney)];
  if(!vals.length){reviews.push({origin,line:p.line,content:p.content,reason:'Inter: valor da transação não localizado'});return;}
  const value=money(vals[0][0],Core);
  const direction=/\b(?:ENVIADO|PAGO|DEBITADO|SAIDA|SAÍDA)\b/i.test(p.description)?-1:/\b(?:RECEBIDO|CREDITADO|ENTRADA)\b/i.test(p.description)?1:Math.sign(value);
  const cents=Math.abs(value)*direction;
  const history=p.description.trim();
  if(!p.date||!cents||!history){reviews.push({origin,line:p.line,content:p.content,reason:'Inter: lançamento incompleto'});return;}
  const move=make(Core,origin,accountId,p.date,cents,history,p.page);
  if(vals.length>1)move.statementBalance=money(vals[1][0],Core);
  movements.push(move);
  if(vals.length>1){balances.push({date:p.date,cents:move.statementBalance,page:p.page});lastBalance=move.statementBalance;}
 };
 for(const row of rows){
  const raw=row.s.replace(/\u00a0/g,' ').trim(),normalized=norm(raw);
  const dateHeader=normalized.match(/^(\d{1,2})\s+DE\s+(JANEIRO|FEVEREIRO|MARCO|ABRIL|MAIO|JUNHO|JULHO|AGOSTO|SETEMBRO|OUTUBRO|NOVEMBRO|DEZEMBRO)\s+DE\s+(\d{4})\b/);
  if(dateHeader){
   flush();
   date=dateHeader[3]+'-'+monthCodes[dateHeader[2]]+'-'+dateHeader[1].padStart(2,'0');
   continue;
  }
  if(!date)continue;
  const start=raw.match(/^(?:PIX\s+)?(?:PIX\s+RECEBIDO|PIX\s+ENVIADO|RECEBIMENTO|TRANSFER[ÊE]NCIA|PAGAMENTO|BOLETO|TARIFA|D[EÉ]BITO|CR[EÉ]DITO)\b/i);
  if(start){
   flush();
   const idx=[...raw.matchAll(brMoney)][0]?.index;
   pending={date,page:row.page,line:row.line,description:(idx===undefined?raw:raw.slice(0,idx)).trim(),content:idx===undefined?'':raw.slice(idx)};
   continue;
  }
  if(pending){
   const vals=[...raw.matchAll(brMoney)];
   if(vals.length&&pending.content.match(brMoney)===null){pending.content+=' '+raw;continue;}
   if(!vals.length&&!/^(?:SALDO|VALOR|FALE COM|SAC|OUVIDORIA|DEFICIENCIA|P[AÁ]GINA)/i.test(raw)){
    pending.description+=' '+raw;
   }
  }
 }
 flush();
 // "Saldo total" do cabeçalho é saldo do dia de emissão, NÃO saldo inicial.
 // Conferência inicial/final exige contexto externo; somente conferir continuidade entre lançamentos.
 const check={status:'INDETERMINADO',reason:'Banco Inter: saldo inicial não declarado; conferir os saldos inicial e final da competência',final:lastBalance,endDate:balances[balances.length-1]?.date};
 return {movements,reviews,balances,balanceCheck:check,format:'PDF_INTER',parsedCount:movements.length};
}
function parseSicredi(pdf,origin,accountId,Core){
 const movements=[],reviews=[],rows=linesOf(pdf);
 const number=/[-+]?(?:\d{1,3}(?:\.\d{3})+|\d+),\d{2}/g;
 const asCents=x=>Core.money(String(x).replace(/\s/g,''));
 // Sicredi pode informar D/C como sufixo separado do número monetário.
 // Um marcador C oposto a sinal negativo explícito exige revisão.
 const signed=(raw,match,nextOffset=raw.length)=>{
  const value=asCents(match[0]),tail=raw.slice(match.index+match[0].length,nextOffset).trim();
  const side=tail.match(/^([DC])(?:\s|$)/i)?.[1]?.toUpperCase();
  if(!side)return value;
  if(side==='C'&&value<0)return NaN;
  return side==='D'?-Math.abs(value):Math.abs(value);
 };
 let initial=null,final=null;
 for(const row of rows){
  const raw=row.s;
  if(/\bSALDO ANTERIOR\b/i.test(raw)){
   const matches=[...raw.matchAll(number)];
   if(matches.length)initial=signed(raw,matches[matches.length-1]);
   continue;
  }
  const match=raw.match(/^(\d{2}\/\d{2}\/\d{4})\s+(.+)$/);
  if(!match)continue;
  const values=[...match[2].matchAll(number)];
  if(values.length<2){reviews.push({origin,line:row.line,content:raw,reason:'Sicredi: colunas de valor/saldo não identificadas'});continue;}
  const amountMatch=values[values.length-2],balanceMatch=values[values.length-1];
  const description=match[2].slice(0,amountMatch.index).trim();
  // Regex de valores foi executada em match[2], portanto offsets são relativos ao texto sem a data.
  const cents=signed(match[2],amountMatch,balanceMatch.index),running=signed(match[2],balanceMatch);
  if(!description||!Number.isFinite(cents)||!Number.isFinite(running)){
   reviews.push({origin,line:row.line,content:raw,reason:'Sicredi: lançamento incompleto'});continue;
  }
  const date=dateIso(match[1]);
  movements.push({id:Core.id(),date,cents,history:description,party:'',accountId,origin,line:row.line,status:'PENDENTE',counterpart:'',method:'PDF_SICREDI',statementBalance:running});
  final=running;
 }
 const net=movements.reduce((sum,m)=>sum+m.cents,0);
 const difference=(initial!==null&&final!==null)?initial+net-final:null;
 const balanceCheck=difference===null?{status:'INDETERMINADO',reason:'Saldo inicial ou final não identificado'}:{status:Math.abs(difference)<=1?'OK':'DIVERGENTE',initial,final,net,difference,count:movements.length,reason:'Saldo inicial mais lançamentos Sicredi'};
 if(!movements.length)reviews.push({origin,line:'?',content:'Sicredi',reason:'Nenhum movimento identificado; verificar layout'});
 return {movements,reviews,balanceCheck,format:'PDF_SICREDI',parsedCount:movements.length};
}
function parseStatement(pdf,origin,accountId,period,Core,bank,fallback){switch(bank){case'PagBank':return parsePagBank(pdf,origin,accountId,Core);case'Stone':return parseStone(pdf,origin,accountId,Core);case'Nubank':return parseNubank(pdf,origin,accountId,Core);case'Caixa':return parseCaixa(pdf,origin,accountId,Core);case'Sicredi':return parseSicredi(pdf,origin,accountId,Core);case'Inter':return parseInter(pdf,origin,accountId,Core);case'Bradesco':return globalThis.ConciliaBradesco?.parse(pdf,origin,accountId,Core)||fallback();default:return fallback();}}
return{bankOf,documentCnpj,parseStatement,parsePagBank,parseStone,parseNubank,parseCaixa,parseSicredi,parseInter,parseDominioLedgerPdf};
});
