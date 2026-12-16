/* O completo: plano de corte, orçamento de 2027 e a planilha. Tudo montado no aparelho. */
(function () {
  "use strict";
  var brl = function (v) { return "R$ " + v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  var brl0 = function (v) { return "R$ " + Math.round(v).toLocaleString("pt-BR"); };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var mesCurto = function (d) { return Nucleo.MESES[d.getMonth()].slice(0, 3); };

  function passo(a) {
    if (a.link) return '<a href="' + esc(a.link) + '" target="_blank" rel="noopener">Cancelar ' + esc(a.nome) + " →</a>";
    return "Entra no app ou site de " + esc(a.nome) + " e cancela o plano. Não reconhece a cobrança? Conteste no app do banco.";
  }

  function render(el, r, opcoes) {
    opcoes = opcoes || {};
    var marcas = opcoes.marcas || {}; // nome -> "uso" | "revisar"
    var ativas = r.assinaturas.lista.filter(function (a) { return a.ativa; });
    var paradas = r.assinaturas.lista.filter(function (a) { return !a.ativa; });

    var h = "";
    h += '<button class="voltar" data-ir="card" aria-label="Voltar">←</button>';
    if (opcoes.exemplo) h += '<p class="aviso-exemplo">Este é o plano de um ano inventado, pra você ver o que libera. Com a sua fatura, aparecem os seus números.</p>';
    h += '<p class="kicker">SEU PLANO DE CORTE</p>';
    h += "<h2>O que está pingando no seu cartão todo mês</h2>";

    // 0. o raio-x completo (o painel com tudo aberto)
    var nCats = r.categorias.filter(function (c) { return c.id !== "fatura"; }).length;
    h += '<div class="bloco"><p class="destaque" style="margin-top:0">🔎 <b>Raio-x completo liberado.</b> As ' + nCats + " categorias abertas, " + r.n + " compras uma por uma, e você corrige o que cair no lugar errado.</p>" +
      '<button class="btn btn-grande" id="abrir-raiox">Abrir o raio-x completo</button></div>';

    // 1. cobranças que se repetem
    h += "<h3>COBRANÇAS QUE SE REPETEM</h3>";
    if (!ativas.length) {
      h += '<div class="bloco"><p class="destaque">Não achei nenhuma cobrança mensal ativa. Ponto pra você.</p></div>';
    } else {
      h += '<p class="nota">Marca cada uma: ainda usa ou quer revisar? A conta lá embaixo atualiza na hora.</p>';
      h += '<div class="lista-corte">';
      ativas.forEach(function (a, i) {
        var m = marcas[a.nome] || "";
        h += '<div class="item-corte' + (m ? " " + m : "") + '" data-i="' + i + '">';
        h += '<div class="item-topo"><b>' + esc(a.nome) + "</b><span>" + brl(a.mensal) + "/mês</span></div>";
        h += '<p class="item-sub">' + brl0(a.anual) + " por ano · cobrando desde " + mesCurto(a.primeira) + (a.detectada ? " · mesmo valor todo mês" : "") + "</p>";
        h += '<div class="escolha"><button data-marca="uso"' + (m === "uso" ? ' class="sim"' : "") + '>Ainda uso</button><button data-marca="revisar"' + (m === "revisar" ? ' class="sim"' : "") + ">Quero revisar</button></div>";
        h += '<p class="item-passo"' + (m === "revisar" ? "" : " hidden") + ">" + passo(a) + "</p>";
        h += "</div>";
      });
      h += "</div>";
      h += '<div class="bloco total-corte" id="total-corte"></div>';
    }
    if (paradas.length) {
      h += '<p class="nota" style="margin-top:12px">Pararam de cobrar no meio do ano: ' + paradas.map(function (a) { return esc(a.nome) + " (último em " + mesCurto(a.ultima) + ")"; }).join(", ") + ".</p>";
    }

    // 1b. parcelas que ainda vêm
    var pc = r.parcelado || {};
    if (pc.lista && pc.lista.length) {
      h += "<h3>PARCELAS QUE AINDA VÊM</h3>";
      h += '<p class="nota">' + brl0(pc.futuro) + " já comprometidos nas próximas faturas, em " + pc.lista.length + (pc.lista.length > 1 ? " compras" : " compra") + ". Antes de parcelar de novo, olha quando cada uma acaba.</p>";
      h += '<div class="bloco"><table class="tabela"><tr><th>Compra</th><th class="num">Falta</th><th class="num">Última fatura</th></tr>';
      pc.lista.forEach(function (p) {
        h += "<tr><td><b>" + esc(p.nome) + '</b><br><small class="apagada">parcela ' + p.atual + " de " + p.de + " · " + brl(p.valor) + '/mês</small></td><td class="num">' + brl0(p.resta) + '<br><small class="apagada">' + p.faltam + '×</small></td><td class="num">' + mesCurto(p.acaba) + "/" + String(p.acaba.getFullYear()).slice(2) + "</td></tr>";
      });
      h += "</table></div>";
    }

    // 2. o resto que dá pra cortar
    var outros = [];
    if (r.tarifas.total > 0) outros.push(["🏦", "Juros, IOF e tarifas", brl(r.tarifas.total) + " no ano. Pagar a fatura inteira e evitar compra em dólar no cartão zera boa parte disso."]);
    if (r.delivery.n >= 12) outros.push(["🛵", "Delivery", r.delivery.n + " pedidos, ticket médio de " + brl(r.delivery.ticket) + ". Um pedido a menos por semana dá " + brl0(r.delivery.ticket * 52) + " no ano."]);
    if (r.transporte.n >= 12) outros.push(["🚗", "Corridas de app", r.transporte.n + " corridas, " + brl(r.transporte.total) + " no ano. Cortar 1 em cada 4 dá " + brl0(r.transporte.total / 4) + "."]);
    if (r.apostas.total > 0) outros.push(["🎰", "Apostas", brl(r.apostas.total) + " no ano, em " + r.apostas.n + " lançamentos."]);
    if (outros.length) {
      h += "<h3>ONDE MAIS ESCAPA</h3><div class=\"bloco\"><table class=\"tabela\">";
      outros.forEach(function (o) { h += "<tr><td>" + o[0] + " <b>" + esc(o[1]) + "</b><br><small class=\"apagada\">" + o[2] + "</small></td></tr>"; });
      h += "</table></div>";
    }

    // 3. orçamento de 2027
    var o = r.orcamento;
    h += "<h3>ORÇAMENTO DE 2027</h3>";
    h += '<p class="nota">Feito com a sua média de ' + r.periodo.meses + " meses. A meta corta 15% do que é supérfluo e zera aposta. O essencial fica igual.</p>";
    h += '<div class="bloco"><table class="tabela"><tr><th>Categoria</th><th class="num">Média/mês</th><th class="num">Meta/mês</th></tr>';
    o.linhas.forEach(function (l) {
      h += "<tr><td>" + l.emoji + " " + esc(l.nome) + '</td><td class="num">' + brl0(l.media) + '</td><td class="num">' + (l.corte > 0.5 ? "<b>" + brl0(l.meta) + "</b>" : brl0(l.meta)) + "</td></tr>";
    });
    h += "</table></div>";
    h += '<p class="destaque" style="margin-top:14px">Seguindo a meta, sobram <b>' + brl0(o.economiaMes) + " por mês</b>, ou <b>" + brl0(o.economiaAno) + " em 2027</b>.</p>";

    // 4. planilha
    h += "<h3>A PLANILHA</h3>";
    h += '<div class="bloco"><p class="destaque" style="margin-top:0">Todos os ' + r.n + " gastos do ano, já separados por categoria. Abre no Excel e no Google Planilhas.</p>";
    h += opcoes.exemplo
      ? '<p class="nota">No exemplo a planilha não baixa: ela vem com os seus gastos, quando você libera o seu plano.</p><button class="btn btn-grande" data-ir="arquivo">Fazer o meu</button></div>'
      : '<button class="btn btn-grande" id="baixar-planilha">Baixar a planilha</button></div>';
    h += '<button class="btn-link" data-ir="card">Voltar pro meu card</button>';

    el.innerHTML = h;

    function atualizar() {
      var box = el.querySelector("#total-corte");
      if (!box) return;
      var rev = ativas.filter(function (a) { return marcas[a.nome] === "revisar"; });
      var soma = rev.reduce(function (s, a) { return s + a.anual; }, 0);
      var falta = ativas.filter(function (a) { return !marcas[a.nome]; }).length;
      box.innerHTML = rev.length
        ? '<p class="destaque" style="margin:0">Cortando as ' + rev.length + " que você marcou, sobram <b>" + brl0(soma) + " por ano</b>.</p>"
        : '<p class="destaque" style="margin:0">Todas juntas custam <b>' + brl0(r.assinaturas.anual) + " por ano</b>. Marca as que quer revisar.</p>";
      if (falta && rev.length) box.innerHTML += '<p class="nota">Ainda faltam ' + falta + " pra marcar.</p>";
    }
    atualizar();

    el.querySelectorAll(".item-corte").forEach(function (item) {
      var a = ativas[+item.getAttribute("data-i")];
      item.querySelectorAll("[data-marca]").forEach(function (b) {
        b.addEventListener("click", function () {
          var m = b.getAttribute("data-marca");
          marcas[a.nome] = m;
          item.className = "item-corte " + m;
          item.querySelectorAll("[data-marca]").forEach(function (x) { x.className = x === b ? "sim" : ""; });
          item.querySelector(".item-passo").hidden = m !== "revisar";
          atualizar();
          if (opcoes.aoMarcar) opcoes.aoMarcar(a.nome, m);
        });
      });
    });

    var bp = el.querySelector("#baixar-planilha");
    if (bp) bp.addEventListener("click", function () { baixarPlanilha(r, marcas); });
    var rx = el.querySelector("#abrir-raiox");
    if (rx) rx.addEventListener("click", function () { if (opcoes.aoAbrirRaioX) opcoes.aoAbrirRaioX(); });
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
    linhas.push(["Cobrança que se repete", "Por mês", "Por ano", "Sua decisão"].join(";"));
    r.assinaturas.lista.filter(function (a) { return a.ativa; }).forEach(function (a) {
      linhas.push([cel(a.nome), num(a.mensal), num(a.anual), marcas[a.nome] === "revisar" ? "Revisar" : marcas[a.nome] === "uso" ? "Ainda uso" : ""].join(";"));
    });
    var blob = new Blob(["﻿" + linhas.join("\r\n")], { type: "text/csv;charset=utf-8" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "meu-ano-em-reais-" + r.ano + ".csv";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  }

  window.Completo = { render: render };
})();
