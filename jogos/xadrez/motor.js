/* Motor de xadrez: regras completas + busca do computador.
   Funciona na página (regras) e como Web Worker (busca em segundo plano). */
(function (raiz) {
  'use strict';
  const INICIAL = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const CAVALO = [33, 31, 18, 14, -33, -31, -18, -14];
  const BISPO = [17, 15, -17, -15];
  const TORRE = [16, -16, 1, -1];
  const REI = [17, 15, -17, -15, 16, -16, 1, -1];
  // máscara de direitos de roque por casa (0x88)
  const ROQUE_MASC = new Array(128).fill(15);
  ROQUE_MASC[4] = 15 & ~3; ROQUE_MASC[7] = 15 & ~1; ROQUE_MASC[0] = 15 & ~2;
  ROQUE_MASC[116] = 15 & ~12; ROQUE_MASC[119] = 15 & ~4; ROQUE_MASC[112] = 15 & ~8;

  const nomeCasa = s => 'abcdefgh'[s & 7] + ((s >> 4) + 1);
  const casa = n => (parseInt(n[1], 10) - 1) * 16 + 'abcdefgh'.indexOf(n[0]);
  const cor = p => (p === p.toUpperCase() ? 'w' : 'b');

  class Xadrez {
    constructor(fen) { this.carregar(fen || INICIAL); }

    carregar(fen) {
      const [pos, vez, roq, ep, meio, num] = fen.split(' ');
      this.t = new Array(128).fill(null);
      this.reis = { w: -1, b: -1 };
      let r = 7, f = 0;
      for (const ch of pos) {
        if (ch === '/') { r--; f = 0; continue; }
        if (/\d/.test(ch)) { f += +ch; continue; }
        const s = r * 16 + f;
        this.t[s] = ch;
        if (ch === 'K') this.reis.w = s;
        if (ch === 'k') this.reis.b = s;
        f++;
      }
      this.vez = vez || 'w';
      this.roque = 0;
      if (roq && roq !== '-') {
        if (roq.includes('K')) this.roque |= 1; if (roq.includes('Q')) this.roque |= 2;
        if (roq.includes('k')) this.roque |= 4; if (roq.includes('q')) this.roque |= 8;
      }
      this.ep = ep && ep !== '-' ? casa(ep) : -1;
      this.meio = +meio || 0;
      this.num = +num || 1;
      this.pilha = [];
    }

    fen() {
      let s = '';
      for (let r = 7; r >= 0; r--) {
        let v = 0;
        for (let f = 0; f < 8; f++) {
          const p = this.t[r * 16 + f];
          if (!p) { v++; continue; }
          if (v) { s += v; v = 0; }
          s += p;
        }
        if (v) s += v;
        if (r) s += '/';
      }
      let rq = (this.roque & 1 ? 'K' : '') + (this.roque & 2 ? 'Q' : '') + (this.roque & 4 ? 'k' : '') + (this.roque & 8 ? 'q' : '');
      return `${s} ${this.vez} ${rq || '-'} ${this.ep >= 0 ? nomeCasa(this.ep) : '-'} ${this.meio} ${this.num}`;
    }

    // chave para repetição (sem relógios)
    chave() { return this.fen().split(' ').slice(0, 4).join(' '); }

    atacada(s, por) {
      const t = this.t;
      if (por === 'w') {
        if (!((s - 15) & 0x88) && t[s - 15] === 'P') return true;
        if (!((s - 17) & 0x88) && t[s - 17] === 'P') return true;
      } else {
        if (!((s + 15) & 0x88) && t[s + 15] === 'p') return true;
        if (!((s + 17) & 0x88) && t[s + 17] === 'p') return true;
      }
      const N = por === 'w' ? 'N' : 'n', K = por === 'w' ? 'K' : 'k';
      const B = por === 'w' ? 'B' : 'b', R = por === 'w' ? 'R' : 'r', Q = por === 'w' ? 'Q' : 'q';
      for (const d of CAVALO) { const a = s + d; if (!(a & 0x88) && t[a] === N) return true; }
      for (const d of REI) { const a = s + d; if (!(a & 0x88) && t[a] === K) return true; }
      for (const d of BISPO) {
        let a = s + d;
        while (!(a & 0x88)) { const p = t[a]; if (p) { if (p === B || p === Q) return true; break; } a += d; }
      }
      for (const d of TORRE) {
        let a = s + d;
        while (!(a & 0x88)) { const p = t[a]; if (p) { if (p === R || p === Q) return true; break; } a += d; }
      }
      return false;
    }

    emXeque(c) { c = c || this.vez; return this.atacada(this.reis[c], c === 'w' ? 'b' : 'w'); }

    // lances pseudo-legais
    gerar(soCapturas) {
      const L = [], t = this.t, eu = this.vez, ele = eu === 'w' ? 'b' : 'w';
      const add = (de, para, flag, promo) => L.push({ de, para, peca: t[de], cap: flag === 'e' ? (eu === 'w' ? 'p' : 'P') : t[para], flag, promo });
      for (let s = 0; s < 128; s++) {
        if (s & 0x88) { s += 7; continue; }
        const p = t[s];
        if (!p || cor(p) !== eu) continue;
        const tipo = p.toLowerCase();
        if (tipo === 'p') {
          const fr = eu === 'w' ? 16 : -16, ini = eu === 'w' ? 1 : 6, ult = eu === 'w' ? 7 : 0;
          const um = s + fr;
          const promover = (de, para, flag) => {
            if ((para >> 4) === ult) for (const pr of ['q', 'r', 'b', 'n']) add(de, para, flag === 'c' ? 'pc' : 'p', pr);
            else add(de, para, flag);
          };
          if (!soCapturas && !(um & 0x88) && !t[um]) {
            promover(s, um, 'n');
            const dois = um + fr;
            if ((s >> 4) === ini && !t[dois]) add(s, dois, 'b');
          } else if (soCapturas && !(um & 0x88) && !t[um] && (um >> 4) === ult) {
            add(s, um, 'p', 'q');
          }
          for (const d of [fr - 1, fr + 1]) {
            const a = s + d;
            if (a & 0x88) continue;
            if (t[a] && cor(t[a]) === ele) promover(s, a, 'c');
            else if (a === this.ep) add(s, a, 'e');
          }
          continue;
        }
        const dirs = tipo === 'n' ? CAVALO : tipo === 'b' ? BISPO : tipo === 'r' ? TORRE : REI;
        const desliza = tipo === 'b' || tipo === 'r' || tipo === 'q';
        for (const d of dirs) {
          let a = s + d;
          while (!(a & 0x88)) {
            const q = t[a];
            if (q) { if (cor(q) === ele) add(s, a, 'c'); break; }
            if (!soCapturas) add(s, a, 'n');
            if (!desliza) break;
            a += d;
          }
        }
        if (tipo === 'k' && !soCapturas) {
          const b = eu === 'w' ? 0 : 112, bitK = eu === 'w' ? 1 : 4, bitQ = eu === 'w' ? 2 : 8;
          if (s === b + 4 && !this.atacada(s, ele)) {
            if ((this.roque & bitK) && !t[b + 5] && !t[b + 6] && !this.atacada(b + 5, ele) && !this.atacada(b + 6, ele)) add(s, b + 6, 'k');
            if ((this.roque & bitQ) && !t[b + 3] && !t[b + 2] && !t[b + 1] && !this.atacada(b + 3, ele) && !this.atacada(b + 2, ele)) add(s, b + 2, 'q');
          }
        }
      }
      return L;
    }

    fazer(m) {
      const t = this.t, eu = this.vez;
      this.pilha.push({ m, roque: this.roque, ep: this.ep, meio: this.meio, reis: { ...this.reis } });
      t[m.para] = m.promo ? (eu === 'w' ? m.promo.toUpperCase() : m.promo) : m.peca;
      t[m.de] = null;
      if (m.flag === 'e') t[m.para + (eu === 'w' ? -16 : 16)] = null;
      if (m.flag === 'k') { t[m.para - 1] = t[m.para + 1]; t[m.para + 1] = null; }
      if (m.flag === 'q') { t[m.para + 1] = t[m.para - 2]; t[m.para - 2] = null; }
      if (m.peca.toLowerCase() === 'k') this.reis[eu] = m.para;
      this.roque &= ROQUE_MASC[m.de] & ROQUE_MASC[m.para];
      this.ep = m.flag === 'b' ? (m.de + m.para) / 2 : -1;
      this.meio = (m.peca.toLowerCase() === 'p' || m.cap) ? 0 : this.meio + 1;
      if (eu === 'b') this.num++;
      this.vez = eu === 'w' ? 'b' : 'w';
    }

    desfazer() {
      const u = this.pilha.pop();
      if (!u) return null;
      const m = u.m, t = this.t;
      this.vez = this.vez === 'w' ? 'b' : 'w';
      const eu = this.vez;
      if (eu === 'b') this.num--;
      t[m.de] = m.peca;
      t[m.para] = m.flag === 'e' ? null : (m.cap || null);
      if (m.flag === 'e') t[m.para + (eu === 'w' ? -16 : 16)] = m.cap;
      if (m.flag === 'k') { t[m.para + 1] = t[m.para - 1]; t[m.para - 1] = null; }
      if (m.flag === 'q') { t[m.para - 2] = t[m.para + 1]; t[m.para + 1] = null; }
      this.roque = u.roque; this.ep = u.ep; this.meio = u.meio; this.reis = u.reis;
      return m;
    }

    legais(soCapturas) {
      const eu = this.vez, ok = [];
      for (const m of this.gerar(soCapturas)) {
        this.fazer(m);
        if (!this.atacada(this.reis[eu], this.vez)) ok.push(m);
        this.desfazer();
      }
      return ok;
    }

    materialInsuficiente() {
      const pecas = [];
      for (let s = 0; s < 128; s++) { if (s & 0x88) { s += 7; continue; } const p = this.t[s]; if (p && p.toLowerCase() !== 'k') pecas.push({ p: p.toLowerCase(), s }); }
      if (!pecas.length) return true;
      if (pecas.length === 1 && (pecas[0].p === 'n' || pecas[0].p === 'b')) return true;
      if (pecas.every(x => x.p === 'b')) { const c = pecas.map(x => ((x.s >> 4) + (x.s & 7)) % 2); return c.every(v => v === c[0]); }
      return false;
    }
  }

  // ---------------- Avaliação ----------------
  const VAL = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
  const PST = {
    p: [0,0,0,0,0,0,0,0,50,50,50,50,50,50,50,50,10,10,20,30,30,20,10,10,5,5,10,25,25,10,5,5,0,0,0,20,20,0,0,0,5,-5,-10,0,0,-10,-5,5,5,10,10,-20,-20,10,10,5,0,0,0,0,0,0,0,0],
    n: [-50,-40,-30,-30,-30,-30,-40,-50,-40,-20,0,0,0,0,-20,-40,-30,0,10,15,15,10,0,-30,-30,5,15,20,20,15,5,-30,-30,0,15,20,20,15,0,-30,-30,5,10,15,15,10,5,-30,-40,-20,0,5,5,0,-20,-40,-50,-40,-30,-30,-30,-30,-40,-50],
    b: [-20,-10,-10,-10,-10,-10,-10,-20,-10,0,0,0,0,0,0,-10,-10,0,5,10,10,5,0,-10,-10,5,5,10,10,5,5,-10,-10,0,10,10,10,10,0,-10,-10,10,10,10,10,10,10,-10,-10,5,0,0,0,0,5,-10,-20,-10,-10,-10,-10,-10,-10,-20],
    r: [0,0,0,0,0,0,0,0,5,10,10,10,10,10,10,5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,0,0,0,5,5,0,0,0],
    q: [-20,-10,-10,-5,-5,-10,-10,-20,-10,0,0,0,0,0,0,-10,-10,0,5,5,5,5,0,-10,-5,0,5,5,5,5,0,-5,0,0,5,5,5,5,0,-5,-10,5,5,5,5,5,0,-10,-10,0,5,0,0,0,0,-10,-20,-10,-10,-5,-5,-10,-10,-20],
    k: [-30,-40,-40,-50,-50,-40,-40,-30,-30,-40,-40,-50,-50,-40,-40,-30,-30,-40,-40,-50,-50,-40,-40,-30,-30,-40,-40,-50,-50,-40,-40,-30,-20,-30,-30,-40,-40,-30,-30,-20,-10,-20,-20,-20,-20,-20,-20,-10,20,20,0,0,0,0,20,20,20,30,10,0,0,10,30,20],
    kf: [-50,-40,-30,-20,-20,-30,-40,-50,-30,-20,-10,0,0,-10,-20,-30,-30,-10,20,30,30,20,-10,-30,-30,-10,30,40,40,30,-10,-30,-30,-10,30,40,40,30,-10,-30,-30,-10,20,30,30,20,-10,-30,-30,-30,0,0,0,0,-30,-30,-50,-30,-30,-30,-30,-30,-30,-50]
  };

  function avaliar(g) {
    let pesado = 0;
    for (let s = 0; s < 128; s++) { if (s & 0x88) { s += 7; continue; } const p = g.t[s]; if (p && 'nbrqNBRQ'.includes(p)) pesado += VAL[p.toLowerCase()]; }
    const final = pesado <= 1700;
    let v = 0;
    for (let s = 0; s < 128; s++) {
      if (s & 0x88) { s += 7; continue; }
      const p = g.t[s];
      if (!p) continue;
      const tipo = p.toLowerCase(), r = s >> 4, f = s & 7;
      const idx = p === tipo ? r * 8 + f : (7 - r) * 8 + f;
      const tab = tipo === 'k' && final ? PST.kf : PST[tipo];
      const x = VAL[tipo] + tab[idx];
      v += p === tipo ? -x : x;
    }
    return g.vez === 'w' ? v : -v;
  }

  // ---------------- Busca ----------------
  const MATE = 100000;
  const ordenar = ms => ms.sort((a, b) => peso(b) - peso(a));
  const peso = m => (m.cap ? 10 * VAL[m.cap.toLowerCase()] + 1000 - VAL[m.peca.toLowerCase()] / 10 : 0) + (m.promo ? 800 : 0);

  function buscar(fen, cfg) {
    const g = new Xadrez(fen);
    const prazo = Date.now() + (cfg.tempo || 2000);
    let nos = 0;
    const PARAR = {};

    function quiet(alfa, beta, prof) {
      if ((++nos & 2047) === 0 && Date.now() > prazo) throw PARAR;
      const fixo = avaliar(g);
      if (fixo >= beta) return beta;
      if (fixo > alfa) alfa = fixo;
      if (prof <= 0) return alfa;
      const eu = g.vez;
      for (const m of ordenar(g.gerar(true))) {
        g.fazer(m);
        if (g.atacada(g.reis[eu], g.vez)) { g.desfazer(); continue; }
        const v = -quiet(-beta, -alfa, prof - 1);
        g.desfazer();
        if (v >= beta) return beta;
        if (v > alfa) alfa = v;
      }
      return alfa;
    }

    function nega(prof, alfa, beta, ply) {
      if ((++nos & 2047) === 0 && Date.now() > prazo) throw PARAR;
      if (prof <= 0) return cfg.quiet ? quiet(alfa, beta, 6) : avaliar(g);
      const ms = ordenar(g.legais());
      if (!ms.length) return g.emXeque() ? -MATE + ply : 0;
      if (g.meio >= 100) return 0;
      for (const m of ms) {
        g.fazer(m);
        const v = -nega(prof - 1, -beta, -alfa, ply + 1);
        g.desfazer();
        if (v >= beta) return beta;
        if (v > alfa) alfa = v;
      }
      return alfa;
    }

    let raiz = ordenar(g.legais());
    if (!raiz.length) return null;
    if (cfg.aleatorio) {
      const caps = raiz.filter(m => m.cap);
      const lista = caps.length && Math.random() < 0.4 ? caps : raiz;
      return lista[Math.floor(Math.random() * lista.length)];
    }
    let melhores = raiz.map(m => ({ m, v: 0 }));
    for (let prof = 1; prof <= cfg.prof; prof++) {
      try {
        const res = [];
        let alfa = -MATE - 1;
        for (const x of melhores) {
          g.fazer(x.m);
          const v = -nega(prof - 1, -MATE - 1, -alfa + (cfg.ruido || 0) + 1, 1);
          g.desfazer();
          res.push({ m: x.m, v });
          if (v > alfa) alfa = v;
        }
        res.sort((a, b) => b.v - a.v);
        melhores = res;
        if (melhores[0].v > MATE - 100) break;
      } catch (e) {
        if (e !== PARAR) throw e;
        break;
      }
    }
    if (cfg.ruido) {
      const top = melhores.filter(x => x.v >= melhores[0].v - cfg.ruido);
      return top[Math.floor(Math.random() * top.length)].m;
    }
    return melhores[0].m;
  }

  const NIVEIS = {
    1: { aleatorio: true },
    2: { prof: 1, quiet: false, ruido: 90, tempo: 800 },
    3: { prof: 2, quiet: true, ruido: 25, tempo: 1500 },
    4: { prof: 3, quiet: true, ruido: 0, tempo: 2500 },
    5: { prof: 5, quiet: true, ruido: 0, tempo: 3500 },
    dica: { prof: 3, quiet: true, ruido: 0, tempo: 2000 }
  };

  const api = { Xadrez, buscar, NIVEIS, INICIAL, nomeCasa, casa };
  raiz.Motor = api;

  // Rodando como Web Worker: recebe a posição e devolve o lance escolhido
  if (typeof document === 'undefined' && typeof self !== 'undefined' && typeof postMessage === 'function') {
    self.onmessage = e => {
      const { id, fen, nivel } = e.data;
      const m = buscar(fen, NIVEIS[nivel] || NIVEIS[3]);
      postMessage({ id, lance: m && { de: m.de, para: m.para, promo: m.promo || null } });
    };
  }
  if (typeof module !== 'undefined') module.exports = api;
})(typeof self !== 'undefined' ? self : this);
