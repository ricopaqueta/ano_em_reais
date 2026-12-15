"""Planilha bônus: Orçamento 2027 + Cobranças que se repetem. -> design/saida/Orcamento-2027-Ano-em-Reais.xlsx"""
from pathlib import Path
from openpyxl import Workbook
from openpyxl.formatting.rule import CellIsRule, FormulaRule
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.datavalidation import DataValidation

INK, INK2, LIMA, CINZA, BRANCO = "09090F", "1B1A29", "D4FF3A", "A9A4C4", "FFFFFF"
MOEDA = '"R$" #,##0.00'
fino = Side(style="thin", color="E4E2EE")
borda = Border(bottom=fino)
cab = dict(font=Font(name="Arial", bold=True, color=INK, size=10), fill=PatternFill("solid", fgColor=LIMA), alignment=Alignment(horizontal="center", vertical="center", wrap_text=True))
MESES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"]
CATS = ["Moradia (aluguel, condomínio)", "Contas da casa (luz, água, internet)", "Mercado", "Transporte e carro", "Uber, 99 e cia", "Delivery",
        "Bares e restaurantes", "Assinaturas", "Compras", "Saúde e farmácia", "Lazer", "Viagem", "Educação", "Outros"]


def titulo(ws, texto, sub, largura):
    ws.sheet_view.showGridLines = False
    for c in range(1, largura + 1):
        for r in (1, 2, 3):
            ws.cell(r, c).fill = PatternFill("solid", fgColor=INK)
    ws["B2"] = texto
    ws["B2"].font = Font(name="Arial", bold=True, size=20, color=LIMA)
    ws["B3"] = sub
    ws["B3"].font = Font(name="Arial", size=10, color=CINZA)
    ws.row_dimensions[2].height = 32
    ws.column_dimensions["A"].width = 3


def aplicar(cel, **kw):
    for k, v in kw.items():
        setattr(cel, k, v)


wb = Workbook()

# --- como usar
ws = wb.active
ws.title = "Como usar"
titulo(ws, "Orçamento 2027", "Bônus do Raio-X do Cartão · Ano em Reais", 8)
ws.column_dimensions["B"].width = 100
passos = [
    "1. Na aba Orçamento, preencha a META de cada categoria (coluna C). Use o orçamento que o Raio-X montou com o seu ano de verdade.",
    "2. Todo mês, lance quanto gastou em cada categoria. O total do ano, a média e a diferença da meta se calculam sozinhos.",
    "3. Média acima da meta fica vermelha. Abaixo da meta fica verde.",
    "4. Na aba Cobranças, liste tudo que se repete no cartão. Marque Ainda uso ou Revisar e veja quanto sobra por ano.",
    "5. A cada 3 meses, rode o Raio-X de novo em ano.ringue.app com as faturas novas e compare.",
]
for i, p in enumerate(passos):
    c = ws.cell(5 + i * 2, 2, p)
    aplicar(c, font=Font(name="Arial", size=11), alignment=Alignment(wrap_text=True, vertical="top"))
    ws.row_dimensions[5 + i * 2].height = 30

# --- orçamento
ws = wb.create_sheet("Orçamento")
ncol = 2 + 1 + 12 + 3
titulo(ws, "Orçamento 2027", "Preencha a meta e lance os gastos de cada mês. O resto é automático.", ncol)
cabecalho = ["Categoria", "Meta / mês"] + MESES + ["Total do ano", "Média / mês", "Diferença da meta"]
for j, h in enumerate(cabecalho):
    c = ws.cell(5, 2 + j, h)
    aplicar(c, **cab)
ws.row_dimensions[5].height = 30
ws.column_dimensions["B"].width = 34
ws.column_dimensions["C"].width = 13
for j in range(12):
    ws.column_dimensions[get_column_letter(4 + j)].width = 11
for col in ("P", "Q", "R"):
    ws.column_dimensions[col].width = 15
for i, cat in enumerate(CATS):
    r = 6 + i
    ws.cell(r, 2, cat).font = Font(name="Arial", size=10, bold=True)
    for j in range(13):
        c = ws.cell(r, 3 + j)
        aplicar(c, number_format=MOEDA, font=Font(name="Arial", size=10), border=borda)
    ws.cell(r, 3).fill = PatternFill("solid", fgColor="F4FFD1")
    ws.cell(r, 16, f"=SUM(D{r}:O{r})")
    ws.cell(r, 17, f'=IF(COUNT(D{r}:O{r})=0,0,AVERAGE(D{r}:O{r}))')
    ws.cell(r, 18, f"=IF(C{r}=0,0,Q{r}-C{r})")
    for col in (16, 17, 18):
        aplicar(ws.cell(r, col), number_format=MOEDA, font=Font(name="Arial", size=10, bold=col == 16), border=borda)
tot = 6 + len(CATS)
ws.cell(tot, 2, "TOTAL")
for col in range(3, 19):
    L = get_column_letter(col)
    ws.cell(tot, col, f"=SUM({L}6:{L}{tot - 1})")
for col in range(2, 19):
    aplicar(ws.cell(tot, col), font=Font(name="Arial", bold=True, color=LIMA, size=10), fill=PatternFill("solid", fgColor=INK), number_format=MOEDA)
ws.conditional_formatting.add(f"R6:R{tot - 1}", CellIsRule(operator="greaterThan", formula=["0"], font=Font(color="D7263D", bold=True)))
ws.conditional_formatting.add(f"R6:R{tot - 1}", CellIsRule(operator="lessThan", formula=["0"], font=Font(color="1E9E5A", bold=True)))
ws.freeze_panes = "D6"

# --- cobranças
ws = wb.create_sheet("Cobranças")
titulo(ws, "Cobranças que se repetem", "Liste o que cai todo mês no cartão e decida o que fica.", 8)
for j, (h, w) in enumerate([("Cobrança", 30), ("Por mês", 14), ("Por ano", 14), ("Decisão", 16), ("Como cancelar / observação", 50)]):
    c = ws.cell(5, 2 + j, h)
    aplicar(c, **cab)
    ws.column_dimensions[get_column_letter(2 + j)].width = w
dv = DataValidation(type="list", formula1='"Ainda uso,Revisar"', allow_blank=True)
ws.add_data_validation(dv)
for r in range(6, 36):
    ws.cell(r, 2).font = Font(name="Arial", size=10, bold=True)
    aplicar(ws.cell(r, 3), number_format=MOEDA, font=Font(name="Arial", size=10))
    ws.cell(r, 4, f'=IF(C{r}="","",C{r}*12)')
    aplicar(ws.cell(r, 4), number_format=MOEDA, font=Font(name="Arial", size=10, bold=True))
    dv.add(ws.cell(r, 5))
    for col in range(2, 7):
        ws.cell(r, col).border = borda
ws.conditional_formatting.add("B6:F35", FormulaRule(formula=['$E6="Revisar"'], fill=PatternFill("solid", fgColor="F4FFD1")))
ws["H5"], ws["H6"] = "Todas juntas, por ano", "=SUM(D6:D35)"
ws["H8"], ws["H9"] = "Cortando as marcadas Revisar", '=SUMIF(E6:E35,"Revisar",D6:D35)'
ws.column_dimensions["H"].width = 30
for a, b in (("H5", "H6"), ("H8", "H9")):
    aplicar(ws[a], font=Font(name="Arial", size=10, color=CINZA, bold=True))
    aplicar(ws[b], font=Font(name="Arial", size=18, bold=True, color=INK), number_format=MOEDA, fill=PatternFill("solid", fgColor=LIMA))
exemplo = [("Academia (exemplo)", 129.90, "Revisar", "Cancele por escrito e guarde o protocolo")]
for i, (n, v, d, o) in enumerate(exemplo):
    ws.cell(6 + i, 2, n); ws.cell(6 + i, 3, v); ws.cell(6 + i, 5, d); ws.cell(6 + i, 6, o)
ws.freeze_panes = "B6"

wb.active = 0
destino = Path("design/saida/Orcamento-2027-Ano-em-Reais.xlsx")
destino.parent.mkdir(parents=True, exist_ok=True)
wb.save(destino)
print(destino)
