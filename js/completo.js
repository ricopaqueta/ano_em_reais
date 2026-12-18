/* O plano pago: uma lista de passos e cada passo na sua tela (assinaturas, parcelas, meta, raio-x) + a planilha. Tudo montado no aparelho. */
(function () {
  "use strict";
  var brl = function (v) { return "R$\u00a0" + v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  var brl0 = function (v) { return "R$\u00a0" + Math.round(v).toLocaleString("pt-BR"); };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var mesCurto = function (d) { return Nucleo.MESES[d.getMonth()].slice(0, 3); };

  function passo(a) {
    if (a.link) return '<a href="' + esc(a.link) + '" target="_blank" rel="noopener">abrir a página de cancelamento de ' + esc(a.nome) + " →</a>";
    return "entra no app ou site de " + esc(a.nome) + " e cancela o plano. Não reconhece a cobrança? Conteste no app do banco.";
  }

  // O plano é um caminho de passos curtos: uma tela inicial com a lista e cada passo na sua própria tela.
  // Passo novo entra na lista "passos" com um id e uma função em "telas".
  function render(el, r, opcoes) {
    opcoes = opcoes || {};
    var marcas = opcoes.marcas || {}; // nome -> "uso" (manter) | "revisar" (cancelar)
    var vistos = opcoes.vistos || {}; // passo -> true
    var ativas = r.assinaturas.lista.filter(function (a) { return a.ativa; });
    var paradas = r.assinaturas.lista.filter(function (a) { return !a.ativa; });
    var pc = r.parcelado || {}, o = r.orcamento;
    var nCats = r.categorias.filter(function (c) { return c.id !== "fatura"; }).length;
    var cancelar = function () { return ativas.filter(function (a) { return marcas[a.nome] === "revisar"; }); };
    var somaAno = function (l) { return l.reduce(function (t, a) { return t + a.anual; }, 0); };
    var mesAno = function (d) { return mesCurto(d) + "/" + String(d.getFullYear()).slice(2); };

    var passos = [];
    if (ativas.length) passos.push({ id: "assinaturas", emoji: "🔁", titulo: "Decide suas assinaturas", resumo: function () {
      var c = cancelar(), decididas = ativas.filter(function (a) { return marcas[a.nome]; }).length;
      return c.length ? c.length + " pra cancelar · " + brl0(somaAno(c)) + " de volta por ano" : decididas === ativas.length ? "Você vai manter todas" : ativas.length + (ativas.length > 1 ? " cobranças" : " cobrança") + " · " + brl0(r.assinaturas.anual) + " por ano";
    } });
    if (pc.lista && pc.lista.length) passos.push({ id: "parcelas", emoji: "🧾", titulo: "Vê as parcelas que ainda vêm", resumo: function () { return brl0(pc.futuro) + " em " + pc.lista.length + (pc.lista.length > 1 ? " compras" : " compra"); } });
    passos.push({ id: "meta", emoji: "🎯", titulo: "Pega sua meta de 2027", resumo: function () { return "Dá pra sobrar " + brl0(o.economiaMes) + " por mês"; } });
    passos.push({ id: "raiox", emoji: "🔎", titulo: "Vê compra por compra", resumo: function () { return nCats + " categorias, " + r.n + " compras uma por uma"; } });
    var pos = function (id) { for (var i = 0; i < passos.length; i++) if (passos[i].id === id) return i; return -1; };
    var atual = "inicio";

    function inicio() {
      var prox = passos.filter(function (p) { return !vistos[p.id]; })[0];
      var h = '<button class="voltar" data-ir="card" aria-label="Voltar">←</button>';
      if (opcoes.exemplo) h += '<p class="aviso-exemplo">Esta é a retrospectiva completa de um ano inventado, pra você ver o que libera. Com a sua fatura, aparecem os seus números.</p>';
      h += '<p class="kicker">SUA RETROSPECTIVA COMPLETA</p>';
      h += "<h2>" + (prox ? "Sua retrospectiva em " + passos.length + " passos" : "Caso resolvido. Agora é seguir") + "</h2>";
      h += '<p class="sub-plano">' + (prox ? "Faz um de cada vez, no seu tempo. Cada passo é uma tela curta." : "Volta aqui quando quiser rever qualquer passo.") + "</p>";
      h += '<div class="passos-plano">';
      passos.forEach(function (p, i) {
        h += '<button class="passo-plano' + (vistos[p.id] ? " feito" : "") + (prox && prox.id === p.id ? " proximo" : "") + '" data-passo="' + p.id + '"><span class="pp-n">' + (vistos[p.id] ? "✓" : i + 1) + "</span><div>" +
          (prox && prox.id === p.id ? '<i class="pp-aqui">' + (i === 0 ? "Começa aqui" : "Próximo") + "</i>" : "") + "<b>" + p.emoji + " " + esc(p.titulo) + "</b><small>" + esc(p.resumo()) + "</small></div><em>›</em></button>";
      });
      h += "</div>";
      h += '<div class="bloco bloco-planilha"><b>📊 A planilha</b><p class="nota">Os ' + r.n + " gastos já separados por categoria. Abre no Excel e no Google Planilhas.</p>" +
        (opcoes.exemplo ? '<p class="nota">Essa é a planilha do ano inventado. A sua vem com os seus gastos.</p><button class="btn-fantasma" id="baixar-planilha">Baixar a planilha do exemplo</button>' +
            (opcoes.embutido ? '<p class="nota" id="nota-planilha">Dentro do Instagram a planilha às vezes não baixa. Se travar: 3 pontinhos lá em cima → <b>Abrir no navegador</b>.</p>' : "") +
            '<button class="btn btn-grande" data-ir="arquivo">Fazer o meu</button>'
          : '<button class="btn-fantasma" id="baixar-planilha">Baixar a planilha</button>' +
            (opcoes.embutido ? '<p class="nota" id="nota-planilha">Dentro do Instagram a planilha às vezes não baixa. Se travar: 3 pontinhos lá em cima → <b>Abrir no navegador</b> → <b>Já comprei</b>, com o código do guia.</p>' : "")) + "</div>";
      if (!opcoes.exemplo && opcoes.aoApagar) h += '<div class="bloco bloco-acesso"><b>🔑 Seu acesso não vence</b><p class="nota">A retrospectiva completa fica salva neste navegador: é só abrir o site por ele. Abriu pelo Instagram e quer ver no Safari ou no Chrome? Lá, toca em <b>Já comprei</b>. Trocou de celular ou limpou o navegador? Toca em <b>Já comprei</b> na primeira tela e usa o código do guia (tá na área de membros da Hotmart; o acesso chega no e-mail da compra).</p>' +
        '<button class="btn-link" id="apagar-dados">Apagar minha fatura deste aparelho</button></div>';
      return h;
    }

    function topo(id, titulo, nota) {
      return '<button class="voltar voltar-texto" data-passo="inicio">← Minha retrospectiva</button><p class="kicker">PASSO ' + (pos(id) + 1) + " DE " + passos.length + "</p><h2>" + titulo + "</h2>" + (nota ? '<p class="sub-plano">' + nota + "</p>" : "");
    }
    function rodape(id) {
      var p = passos[pos(id) + 1];
      return (p ? '<button class="btn btn-grande prox-passo" data-passo="' + p.id + '">Próximo: ' + esc(p.titulo.charAt(0).toLowerCase() + p.titulo.slice(1)) + " →</button>" : "") +
        '<button class="btn-link" data-passo="inicio">Voltar pra minha retrospectiva</button>';
    }

    var telas = {
      assinaturas: function () {
        var h = topo("assinaturas", "O que cobra sozinho todo mês", "Pra cada uma, me diz se você ainda usa. <b>Tocar aqui não cancela nada:</b> eu só monto a sua lista e te mostro o caminho de cada cancelamento.");
        h += '<div class="lista-corte">';
        ativas.forEach(function (a, i) {
          var m = marcas[a.nome] || "";
          h += '<div class="item-corte' + (m ? " " + m : "") + '" data-i="' + i + '">';
          h += '<div class="item-topo"><b>' + esc(a.nome) + "</b><span>" + (a.avulsa ? brl(a.total) + " · 1 vez" : brl(a.mensal) + "/mês") + "</span></div>";
          h += '<p class="item-sub">' + (a.avulsa ? "Cobrou 1 vez no período, em " + mesCurto(a.primeira) + ": pode ser plano anual ou compra avulsa"
            : brl0(a.anual) + " por ano · cobrando desde " + mesCurto(a.primeira) + (a.detectada ? " · mesmo valor todo mês" : "")) + "</p>";
          if (a.duplicada) h += '<p class="item-sub aviso-dup">⚠️ Veio 2x em ' + esc(a.duplicada.mes) + " com o mesmo valor: confere no app do banco se não foi cobrança duplicada.</p>";
          h += '<p class="item-q">Você ainda usa?</p>';
          h += '<div class="escolha"><button data-marca="uso"' + (m === "uso" ? ' class="sim"' : "") + '>Vou manter</button><button data-marca="revisar"' + (m === "revisar" ? ' class="sim"' : "") + ">Quero cancelar</button></div>";
          h += '<p class="item-passo"' + (m === "revisar" ? "" : " hidden") + "><b>Como cancelar:</b> " + passo(a) + "</p>";
          h += "</div>";
        });
        h += "</div>";
        h += '<div class="bloco total-corte" id="total-corte"></div>';
        if (paradas.length) h += '<p class="nota" style="margin-top:12px">Pararam de cobrar no meio do ano: ' + paradas.map(function (a) { return esc(a.nome) + " (último em " + mesCurto(a.ultima) + ")"; }).join(", ") + ".</p>";
        return h + rodape("assinaturas");
      },
      parcelas: function () {
        var proxima = pc.lista.reduce(function (t, p) { return t + p.valor; }, 0);
        var ultima = pc.lista.reduce(function (d, p) { return p.acaba > d ? p.acaba : d; }, pc.lista[0].acaba);
        var h = topo("parcelas", "O que já tá comprometido", "Antes de parcelar de novo, olha quanto já vem e quando cada uma acaba.");
        h += '<div class="bloco"><p class="numero-plano">' + brl0(pc.futuro) + '</p><p class="nota" style="margin:0">ainda vêm em parcelas. Na próxima fatura já entram <b>' + brl0(proxima) + "</b> antes de você comprar qualquer coisa. A última acaba em <b>" + mesAno(ultima) + "</b>.</p></div>";
        h += '<div class="bloco" style="margin-top:12px"><table class="tabela"><tr><th>Compra</th><th class="num">Falta</th><th class="num">Última fatura</th></tr>';
        pc.lista.forEach(function (p) {
          h += "<tr><td><b>" + esc(p.nome) + '</b><br><small class="apagada">parcela ' + p.atual + " de " + p.de + " · " + brl(p.valor) + '/mês</small></td><td class="num">' + brl0(p.resta) + '<br><small class="apagada">' + p.faltam + '×</small></td><td class="num">' + mesAno(p.acaba) + "</td></tr>";
        });
        h += "</table></div>";
        return h + rodape("parcelas");
      },
      meta: function () {
        var outros = [];
        if (r.tarifas.total >= 30) outros.push(["🏦", "Juros, IOF e tarifas", brl(r.tarifas.total) + " no período. Pagar a fatura inteira e evitar compra em dólar no cartão zera boa parte disso."]);
        if (r.delivery.n >= 12) outros.push(["🛵", "Delivery", r.delivery.n + " pedidos, média de " + brl(r.delivery.ticket) + ". Um pedido a menos por semana dá " + brl0(r.delivery.ticket * 52) + " no ano."]);
        if (r.transporte.n >= 12) outros.push(["🚗", "Corridas de app", r.transporte.n + " corridas, " + brl(r.transporte.total) + ". Cortar 1 em cada 4 dá " + brl0(r.transporte.total / 4) + "."]);
        if (r.apostas.total > 0) outros.push(["🎰", "Apostas", brl(r.apostas.total) + " em " + r.apostas.n + " lançamentos."]);
        var h = topo("meta", "Sua meta pra 2027", "Feita com a sua média de " + r.periodo.meses + (r.periodo.meses > 1 ? " meses" : " mês") + ". Corta 15% do que é supérfluo e zera aposta. O essencial fica igual.");
        h += '<div class="bloco"><p class="numero-plano">' + brl0(o.economiaMes) + '<small> por mês</small></p><p class="nota" style="margin:0">é o que dá pra sobrar seguindo a meta. Em 2027 dá <b>' + brl0(o.economiaAno) + "</b>.</p></div>";
        if (outros.length) {
          h += "<h3>POR ONDE COMEÇAR</h3><div class=\"bloco\"><table class=\"tabela\">";
          outros.forEach(function (x) { h += "<tr><td>" + x[0] + " <b>" + esc(x[1]) + "</b><br><small class=\"apagada\">" + x[2] + "</small></td></tr>"; });
          h += "</table></div>";
        }
        h += '<h3>META POR CATEGORIA</h3><div class="bloco"><table class="tabela"><tr><th>Categoria</th><th class="num">Hoje/mês</th><th class="num">Meta/mês</th></tr>';
        o.linhas.forEach(function (l) {
          h += "<tr><td>" + l.emoji + " " + esc(l.nome) + '</td><td class="num">' + brl0(l.media) + '</td><td class="num">' + (l.corte > 0.5 ? "<b>" + brl0(l.meta) + "</b>" : brl0(l.meta)) + "</td></tr>";
        });
        h += "</table></div>";
        return h + rodape("meta");
      }
    };

    function atualizarTotal() {
      var box = el.querySelector("#total-corte");
      if (!box) return;
      var rev = cancelar(), falta = ativas.filter(function (a) { return !marcas[a.nome]; }).length;
      box.innerHTML = rev.length
        ? '<p class="destaque" style="margin:0">Cancelando ' + (rev.length > 1 ? "as " + rev.length + " que você marcou" : "a que você marcou") + ", voltam <b>" + brl0(somaAno(rev)) + " por ano</b>.</p>"
        : '<p class="destaque" style="margin:0">Todas juntas custam <b>' + brl0(r.assinaturas.anual) + " por ano</b>. Marca o que quer cancelar.</p>";
      if (falta && rev.length) box.innerHTML += '<p class="nota">Ainda ' + (falta > 1 ? "faltam " + falta : "falta 1") + " pra decidir.</p>";
    }

    function abrir(id) {
      if (id === "raiox") { vistos.raiox = true; if (opcoes.aoSalvar) opcoes.aoSalvar(); if (opcoes.aoAbrirRaioX) opcoes.aoAbrirRaioX(); return; }
      if (id !== "inicio" && !telas[id]) return;
      atual = id;
      if (id !== "inicio") { vistos[id] = true; if (opcoes.aoSalvar) opcoes.aoSalvar(); }
      desenhar();
      window.scrollTo(0, 0);
    }

    function desenhar() {
      el.innerHTML = atual === "inicio" ? inicio() : telas[atual]();
      atualizarTotal();
      el.querySelectorAll("[data-passo]").forEach(function (b) { b.addEventListener("click", function () { abrir(b.getAttribute("data-passo")); }); });
      el.querySelectorAll(".item-corte").forEach(function (item) {
        var a = ativas[+item.getAttribute("data-i")];
        item.querySelectorAll("[data-marca]").forEach(function (b) {
          b.addEventListener("click", function () {
            var m = b.getAttribute("data-marca");
            marcas[a.nome] = m;
            item.className = "item-corte " + m;
            item.querySelectorAll("[data-marca]").forEach(function (x) { x.className = x === b ? "sim" : ""; });
            item.querySelector(".item-passo").hidden = m !== "revisar";
            atualizarTotal();
            if (opcoes.aoMarcar) opcoes.aoMarcar(a.nome, m);
            if (opcoes.aoSalvar) opcoes.aoSalvar();
          });
        });
      });
      var ap = el.querySelector("#apagar-dados");
      if (ap) ap.addEventListener("click", function () {
        if (!ap.getAttribute("data-certeza")) { ap.setAttribute("data-certeza", "1"); ap.textContent = "Toca de novo pra apagar de vez"; return; }
        opcoes.aoApagar();
        ap.outerHTML = '<p class="nota">Apagada. Seu acesso continua liberado: é só soltar a fatura de novo quando quiser.</p>';
      });
      var bp = el.querySelector("#baixar-planilha");
      if (bp) bp.addEventListener("click", function () {
        if (opcoes.marcar) opcoes.marcar("baixou_planilha");
        var ok = baixarPlanilha(r, marcas);
        if (!ok && opcoes.embutido) {
          var n = el.querySelector("#nota-planilha");
          if (n) n.hidden = false;
        }
      });
    }
    desenhar();
  }

  function baixarPlanilha(r, marcas) {
    var cel = function (s) { s = String(s); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    var num = function (v) { return v.toFixed(2).replace(".", ","); };
    var dt = function (d) { return ("0" + d.getDate()).slice(-2) + "/" + ("0" + (d.getMonth() + 1)).slice(-2) + "/" + d.getFullYear(); };
    var linhas = [["Data", "Mês", "Lugar", "Descrição original", "Categoria", "Valor", "Origem"].join(";")];
    r.gastos.slice().sort(function (a, b) { return a.data - b.data; }).forEach(function (g) {
      linhas.push([dt(g.data), Nucleo.MESES[g.data.getMonth()], cel(g.lugar), cel(g.desc), cel(Nucleo.CATEGORIAS[g.categoria].nome), num(g.valor), g.origem === "cartao" ? "Cartão" : "Conta"].join(";"));
    });
    linhas.push("");
    linhas.push(["Cobrança", "Por mês", "Por ano", "Sua decisão"].join(";"));
    // a que veio uma vez só: sem "por mês" (seria um valor que nunca foi cobrado), o total vai no ano
    r.assinaturas.lista.filter(function (a) { return a.ativa; }).forEach(function (a) {
      linhas.push([cel(a.nome), a.avulsa ? "1 vez" : num(a.mensal), num(a.anual), marcas[a.nome] === "revisar" ? "Cancelar" : marcas[a.nome] === "uso" ? "Manter" : ""].join(";"));
    });
    var blob = new Blob(["﻿" + linhas.join("\r\n")], { type: "text/csv;charset=utf-8" });
    var nome = "cade-minha-fatura-" + r.ano + ".csv";
    try {
      var arq = new File([blob], nome, { type: "text/csv" });
      if (navigator.canShare && navigator.canShare({ files: [arq] }) && window.matchMedia && matchMedia("(pointer: coarse)").matches) { navigator.share({ files: [arq] }).catch(function () {}); return true; }
    } catch (e) {}
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = nome;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
    return false;
  }

  window.Completo = { render: render };
})();
