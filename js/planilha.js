/* Coleção em lista: uma linha por relógio, com ordenação por coluna, cópia para planilha e arquivo CSV. */
(function () {
  'use strict';
  const n1 = v => v == null || v === '' || isNaN(+v) ? '' : String(+v).replace('.', ','), dia = d => d ? d.slice(0, 10).split('-').reverse().join('/') : '', reais = v => v == null || v === '' ? '' : Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  /* [título, valor que ordena, texto, tipo] tipo: n número, v dinheiro, p só o dono vê */
  const COL = {
    marca: ['Marca', x => x.m.marca], nome: ['Modelo', x => x.p.apelido || x.m.nome], ref: ['Referência', x => x.m.referencia], cat: ['Categoria', x => x.m.estilo === 'Outro' ? '' : x.m.estilo], mov: ['Movimento', x => x.m.movimento], cal: ['Calibre', x => x.m.calibre],
    dia: ['Diâmetro (mm)', x => x.m.diametro, n1, 'n'], esp: ['Espessura (mm)', x => x.m.espessura, n1, 'n'], lal: ['Asa a asa (mm)', x => x.m.lugalug, n1, 'n'], lug: ['Pulseira (mm)', x => x.m.lug, n1, 'n'], res: ['Resistência (m)', x => x.m.resistencia, n1, 'n'], mat: ['Material', x => x.m.material], ano: ['Lançamento', x => x.m.ano, v => v || '', 'n'],
    aut: ['Autenticidade', x => x.p.autenticidade], fab: ['Fabricação', x => x.p.ano_fab], est: ['Estado', x => x.p.estado], adq: ['Adquirido em', x => x.p.adquirido_em, dia], rev: ['Última revisão', x => x.p.revisao_em, dia], uso: ['Usos', x => x.usos || null, n1, 'np'],
    loj: ['Loja ou vendedor', x => x.p.loja, , 'p'], ser: ['Número de série', x => x.p.serie, , 'p'], pag: ['Valor pago', x => x.p.valor_pago, reais, 'nvp'], val: ['Valor estimado', x => x.p.valor_estimado, reais, 'nvp'], gan: ['Valorização', x => x.p.valor_pago != null && x.p.valor_estimado != null ? x.p.valor_estimado - x.p.valor_pago : null, reais, 'nvp']
  };
  const vazio = v => v == null || v === '', txt = (k, x) => { const c = COL[k], v = c[1](x); return vazio(v) ? '' : c[2] ? String(c[2](v)) : String(v); }, tem = (k, t) => (COL[k][3] || '').includes(t);
  /* op: itens, meu, modelo, usos(id), ver(), vazia, esc, recado, baixar, ocupado */
  function montar(el, op) {
    const { esc } = op; let ord = null, desc = false;
    const linhas = () => { const l = op.itens.map(p => ({ p, m: op.modelo(p.modelo_id), usos: op.meu ? op.usos(p.id) : 0 })); if (!ord) return l; const f = COL[ord][1]; return l.sort((a, b) => { const x = f(a), y = f(b); if (vazio(x) || vazio(y)) return vazio(x) - vazio(y); const r = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'pt-BR', { numeric: true }); return desc ? -r : r; }); };
    /* coluna sem nenhum dado não aparece */
    const colunas = l => Object.keys(COL).filter(k => (op.meu || !tem(k, 'p')) && (k === 'nome' || l.some(x => txt(k, x))));
    const tabela = () => { const l = linhas(), ks = colunas(l).filter(k => op.ver() || !tem(k, 'v')); return [ks.map(k => COL[k][0] + (tem(k, 'v') ? ' (R$)' : '')), ...l.map(x => ks.map(k => { const v = COL[k][1](x); return tem(k, 'v') && !vazio(v) ? (+v).toFixed(2).replace('.', ',') : txt(k, x); }))]; }; /* nos valores vai só o número, para a planilha poder somar */
    function pinta() {
      const l = linhas(); if (!l.length) { el.innerHTML = `<p class="vazio">${esc(op.vazia || 'Nada por aqui ainda.')}</p>`; return; }
      const ks = colunas(l), rol = el.querySelector('.plR')?.scrollLeft || 0; ks.splice(ks.indexOf('nome'), 1); ks.unshift('nome');
      el.innerHTML = `<div class="plB"><p>Toque em um dado para copiar. Toque no título da coluna para ordenar.</p><div><button type="button" class="liga" data-pc>Copiar tabela</button><button type="button" class="liga" data-pb>Baixar planilha</button></div></div><div class="plR" tabindex="0" role="region" aria-label="Tabela da coleção"><table><thead><tr>${ks.map(k => `<th scope="col"${tem(k, 'n') ? ' class="n"' : ''} aria-sort="${ord === k ? desc ? 'descending' : 'ascending' : 'none'}"><button type="button" data-k="${k}">${COL[k][0]}</button></th>`).join('')}</tr></thead><tbody>${l.map(x => `<tr>${ks.map(k => { const t = txt(k, x); return k === 'nome' ? `<th scope="row"><a href="#peca-${esc(x.p.id)}">${esc(t)}</a></th>` : t && tem(k, 'v') ? `<td class="n" data-val="${esc(t)}"></td>` : `<td${tem(k, 'n') ? ' class="n"' : ''}>${esc(t)}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div>${op.meu && ks.some(k => tem(k, 'v')) ? '<p class="plN">Com os valores ocultos, a cópia e a planilha saem sem eles.</p>' : ''}`;
      const cx = el.querySelector('.plR'); cx.scrollLeft = rol; op.valores();
      el.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { const k = b.dataset.k; if (ord !== k) { ord = k; desc = false; } else if (!desc) desc = true; else { ord = null; desc = false; } pinta(); el.querySelector(`[data-k="${k}"]`)?.focus({ preventScroll: true }); });
      el.querySelector('tbody').onclick = async e => { const c = e.target.closest('td'); if (!c || !c.textContent || String(getSelection())) return; if (c.dataset.val && !op.ver()) return op.recado('Mostre os valores antes de copiar.'); await copia(c.textContent, 'Copiado: ' + c.textContent); };
      el.querySelector('[data-pc]').onclick = () => copia(tabela().map(r => r.map(c => c.replace(/[\t\r\n]+/g, ' ')).join('\t')).join('\n'), 'Tabela copiada. Cole no Excel ou no Google Planilhas.');
      /* ponto e vírgula e BOM: o Excel em português abre direto, com acentos. Texto que começa como fórmula ganha apóstrofo. */
      el.querySelector('[data-pb]').onclick = e => op.ocupado(e.currentTarget, async () => { const cel = c => { const t = /^[=+@\t]|^-(?![\d,]+$)/.test(c) ? "'" + c : c; return /[;"\r\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; }; await op.baixar('minha-colecao.csv', new Blob(['\ufeff' + tabela().map(r => r.map(cel).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' })); op.recado('Planilha preparada.'); });
    }
    async function copia(t, msg) {
      let ok = false; try { await navigator.clipboard.writeText(t); ok = true; } catch (x) { const a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;opacity:0'; document.body.append(a); a.select(); try { ok = document.execCommand('copy'); } catch (y) { } a.remove(); }
      op.recado(ok ? msg : 'Este navegador não deixou copiar. Selecione o texto e copie.');
    }
    pinta(); return { refaz: pinta, fiel() { }, fim() { el.replaceChildren(); } };
  }
  window.Planilha = { montar };
})();
