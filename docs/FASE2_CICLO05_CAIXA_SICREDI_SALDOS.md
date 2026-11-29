# ConCiliar+PLUS — Fase 2 ciclo 05: saldos Caixa e Sicredi

## Melhoria concluída
Os extratos PDF Sicredi podem indicar débitos e créditos com valores numéricos sem sinal e sufixos `D` (devedor/débito) ou `C` (credor/crédito). O leitor foi ajustado para interpretar o sinal da movimentação, do saldo inicial e do saldo corrente corretamente, inclusive quando o saldo é negativo.

O leitor também rejeita em revisão um valor negativo explicitamente assinado em contradição com sufixo `C`; não inventa nem confirma um lançamento bancário conflituoso.

## Homologação sintética
- Caixa: saldo anterior 1.000,00, pagamento 200,00, recebimento 50,00, saldo final 850,00, diferença zero.
- Sicredi: mesmos valores com sinal explícito e sem indicadores D/C.
- Sicredi: valores positivos com D/C separados, interpretados como saída negativa ou entrada positiva.
- Sicredi: saldo devedor (negativo), pagamento e recebimento com saldos devedores, diferença zero.
- Sicredi: número assinado e indicador contraditório, linha levada para revisão sem importação silenciosa.

## Segurança contábil
A mudança opera sobre futuras leituras de PDF, **não reescreve** arquivos anteriormente importados, classificações confirmadas, extratos guardados no Supabase ou lançamentos do Domínio. A conferência de saldo permanece necessária antes de exportar.

## Limites
Cada banco pode emitir novos layouts: os casos testados são representativos, mas não substituem amostras reais autorizadas nem justificam homologação universal de todos os PDF. Extensões de layout exigem testes e revisão.
