// node teste/teste_nucleo.js  — confere leitura dos formatos do Nubank e a análise do exemplo
const N = require("../js/nucleo.js");
let falhas = 0;
const ok = (cond, msg) => { if (!cond) { falhas++; console.log("FALHA:", msg); } };

// fatura do cartão (CSV do Nubank): date,title,amount
const cartao = `date,title,amount
2026-03-02,Ifd*Burger Do Ze,54.90
2026-03-03,Uber *Trip,23.10
2026-03-05,Netflix.Com,44.90
2026-03-10,Pagamento recebido,-1200.00
2026-03-11,"Loja, com virgula",10.00
2026-03-12,Latam Airlines - Parcela 2/3,612.40
2026-03-14,Estorno de compra,-20.00`;
const a = N.lerArquivo("fatura.csv", cartao);
ok(a.tipo === "cartao", "cartão reconhecido");
ok(a.lancamentos.length === 7, "7 lançamentos, veio " + a.lancamentos.length);
ok(a.lancamentos[4].desc === "Loja, com virgula", "aspas com vírgula");

// extrato da conta (CSV do Nubank): Data,Valor,Identificador,Descrição
const conta = `Data,Valor,Identificador,Descrição
01/03/2026,-50.00,abc,Compra no débito - IFOOD *IFOOD
02/03/2026,3500.00,abd,Transferência Recebida - Empresa X
03/03/2026,-1650.00,abe,Transferência enviada pelo Pix - Imobiliaria Lar - 12.345.678/0001-90 - BANCO
04/03/2026,-900.00,abf,Pagamento de fatura
05/03/2026,-300.00,abg,Aplicação RDB
06/03/2026,-40.00,abh,Transferência enviada pelo Pix - BETANO - 00.000.000/0001-00`;
const b = N.lerArquivo("extrato.csv", conta);
ok(b.tipo === "conta", "conta reconhecida");
ok(b.lancamentos[0].valor === 50, "saída vira positiva");

// OFX
const ofx = `OFXHEADER:100
<OFX><BANKMSGSRSV1><STMTTRNRS><STMTRS><BANKTRANLIST>
<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20260315000000[-3:BRT]<TRNAMT>-89.90<MEMO>Compra no débito - DROGASIL
</STMTTRN></BANKTRANLIST></STMTRS></STMTTRNRS></BANKMSGSRSV1></OFX>`;
const c = N.lerArquivo("extrato.ofx", ofx);
ok(c.lancamentos.length === 1 && c.lancamentos[0].valor === 89.9, "OFX");

const r = N.analisar([a, b, c]);
const cats = Object.fromEntries(r.categorias.map(x => [x.id, x.total]));
ok(!cats.fatura, "fatura ignorada quando tem cartão");
ok(cats.apostas === 40, "Pix pra bet vira aposta");
ok(cats.delivery === 104.9, "delivery do cartão + débito: " + cats.delivery);
ok(r.guardado === 300, "guardado");
ok(r.pix.n === 1, "pix pra pessoa/empresa");
ok(N.categoria("Mercadolivre*Loja") === "compras" && N.categoria("Supermercado Dia") === "mercado", "mercado x mercado livre");
ok(N.categoria("Uber Eats") === "delivery" && N.categoria("Uber *Trip") === "transporte", "uber x uber eats");
ok(N.nomeLugar("Compra no débito - IFOOD *IFOOD") !== "?", "nome do lugar");

// sem o cartão, o pagamento da fatura aparece como fatura sem detalhe
const r2 = N.analisar([b]);
ok(r2.semCartao, "avisa que falta a fatura");

// o ano de exemplo
const e = N.analisar(N.exemplo());
console.log("exemplo:", Math.round(e.total), "| perfil:", e.perfil.titulo, "| assinaturas ativas:", e.assinaturas.ativas, "R$", e.assinaturas.mensal.toFixed(2), "/mês");
console.log("  ", e.assinaturas.lista.map(s => s.nome + (s.detectada ? " (detectada)" : "")).join(", "));
console.log("  delivery:", e.delivery.n, "pedidos,", e.delivery.porSemana.toFixed(1), "/semana | mês mais caro:", e.mesMaisCaro.mes, "| dia:", e.diaFavorito, "| economia 2027:", Math.round(e.orcamento.economiaAno));
console.log("  categorias:", e.categorias.map(x => x.id + " " + x.pct.toFixed(0) + "%").join(", "));
console.log("  top lojas:", e.topLojas.map(l => l.nome + " " + l.n).join(", "), "| pix fav:", e.pix.favorito && e.pix.favorito.nome);
ok(e.assinaturas.lista.some(s => /vinho/i.test(s.nome) && s.detectada), "clube do vinho detectado como assinatura");
// ---------- casos que a análise de 17/12 achou (não podem voltar) ----------
{
  const M = ["JAN","FEV","MAR","ABR","MAI","JUN","JUL","AGO","SET","OUT","NOV","DEZ"];
  const brl = v => "R$ " + v.toFixed(2).replace(".", ",").replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  // fatura estilo Nubank: vence dia d do mês m (0-11) do ano a; compras no mês anterior
  const linhasFat = (banco, d, m, compras, a = 2026) => {
    const mc = (m + 11) % 12;
    const tot = compras.reduce((t, c) => t + c[1], 0);
    const l = [banco, "Data de vencimento: " + d + " " + M[m] + " " + a, "Total a pagar " + brl(tot), "TRANSAÇÕES DE 01 " + M[mc] + " A 28 " + M[mc]];
    compras.forEach(c => l.push(c[2] + " " + M[mc] + " " + c[0] + " " + (c[1] < 0 ? "-" : "") + brl(Math.abs(c[1]))));
    return l;
  };
  const fat = (banco, d, m, compras, a = 2026) => N.lerFaturaPDF(banco + ".pdf", linhasFat(banco, d, m, compras, a));
  const erroDe = (l) => { try { N.lerFaturaPDF("x.pdf", l); return ""; } catch (e) { return e.message; } };
  // dois cartões que vencem no mesmo dia: as duas faturas contam, e é 1 mês só
  const nu = fat("Nubank", 10, 10, [["Netflix.Com", 44.9, "05"], ["Ifood *Ifood", 80, "07"], ["Mercado Extra", 500, "12"]]);
  const it = fat("Itau Cartao", 10, 10, [["Posto Shell", 250, "03"], ["Renner", 300, "09"], ["Drogasil", 120, "15"]]);
  const r1 = N.analisar([nu, it]);
  ok(r1.faturas.length === 2, "2 cartões mesmo vencimento: 2 faturas, veio " + r1.faturas.length);
  ok(Math.abs(r1.total - 1294.9) < 0.01, "2 cartões: total 1294,90, veio " + r1.total);
  ok(r1.periodo.meses === 1, "2 cartões: 1 mês, veio " + r1.periodo.meses);
  ok(Math.abs(N.analisar([nu, nu]).total - 624.9) < 0.01, "mesmo arquivo 2 vezes não conta em dobro");
  // estorno abate a compra
  const es = fat("Nubank", 15, 9, [["Latam Airlines", 1200, "05"], ["Estorno Latam Airlines", -1200, "20"], ["Netflix.Com", 44.9, "06"], ["Uber *Trip", 30, "08"]]);
  const r2 = N.analisar([es]);
  ok(Math.abs(r2.total - 74.9) < 0.01, "estorno abate: total 74,90, veio " + r2.total);
  ok(!r2.categorias.some(c => c.id === "viagem"), "estorno abate: viagem some");
  // virada do ano: compras de 2027 continuam contando
  const v = [fat("Nubank", 10, 11, [["Netflix.Com", 44.9, "05"], ["Mercado Extra", 1100, "12"]]),
    fat("Nubank", 10, 0, [["Netflix.Com", 44.9, "05"], ["Mercado Extra", 1100, "12"]], 2027),
    fat("Nubank", 10, 1, [["Netflix.Com", 44.9, "05"], ["Mercado Extra", 1100, "12"]], 2027)];
  const r3 = N.analisar(v);
  ok(Math.abs(r3.total - 3434.7) < 0.01, "virada do ano: 3 faturas contam, veio " + r3.total);
  ok(!r3.periodo.completo, "virada do ano: não vira 'SEU 2026'");
  // assinaturas que o brasileiro esquece
  ["IFD*IFOOD CLUB", "Uber One", "MERCADOLIVRE*MELI+", "Rappi Prime", "Amazon Music"].forEach(d => ok(N.categoria(d) === "assinaturas", d + " é assinatura, veio " + N.categoria(d)));
  // extrato da conta em PDF que cita "pagamento de fatura" não passa como fatura
  let recusou = false;
  try { N.lerFaturaPDF("extrato.pdf", ["Extrato de conta corrente", "Agência 0001 Conta 12345-6", "01/11/2026 Transferência recebida pelo Pix 3.500,00", "02/11/2026 Pagamento de fatura - Cartão de crédito 900,00", "03/11/2026 Rendimento 2,10", "Saldo do dia 2.602,10"]); } catch (e) { recusou = /extrato da conta/.test(e.message); }
  ok(recusou, "extrato em PDF recusado");
  // fatura com pagamentos parciais e cashback continua sendo fatura
  let aceitou = true;
  try { N.lerFaturaPDF("f.pdf", ["Nubank", "Vence em 10 NOV 2026", "Débito automático em conta corrente Agência 1234", "Total a pagar R$ 410,00", "TRANSAÇÕES DE 01 OUT A 28 OUT",
    "02 OUT Pagamento recebido -R$ 150,00", "05 OUT Pagamento recebido -R$ 100,00", "08 OUT Cashback recebido -R$ 5,00", "12 OUT Pagamento recebido -R$ 50,00", "16 OUT Pagamento recebido -R$ 250,00", "03 OUT Carrefour R$ 410,00"]); } catch (e) { aceitou = false; }
  ok(aceitou, "fatura com pagamentos parciais e cashback não vira extrato");
  ["SKY AIRLINE", "Sky Bar Rooftop"].forEach(d => ok(N.categoria(d) !== "assinaturas", d + " não é assinatura"));
  ["UBER *ONE", "Ifood *Club", "Rappi*Prime", "SKY SERVICOS"].forEach(d => ok(N.categoria(d) === "assinaturas", d + " é assinatura, veio " + N.categoria(d)));
  // academia cobrada 2x no mesmo mês: o mensal é o de um mês normal, e avisa a duplicada
  const ac = N.analisar([fat("Nubank", 10, 9, [["Smart Fit", 119.9, "02"], ["Smart Fit", 119.9, "03"], ["Mercado Extra", 300, "10"]]),
    fat("Nubank", 10, 10, [["Smart Fit", 119.9, "02"], ["Mercado Extra", 300, "10"]]), fat("Nubank", 10, 11, [["Smart Fit", 119.9, "02"], ["Mercado Extra", 300, "10"]])]);
  const sf = ac.assinaturas.lista.find(x => /smart/i.test(x.nome));
  ok(sf && Math.abs(sf.mensal - 119.9) < 0.01, "academia duplicada: mensal 119,90, veio " + (sf && sf.mensal));
  ok(sf && sf.duplicada, "academia duplicada: avisa");
  // pagamento de salário à diarista e boleto 'de recebimentos' são gasto
  const cc = N.lerArquivo("extrato.csv", "Data,Valor,Identificador,Descrição\n01/11/2026,-450.00,a,Pagamento de boleto efetuado - CENTRAL DE RECEBIMENTOS\n02/11/2026,-1800.00,b,Transferência enviada pelo Pix - salario diarista\n03/11/2026,-35.00,c,Compra no débito - Padaria Real");
  ok(Math.abs(N.analisar([cc]).total - 2285) < 0.01, "saídas com 'recebimentos'/'salario' contam");
  // um Pix recebido depois do último gasto não empurra a janela
  let csv = "Data,Valor,Identificador,Descrição";
  for (let m = 1; m <= 12; m++) csv += "\n05/" + String(m).padStart(2, "0") + "/2026,-100.00,x" + m + ",Compra no débito - Padaria Real";
  csv += "\n02/01/2027,150.00,z,Transferência Recebida - Fulano";
  const jn = N.analisar([N.lerArquivo("e.csv", csv)]);
  ok(Math.abs(jn.total - 1200) < 0.01 && jn.periodo.completo, "entrada em 2027 não corta janeiro, veio " + jn.total);

  // ---------- cobrança única não vira ×12 (18/12) ----------
  const base = [["Netflix.Com", 44.9, "05"], ["Mercado Extra", 300, "10"]];
  const av = N.analisar([fat("Nubank", 10, 9, base), fat("Nubank", 10, 10, base), fat("Nubank", 10, 11, base.concat([["Amazonprimebr", 166.8, "14"]]))]);
  const amz = av.assinaturas.lista.find(x => /amazon/i.test(x.nome));
  ok(amz && amz.avulsa, "Amazon 1 vez em 3 faturas: marcada como avulsa");
  ok(amz && Math.abs(amz.anual - 166.8) < 0.01, "Amazon 1 vez em 3 faturas: R$ 166,80/ano, não ×12, veio " + (amz && amz.anual));
  ok(av.assinaturas.descoberta && /netflix/i.test(av.assinaturas.descoberta.nome), "Amazon 1 vez não vira a descoberta, veio " + (av.assinaturas.descoberta && av.assinaturas.descoberta.nome));
  ok(Math.abs(av.assinaturas.anual - (44.9 * 12 + 166.8)) < 0.01, "total anual das assinaturas sem ×12 da cobrança única, veio " + av.assinaturas.anual);
  const nf = av.assinaturas.lista.find(x => /netflix/i.test(x.nome));
  ok(nf && !nf.avulsa && Math.abs(nf.anual - 44.9 * 12) < 0.01, "Netflix todo mês continua ×12");
  // só a cobrança única: ainda aparece, mas pelo valor que foi cobrado
  const so = N.analisar([fat("Nubank", 10, 9, [["Mercado Extra", 300, "10"]]), fat("Nubank", 10, 10, [["Mercado Extra", 300, "10"], ["Amazonprimebr", 166.8, "14"]])]);
  ok(so.assinaturas.descoberta && so.assinaturas.descoberta.avulsa && Math.abs(so.assinaturas.anual - 166.8) < 0.01, "só cobrança única: R$ 166,80 no ano, veio " + so.assinaturas.anual);
  // uma fatura só: não dá pra saber, segue como hoje (mensal × 12)
  const um = N.analisar([fat("Nubank", 10, 11, base.concat([["Amazonprimebr", 166.8, "14"]]))]);
  const amz1 = um.assinaturas.lista.find(x => /amazon/i.test(x.nome));
  ok(amz1 && !amz1.avulsa && Math.abs(amz1.anual - 166.8 * 12) < 0.01, "1 fatura só: sem marcar avulsa");

  // ---------- várias faturas num PDF só e boleto: barra e explica (18/12) ----------
  const out = linhasFat("Nubank", 10, 10, [["Netflix.Com", 44.9, "05"], ["Ifood *Ifood", 80, "07"]]);
  const nov = linhasFat("Nubank", 10, 11, [["Netflix.Com", 44.9, "05"], ["Mercado Extra", 500, "12"]]);
  const junta = erroDe(out.concat(["<<PAGINA>>"], nov));
  ok(/mais de uma fatura/.test(junta) && /10\/nov e 10\/dez/.test(junta), "2 faturas juntas no PDF: barra, veio '" + junta + "'");
  const semVenc = l => l.filter(x => !/vencimento/i.test(x));
  const junta2 = erroDe(semVenc(out).concat(["<<PAGINA>>"], semVenc(nov)));
  ok(/mais de uma fatura/.test(junta2) && /dois períodos diferentes/.test(junta2), "2 faturas juntas sem vencimento: barra pelos períodos, veio '" + junta2 + "'");
  const boleto = erroDe(["Nu Pagamentos S.A.", "Beneficiário: Nu Pagamentos S.A.", "Vencimento 10/12/2026", "Valor do documento R$ 544,90", "Linha digitável 26090.00000 00000.000000 00000.000000 1 00000000054490"]);
  ok(/é o boleto/.test(boleto), "boleto: explica, veio '" + boleto + "'");
  // fatura de um mês só que cita outro vencimento (anterior, parcelamento, próxima) continua passando
  const umMes = linhasFat("Itau Cartao", 10, 10, [["Posto Shell", 250, "03"], ["Renner", 300, "09"]])
    .concat(["Vencimento da fatura anterior 10/10/2026", "Parcelamento da fatura: 1ª parcela vence em 10/12/2026", "Próximo vencimento: 10 DEZ 2026", "Pagamento mínimo até o vencimento 10/11/2026 R$ 82,50"]);
  ok(erroDe(umMes) === "", "fatura de 1 mês que cita outros vencimentos passa, veio '" + erroDe(umMes) + "'");
  ok(erroDe(out.concat(["<<PAGINA>>", "Data de vencimento: 10 NOV 2026", "Pague até o vencimento"])) === "", "mesmo vencimento repetido na outra página passa");
  // linhas comuns de fatura de 1 mês que citam outras datas não barram (revisão 18/12)
  const umMes2 = linhasFat("Banco", 10, 10, [["Posto Shell", 250, "03"], ["Renner", 300, "09"]]);
  [["Seguro Cartão Protegido - período de vigência 01/01/2026 a 31/12/2026", "seguro com vigência"],
   ["Pontos acumulados no período de 01/09 a 30/09", "pontos do período"],
   ["Compra PROVENCE CAFE em 02/10/2026", "loja com 'vence' no nome"],
   ["Validade: seu cartão vence em 05/10/2029", "validade do cartão"],
   ["Emissão 12/10/2026 Vencimento 10/11/2026", "emissão e vencimento na mesma linha"]].forEach(([linha, nome]) => {
    const e = erroDe(umMes2.concat([linha]));
    ok(e === "", "fatura de 1 mês com " + nome + " passa, veio '" + e + "'");
  });
  ok(N.variasFaturas([new Date(2026, 10, 10), new Date(2026, 10, 15)], []) === null, "vencimentos a 5 dias: não barra");
  ok(N.variasFaturas([], [new Date(2026, 9, 28), new Date(2026, 10, 28)]) === "(vi dois períodos diferentes)", "períodos a 1 mês: barra");
}

// PDFs de verdade (os de teste/pdf e os passados na linha de comando): fatura de um mês só não pode ser barrada
(async () => {
  const path = require("path"), fs = require("fs"), { pathToFileURL } = require("url");
  const pdfs = fs.readdirSync(path.join(__dirname, "pdf")).filter(f => /\.pdf$/i.test(f)).map(f => path.join(__dirname, "pdf", f)).concat(process.argv.slice(2));
  const log = console.log;
  console.log = (...x) => { if (!/^Warning:/.test(String(x[0]))) log(...x); }; // avisos do pdf.js no node
  try {
    const { linhasDoPDF } = await import(pathToFileURL(path.join(__dirname, "..", "js", "pdf.mjs")).href);
    for (const arq of pdfs) {
      let msg = "";
      try { const f = N.lerFaturaPDF(path.basename(arq), await linhasDoPDF(new Uint8Array(fs.readFileSync(arq)))); if (!f.lancamentos.length) msg = "sem compras"; } catch (e) { msg = e.message; }
      ok(msg === "", path.basename(arq) + " (1 mês) passa, veio '" + msg + "'");
    }
  } catch (e) { ok(false, "leitor de PDF no node: " + e.message); }
  console.log = log;
  console.log(falhas ? falhas + " falha(s)" : "tudo ok");
  process.exit(falhas ? 1 : 0);
})();
