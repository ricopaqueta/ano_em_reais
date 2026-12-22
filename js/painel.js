/* O painel (a "home" do app): gráfico por categoria, destaques e cada compra dentro da sua categoria.
   Só desenha: quem analisa é o Nucleo, quem guarda as correções é o app.js (opcoes.aoAjustar). */
(function () {
  "use strict";
  var brl = function (v) { return "R$\u00a0" + v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  var brl0 = function (v) { return "R$\u00a0" + Math.round(v).toLocaleString("pt-BR"); };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var dm = function (d) { return d.getDate() + " " + Nucleo.MESES[d.getMonth()].slice(0, 3); };
  var pct = function (p) { return p < 1 ? "<1%" : Math.round(p) + "%"; };

  // rosca em SVG: um arco por categoria
  function rosca(cats, total) {
    var R = 80, C = 2 * Math.PI * R, pos = 0, arcos = "";
    // as famílias ficam juntas na rosca (a maior primeiro), pra cor virar bloco e não confete
    var peso = {};
    cats.forEach(function (c) { peso[c.familia] = (peso[c.familia] || 0) + c.total; });
    cats = cats.slice().sort(function (a, b) {
      if (a.familia === b.familia) return b.total - a.total;
      if (a.familia === "neutro") return 1;
      if (b.familia === "neutro") return -1;
      return peso[b.familia] - peso[a.familia];
    });
    cats.forEach(function (c) {
      var t = c.total / total * C;
      if (t < 1.5) return;
      arcos += '<circle r="' + R + '" cx="100" cy="100" fill="none" stroke="' + c.cor + '" stroke-width="22" stroke-dasharray="' + Math.max(0.5, t - 2.5).toFixed(2) + " " + (C - Math.max(0.5, t - 2.5)).toFixed(2) + '" stroke-dashoffset="' + (-pos).toFixed(2) + '" stroke-linecap="round"></circle>';
      pos += t;
    });
    return '<svg viewBox="0 0 200 200" class="rosca" aria-hidden="true"><circle r="80" cx="100" cy="100" fill="none" stroke="rgba(255,255,255,.07)" stroke-width="22"></circle><g transform="rotate(-90 100 100)">' + arcos + "</g></svg>";
  }

  function avatar(nome, cor) {
    var l = (String(nome).replace(/[^A-Za-zÀ-ú0-9]/g, "")[0] || "?").toUpperCase();
    return '<span class="av" style="background:' + cor + '22;color:' + cor + ';border-color:' + cor + '55">' + esc(l) + "</span>";
  }

  function render(el, r, o) {
    o = o || {};
    var CATS = Nucleo.CATEGORIAS;
    var cats = r.categorias.filter(function (c) { return c.id !== "fatura"; });
    var ordenadas = cats.filter(function (c) { return c.id !== "outros"; }).concat(cats.filter(function (c) { return c.id === "outros"; }));
    var F = r.faturas || [];
    var titulo = F.length === 1 && (F[0].gastouEm || F[0].mes) ? (F[0].gastouEm ? "Gastos de " + F[0].gastouEm : "Fatura de " + F[0].mes) : r.periodo.completo ? "Seu " + r.ano : F.length > 1 ? F.length + " faturas" : "Seus gastos";
    var periodo = (F.length && F[0].de && F[F.length - 1].ate ? dm(F[0].de) + " a " + dm(F[F.length - 1].ate) : dm(r.periodo.de) + " a " + dm(r.periodo.ate));
    var trancada = function (c) { return c.id === "assinaturas" && !o.liberado; };
    // sem o plano: só as 3 maiores categorias abrem, e dentro delas só os 3 maiores lugares
    var GRATIS = 3, livre = {};
    ordenadas.slice(0, GRATIS).forEach(function (c) { livre[c.id] = true; });
    var fechada = function (c) { return !o.liberado && !livre[c.id]; };
    var preco = o.preco || "R$ 19,90";

    var h = '<header class="p-topo"><div class="marca">CADÊ?</div>' + (o.exemplo ? '<span class="p-chip">exemplo</span>' : '<button class="p-chip" data-p="mais">+ faturas</button>') + "</header>";
    if (o.exemplo) h += '<p class="nota p-demo">No exemplo tá tudo aberto, pra você ver a retrospectiva completa. Com a sua fatura, as 3 maiores categorias são grátis e o resto abre na retrospectiva completa.</p>';

    // o resumo
    h += '<section class="p-hero"><div class="p-rosca">' + rosca(ordenadas, r.total) +
      '<div class="p-centro"><small>' + esc(titulo) + "</small><b>" + brl0(r.total) + "</b><small>" + r.n + " compras</small></div></div>" +
      '<p class="p-periodo">' + esc(periodo) + " · " + brl0(r.porDia) + " por dia</p></section>";

    // pra revisar: o que eu não reconheci vira tarefa de um toque, em vez de ficar escondido no fim da lista
    var semNome = cats.filter(function (c) { return c.id === "outros"; })[0];
    if (semNome && semNome.n) h += '<button class="p-revisar" data-cat="outros"><span>❔</span><div><b>' + semNome.n + (semNome.n > 1 ? " compras pra você revisar" : " compra pra você revisar") + "</b><small>" + brl0(semNome.total) + (o.liberado ? " que eu não reconheci. Me diz o que é com um toque." : " que eu não reconheci. Na retrospectiva completa você diz o que é com um toque.") + "</small></div><em>" + (o.liberado ? "Revisar" : "🔒 Liberar") + "</em></button>";

    // destaques (cada um é um cartão; novos entram aqui)
    var D = [];
    var pc = r.parcelado;
    if (pc && pc.futuro > 0) D.push(["🧾", "Parcelas que ainda vêm", brl0(pc.futuro), o.liberado ? pc.abertas + (pc.abertas > 1 ? " compras parceladas" : " compra parcelada") : "🔒 quais e até quando", "plano"]);
    // cobrança que veio uma vez só não entra no "por mês" (senão vira um valor que nunca foi cobrado)
    var ativasA = r.assinaturas.lista.filter(function (a) { return a.ativa; }), fixasA = ativasA.filter(function (a) { return !a.avulsa; }), umaA = ativasA.length - fixasA.length;
    if (fixasA.length) D.push(["💧", "Pingando todo mês", brl0(fixasA.reduce(function (t, a) { return t + a.mensal; }, 0)) + "/mês", fixasA.length + (fixasA.length > 1 ? " assinaturas" : " assinatura") + (umaA ? " + " + umaA + " de 1 vez" : "")]);
    else if (umaA) D.push(["💧", "Assinaturas", brl0(ativasA.reduce(function (t, a) { return t + a.total; }, 0)), umaA + (umaA > 1 ? " cobranças de 1 vez" : " cobrança de 1 vez")]);
    if (r.maiorGasto) D.push(["🏔️", "Maior compra", brl0(r.maiorGasto.valor), r.maiorGasto.lugar]);
    if (r.transporte.n >= 4) D.push(["🚗", "Corridas de app", String(r.transporte.n), brl0(r.transporte.total) + " no total"]);
    if (r.delivery.n >= 4) D.push(["🛵", "Pedidos de delivery", String(r.delivery.n), brl0(r.delivery.total) + " no total"]);
    D.push(["📅", "Dia de gastar", r.diaFavorito.charAt(0).toUpperCase() + r.diaFavorito.slice(1), "quando o cartão mais trabalha"]);
    if (r.tarifas.total >= 1) D.push(["🏦", "Juros, IOF e tarifas", brl(r.tarifas.total), "dinheiro que não virou nada"]);
    h += '<div class="p-destaques">' + D.map(function (d) {
      return '<div class="p-dest"' + (d[4] ? ' data-p="' + d[4] + '"' : "") + "><span>" + d[0] + "</span><small>" + esc(d[1]) + "</small><b>" + esc(d[2]) + "</b><em>" + esc(d[3]) + "</em></div>";
    }).join("") + "</div>";

    // categorias
    var maxC = Math.max.apply(null, ordenadas.map(function (c) { return c.total; })) || 1;
    h += '<h3 class="p-h">Pra onde foi</h3><p class="nota p-sub">' + (o.liberado ? "Toca numa categoria pra ver compra por compra. Caiu no lugar errado? Você corrige com um toque." : "As " + GRATIS + " maiores tão abertas: toca pra ver." + (livre.assinaturas && r.assinaturas.descoberta ? " Em assinaturas, a que mais pesa é grátis; as outras abrem na retrospectiva completa." : " As outras abrem na retrospectiva completa.")) + '</p><div class="raiox">';
    ordenadas.forEach(function (c) {
      if (fechada(c)) {
        // o valor e as lojas nem entram na página: só o nome da categoria e o cadeado
        h += '<button class="rx rx-fechada" data-cat="' + c.id + '"><span class="rx-e">' + c.emoji + '</span><div class="rx-m"><b>' + esc(c.nome) + "</b><small>🔒 abre na retrospectiva completa</small><i><u style=\"width:" + Math.max(8, Math.min(70, c.total / maxC * 100)) + '%"></u></i></div><div class="rx-v"><b class="rx-oculto">R$ •••</b></div></button>';
        return;
      }
      var desc = r.assinaturas.descoberta, resto = r.assinaturas.ativas - 1;
      var nomes = trancada(c) && desc ? esc(desc.nome) + (resto > 0 ? " + " + resto + " 🔒 na retrospectiva completa" : " · grátis")
        : trancada(c) ? "🔒 " + r.assinaturas.lista.length + (r.assinaturas.lista.length > 1 ? " assinaturas" : " assinatura") + " · na retrospectiva completa"
        : c.lojas.slice(0, 3).map(function (l) { return esc(l.nome); }).join(", ") + (c.nLojas > 3 ? " +" + (c.nLojas - 3) : "");
      h += '<button class="rx" data-cat="' + c.id + '"><span class="rx-e">' + c.emoji + '</span><div class="rx-m"><b>' + esc(c.nome) + "</b><small" + (trancada(c) && desc ? ' class="rx-quebra"' : "") + ">" + nomes + "</small>" +
        '<i><u style="width:' + Math.max(4, c.total / maxC * 100) + "%;background:" + c.cor + '"></u></i></div>' +
        '<div class="rx-v"><b>' + brl0(c.total) + "</b><small>" + pct(c.pct) + "</small></div></button>";
    });
    h += "</div>";

    // o plano (pago): só promete os passos que o completo vai ter com essa fatura (completo.js)
    var temPassos = [];
    if (r.assinaturas.ativas) temPassos.push("Cada cobrança com o caminho pra cancelar");
    if (pc && pc.lista && pc.lista.length) temPassos.push(temPassos.length ? "as parcelas que ainda vêm" : "As parcelas que ainda vêm");
    temPassos.push(temPassos.length ? "a meta de 2027" : "A meta de 2027");
    var oQueTem = temPassos.join(", ") + ", compra por compra e a planilha.";
    h += '<h3 class="p-h">Tem mais pra investigar</h3><button class="p-plano" data-p="plano"><span>' + (o.liberado ? "✂️" : "🔒") + "</span><div><b>A retrospectiva completa</b><small>" +
      (o.exemplo ? "Toca pra ver como fica a retrospectiva completa do exemplo." : o.liberado ? "Liberado. Toca pra abrir." : oQueTem) + "</small></div><em>›</em></button>";

    h += '<div class="p-folha" id="p-folha" hidden><div class="p-folha-fundo" data-p="fechar"></div><div class="p-folha-corpo" id="p-folha-corpo"></div></div>';
    el.innerHTML = h;

    var folha = el.querySelector("#p-folha"), corpo = el.querySelector("#p-folha-corpo");
    function fechar() { folha.hidden = true; document.body.classList.remove("com-folha"); }

    // a folha de uma categoria: lojas, e dentro de cada loja as compras
    function abrir(id) {
      var c = cats.filter(function (x) { return x.id === id; })[0];
      if (!c) return;
      if (trancada(c) || fechada(c)) { if (o.aoPedirPlano) o.aoPedirPlano(); return; }
      var soAmostra = !o.liberado;
      var lojas = {};
      r.gastos.filter(function (g) { return g.categoria === id; }).forEach(function (g) {
        var l = lojas[g.chave] = lojas[g.chave] || { chave: g.chave, nome: g.lugar, total: 0, itens: [] };
        l.total += g.valor; l.itens.push(g);
      });
      var lista = Object.keys(lojas).map(function (k) { return lojas[k]; }).sort(function (a, b) { return b.total - a.total; });
      var x = '<div class="p-pega"></div><div class="p-folha-topo"><span class="rx-e" style="background:' + c.cor + '26">' + c.emoji + "</span><div><b>" + esc(c.nome) + "</b><small>" + c.n + (c.n > 1 ? " compras" : " compra") + " · " + pct(c.pct) + " do total</small></div><strong>" + brl0(c.total) + "</strong></div>";
      if (id === "outros") x += '<p class="nota p-ajuda">Não reconheci esses nomes. Toca em um e me diz o que é: eu aprendo e não erro mais.</p>';
      x += '<div class="p-lojas">';
      lista.forEach(function (l, i) {
        if (soAmostra) {
          // amostra: os 3 maiores lugares, só com o total. O resto (e cada compra) não entra na página.
          if (i < GRATIS) x += '<div class="p-loja"><div class="p-loja-topo">' + avatar(l.nome, c.cor) + "<div><b>" + esc(l.nome) + "</b><small>" + l.itens.length + (l.itens.length > 1 ? " compras" : " compra") + "</small></div><strong>" + brl0(l.total) + "</strong></div></div>";
          return;
        }
        l.itens.sort(function (a, b) { return b.data - a.data; });
        x += '<div class="p-loja" data-i="' + i + '"><button class="p-loja-topo">' + avatar(l.nome, c.cor) + "<div><b>" + esc(l.nome) + "</b><small>" + (l.itens.length > 1 ? l.itens.length + " compras" : dm(l.itens[0].data)) + "</small></div><strong>" + brl(l.total) + "</strong></button>" +
          '<div class="p-loja-mais" hidden>' + l.itens.map(function (g) {
            var p = g.desc.match(/(\d{1,2})\s*\/\s*(\d{1,2})\s*$/);
            return '<div class="p-item"><span>' + dm(g.data) + (p ? " · parcela " + p[1] + " de " + p[2] : "") + "</span><span>" + brl(g.valor) + "</span></div>";
          }).join("") +
          '<p class="p-mudar-t">' + (id === "outros" ? "O que é isso? Escolhe:" : "Não é " + esc(c.nome.toLowerCase()) + "? Muda pra:") + "</p><div class=\"p-mudar\">" +
          Object.keys(CATS).filter(function (k) { return k !== id && k !== "fatura" && k !== "pix" && k !== "tarifas" && k !== "outros"; }).map(function (k) {
            return '<button data-para="' + k + '">' + CATS[k].emoji + " " + esc(CATS[k].nome) + "</button>";
          }).join("") + "</div></div></div>";
      });
      x += "</div>";
      if (soAmostra) {
        var resto = Math.max(0, lista.length - GRATIS);
        x += '<div class="p-tranca"><b>🔒 ' + (resto ? "Mais " + resto + (resto > 1 ? " lugares" : " lugar") + " e as " : "As ") + c.n + " compras, uma por uma</b><small>Na retrospectiva completa você abre cada compra com data e parcela, e corrige a categoria do que caiu errado.</small>" +
          '<button class="btn btn-grande" data-p="plano">Ver a retrospectiva completa · ' + esc(preco) + "</button></div>" +
          '<button class="btn-link" data-p="fechar">Fechar</button>';
      } else x += '<button class="btn btn-grande p-fechar" data-p="fechar">Fechar</button>';
      corpo.innerHTML = x;
      corpo.scrollTop = 0;
      folha.hidden = false;
      document.body.classList.add("com-folha");
      corpo.querySelectorAll(".p-loja[data-i]").forEach(function (ljEl) {
        var l = lista[+ljEl.getAttribute("data-i")];
        ljEl.querySelector(".p-loja-topo").addEventListener("click", function () {
          var m = ljEl.querySelector(".p-loja-mais"); m.hidden = !m.hidden; ljEl.classList.toggle("aberta", !m.hidden);
        });
        ljEl.querySelectorAll("[data-para]").forEach(function (b) {
          b.addEventListener("click", function () { fechar(); if (o.aoAjustar) o.aoAjustar(l.chave, b.getAttribute("data-para"), l.nome); });
        });
      });
    }

    el.querySelectorAll("[data-cat]").forEach(function (b) { b.addEventListener("click", function () { abrir(b.getAttribute("data-cat")); }); });
    el.onclick = function (e) {
      var p = e.target.closest("[data-p]");
      if (!p) return;
      var a = p.getAttribute("data-p");
      if (a === "fechar") fechar();
      if (a === "plano" && o.aoPedirPlano) { fechar(); o.aoPedirPlano(); }
      if (a === "mais" && o.aoPedirFaturas) o.aoPedirFaturas();
    };
    if (o.abrirCategoria) abrir(o.abrirCategoria);
  }

  // a prévia da capa: o mesmo desenho do painel, pequeno, com os dados que vierem (lá é o exemplo)
  function previa(el, r) {
    var cats = r.categorias.filter(function (c) { return c.id !== "fatura"; });
    var maxC = cats[0] ? cats[0].total : 1, A = r.assinaturas || {};
    var html = '<span class="pv-selo">exemplo</span><div class="pv-cab"><div class="p-rosca">' + rosca(cats, r.total) + '</div>' +
      '<div class="pv-total"><small>Seu cartão em ' + r.ano + "</small><b>" + brl0(r.total) + "</b><small>" + r.n + " compras · dados inventados</small></div></div>" +
      '<div class="raiox">' + cats.filter(function (c) { return c.id !== "outros"; }).slice(0, 3).map(function (c) {
        return '<div class="rx"><span class="rx-e">' + c.emoji + '</span><div class="rx-m"><b>' + esc(c.nome) + "</b><small>" + c.lojas.slice(0, 3).map(function (l) { return esc(l.nome); }).join(", ") + "</small>" +
          '<i><u style="width:' + Math.max(4, c.total / maxC * 100) + "%;background:" + c.cor + '"></u></i></div><div class="rx-v"><b>' + brl0(c.total) + "</b><small>" + pct(c.pct) + "</small></div></div>";
      }).join("") + "</div>" +
      (A.ativas ? '<div class="pv-pinga"><span>💧</span><b>' + A.ativas + (A.ativas > 1 ? " assinaturas pingando" : " assinatura pingando") + "</b><i>" + brl0(A.anual) + "/ano</i></div>" : "");
    // a capa já traz essa prévia escrita no index.html (pra aparecer antes do site carregar): só troca se o conteúdo mudou
    var novo = document.createElement("div"); novo.innerHTML = html;
    if (el.innerHTML !== novo.innerHTML) el.innerHTML = html;
  }

  window.Painel = { render: render, previa: previa };
})();
