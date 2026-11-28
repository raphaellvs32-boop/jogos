/* Bilhar 8 bolas: física 2D da mesa (plano x,z), regras e jogadas do computador.
   Unidades em metros e segundos. Funciona no navegador e no Node (testes). */
(function (raiz) {
  'use strict';
  const L = 2.54, LG = 1.27, R = 0.028575;
  const ATRITO = 0.6;            // desaceleração ao rolar (m/s²)
  const AMORT = 0.15;            // amortecimento proporcional (1/s)
  const REST_BOLA = 0.95, REST_TABELA = 0.78;
  const VMAX = 7;
  const CACAPAS = [
    { x: -L / 2 - 0.02, z: -LG / 2 - 0.02, r: 0.064 }, { x: 0, z: -LG / 2 - 0.045, r: 0.055 }, { x: L / 2 + 0.02, z: -LG / 2 - 0.02, r: 0.064 },
    { x: -L / 2 - 0.02, z: LG / 2 + 0.02, r: 0.064 }, { x: 0, z: LG / 2 + 0.045, r: 0.055 }, { x: L / 2 + 0.02, z: LG / 2 + 0.02, r: 0.064 }
  ];
  const BOCA_CANTO = 0.115, BOCA_MEIO = 0.062;
  // tabelas: segmentos retos (sem as bocas das caçapas) e normais para dentro
  const TABELAS = [];
  for (const s of [-1, 1]) {
    TABELAS.push({ a: [-L / 2 + BOCA_CANTO, s * LG / 2], b: [-BOCA_MEIO, s * LG / 2], n: [0, -s] });
    TABELAS.push({ a: [BOCA_MEIO, s * LG / 2], b: [L / 2 - BOCA_CANTO, s * LG / 2], n: [0, -s] });
    TABELAS.push({ a: [s * L / 2, -LG / 2 + BOCA_CANTO], b: [s * L / 2, LG / 2 - BOCA_CANTO], n: [-s, 0] });
  }
  const QUINAS = [];
  for (const t of TABELAS) QUINAS.push(t.a, t.b);

  const grupoDe = n => (n === 0 ? 'branca' : n === 8 ? 'oito' : n < 8 ? 'lisas' : 'listradas');

  function novaMesa() {
    const bolas = [{ n: 0, x: -L / 4, z: 0, vx: 0, vz: 0, dentro: true }];
    // triângulo no ponto do pé, com a 8 no meio
    const ordem = [1, 9, 2, 10, 8, 3, 11, 4, 12, 5, 13, 14, 6, 15, 7];
    const ox = L / 4, dx = R * 2 * Math.cos(Math.PI / 6) + 0.0004;
    let i = 0;
    for (let fila = 0; fila < 5; fila++) for (let k = 0; k <= fila; k++) {
      bolas.push({ n: ordem[i++], x: ox + fila * dx, z: (k - fila / 2) * (2 * R + 0.0004), vx: 0, vz: 0, dentro: true });
    }
    return bolas;
  }

  // avança a simulação; devolve eventos da etapa (colisões, encaçapadas)
  function passo(bolas, dt, ev) {
    for (const b of bolas) {
      if (!b.dentro) continue;
      const v = Math.hypot(b.vx, b.vz);
      if (v > 0) {
        const nv = Math.max(0, v - ATRITO * dt) * (1 - AMORT * dt);
        if (nv < 0.004) { b.vx = b.vz = 0; } else { b.vx *= nv / v; b.vz *= nv / v; }
      }
      b.x += b.vx * dt; b.z += b.vz * dt;
    }
    // bola com bola
    for (let i = 0; i < bolas.length; i++) {
      const a = bolas[i]; if (!a.dentro) continue;
      for (let j = i + 1; j < bolas.length; j++) {
        const b = bolas[j]; if (!b.dentro) continue;
        const dx = b.x - a.x, dz = b.z - a.z, d2 = dx * dx + dz * dz;
        if (d2 >= 4 * R * R || d2 === 0) continue;
        const d = Math.sqrt(d2), nx = dx / d, nz = dz / d;
        const sobra = 2 * R - d;
        a.x -= nx * sobra / 2; a.z -= nz * sobra / 2; b.x += nx * sobra / 2; b.z += nz * sobra / 2;
        const rel = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
        if (rel <= 0) continue;
        const imp = rel * (1 + REST_BOLA) / 2;
        a.vx -= imp * nx; a.vz -= imp * nz; b.vx += imp * nx; b.vz += imp * nz;
        ev.push({ tipo: 'bola', a: a.n, b: b.n, forca: rel });
      }
    }
    // tabelas e quinas das caçapas
    for (const b of bolas) {
      if (!b.dentro) continue;
      for (const t of TABELAS) {
        const horiz = t.n[0] === 0;
        const ao = horiz ? b.x : b.z, min = Math.min(horiz ? t.a[0] : t.a[1], horiz ? t.b[0] : t.b[1]), max = Math.max(horiz ? t.a[0] : t.a[1], horiz ? t.b[0] : t.b[1]);
        if (ao < min || ao > max) continue;
        const pos = horiz ? b.z : b.x, linha = horiz ? t.a[1] : t.a[0], dir = horiz ? t.n[1] : t.n[0];
        const dist = (pos - linha) * dir; // positivo = dentro da mesa
        if (dist < R && dist > -R * 2) {
          if (horiz) b.z = linha + dir * R; else b.x = linha + dir * R;
          const vn = horiz ? b.vz * dir : b.vx * dir;
          if (vn < 0) {
            if (horiz) b.vz = -b.vz * REST_TABELA; else b.vx = -b.vx * REST_TABELA;
            if (horiz) b.vx *= 0.96; else b.vz *= 0.96;
            ev.push({ tipo: 'tabela', a: b.n, forca: -vn });
          }
        }
      }
      for (const q of QUINAS) {
        const dx = b.x - q[0], dz = b.z - q[1], d = Math.hypot(dx, dz);
        if (d >= R || d === 0) continue;
        const nx = dx / d, nz = dz / d;
        b.x = q[0] + nx * R; b.z = q[1] + nz * R;
        const vn = b.vx * nx + b.vz * nz;
        if (vn < 0) { b.vx -= (1 + REST_TABELA) * vn * nx; b.vz -= (1 + REST_TABELA) * vn * nz; ev.push({ tipo: 'tabela', a: b.n, forca: -vn }); }
      }
      // caçapas
      for (let k = 0; k < CACAPAS.length; k++) {
        const c = CACAPAS[k];
        if (Math.hypot(b.x - c.x, b.z - c.z) < c.r) { b.dentro = false; b.cacapa = k; b.vx = b.vz = 0; ev.push({ tipo: 'cacapa', a: b.n, cacapa: k }); break; }
      }
      // segurança: bola que escapou pela boca cai na caçapa mais próxima
      if (b.dentro && (Math.abs(b.x) > L / 2 + 0.05 || Math.abs(b.z) > LG / 2 + 0.05)) {
        let melhor = 0, md = 1e9; CACAPAS.forEach((c, k) => { const d = Math.hypot(b.x - c.x, b.z - c.z); if (d < md) { md = d; melhor = k; } });
        b.dentro = false; b.cacapa = melhor; b.vx = b.vz = 0; ev.push({ tipo: 'cacapa', a: b.n, cacapa: melhor });
      }
    }
  }

  const parado = bolas => bolas.every(b => !b.dentro || (b.vx === 0 && b.vz === 0));

  // simula uma tacada inteira (usado nos testes e na pré-visualização do computador)
  function simular(bolas, ang, vel, efeito, aoEvento) {
    const bs = bolas.map(b => ({ ...b }));
    const branca = bs.find(b => b.n === 0);
    branca.vx = Math.cos(ang) * vel; branca.vz = Math.sin(ang) * vel;
    let primeiro = null, t = 0;
    while (!parado(bs) && t < 40) {
      const ev = []; passo(bs, 1 / 480, ev); t += 1 / 480;
      for (const e of ev) {
        if (e.tipo === 'bola' && primeiro === null && (e.a === 0 || e.b === 0)) {
          primeiro = e.a === 0 ? e.b : e.a;
          if (efeito) { branca.vx += Math.cos(ang) * efeito * vel * 0.35; branca.vz += Math.sin(ang) * efeito * vel * 0.35; }
        }
        aoEvento && aoEvento(e);
      }
    }
    return { bolas: bs, primeiro };
  }

  // ---------- Regras ----------
  // estado: { vez: 0|1, grupos: [null|'lisas'|'listradas', ...], abertura: bool }
  function avaliar(estado, res) {
    const eu = estado.vez, outro = 1 - eu;
    const meuGrupo = estado.grupos[eu];
    const restantes = g => res.bolasDepois.filter(b => b.dentro && grupoDe(b.n) === g).length;
    const limpoAntes = meuGrupo && res.bolasAntes.filter(b => b.dentro && grupoDe(b.n) === meuGrupo).length === 0;
    const caiuOito = res.encacapadas.includes(8), caiuBranca = res.encacapadas.includes(0);
    const objetos = res.encacapadas.filter(n => n !== 0 && n !== 8);
    let falta = null;
    if (caiuBranca) falta = 'A bola branca caiu na caçapa.';
    else if (res.primeiro === null) falta = 'A branca não tocou em nenhuma bola.';
    else if (meuGrupo && !limpoAntes && grupoDe(res.primeiro) !== meuGrupo) falta = `A primeira bola tocada não era ${meuGrupo === 'lisas' ? 'lisa' : 'listrada'}.`;
    else if (meuGrupo && limpoAntes && res.primeiro !== 8) falta = 'Era preciso acertar primeiro a bola 8.';
    else if (!meuGrupo && res.primeiro === 8 && !estado.abertura) falta = 'A bola 8 não pode ser tocada primeiro com a mesa aberta.';
    const r = { falta, fim: null, troca: true, grupos: estado.grupos.slice(), bolaNaMao: !!falta, msg: '' };
    if (caiuOito) {
      if (estado.abertura && !caiuBranca) { r.recolocarOito = true; r.msg = 'A 8 caiu na saída: ela volta para a mesa.'; }
      else if (limpoAntes && !falta) { r.fim = { vencedor: eu, motivo: 'encaçapou a bola 8' }; return r; }
      else { r.fim = { vencedor: outro, motivo: limpoAntes ? 'cometeu falta ao encaçapar a 8' : 'encaçapou a 8 antes da hora' }; return r; }
    }
    if (!meuGrupo && !falta && objetos.length && !estado.abertura) {
      const g = grupoDe(objetos[0]);
      r.grupos[eu] = g; r.grupos[outro] = g === 'lisas' ? 'listradas' : 'lisas';
      r.msg = `Você ficou com as ${g}.`;
    }
    const grupoAgora = r.grupos[eu];
    const acertouMinha = grupoAgora ? objetos.some(n => grupoDe(n) === grupoAgora) : (estado.abertura && objetos.length > 0);
    if (!falta && acertouMinha) r.troca = false;
    return r;
  }

  // ---------- Computador ----------
  function caminhoLivre(bolas, x0, z0, x1, z1, ignorar, folga) {
    const dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz) || 1e-9;
    for (const b of bolas) {
      if (!b.dentro || ignorar.includes(b.n)) continue;
      const t = Math.max(0, Math.min(1, ((b.x - x0) * dx + (b.z - z0) * dz) / (len * len)));
      if (Math.hypot(b.x - (x0 + dx * t), b.z - (z0 + dz * t)) < folga) return false;
    }
    return true;
  }
  function alvosLegais(bolas, grupo) {
    const vivas = bolas.filter(b => b.dentro && b.n !== 0);
    if (!grupo) return vivas.filter(b => b.n !== 8);
    const minhas = vivas.filter(b => grupoDe(b.n) === grupo);
    return minhas.length ? minhas : vivas.filter(b => b.n === 8);
  }
  function melhorTacada(bolas, grupo, cuePos) {
    const branca = cuePos || bolas.find(b => b.n === 0);
    let melhor = null;
    for (const alvo of alvosLegais(bolas, grupo)) {
      for (const c of CACAPAS) {
        const px = c.x * 0.97, pz = c.z * 0.97;
        const ux = px - alvo.x, uz = pz - alvo.z, d2 = Math.hypot(ux, uz), nx = ux / d2, nz = uz / d2;
        const gx = alvo.x - nx * 2 * R, gz = alvo.z - nz * 2 * R;
        const ax = gx - branca.x, az = gz - branca.z, d1 = Math.hypot(ax, az);
        if (d1 < 1e-6) continue;
        const cos = (ax * nx + az * nz) / d1;
        if (cos < 0.25) continue;
        if (!caminhoLivre(bolas, branca.x, branca.z, gx, gz, [0, alvo.n], 2 * R)) continue;
        if (!caminhoLivre(bolas, alvo.x, alvo.z, px, pz, [0, alvo.n], 2 * R)) continue;
        const nota = cos * cos / (0.6 + d1 + d2 * 1.4);
        if (!melhor || nota > melhor.nota) {
          const vObj = Math.sqrt(2 * ATRITO * d2) + 0.55;
          const vel = Math.min(VMAX * 0.8, vObj / Math.max(0.35, cos) + Math.sqrt(2 * ATRITO * d1) * 0.6);
          melhor = { nota, ang: Math.atan2(az, ax), vel, alvo: alvo.n };
        }
      }
    }
    return melhor;
  }
  function jogadaComputador(bolas, grupo, nivel, rnd) {
    rnd = rnd || Math.random;
    const erro = [0, 0.065, 0.026, 0.008][nivel] || 0.026;
    let t = melhorTacada(bolas, grupo);
    if (!t) {
      // sem caçapa limpa: bate firme na bola legal mais próxima
      const branca = bolas.find(b => b.n === 0);
      const alvos = alvosLegais(bolas, grupo).sort((a, b) => Math.hypot(a.x - branca.x, a.z - branca.z) - Math.hypot(b.x - branca.x, b.z - branca.z));
      const a = alvos.find(x => caminhoLivre(bolas, branca.x, branca.z, x.x, x.z, [0, x.n], 2 * R)) || alvos[0];
      t = { ang: Math.atan2(a.z - branca.z, a.x - branca.x), vel: 3.2, alvo: a.n };
    }
    const gauss = () => (rnd() + rnd() + rnd() - 1.5) / 1.5;
    return { ang: t.ang + gauss() * erro, vel: t.vel * (1 + gauss() * erro * 3), efeito: nivel >= 3 ? -0.2 : 0 };
  }
  // onde o computador coloca a branca quando tem bola na mão
  function posicaoBolaNaMao(bolas, grupo, cozinha) {
    let melhor = null;
    for (let i = 0; i < 18; i++) for (let k = 0; k < 9; k++) {
      const x = -L / 2 + 0.08 + i * (L - 0.16) / 17, z = -LG / 2 + 0.08 + k * (LG - 0.16) / 8;
      if (cozinha && x > -L / 4) continue;
      if (!posicaoLivre(bolas, x, z)) continue;
      const t = melhorTacada(bolas, grupo, { x, z });
      if (t && (!melhor || t.nota > melhor.nota)) melhor = { x, z, nota: t.nota };
    }
    return melhor || { x: -L / 4, z: 0 };
  }
  function posicaoLivre(bolas, x, z) {
    if (Math.abs(x) > L / 2 - R || Math.abs(z) > LG / 2 - R) return false;
    return bolas.every(b => !b.dentro || b.n === 0 || Math.hypot(b.x - x, b.z - z) > 2 * R + 0.002);
  }

  const api = { L, LG, R, VMAX, CACAPAS, TABELAS, novaMesa, passo, parado, simular, avaliar, grupoDe, jogadaComputador, posicaoBolaNaMao, posicaoLivre, caminhoLivre };
  raiz.Bilhar = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : this);
