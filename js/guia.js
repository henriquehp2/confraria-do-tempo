/* Guia de fotos: diagrama em 3D com a posição da câmera, prévia de cada ângulo e o fundo que contrasta com o relógio. */
(function () {
  'use strict';
  const R3 = window.Relogio3D;
  const ANGULOS = {
    frente: { nome: 'De frente', curto: 'Frente', txt: 'Câmera paralela ao mostrador, sem inclinar. Fique a uns 40 cm e use o zoom de 2x: de muito perto, a lente deforma a caixa. Mostre as quatro asas inteiras.', uso: 'É a foto usada no simulador de pulseiras e para montar o 3D.' },
    tres: { nome: 'Três quartos, a 45°', curto: 'Três quartos', txt: 'Gire o relógio 45° e levante um pouco a câmera.', uso: 'Mostra o formato das asas, do aro e do vidro.' },
    perfil: { nome: 'De perfil, lado da coroa', curto: 'Perfil', txt: 'Câmera na altura da caixa, de frente para a coroa.', uso: 'Mostra a espessura, a coroa e a curva das asas.' },
    fundo: { nome: 'Fundo da caixa', curto: 'Fundo da caixa', txt: 'Abra a pulseira e vire o relógio.', uso: 'Registra a referência gravada. Cubra o número de série se outras pessoas forem ver a foto.' }
  };
  const TONS = {
    claro: { nome: 'Aço ou titânio', cor: '#161a20', ruim: '#b9b6b0', txt: 'Use um fundo escuro e fosco: cartolina, feltro ou toalha preta ou azul-marinho.', evite: 'Evite fundo cinza ou prateado, inclusive a almofada cinza do estojo: ela se mistura com o metal.' },
    dourado: { nome: 'Dourado ou rosé', cor: '#14233a', ruim: '#c9ad7c', txt: 'Use um fundo azul-escuro ou preto, fosco.', evite: 'Evite madeira clara, bege e amarelo: eles se misturam com o dourado.' },
    escuro: { nome: 'Preto ou escuro', cor: '#ece8df', ruim: '#1d1f22', txt: 'Use um fundo claro e fosco: folha branca, cartolina ou toalha clara.', evite: 'Evite estojo e almofada pretos: a borda da caixa some.' }
  };
  const lum = h => { const v = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); return (.3 * v[0] + .59 * v[1] + .11 * v[2]) / 255; };
  const tomDe = r => !r ? 'claro' : r.caixa === 'ouro' || r.caixa === 'rosa' || r.caixa === 'bronze' ? 'dourado' : r.caixa === 'preto' || (r.caixa === 'resina' && lum(r.corCaixa || '#22242a') < .45) ? 'escuro' : 'claro';
  const NEUTRO = { diametro: 40, lug: 20, lugalug: 47, espessura: 11, render: { mostrador: '#1b2f4a', textura: 'raiado', indices: 'bastao', data: '3', pulseira: 'couro', corPulseira: '#6b3f26', corCostura: '#e8dcc2' } };
  const TOMR = { claro: { caixa: 'aco' }, dourado: { caixa: 'ouro', mostrador: '#f1e4c8', corPonteiros: 'ouro' }, escuro: { caixa: 'preto', mostrador: '#17181c', corPulseira: '#202126' } };

  /* op.modelo: relógio da peça; op.so: lista de ângulos que interessam ali */
  function abrir(caixa, op = {}) {
    const ks = op.so || Object.keys(ANGULOS), fixo = !!op.modelo; let tom = fixo ? tomDe(op.modelo.render) : 'claro', at = ks[0], cena = null;
    const mod = () => { const m = op.modelo || NEUTRO; return { ...m, render: { ...m.render, ...(fixo ? {} : TOMR[tom]), aberta: true } }; };
    caixa.innerHTML = `<div class="guiaF"><div class="cena3"><div class="tela3"></div><p class="dica">${ks.length > 1 ? 'Toque numa câmera. ' : ''}Arraste para girar o diagrama</p></div><div class="foto3"><canvas width="520" height="580" aria-hidden="true"></canvas><div><h3></h3><p class="t1"></p><p class="t2"></p></div></div><div class="fundo3"><h3>Fundo que contrasta</h3>${fixo ? '' : `<div class="prontos" role="group" aria-label="Cor da caixa">${Object.entries(TONS).map(([k, t]) => `<button type="button" data-tom="${k}">${t.nome}</button>`).join('')}</div>`}<div class="par3"><figure><canvas width="520" height="580" aria-hidden="true"></canvas><figcaption><b>Assim</b><span class="sim"></span></figcaption></figure><figure><canvas width="520" height="580" aria-hidden="true"></canvas><figcaption><b>Assim não</b><span class="nao"></span></figcaption></figure></div><p>Luz de janela, sem flash. Incline de leve o relógio, não a câmera, até o reflexo sair do vidro.</p></div></div>`;
    const $ = s => caixa.querySelector(s), prev = $('.foto3 canvas'), [bom, mau] = caixa.querySelectorAll('.par3 canvas');
    const texto = () => { const a = ANGULOS[at]; $('.foto3 h3').textContent = a.nome; $('.t1').textContent = a.txt; $('.t2').textContent = a.uso; prev.style.background = TONS[tom].cor; };
    const fundo = () => { const t = TONS[tom]; bom.style.background = t.cor; mau.style.background = t.ruim; $('.sim').textContent = t.txt; $('.nao').textContent = t.evite; caixa.querySelectorAll('[data-tom]').forEach(b => b.setAttribute('aria-pressed', b.dataset.tom === tom)); };
    const vai = k => { at = k; texto(); R3.poses(mod(), [[prev, k]]); cena && cena.ativo(k); };
    const tudo = () => { texto(); fundo(); R3.poses(mod(), [[prev, at], [bom, 'frente'], [mau, 'frente']]); };
    cena = R3.diagrama($('.tela3'), mod(), ks.map(k => [k, ANGULOS[k].curto]), vai); caixa.querySelectorAll('[data-tom]').forEach(b => b.onclick = () => { tom = b.dataset.tom; tudo(); cena.trocar(mod()); }); tudo(); cena.ativo(at);
    return { fim() { cena.fim(); } };
  }
  /* bloco recolhível; o 3D só nasce quando a pessoa abre */
  function bloco(caixa, titulo, op, aberto) {
    let g = null; caixa.innerHTML = `<details class="guiaD"${aberto ? ' open' : ''}><summary>${titulo}</summary><div></div></details>`; const d = caixa.firstElementChild, f = () => { if (d.open && !g) g = abrir(d.lastElementChild, op); }; d.addEventListener('toggle', f); f(); return { fim() { if (g) g.fim(); g = null; } };
  }
  window.GuiaFotos = { ANGULOS, abrir, bloco, tomDe, TONS };
})();
