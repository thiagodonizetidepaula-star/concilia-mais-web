#!/usr/bin/env python3
"""Independent XLSX integrity check (stdlib only, synthetic test fixtures)."""
from __future__ import annotations
import decimal
import pathlib
import sys
import xml.etree.ElementTree as ET
import zipfile

NS = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
M = "{" + NS["m"] + "}"


def sheets_from_zip(z):
    book=ET.fromstring(z.read("xl/workbook.xml"))
    names=[s.attrib["name"] for s in book.findall(".//m:sheet",NS)]
    output={}
    for number,name in enumerate(names,1):
        root=ET.fromstring(z.read(f"xl/worksheets/sheet{number}.xml"))
        assert root.findall(".//m:f",NS)==[],f"Detected executable formula in {name}"
        rows=[]
        for row in root.findall(".//m:sheetData/m:row",NS):
            cells={}
            for cell in row.findall("m:c",NS):
                ref=cell.attrib["r"]
                inline=cell.find("m:is/m:t",NS)
                numeric=cell.find("m:v",NS)
                if inline is not None:
                    assert cell.attrib.get("t")=="inlineStr",f"Invalid text cell: {ref}"
                    cells[ref.rstrip("0123456789")]=inline.text or ""
                elif numeric is not None:
                    cells[ref.rstrip("0123456789")]=decimal.Decimal(numeric.text)
            rows.append(cells)
        output[name]=rows
    return output


def check(file: pathlib.Path, n: int, statement: bool):
    with zipfile.ZipFile(file) as z:
        assert z.testzip() is None,"ZIP corruption or CRC mismatch"
        names=z.namelist()
        assert len(names)==len(set(names)),"Duplicate entry names"
        assert "[Content_Types].xml" in names and "xl/workbook.xml" in names
        assert "xl/_rels/workbook.xml.rels" in names and "xl/styles.xml" in names
        assert not any("externallink" in name.lower() for name in names)
        content=ET.fromstring(z.read("[Content_Types].xml"))
        assert len(content)>3
        out=sheets_from_zip(z)
        expected=({"Extrato_Classificado","Resumo_Tributos","Concilia_Identificadores","Tributos_Conferencia"}
                  if statement else {"Extrato_Classificado","Resumo_Tributos","Concilia_Identificadores",
                  "Tributos_Conferencia","Detalhamento_Financeiro","Resumo","Conferencia",
                  "Lancamentos_Prontos","Plano_de_Contas","Extratos_Importados","Verificacao_Saldos",
                  "Transferencias_Conferir","DRE_Ambiguidades","Divergencias"})
        assert set(out)==expected,f"Missing or extra worksheet: {set(out)^expected}"
        for name in {"Extrato_Classificado","Concilia_Identificadores"}:
            assert len(out[name])==n+1,(name,n,len(out[name]))
        if not statement:
            for name in {"Conferencia","Detalhamento_Financeiro"}:
                assert len(out[name])==n+1,(name,n,len(out[name]))
            assert len(out["Lancamentos_Prontos"])==1,"No unreviewed records should be ready"

        data=out["Extrato_Classificado"][1:]
        histories=[r["E"] for r in data]
        assert len(histories)==len(set(histories))==n,"Lost or duplicate original history"
        assert '=HYPERLINK("https://example.invalid";"NÃO EXECUTAR")' in histories
        assert 'PIX A & B <C> "test"' in histories,"XML escaping corrupted the bank history"
        expected_total=sum(decimal.Decimal(10000+i)*(1 if i%3==0 else -1) for i in range(n))/100
        actual_total=sum(r["D"] for r in data)
        assert actual_total==decimal.Decimal(expected_total),f"Total mismatch {actual_total} != {expected_total}"
        assert len([r for r in data if not r.get("B") or not r.get("C")])>0,"Unconfirmed codes were accidentally filled"

        ids=[r["A"] for r in out["Concilia_Identificadores"][1:]]
        assert len(ids)==len(set(ids))==n,"Identifiers missing or duplicated"
        for i in range(n):
            assert f"synthetic-{i}" in ids,"Missing movement ID"
        print(f"APPROVED XLSX {file.name}: {n} movements, {len(out)} sheets, ZIP/CRC/XML valid, cents exact, no formulas")


def main():
    root=pathlib.Path(sys.argv[1])
    for n in (147,1200):
        check(root/f"concilia-fixture-{n}.xlsx",n,False)
        check(root/f"concilia-fixture-extrato-{n}.xlsx",n,True)


if __name__=="__main__":
    main()
