/* CADÊ?: leitura do extrato e análise. Roda inteiro no navegador (e no node, pros testes).
   Nada aqui manda dado pra lugar nenhum. */
(function (raiz) {
  "use strict";

  // ---------------- texto ----------------
  function normalizar(s) {
    return String(s || "")
      .normalize("NFD").replace(/[̀-ͯ]/g, "")
      .toLowerCase().replace(/\s+/g, " ").trim();
  }

  function capitalizar(s) {
    return String(s || "").toLowerCase().replace(/(^|[\s\-\/.*])([a-zà-ú])/g, function (m, a, b) { return a + b.toUpperCase(); });
  }

  // ---------------- CSV ----------------
  function lerCSV(texto) {
    texto = String(texto || "").replace(/^﻿/, "");
    var primeira = texto.split(/\r?\n/)[0] || "";
    var sep = (primeira.split(";").length > primeira.split(",").length) ? ";" : ",";
    var linhas = [], campo = "", linha = [], aspas = false;
    for (var i = 0; i < texto.length; i++) {
      var c = texto[i];
      if (aspas) {
        if (c === '"') {
          if (texto[i + 1] === '"') { campo += '"'; i++; } else aspas = false;
        } else campo += c;
      } else if (c === '"') aspas = true;
      else if (c === sep) { linha.push(campo); campo = ""; }
      else if (c === "\n" || c === "\r") {
        if (c === "\r" && texto[i + 1] === "\n") i++;
        linha.push(campo); campo = "";
        if (linha.some(function (x) { return x.trim() !== ""; })) linhas.push(linha);
        linha = [];
      } else campo += c;
    }
    linha.push(campo);
    if (linha.some(function (x) { return x.trim() !== ""; })) linhas.push(linha);
    return linhas;
  }

  function lerValor(s) {
    s = String(s == null ? "" : s).replace(/R\$|\s/g, "");
    if (!s) return NaN;
    var negativo = /^\(.*\)$/.test(s) || /^-/.test(s) || /-$/.test(s);
    s = s.replace(/[()\-+]/g, "");
    var virg = s.lastIndexOf(","), ponto = s.lastIndexOf(".");
    if (virg > -1 && ponto > -1) {
      if (virg > ponto) s = s.replace(/\./g, "").replace(",", ".");
      else s = s.replace(/,/g, "");
    } else if (virg > -1) s = s.replace(/\./g, "").replace(",", ".");
    var n = parseFloat(s);
    return negativo ? -n : n;
  }

  function lerData(s) {
    s = String(s || "").trim();
    var m;
    if ((m = s.match(/^(\d{4})-(\d{2})-(\d{2})/))) return new Date(+m[1], +m[2] - 1, +m[3]);
    if ((m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/))) {
      var a = +m[3]; if (a < 100) a += 2000;
      return new Date(a, +m[2] - 1, +m[1]);
    }
    if ((m = s.match(/^(\d{4})(\d{2})(\d{2})/))) return new Date(+m[1], +m[2] - 1, +m[3]);
    return null;
  }

  // ---------------- arquivos ----------------
  // Devolve {tipo: 'cartao'|'conta', lancamentos: [{data, desc, valor}]}; valor > 0 = dinheiro que saiu.
  function lerArquivo(nome, texto) {
    texto = String(texto || "");
    if (/<STMTTRN>|<OFX>|OFXHEADER/i.test(texto)) return lerOFX(texto);
    var linhas = lerCSV(texto);
    if (!linhas.length) throw new Error("O arquivo " + nome + " está vazio.");
    var cab = linhas[0].map(normalizar);
    var idx = function (nomes) {
      for (var i = 0; i < cab.length; i++) for (var j = 0; j < nomes.length; j++) if (cab[i] === nomes[j] || cab[i].indexOf(nomes[j]) === 0) return i;
      return -1;
    };
    var iData = idx(["date", "data"]);
    var iDesc = idx(["title", "descricao", "description", "historico", "estabelecimento", "lancamento"]);
    var iValor = idx(["amount", "valor", "value", "quantia"]);
    if (iData < 0 || iDesc < 0 || iValor < 0) {
      throw new Error("Não reconheci as colunas de " + nome + ". Precisa ser o CSV ou OFX que o app do banco exporta.");
    }
    var cartao = cab[iData] === "date" && cab[iDesc] === "title";
    var brutos = [];
    for (var k = 1; k < linhas.length; k++) {
      var l = linhas[k];
      var data = lerData(l[iData]), valor = lerValor(l[iValor]), desc = (l[iDesc] || "").trim();
      if (!data || isNaN(valor) || !desc) continue;
      brutos.push({ data: data, desc: desc, valor: valor });
    }
    if (!cartao) {
      // extrato de conta: saída vem negativa. Se quase tudo for positivo, é fatura de outro banco (gasto positivo).
      var neg = brutos.filter(function (b) { return b.valor < 0; }).length;
      if (neg >= brutos.length * 0.3) {
        brutos.forEach(function (b) { b.valor = -b.valor; });
      } else cartao = true;
    }
    return { tipo: cartao ? "cartao" : "conta", lancamentos: brutos };
  }

  function lerOFX(texto) {
    var blocos = texto.split(/<STMTTRN>/i).slice(1);
    var cartao = /<CCSTMTRS>|<CREDITCARDMSGSRSV1>/i.test(texto);
    var tag = function (b, t) {
      var m = b.match(new RegExp("<" + t + ">([^<\\r\\n]*)", "i"));
      return m ? m[1].trim() : "";
    };
    var lanc = [];
    blocos.forEach(function (b) {
      var data = lerData(tag(b, "DTPOSTED")), valor = lerValor(tag(b, "TRNAMT"));
      var desc = tag(b, "MEMO") || tag(b, "NAME");
      if (!data || isNaN(valor) || !desc) return;
      lanc.push({ data: data, desc: desc, valor: -valor }); // no OFX saída é negativa, no cartão também
    });
    return { tipo: cartao ? "cartao" : "conta", lancamentos: lanc };
  }


  // ---------------- fatura em PDF (qualquer banco) ----------------
  // Recebe as linhas de texto do PDF (js/pdf.mjs) e acha as compras. Aceita "05 OUT", "05/10", "05/10/2026",
  // valor com ou sem R$, negativo com "-" antes/depois ou "C" de crédito, e fatura em duas colunas.
  var MES_PDF = { jan: 0, fev: 1, mar: 2, abr: 3, mai: 4, jun: 5, jul: 6, ago: 7, set: 8, out: 9, nov: 10, dez: 11 };
  var RE_MES = "jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez";
  var RE_DINHEIRO = "\\d{1,3}(?:\\.\\d{3})*,\\d{2}";
  var NAO_E_COMPRA = /^(total|subtotal|saldo|limite|vencimento|fechamento|emissao|melhor (dia|data)|valor (minimo|total)|pagamento minimo|fatura anterior|lancamentos|transacoes|compras parceladas|resumo|encargos (maximos|para o proximo))/;
  var FUTURO = /proxima(s)? fatura|lancamentos futuros|parcelas futuras|compras parceladas - proxima/;

  // várias faturas no mesmo PDF: dois vencimentos (ou dois períodos) com 20 dias ou mais de distância.
  // Devolve o pedaço da mensagem que explica o que eu vi, ou null. Na dúvida, não barra.
  function variasFaturas(vencs, ates) {
    var longe = function (ds) {
      if (ds.length < 2) return null;
      var t = ds.map(function (d) { return +d; }), mn = Math.min.apply(null, t), mx = Math.max.apply(null, t);
      return mx - mn >= 20 * 864e5 ? [new Date(mn), new Date(mx)] : null;
    };
    var dm = function (d) { return d.getDate() + "/" + MESES[d.getMonth()].slice(0, 3); };
    var v = longe(vencs || []);
    if (v) return "(vi vencimento em " + dm(v[0]) + " e " + dm(v[1]) + ")";
    return longe(ates || []) ? "(vi dois períodos diferentes)" : null;
  }

  function lerFaturaPDF(nome, linhas) {
    linhas = (linhas || []).map(function (l) { return String(l).replace(/[−–—]/g, "-").replace(/\s+/g, " ").trim(); });
    var tn = normalizar(linhas.join("\n"));
    // extrato da conta: quase todo extrato tem a linha "pagamento de fatura", então a palavra "fatura" sozinha não prova nada
    var sinaisConta = linhas.filter(function (l) {
      var n = normalizar(l);
      return !/pagamento|cashback|estorno/.test(n) && /transferencia recebida|pix recebido|recebid[ao] pelo pix|credito em conta|salario|rendimento|saldo do dia|saldo disponivel|saldo final|saldo em conta|saldo apos/.test(n);
    }).length;
    if ((/extrato/.test(tn) && !/fatura|cartao de credito/.test(tn)) || sinaisConta >= 4 || (sinaisConta >= 2 && /extrato|conta corrente|agencia/.test(tn) && !/vencimento|vence/.test(tn))) {
      throw new Error("Isso é o extrato da conta, não a fatura do cartão. A fatura é o PDF que o banco manda todo mês, com as compras do cartão. No app do banco: Cartão → Faturas.");
    }
    // mês/ano de referência: o vencimento; sem ele, a data completa mais recente
    var reCompleta = new RegExp("(\\d{1,2})(?:\\s*/\\s*(\\d{1,2})\\s*/\\s*(20\\d{2}|\\d{2})\\b|\\s+(?:de\\s+)?(" + RE_MES + ")[a-z]*\\.?\\s+(?:de\\s+)?(20\\d{2}))", "i");
    var ref = null, vencs = [];
    // linha que fala de outro vencimento sem ser outra fatura (anterior, próxima, parcelamento, juros): não conta como 2ª fatura
    // (validade do cartão, vigência de seguro: também não são o vencimento da fatura)
    var OUTRO_VENC = /proxim|anterior|vencid|parcel|minimo|juros|encargo|simula|validade|vigencia/;
    // o vencimento é a palavra inteira (não "provence", "convence") e a data que vem logo depois dela
    var reVenc = /\b(vencimento|vence)\b/;
    var reDataVenc = new RegExp("\\b(?:vencimento|vence)\\b[^0-9]{0,30}" + reCompleta.source, "i");
    var dataDe = function (m) {
      var a = m[3] ? +m[3] : +m[5]; if (a < 100) a += 2000;
      return new Date(a, m[2] ? +m[2] - 1 : MES_PDF[m[4].toLowerCase().slice(0, 3)], +m[1]);
    };
    linhas.forEach(function (l) {
      var m = l.match(reCompleta);
      if (!m) return;
      var d = dataDe(m);
      if (isNaN(d)) return;
      var n = normalizar(l);
      var venc = reVenc.test(n) && !/validade|vigencia/.test(n);
      var mv = venc && !OUTRO_VENC.test(n) && n.match(reDataVenc);
      if (mv) { var dv = dataDe(mv); if (!isNaN(dv)) vencs.push(dv); }
      if (venc && (!ref || !ref.venc)) ref = { d: d, venc: true };
      else if (!ref || (!ref.venc && d > ref.d)) ref = { d: d, venc: false };
    });
    var refD = ref ? ref.d : new Date();

    // período da fatura ("27 OUT a 26 NOV", "27/10 a 26/11") e o total que o banco informa
    var reDM = "(\\d{1,2})\\s*(?:/\\s*(\\d{1,2})|\\s+(?:de\\s+)?(" + RE_MES + ")[a-z]*\\.?)";
    var rePer = new RegExp(reDM + "(?:\\s*/?\\s*20\\d{2})?\\s+(?:a|ate|-)\\s+" + reDM, "i");
    var de = null, ate = null, totaisCand = [], ates = [], rotuloPer = null;
    linhas.forEach(function (l) {
      var n = normalizar(l);
      var rotulo = n.match(/periodo|transacoes de|lancamentos de|compras de|movimentacoes de/);
      // período de vigência do seguro, de pontos, de cashback: não é o período da fatura
      if (rotulo && !/pontos|cashback|milhas|seguro|vigencia|validade/.test(n)) {
        var p = n.match(rePer);
        if (p) {
          var m1 = p[2] ? +p[2] - 1 : MES_PDF[p[3].slice(0, 3)], m2 = p[5] ? +p[5] - 1 : MES_PDF[p[6].slice(0, 3)];
          if (m1 >= 0 && m1 <= 11 && m2 >= 0 && m2 <= 11) {
            var a2 = refD.getFullYear() - (m2 > refD.getMonth() ? 1 : 0);
            var ateL = new Date(a2, m2, +p[4]);
            // 2ª fatura só pelo mesmo tipo de linha do 1º período ("transações de" com "transações de")
            if (!OUTRO_VENC.test(n) && (!rotuloPer || rotuloPer === rotulo[0])) { rotuloPer = rotulo[0]; ates.push(ateL); }
            if (!de) { ate = ateL; de = new Date(a2 - (m1 > m2 ? 1 : 0), m1, +p[1]); }
          }
        }
      }
      if (/^(total a pagar|total da fatura|total desta fatura|valor total da fatura|valor da fatura|total da sua fatura|fatura no valor de)/.test(n)) {
        (l.match(new RegExp(RE_DINHEIRO, "g")) || []).forEach(function (v) { totaisCand.push(lerValor(v)); });
      }
    });
    var vencD = ref && ref.venc ? ref.d : null;
    var juntas = variasFaturas(vencs, ates);
    if (juntas) throw new Error("Esse PDF tem mais de uma fatura junta " + juntas + ". Assim eu misturo os meses e erro as contas. No app do banco (Cartão → Faturas), baixa cada mês separado e escolhe todos juntos aqui.");
    var refMes = vencD ? vencD.getFullYear() + "-" + (vencD.getMonth() + 1) : null;

    var reData = new RegExp("(?:^|\\s)(\\d{1,2})(?:\\s*/\\s*(\\d{1,2})(?:\\s*/\\s*(\\d{4}|\\d{2}))?|\\s+(?:de\\s+)?(" + RE_MES + ")[a-z]*\\.?(?:\\s+(20\\d{2}))?)(?=\\s)", "gi");
    var reFim = new RegExp("(-)?\\s*(?:R\\$)?\\s*(-)?\\s*(" + RE_DINHEIRO + ")\\s*(-|D|C)?$", "i");
    var lanc = [], futuro = false;

    function trecho(txt) {
      var m = txt.match(new RegExp("^(\\d{1,2})(?:\\s*/\\s*(\\d{1,2})(?:\\s*/\\s*(\\d{4}|\\d{2}))?|\\s+(?:de\\s+)?(" + RE_MES + ")[a-z]*\\.?(?:\\s+(20\\d{2}))?)\\s+(.*)$", "i"));
      if (!m) return;
      var dia = +m[1], mes = m[2] ? +m[2] - 1 : MES_PDF[m[4].toLowerCase().slice(0, 3)];
      if (!(dia >= 1 && dia <= 31) || !(mes >= 0 && mes <= 11)) return;
      var resto = m[6], v = resto.match(reFim);
      if (!v) return;
      var ano = m[3] ? +m[3] : m[5] ? +m[5] : refD.getFullYear() - (mes > refD.getMonth() ? 1 : 0);
      if (ano < 100) ano += 2000;
      var desc = resto.slice(0, v.index)
        .replace(/(?:[•·*x]{2,}|final)\s*\d{4}\b/gi, " ")                   // final do cartão
        .replace(/\b(USD|US\$|EUR|€|U\$)\s*-?[\d.,]+/gi, " ")                // valor em moeda de fora
        .replace(/-?[\d.,]+\s*(USD|US\$|EUR|€)\b/gi, " ")
        .replace(new RegExp("(\\s+-?(R\\$)?\\s*" + RE_DINHEIRO + ")+\\s*$"), "")   // outra coluna de valor
        .replace(/\s*R\$\s*$/i, "")
        .replace(/\s+/g, " ").replace(/^[\s\-–|]+|[\s\-–|]+$/g, "").trim();
      var dn = normalizar(desc);
      if (!desc || desc.length < 2 || NAO_E_COMPRA.test(dn)) return;
      var valor = lerValor(v[3]);
      if (!(valor > 0 && valor < 1e6)) return;
      if (v[1] || v[2] || v[4] === "-" || /^c$/i.test(v[4] || "")) valor = -valor;
      lanc.push({ data: new Date(ano, mes, dia), desc: desc, valor: valor, ref: refMes });
    }

    linhas.forEach(function (l) {
      if (l === "<<PAGINA>>") { futuro = false; return; }
      var ln = normalizar(l);
      if (FUTURO.test(ln)) { futuro = true; return; }
      if (futuro) return;
      // acha onde começa cada compra na linha (fatura em duas colunas tem duas por linha)
      var cortes = [], m;
      reData.lastIndex = 0;
      while ((m = reData.exec(l))) cortes.push(m.index + (m[0][0] === " " ? 1 : 0));
      if (!cortes.length || cortes[0] !== 0) return;
      var ini = 0;
      for (var k = 1; k <= cortes.length; k++) {
        var fimT = k < cortes.length ? cortes[k] : l.length;
        var pedaco = l.slice(ini, fimT).trim();
        if (k === cortes.length || reFim.test(pedaco)) { trecho(pedaco); ini = fimT; }
      }
    });
    if (!lanc.length && /linha digitavel|codigo de barras|beneficiario|valor do documento|comprovante/.test(tn)) {
      throw new Error("Esse é o boleto (ou comprovante) da fatura, não a fatura com as compras. No app do banco: Cartão → Faturas → baixar o PDF. É o arquivo que lista compra por compra.");
    }
    if (!lanc.length) throw new Error("Não achei as compras dentro de " + nome + ". Precisa ser o PDF da fatura do cartão (se for foto ou print, não dá pra ler).");
    var soma = lanc.reduce(function (t, x) { return especial(x.desc, "cartao") === "ignorar" ? t : t + x.valor; }, 0);
    // a fatura tem vários "total a pagar" (parcelamento, simulações): fica o que mais se aproxima das compras lidas
    var totalInf = totaisCand.length ? totaisCand.reduce(function (a, b) { return Math.abs(b - soma) < Math.abs(a - soma) ? b : a; }) : null;
    return { tipo: "cartao", lancamentos: lanc,
      fatura: { venc: vencD, de: de, ate: ate, total: totalInf, soma: Math.round(soma * 100) / 100 } };
  }

  // ---------------- categorias ----------------
  // Cores por família (comida, compras, diversão, transporte, serviços, saúde, viagem): poucas cores, cada uma um assunto.
  // Categoria nova entra numa família que já existe e herda o tom.
  var CATEGORIAS = {
    delivery: { nome: "Delivery", emoji: "🛵", familia: "comida", cor: "#ff7a2f", superfluo: true },
    restaurantes: { nome: "Bares e restaurantes", emoji: "🍻", familia: "comida", cor: "#ff9d5c", superfluo: true },
    mercado: { nome: "Supermercado e feira", emoji: "🛒", familia: "comida", cor: "#ffc08a", superfluo: false },
    transporte: { nome: "Uber, 99 e transporte", emoji: "🚗", familia: "transporte", cor: "#3d8bff", superfluo: true },
    carro: { nome: "Carro e estacionamento", emoji: "⛽", familia: "transporte", cor: "#86b6ff", superfluo: false },
    assinaturas: { nome: "Assinaturas", emoji: "📺", familia: "diversao", cor: "#ff7ac0", superfluo: true },
    compras: { nome: "Lojas online", emoji: "🛍️", familia: "compras", cor: "#ffc93c", superfluo: true },
    roupas: { nome: "Roupas e calçados", emoji: "👟", familia: "compras", cor: "#ffdd7a", superfluo: true },
    casa: { nome: "Casa e eletrônicos", emoji: "🛋️", familia: "compras", cor: "#e0a800", superfluo: true },
    digital: { nome: "Serviços online e anúncios", emoji: "💻", familia: "servicos", cor: "#8b6cff", superfluo: false },
    farmacia: { nome: "Saúde e beleza", emoji: "💊", familia: "saude", cor: "#ff5a5f", superfluo: false },
    viagem: { nome: "Viagem", emoji: "✈️", familia: "viagem", cor: "#30d158", superfluo: true },
    lazer: { nome: "Ingressos e lazer", emoji: "🎟️", familia: "diversao", cor: "#ff4fa3", superfluo: true },
    apostas: { nome: "Apostas e loteria", emoji: "🎰", familia: "diversao", cor: "#d6336c", superfluo: true },
    contas: { nome: "Contas e seguros", emoji: "🏠", familia: "servicos", cor: "#b39dff", superfluo: false },
    pix: { nome: "Pix e transferências", emoji: "💸", familia: "servicos", cor: "#d3c6ff", superfluo: false },
    tarifas: { nome: "Juros, IOF e tarifas", emoji: "🏦", familia: "servicos", cor: "#6d5bd0", superfluo: true },
    fatura: { nome: "Fatura do cartão (sem detalhe)", emoji: "💳", familia: "neutro", cor: "#6c757d", superfluo: false },
    outros: { nome: "Não identifiquei", emoji: "❔", familia: "neutro", cor: "#8e8e99", superfluo: false }
  };


  var REGRAS = [
    ["tarifas", /\biof\b|juros|encargo|multa|anuidade|tarifa|rotativo|\bmora\b/],
    ["assinaturas", /ifood ?\*? ?club|uber ?\*? ?one\b|meli ?\+|melimais|meli ?mais|rappi ?\*? ?prime|amazon ?\*? ?music|claro ?tv|sky ?(serv|tv|pre|brasil|play)|bluefit|selfit|bodytech|panobianco|just ?fit|smartfit|netflix|spotify|amazon ?prime|amazonprime|prime ?video|disney|star\+|hbo ?max|max\.com|globoplay|youtube ?premium|google ?youtube|youtubepremium|apple\.com|apple com bill|icloud|google ?\*? ?one|google storage|amazon ad free|deezer|paramount|crunchyroll|openai|chatgpt|claude\.ai|anthropic|canva|adobe|microsoft|xbox|game ?pass|playstation|nintendo|tinder|bumble|smart ?fit|gympass|wellhub|totalpass|kindle|audible|duolingo|ubook|skeelo|tidal|telecine|premiere|dazn|mubi|apple music/],
    ["apostas", /betano|bet365|blaze|esportes ?da ?sorte|superbet|estrelabet|pixbet|sportingbet|betfair|novibet|\bkto\b|f12 ?bet|mcgames|apostas|\bbet\b|betnacional|vaidebet|br4bet|loteria|lotofacil|mega ?sena|esporte ?bet|bet ?da ?sorte|\bbets?\b/],
    ["delivery", /ifood|ifd\*|\bifd\b|rappi|ze ?delivery|aiqfome|99 ?food|keeta|james delivery|uber ?eats|delivery/],
    ["transporte", /uberrides|\buber\b|uber\*|uber trip|ubertrip|99 ?app|99 tecnologia|99\*|99 ?pop|99 ?taxi|cabify|indrive|in drive|\btaxi\b|\bmetro\b|bilhete unico|sptrans|riocard|\bjae\b|cptm|onibus/],
    ["carro", /garagem|estacionamento|estapar|posto|combustiv|\bshell\b|ipiranga|petrobras|br mania|gasolina|estacionamento|estapar|sem parar|conectcar|veloe|pedagio|autopass|zul\+|zul digital/],
    ["compras", /mercado ?livre|mercadolivre|mercado ?pago/],
    ["mercado", /hortifruti|natural da terra|\bhnt\b|supermerc|mercado(?! ?livre| ?pago|livre|pago)|atacad|assai|carrefour|pao de acucar|\bextra\b|hortifruti|\boba\b|sonda|zaffari|savegnago|st marche|mambo|condor|angeloni|bretas|guanabara|prezunic|sacolao|\bfeira\b|acougue|minuto pa|\bdia\b|oxxo|hirota|swift/],
    ["restaurantes", /restaurante|lanchonete|padaria|panificadora|pizza|burger|burguer|mcdonald|mc donald|burger king|\bbk\b|outback|coco bambu|starbucks|\bcafe|cafeteria|sushi|churrasc|chopp|chope|choperia|boteco|\bbar\b|habib|spoleto|giraffas|subway|madero|cervejaria|\bpub\b|lanches|acai|sorvet|doceria|confeitaria|pastel|esfiha|temaki|bobs|\bkfc\b|popeyes|china in box|outback|paris 6|cantina|grill|petiscaria/],
    ["digital", /facebk|facebook|meta ?ads|google ?ads|render\.com|neon\.tech|vercel|heroku|digitalocean|\baws\b|amazon web|hostinger|godaddy|namecheap|github|cloudflare|registro\.br|locaweb|hotmart|kiwify/],
    ["roupas", /inditex|\bzara\b|renner|riachuelo|\bc ?& ?a\b|hering|fisia|\bnike\b|adidas|centauro|netshoes|minimalclub|moda mundial|youcom|arezzo|havaianas|pernambucanas|shein|dafiti|decathlon|\bpuma\b|osklen|farm rio|calcados|\bmoda\b/],
    ["casa", /pichau|kabum|terabyte|fast ?shop|ortobom|emma ?sleep|emmasleep|colch|leroy|tok ?& ?stok|tokstok|madeira ?madeira|mobly|camicado|casas bahia|magalu|magazine luiza|ponto ?frio|westwing|telhanorte|polishop|\bikea\b|samsung|\bdell\b/],
    ["compras", /shopee|amazon|amzn|aliexpress|\btemu\b|americanas|submarino|shoptime|\bolx\b|enjoei/],
    ["farmacia", /lentes ?plus|\botica|sephora|boticario|\bnatura\b|odonto|dentista|laboratorio|clinica|hospital|\bfarma\b|drogasil|droga ?raia|drogaria|farmac|pague menos|panvel|drogasao|venancio|nissei|drogal/],
    ["viagem", /latam|\bgol\b|azul linhas|voeazul|booking|airbnb|decolar|123 ?milhas|hotel|hoteis|hurb|maxmilhas|rodoviaria|buser|clickbus|pousada/],
    ["lazer", /ticketm|tkt360|zig ?tickets?|cinema|cinemark|kinoplex|ingresso|sympla|eventim|ticketmaster|steam|epic games|riot|blizzard|playstation store|google play|parque|teatro|museu|show/],
    ["contas", /allianz|seguros?\b|boleto|enel|cemig|copel|\blight\b|sabesp|cedae|comgas|naturgy|energia|\bvivo\b|\btim\b|\bclaro\b|\boi\b|net servicos|condominio|aluguel|iptu|ipva|detran|\bdarf\b|\bdas\b|seguro|internet|telefonica/],
    ["pix", /enviada pelo pix|pix enviado|transferencia enviada|ted enviada|doc enviado|transferencia pix|pix -/]
  ];

  function categoria(desc) {
    var n = normalizar(desc);
    for (var i = 0; i < REGRAS.length; i++) if (REGRAS[i][1].test(n)) return REGRAS[i][0];
    return "outros";
  }

  // linhas que não são gasto (pagar a fatura, guardar dinheiro, pagamento recebido no cartão)
  function especial(desc, tipo) {
    var n = normalizar(desc);
    if (/pagamento (de|da) fatura|pagamento fatura/.test(n)) return "fatura";
    if (/aplicacao|rdb|dinheiro guardado|guardado|caixinha|porquinho|investimento|tesouro|cdb/.test(n) && !/resgate/.test(n)) return "guardado";
    if (tipo === "cartao" && /pagamento recebido|pagamento em|pagamento efetuado|pagamento obrigado|pgto|pagto|credito de pagamento|pagamento debito automatico|pagamento via|saldo anterior|^pagamento$/.test(n)) return "ignorar";
    return null;
  }

  // nome "limpo" do lugar pra agrupar (tira o prefixo do débito, parcelas e números)
  // nomes de marca como a pessoa conhece (a fatura traz "Amazonmktplc*Albhastor", "Inditex Brasil", "Hnt Loja"...)
  var MARCAS = [
    [/^iof\b/, "IOF de compra internacional"],
    [/amazon ?prime|amazonprime|prime ?video/, "Amazon Prime"], [/amazon ad free/, "Amazon Prime sem anúncios"], [/amazon|amzn/, "Amazon"],
    [/mercado ?\*? ?mercado ?livre|mercado ?livre|mercadolivre/, "Mercado Livre"], [/shopee/, "Shopee"], [/shein/, "Shein"], [/aliexpress/, "AliExpress"], [/\btemu\b/, "Temu"],
    [/magalu|magazine luiza/, "Magalu"], [/casas bahia/, "Casas Bahia"], [/americanas/, "Americanas"],
    [/uber ?eats/, "Uber Eats"], [/uber/, "Uber"], [/^99\b|99 ?app|99 ?pop|99 ?taxi|99 tecnologia/, "99"], [/ifood club/, "iFood Club"], [/rappi/, "Rappi"], [/ze ?delivery/, "Zé Delivery"],
    [/pichau/, "Pichau"], [/kabum/, "KaBuM!"], [/emma ?sleep/, "Emma Colchões"], [/ortobom/, "Ortobom"], [/leroy/, "Leroy Merlin"],
    [/inditex|\bzara\b/, "Zara"], [/fisia|\bnike\b/, "Nike"], [/minimalclub|minimal club/, "Minimal Club"], [/renner/, "Renner"], [/riachuelo/, "Riachuelo"], [/centauro/, "Centauro"], [/netshoes/, "Netshoes"],
    [/ticketm/, "Ticketmaster"], [/tkt360/, "Ticket360"], [/zig ?tickets?/, "Zig Tickets"], [/sympla/, "Sympla"], [/ingresso\.com/, "Ingresso.com"],
    [/\bhnt\b|natural da terra|hortifruti/, "Hortifruti"], [/carrefour/, "Carrefour"], [/pao de acucar/, "Pão de Açúcar"], [/assai/, "Assaí"],
    [/mc ?donald/, "McDonald's"], [/burger king/, "Burger King"], [/starbucks/, "Starbucks"], [/outback/, "Outback"],
    [/facebk|facebook/, "Facebook Ads"], [/google ?ads/, "Google Ads"], [/google ?\*? ?one/, "Google One"], [/apple\.com|apple com bill/, "Apple"],
    [/netflix/, "Netflix"], [/spotify/, "Spotify"], [/disney/, "Disney+"], [/hbo ?max|max\.com/, "Max"], [/globoplay/, "Globoplay"], [/youtube/, "YouTube Premium"],
    [/smart ?fit/, "Smart Fit"], [/gympass|wellhub/, "Wellhub"], [/allianz/, "Allianz Seguros"], [/porto seguro/, "Porto Seguro"],
    [/metro ?rj|metrorio/, "Metrô Rio"], [/drogasil/, "Drogasil"], [/droga ?raia/, "Droga Raia"], [/pague menos/, "Pague Menos"],
    [/lentes ?plus/, "Lentes Plus"], [/booking/, "Booking"], [/airbnb/, "Airbnb"], [/latam/, "Latam"], [/\bgol\b/, "Gol"], [/azul linhas|voeazul/, "Azul"]
  ];

  function nomeLugar(desc) {
    var s = String(desc || "");
    var bruto = normalizar(s);
    for (var i = 0; i < MARCAS.length; i++) if (MARCAS[i][0].test(bruto)) return MARCAS[i][1];
    s = s.replace(/^parcelamento de compra\s*/i, "").replace(/"/g, "");
    s = s.replace(/^compra no d[eé]bito( via [^-]+)?\s*-\s*/i, "")
      .replace(/^transfer[eê]ncia enviada pelo pix\s*-\s*/i, "")
      .replace(/^pagamento de boleto efetuado\s*-\s*/i, "")
      .replace(/\s*-\s*parcela\s*\d+\/\d+.*$/i, "")
      .replace(/\s+\d{1,2}\/\d{1,2}$/, "")
      .replace(/\s*-\s*[•*.\d\-]{6,}.*$/, "");
    s = s.split(" - ")[0];
    s = s.replace(/^(ifd|ifood|pg|pag|mp|ec|dl|ppro|pp|ebn|htm|paypal|zp|sumup|pagseguro|pagbank)\s*\*\s*/i, "")
      .replace(/\*/g, " ").replace(/\d{3,}/g, " ").replace(/\s+help\.u.*$/i, "").replace(/\s+/g, " ").trim();
    s = s.split(" ").filter(function (w, i, a) { return i === 0 || w.toLowerCase() !== a[i - 1].toLowerCase(); }).join(" ");
    return capitalizar(s).slice(0, 40) || "?";
  }

  function chave(desc) {
    return normalizar(nomeLugar(desc)).replace(/[^a-z0-9 ]/g, "").replace(/\s+/g, " ").trim();
  }

  var SERVICOS = [
    ["iFood Clube", /ifood ?\*? ?club/, ""],
    ["Uber One", /uber ?\*? ?one\b/, ""],
    ["Meli+", /meli ?\+|melimais|meli ?mais/, ""],
    ["Rappi Prime", /rappi ?\*? ?prime/, ""],
    ["Amazon Music", /amazon ?\*? ?music/, ""],
    ["Netflix", /netflix/, "https://www.netflix.com/cancelplan"],
    ["Spotify", /spotify/, "https://www.spotify.com/br-pt/account/subscription/"],
    ["Amazon Prime", /amazon ?prime|amazonprime|prime ?video/, "https://www.amazon.com.br/gp/primecentral"],
    ["Disney+", /disney|star\+/, "https://www.disneyplus.com/account"],
    ["Max", /hbo ?max|max\.com/, "https://www.max.com"],
    ["Globoplay", /globoplay/, "https://minhaconta.globo.com"],
    ["YouTube Premium", /youtube/, "https://www.youtube.com/paid_memberships"],
    ["Apple (iCloud, Music, apps)", /apple|icloud/, "https://apps.apple.com/account/subscriptions"],
    ["Google One", /google ?\*? ?one|google storage/, "https://one.google.com/storage/management"],
    ["Deezer", /deezer/, "https://www.deezer.com/account/subscription"],
    ["Paramount+", /paramount/, "https://www.paramountplus.com/account/"],
    ["Crunchyroll", /crunchyroll/, "https://www.crunchyroll.com/account/membership"],
    ["ChatGPT", /openai|chatgpt/, "https://chatgpt.com/#settings/Subscription"],
    ["Claude", /claude\.ai|anthropic/, "https://claude.ai/settings/billing"],
    ["Canva", /canva/, "https://www.canva.com/settings/billing-and-teams"],
    ["Adobe", /adobe/, "https://account.adobe.com/plans"],
    ["Microsoft 365", /microsoft/, "https://account.microsoft.com/services"],
    ["Xbox Game Pass", /xbox|game ?pass/, "https://account.microsoft.com/services"],
    ["PlayStation Plus", /playstation/, "https://www.playstation.com/pt-br/support/subscriptions/cancel-playstation-plus/"],
    ["Tinder", /tinder/, ""],
    ["Smart Fit", /smart ?fit/, ""],
    ["Wellhub (Gympass)", /gympass|wellhub/, ""],
    ["TotalPass", /totalpass/, ""],
    ["Kindle Unlimited", /kindle/, "https://www.amazon.com.br/kindle-dbs/ku/ku-central"],
    ["Audible", /audible/, "https://www.audible.com.br/account/overview"],
    ["Duolingo", /duolingo/, ""]
  ];

  function servico(desc) {
    var n = normalizar(desc);
    for (var i = 0; i < SERVICOS.length; i++) if (SERVICOS[i][1].test(n)) return SERVICOS[i];
    return null;
  }

  function mediana(v) {
    var s = v.slice().sort(function (a, b) { return a - b; });
    var m = Math.floor(s.length / 2);
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  }

  var MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  var DIAS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

  // ---------------- análise ----------------
  // opcoes.ajustes: { chave da loja: id da categoria } — as correções que a própria pessoa fez
  function analisar(arquivos, opcoes) {
    var ajustes = (opcoes && opcoes.ajustes) || {};
    var temCartao = arquivos.some(function (a) { return a.tipo === "cartao"; });
    var todos = [], vistos = {};
    var faturas = [], faturaVista = {};
    arquivos.forEach(function (a) {
      // a fatura é o vencimento + o total: dois cartões que vencem no mesmo dia são duas faturas
      var f = a.fatura, chaveF = null;
      if (f && (f.venc || f.de)) {
        chaveF = (f.venc ? f.venc.toDateString() : f.de.toDateString()) + "|" + (f.total != null ? f.total.toFixed(2) : f.soma.toFixed(2));
        if (!faturaVista[chaveF]) { faturaVista[chaveF] = 1; f.id = chaveF; faturas.push(f); }
      }
      // duas compras iguais no mesmo dia (dois metrôs, por exemplo) contam as duas; o mesmo arquivo subido duas vezes, não
      var nesteArquivo = {};
      a.lancamentos.forEach(function (l) {
        var base = a.tipo + "|" + l.data.toISOString().slice(0, 10) + "|" + l.desc + "|" + l.valor.toFixed(2);
        var k = nesteArquivo[base] = (nesteArquivo[base] || 0) + 1;
        var id = base + "#" + k;
        if (vistos[id]) return;
        vistos[id] = 1;
        todos.push({ data: l.data, desc: l.desc, valor: l.valor, origem: a.tipo, ref: l.ref || null, fid: chaveF });
      });
    });
    faturas.sort(function (a, b) { return (a.venc || a.de) - (b.venc || b.de); });
    if (!todos.length) throw new Error("Não achei nenhum lançamento nos arquivos.");

    // estorno abate a compra: casa com a compra do mesmo lugar feita antes dele (de preferência na mesma fatura);
    // valor igual zera a compra; sem valor igual, abate do mesmo lugar
    var semPalavraEstorno = function (d) { return chave(normalizar(d).replace(/\b(estorno( de)?( compra)?|credito( de)?|devolucao|reembolso|cancelamento)\b/g, " ")); };
    todos.forEach(function (t) {
      if (t.valor >= 0 || t.origem !== "cartao" || especial(t.desc, t.origem)) return;
      var k = semPalavraEstorno(t.desc), resta = -t.valor;
      var cands = todos.filter(function (p) { return p.valor > 0 && p.origem === "cartao" && !p.abatido && p.data <= t.data && semPalavraEstorno(p.desc) === k; })
        .sort(function (a, b) { return (a.fid === t.fid ? 0 : 1) - (b.fid === t.fid ? 0 : 1) || (b.data - a.data); });
      var par = cands.filter(function (p) { return Math.abs(p.valor - resta) < 0.005; })[0];
      if (par) { par.abatido = true; par.valor = 0; return; }
      cands.slice().sort(function (a, b) { return (a.fid === t.fid ? 0 : 1) - (b.fid === t.fid ? 0 : 1) || b.valor - a.valor; }).forEach(function (p) {
        if (resta <= 0) return;
        var tira = Math.min(p.valor, resta); p.valor = Math.round((p.valor - tira) * 100) / 100; resta -= tira;
      });
    });

    // período: os últimos 12 meses até a compra mais recente (em janeiro, as compras de dezembro e as de janeiro contam juntas)
    var entrada = function (t) { return t.origem === "cartao" && /^(transferencia|pix) recebid|recebid[ao] pelo pix/.test(normalizar(t.desc)); };
    var viraGasto = function (t) {
      if (t.valor <= 0 || entrada(t)) return false;
      var e = especial(t.desc, t.origem);
      return e !== "ignorar" && e !== "guardado" && !(e === "fatura" && temCartao);
    };
    var candidatos = todos.filter(viraGasto);
    var maisRecente = (candidatos.length ? candidatos : todos).reduce(function (m, t) { return t.data > m ? t.data : m; }, (candidatos.length ? candidatos : todos)[0].data);
    var corte = new Date(maisRecente.getFullYear(), maisRecente.getMonth() - 11, 1);
    var porAno = {};
    todos.forEach(function (t) { if (t.data >= corte) porAno[t.data.getFullYear()] = (porAno[t.data.getFullYear()] || 0) + 1; });
    var ano = +Object.keys(porAno).sort(function (a, b) { return porAno[b] - porAno[a]; })[0];

    var gastos = [], guardado = 0;
    todos.forEach(function (t) {
      if (t.data < corte || t.valor <= 0) return;
      if (entrada(t)) return; // dinheiro que entrou não é gasto
      var esp = especial(t.desc, t.origem);
      if (esp === "ignorar") return;
      if (esp === "guardado") { guardado += t.valor; return; }
      var cat;
      if (esp === "fatura") {
        if (temCartao) return; // a fatura já está detalhada no arquivo do cartão
        cat = "fatura";
      } else {
        var aj = ajustes[chave(t.desc)];
        cat = aj && CATEGORIAS[aj] ? aj : categoria(t.desc);
      }
      gastos.push({ data: t.data, desc: t.desc, lugar: nomeLugar(t.desc), chave: chave(t.desc), valor: t.valor, categoria: cat, origem: t.origem, ref: t.ref, fid: t.fid, ajustada: !!(aj && CATEGORIAS[aj]),
        parcela: /parcela\s*\d+\/\d+|\s\d{1,2}\/\d{1,2}$/i.test(t.desc) });
    });
    if (!gastos.length) throw new Error("Achei os lançamentos, mas nenhum gasto nos últimos 12 meses.");

    // assinaturas que não estão na lista: mesma cobrança, mesmo valor, 3 meses ou mais
    var grupos = {};
    gastos.forEach(function (g) {
      if (g.parcela) return;
      (grupos[g.chave] = grupos[g.chave] || []).push(g);
    });
    Object.keys(grupos).forEach(function (k) {
      var lista = grupos[k];
      if (lista[0].categoria !== "outros" && lista[0].categoria !== "lazer") return;
      var meses = {}; lista.forEach(function (g) { meses[g.data.getMonth()] = 1; });
      var nMeses = Object.keys(meses).length;
      if (nMeses < 3 || lista.length > nMeses + 1) return;
      var med = mediana(lista.map(function (g) { return g.valor; }));
      if (med > 250) return;
      var parecidos = lista.every(function (g) { return Math.abs(g.valor - med) <= med * 0.12 + 0.5; });
      if (parecidos) lista.forEach(function (g) { g.categoria = "assinaturas"; g.detectada = true; });
    });

    var total = 0, porCat = {}, porMes = [], porDia = [0, 0, 0, 0, 0, 0, 0], lojas = {};
    // as barras dos meses: jan-dez quando tudo é do mesmo ano; senão, os 12 meses da janela em ordem
    var gMin = gastos.reduce(function (m, g) { return g.data < m ? g.data : m; }, gastos[0].data);
    var gMax = gastos.reduce(function (m, g) { return g.data > m ? g.data : m; }, gastos[0].data);
    var base = gMin.getFullYear() === gMax.getFullYear() ? new Date(gMin.getFullYear(), 0, 1) : new Date(gMax.getFullYear(), gMax.getMonth() - 11, 1);
    var posMes = function (d) { return Math.min(11, Math.max(0, (d.getFullYear() - base.getFullYear()) * 12 + d.getMonth() - base.getMonth())); };
    for (var i = 0; i < 12; i++) porMes.push({ total: 0, porCat: {}, mes: (base.getMonth() + i) % 12, ano: base.getFullYear() + Math.floor((base.getMonth() + i) / 12) });
    var maior = null, parcelas = 0, primeiro = null, ultimo = null;
    gastos.forEach(function (g) {
      total += g.valor;
      var c = porCat[g.categoria] = porCat[g.categoria] || { id: g.categoria, total: 0, n: 0, lojas: {} };
      c.total += g.valor; c.n++;
      var lc = c.lojas[g.chave] = c.lojas[g.chave] || { nome: g.lugar, total: 0, n: 0 };
      lc.total += g.valor; lc.n++;
      var m = porMes[posMes(g.data)];
      m.total += g.valor; m.porCat[g.categoria] = (m.porCat[g.categoria] || 0) + g.valor;
      porDia[g.data.getDay()]++;
      if (g.parcela) parcelas++;
      if (g.categoria !== "pix" && g.categoria !== "contas" && g.categoria !== "fatura") {
        var l = lojas[g.chave] = lojas[g.chave] || { nome: g.lugar, n: 0, total: 0 };
        l.n++; l.total += g.valor;
      }
      if (!maior || g.valor > maior.valor) maior = g;
      if (!primeiro || g.data < primeiro) primeiro = g.data;
      if (!ultimo || g.data > ultimo) ultimo = g.data;
    });

    var categorias = Object.keys(porCat).map(function (k) {
      var c = porCat[k], info = CATEGORIAS[k];
      var lj = Object.keys(c.lojas).map(function (x) { return c.lojas[x]; }).sort(function (a, b) { return b.total - a.total; });
      return { id: k, nome: info.nome, emoji: info.emoji, familia: info.familia, cor: info.cor, superfluo: info.superfluo, total: c.total, n: c.n, pct: c.total / total * 100, lojas: lj.slice(0, 4), nLojas: lj.length };
    }).sort(function (a, b) { return b.total - a.total; });

    var mesesComGasto = porMes.map(function (m, i) { return m.total > 0 ? i : -1; }).filter(function (i) { return i >= 0; });
    var nMeses = mesesComGasto.length;
    var dias = Math.max(1, Math.round((ultimo - primeiro) / 864e5) + 1);
    var soCartaoPDF = faturas.length > 0 && arquivos.every(function (a) { return a.fatura || a.tipo !== "cartao"; });
    var porMesF = {};
    faturas.forEach(function (f) {
      var d0 = f.venc || f.de, k = d0.getFullYear() + "-" + d0.getMonth();
      var span = f.de && f.ate ? Math.round((f.ate - f.de) / 864e5) + 1 : 30;
      porMesF[k] = Math.max(porMesF[k] || 0, span);
    });
    var nMesesF = Object.keys(porMesF).length;
    if (soCartaoPDF && faturas.every(function (f) { return f.de && f.ate; })) {
      dias = Object.keys(porMesF).reduce(function (t, k) { return t + porMesF[k]; }, 0);
    } else if (soCartaoPDF) dias = Math.max(dias, nMesesF * 30);
    var mesesEquiv = soCartaoPDF ? nMesesF : Math.max(1, Math.min(12, Math.round(dias / 30.4)));
    var mesMais = porMes.reduce(function (a, m, i) { return m.total > porMes[a].total ? i : a; }, 0);
    var diaMais = porDia.reduce(function (a, n, i) { return n > porDia[a] ? i : a; }, 0);

    // assinaturas, por serviço
    var subs = {};
    gastos.filter(function (g) { return g.categoria === "assinaturas"; }).forEach(function (g) {
      var s = servico(g.desc);
      var nome = s ? s[0] : g.lugar;
      var x = subs[nome] = subs[nome] || { nome: nome, link: s ? s[2] : "", valores: [], meses: {}, total: 0, ultima: g.data, primeira: g.data, detectada: !!g.detectada };
      var km = g.ref || (g.data.getFullYear() + "-" + (g.data.getMonth() + 1));
      var noMes = x.meses[km] = x.meses[km] || { soma: 0, vals: {}, data: g.data };
      var kv = g.valor.toFixed(2);
      if (noMes.vals[kv]) x.duplicada = x.duplicada || { mes: MESES[g.data.getMonth()], valor: g.valor };
      else noMes.soma += g.valor;
      noMes.vals[kv] = (noMes.vals[kv] || 0) + 1;
      x.valores.push(g.valor); x.total += g.valor;
      if (g.data > x.ultima) x.ultima = g.data;
      if (g.data < x.primeira) x.primeira = g.data;
    });
    var assinaturas = Object.keys(subs).map(function (k) {
      var x = subs[k];
      var nM = Object.keys(x.meses).length;
      // mensal: o valor típico de um mês (mediana), sem contar a cobrança repetida igual no mesmo mês
      var mensal = mediana(Object.keys(x.meses).map(function (k) { return x.meses[k].soma; }));
      // ainda ativa se cobrou nos últimos ~45 dias do período lido
      var ativa = (ultimo - x.ultima) / 864e5 <= 45;
      // cobrou uma vez só em 2 meses ou mais lidos: plano anual ou compra avulsa, não vira ×12
      var avulsa = mesesEquiv >= 2 && nM === 1;
      var anual = avulsa ? x.total : mensal * 12;
      return { nome: x.nome, link: x.link, mensal: avulsa ? x.total / 12 : mensal, anual: anual, avulsa: avulsa, meses: nM, total: x.total, primeira: x.primeira, ultima: x.ultima, ativa: ativa, detectada: x.detectada, duplicada: x.duplicada || null };
    }).sort(function (a, b) { return b.total - a.total; });
    var ativas = assinaturas.filter(function (a) { return a.ativa; });
    var mensalAssin = ativas.reduce(function (s, a) { return s + a.mensal; }, 0);
    // a descoberta grátis: a cobrança ativa que mais pesa no ano (a que se repete ganha da que veio uma vez só)
    var descoberta = ativas.filter(function (a) { return !a.avulsa; }).sort(function (a, b) { return b.anual - a.anual; })[0] ||
      ativas.slice().sort(function (a, b) { return b.anual - a.anual; })[0] || null;

    var cat = function (id) { return porCat[id] || { total: 0, n: 0 }; };
    var semanas = Math.max(1, dias / 7);

    // Pix: pra quem mais foi
    var pixPessoas = {};
    gastos.filter(function (g) { return g.categoria === "pix"; }).forEach(function (g) {
      pixPessoas[g.lugar] = (pixPessoas[g.lugar] || 0) + 1;
    });
    var pixFav = Object.keys(pixPessoas).sort(function (a, b) { return pixPessoas[b] - pixPessoas[a]; })[0];

    var topLojas = Object.keys(lojas).map(function (k) { return lojas[k]; })
      .sort(function (a, b) { return b.n - a.n || b.total - a.total; }).slice(0, 5);

    var porFatura = faturas.map(function (f) {
      var refF = f.venc ? f.venc.getFullYear() + "-" + (f.venc.getMonth() + 1) : null;
      var dela = gastos.filter(function (g) { return f.id ? g.fid === f.id : refF && g.ref === refF; });
      var tot = dela.reduce(function (t, g) { return t + g.valor; }, 0);
      // o mês em que a pessoa gastou: o mais comum entre as compras à vista dos 60 dias antes do vencimento
      var contaMes = {}, mesCompras = null;
      dela.forEach(function (g) {
        if (g.parcela || !g.data || !f.venc) return;
        var dias = (f.venc - g.data) / 864e5; if (dias < 0 || dias > 60) return;
        var k = g.data.getMonth(); contaMes[k] = (contaMes[k] || 0) + 1;
      });
      Object.keys(contaMes).forEach(function (k) { if (mesCompras == null || contaMes[k] > contaMes[mesCompras]) mesCompras = +k; });
      if (mesCompras == null && f.venc) mesCompras = (f.venc.getMonth() + 11) % 12;
      return { mes: f.venc ? MESES[f.venc.getMonth()] : null, gastouEm: mesCompras == null ? null : MESES[mesCompras], ano: f.venc ? f.venc.getFullYear() : null, de: f.de, ate: f.ate,
        total: f.total, soma: f.soma, gastos: tot, bate: f.total == null ? null : Math.abs(f.total - f.soma) <= Math.max(1, f.total * 0.01) };
    });

    var ultRef = faturas.length && faturas[faturas.length - 1].venc ? faturas[faturas.length - 1].venc.getFullYear() + "-" + (faturas[faturas.length - 1].venc.getMonth() + 1) : null;
    var parc = { total: 0, n: 0, futuro: 0, abertas: 0, maior: null, lista: [] };
    // a última parcela cai na fatura de (vencimento da fatura lida + parcelas que faltam)
    var baseParc = faturas.length && faturas[faturas.length - 1].venc ? faturas[faturas.length - 1].venc : ultimo;
    gastos.forEach(function (g) {
      if (!g.parcela) return;
      parc.total += g.valor; parc.n++;
      // as parcelas que ainda vêm: só das compras da fatura mais recente (ou do último mês lido)
      var recente = ultRef ? g.ref === ultRef : (ultimo - g.data) / 864e5 <= 31;
      var m = g.desc.match(/(\d{1,2})\s*\/\s*(\d{1,2})\s*$/);
      if (!recente || !m) return;
      var falta = +m[2] - +m[1];
      if (falta > 0 && falta < 48) {
        parc.futuro += falta * g.valor; parc.abertas++;
        if (!parc.maior || falta * g.valor > parc.maior.resta) parc.maior = { nome: g.lugar, resta: falta * g.valor, faltam: falta, valor: g.valor };
        parc.lista.push({ nome: g.lugar, valor: g.valor, atual: +m[1], de: +m[2], faltam: falta, resta: falta * g.valor, acaba: new Date(baseParc.getFullYear(), baseParc.getMonth() + falta, 1) });
      }
    });
    parc.lista.sort(function (a, b) { return b.resta - a.resta; });

    var r = {
      ano: ano, faturas: porFatura, parcelado: parc, total: total, porDia: total / dias, n: gastos.length, gastos: gastos,
      periodo: { de: primeiro, ate: ultimo, meses: mesesEquiv, mesesCalendario: nMeses, dias: dias, completo: mesesEquiv >= 11 && primeiro.getFullYear() === ultimo.getFullYear() },
      categorias: categorias, porMes: porMes.map(function (m) { return { mes: MESES[m.mes], ano: m.ano, total: m.total, porCat: m.porCat }; }),
      mesMaisCaro: { mes: MESES[porMes[mesMais].mes], ano: porMes[mesMais].ano, total: porMes[mesMais].total },
      diaFavorito: DIAS[diaMais],
      maiorGasto: maior ? { lugar: maior.lugar, valor: maior.valor, data: maior.data } : null,
      topLojas: topLojas,
      delivery: { total: cat("delivery").total, n: cat("delivery").n, porSemana: cat("delivery").n / semanas, ticket: cat("delivery").n ? cat("delivery").total / cat("delivery").n : 0 },
      transporte: { total: cat("transporte").total, n: cat("transporte").n, porSemana: cat("transporte").n / semanas },
      apostas: { total: cat("apostas").total, n: cat("apostas").n },
      tarifas: { total: cat("tarifas").total, n: cat("tarifas").n },
      restaurantes: { total: cat("restaurantes").total, n: cat("restaurantes").n },
      compras: { total: cat("compras").total + cat("roupas").total + cat("casa").total, n: cat("compras").n + cat("roupas").n + cat("casa").n },
      pix: { total: cat("pix").total, n: cat("pix").n, favorito: pixFav ? { nome: pixFav, n: pixPessoas[pixFav] } : null },
      assinaturas: { lista: assinaturas, ativas: ativas.length, mensal: mensalAssin, anual: mensalAssin * 12, totalAno: cat("assinaturas").total, descoberta: descoberta },
      guardado: guardado, parcelas: parcelas, semCartao: !temCartao && !!porCat.fatura
    };
    r.perfil = perfil(r);
    r.orcamento = orcamento(r);
    return r;
  }

  function perfil(r) {
    var pct = function (id) { var c = r.categorias.filter(function (x) { return x.id === id; })[0]; return c ? c.pct : 0; };
    var cands = [];
    if (r.assinaturas.ativas >= 6) cands.push([100, "Assinante de tudo", "Streaming, app, academia… se tem plano mensal, você tem.", "#a259ff"]);
    if (pct("apostas") >= 4) cands.push([pct("apostas") * 3, "Torcida da bet", "O seu ano teve mais palpite que muita mesa de bar.", "#d7263d"]);
    if (pct("tarifas") >= 3) cands.push([pct("tarifas") * 3, "Patrocínio oficial do banco", "Juros, IOF e tarifa: o banco agradece a parceria.", "#ef476f"]);
    if (r.guardado > r.total * 0.25) cands.push([60, "Formiguinha", "Gastou, mas guardou um bom pedaço. Raridade.", "#2ec27e"]);
    cands.push([pct("delivery") * 2.2, "Lenda do delivery", "O motoboy já sabe o caminho da sua casa de olho fechado.", "#ff5a36"]);
    cands.push([pct("transporte") * 2.4, "Cliente VIP do app de corrida", "Andar a pé? Só até a porta do carro.", "#3d5afe"]);
    cands.push([pct("restaurantes") * 1.8, "Vida social em dia", "Bar, restaurante, padaria: você tem mesa cativa na cidade.", "#ffb020"]);
    cands.push([(pct("compras") + pct("roupas") + pct("casa")) * 1.6, "Carrinho sempre cheio", "Seu porteiro reconhece o barulho da sua encomenda.", "#ff4fa3"]);
    cands.push([pct("viagem") * 1.6, "Passaporte carimbado", "Seu dinheiro também tirou férias. Várias.", "#00a3a3"]);
    cands.push([pct("pix") * 0.9, "Banco Central dos amigos", "Pix pra cá, Pix pra lá. Metade da sua lista de contatos te deve um obrigado.", "#06d6a0"]);
    cands.push([pct("mercado") * 1.1, "Despensa sempre cheia", "Mercado é com você: casa abastecida o ano inteiro.", "#2ec27e"]);
    cands.sort(function (a, b) { return b[0] - a[0]; });
    var c = cands[0][0] >= 18 ? cands[0] : [0, "No equilíbrio", "Nenhum gasto dominou o seu ano. Isso é mais raro do que parece.", "#7c5cff"];
    return { titulo: c[1], frase: c[2], cor: c[3] };
  }

  // orçamento de 2027: média mensal real; corta 15% do que é supérfluo
  function orcamento(r) {
    var meses = Math.max(1, r.periodo.meses);
    var linhas = r.categorias.map(function (c) {
      var media = c.total / meses;
      var meta = c.superfluo ? media * 0.85 : media;
      if (c.id === "apostas") meta = 0;
      return { id: c.id, nome: c.nome, emoji: c.emoji, media: media, meta: meta, corte: media - meta };
    });
    var economiaMes = linhas.reduce(function (s, l) { return s + l.corte; }, 0);
    return { linhas: linhas, economiaMes: economiaMes, economiaAno: economiaMes * 12 };
  }

  // ---------------- exemplo ----------------
  // Um ano inventado (pessoa fictícia), pra quem quer ver antes de soltar o próprio extrato.
  function exemplo() {
    var semente = 7;
    var rnd = function () { semente = (semente * 16807) % 2147483647; return (semente - 1) / 2147483646; };
    var entre = function (a, b) { return Math.round((a + rnd() * (b - a)) * 100) / 100; };
    var cartao = [], conta = [];
    var data = function (m, d) { return new Date(2026, m, Math.min(d, 28)); };
    for (var m = 0; m < 12; m++) {
      cartao.push({ data: data(m, 5), desc: "Netflix.Com", valor: 44.9 });
      cartao.push({ data: data(m, 8), desc: "Spotify", valor: 23.9 });
      cartao.push({ data: data(m, 12), desc: "Amazonprimebr", valor: 19.9 });
      cartao.push({ data: data(m, 15), desc: "Apple.Com/Bill", valor: 14.9 });
      cartao.push({ data: data(m, 3), desc: "Smart Fit", valor: 129.9 });
      if (m >= 2) cartao.push({ data: data(m, 20), desc: "Disney Plus", valor: 43.9 });
      if (m >= 4) cartao.push({ data: data(m, 22), desc: "Globoplay", valor: 26.9 });
      cartao.push({ data: data(m, 25), desc: "Clube Do Vinho Mensal", valor: 99.9 });
      var nDel = 9 + Math.floor(rnd() * 10) + (m === 11 ? 6 : 0);
      for (var i = 0; i < nDel; i++) cartao.push({ data: data(m, 1 + Math.floor(rnd() * 28)), desc: ["Ifd*Burger Do Ze", "Ifd*Sushi Kyoto", "Ifd*Pizzaria Bella", "Ifd*Mc Donalds", "Ze Delivery"][Math.floor(rnd() * 5)], valor: entre(32, 98) });
      var nUber = 6 + Math.floor(rnd() * 9);
      for (i = 0; i < nUber; i++) cartao.push({ data: data(m, 1 + Math.floor(rnd() * 28)), desc: rnd() < 0.7 ? "Uber *Trip" : "99app *99app", valor: entre(14, 46) });
      for (i = 0; i < 4; i++) cartao.push({ data: data(m, 2 + i * 7), desc: ["Supermercado Dia", "Carrefour", "Assai Atacadista", "Hortifruti"][i], valor: entre(90, 420) });
      for (i = 0; i < 3; i++) cartao.push({ data: data(m, 5 + i * 8), desc: ["Bar Do Alemao", "Padaria Real", "Coco Bambu", "Starbucks"][Math.floor(rnd() * 4)], valor: entre(25, 210) });
      if (rnd() < 0.7) cartao.push({ data: data(m, 18), desc: ["Mercadolivre*Loja", "Shopee *Shopee", "Amazon Marketplace", "Shein"][Math.floor(rnd() * 4)], valor: entre(40, 380) });
      cartao.push({ data: data(m, 10), desc: "Drogasil", valor: entre(18, 120) });
      cartao.push({ data: data(m, 14), desc: "Posto Shell", valor: entre(120, 260) });
      if (m % 3 === 1) cartao.push({ data: data(m, 9), desc: "Iof Compra Internacional", valor: entre(4, 19) });
      conta.push({ data: data(m, 10), desc: "Pagamento de boleto efetuado - Enel Distribuicao", valor: entre(160, 290) });
      conta.push({ data: data(m, 5), desc: "Transferência enviada pelo Pix - Imobiliaria Lar Feliz - 12.345.678/0001-90", valor: 1650 });
      conta.push({ data: data(m, 1 + Math.floor(rnd() * 28)), desc: "Transferência enviada pelo Pix - Marina Costa - •••.123.456-••", valor: entre(20, 150) });
      if (rnd() < 0.5) conta.push({ data: data(m, 16), desc: "Transferência enviada pelo Pix - BETANO", valor: entre(20, 80) });
      conta.push({ data: data(m, 6), desc: "Aplicação RDB", valor: entre(100, 400) });
      conta.push({ data: data(m, 7), desc: "Pagamento de fatura", valor: 2500 });
    }
    cartao.push({ data: data(6, 12), desc: "Latam Airlines - Parcela 1/3", valor: 612.4 });
    cartao.push({ data: data(7, 12), desc: "Latam Airlines - Parcela 2/3", valor: 612.4 });
    cartao.push({ data: data(8, 12), desc: "Latam Airlines - Parcela 3/3", valor: 612.4 });
    cartao.push({ data: data(10, 28), desc: "Magalu - Parcela 1/10", valor: 389.9 });
    return [{ tipo: "cartao", lancamentos: cartao }, { tipo: "conta", lancamentos: conta }];
  }

  var Nucleo = { normalizar: normalizar, lerCSV: lerCSV, lerValor: lerValor, lerData: lerData, lerArquivo: lerArquivo, lerFaturaPDF: lerFaturaPDF, variasFaturas: variasFaturas,
    categoria: categoria, nomeLugar: nomeLugar, analisar: analisar, exemplo: exemplo, CATEGORIAS: CATEGORIAS, MESES: MESES };
  if (typeof module !== "undefined" && module.exports) module.exports = Nucleo;
  else raiz.Nucleo = Nucleo;
})(this);
