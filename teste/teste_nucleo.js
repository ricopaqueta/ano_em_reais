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
console.log(falhas ? falhas + " falha(s)" : "tudo ok");
process.exit(falhas ? 1 : 0);
