// Confraria do Tempo: função "procurar" (Supabase > Edge Functions).
// Busca relógios na internet e lê a página de um produto. Não usa IA.
// Precisa do segredo TAVILY_API_KEY, uma chave grátis de https://app.tavily.com
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const responde = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, 'Content-Type': 'application/json' } });
const BANCO = Deno.env.get('SUPABASE_URL');
const secreta = () => { const a = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'); if (a) return a; try { return Object.values(JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}'))[0]; } catch { return ''; } };
class Aviso extends Error { }

async function banco(funcao, dados, chave, token) {
  const h = { apikey: chave, 'Content-Type': 'application/json' };
  if (token) h.Authorization = token; else if (chave.startsWith('eyJ')) h.Authorization = 'Bearer ' + chave;
  const r = await fetch(`${BANCO}/rest/v1/rpc/${funcao}`, { method: 'POST', headers: h, body: JSON.stringify(dados) });
  const t = await r.text(); let j = null; try { j = t ? JSON.parse(t) : null; } catch { /* resposta vazia */ }
  if (!r.ok) throw new Aviso(j?.message || 'O banco não respondeu.');
  return j;
}

/* só endereços públicos: nada de rede interna, número de IP ou porta diferente */
function publico(u) {
  let x; try { x = new URL(u); } catch { throw new Aviso('Este link não é válido.'); }
  const h = x.hostname.toLowerCase();
  if (!['https:', 'http:'].includes(x.protocol) || x.port || x.username || !h.includes('.') || h.includes(':') || /^[\d.]+$/.test(h) || /^0x/.test(h) || /(^|\.)(localhost|local|internal|intranet|lan|home|arpa|test|invalid)$/.test(h)) throw new Aviso('Este link não pode ser aberto. Use o endereço público da página do produto.');
  x.hash = ''; return x;
}
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', times: '×', ordm: 'º', deg: '°', ndash: '–', mdash: '—', rsquo: '’', lsquo: '‘', aacute: 'á', eacute: 'é', iacute: 'í', oacute: 'ó', uacute: 'ú', atilde: 'ã', otilde: 'õ', ccedil: 'ç', acirc: 'â', ecirc: 'ê', ocirc: 'ô', agrave: 'à', Aacute: 'Á', Eacute: 'É', Iacute: 'Í', Oacute: 'Ó', Uacute: 'Ú', Atilde: 'Ã', Ccedil: 'Ç' };
const letra = n => n > 0 && n < 0x110000 ? String.fromCodePoint(n) : ' ';
const solta = s => s.replace(/&#(\d+);/g, (_, n) => letra(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => letra(parseInt(n, 16))).replace(/&([a-z]+);/gi, (t, n) => ENT[n] ?? t);
const meta = (h, n) => { for (const m of h.matchAll(/<meta\b[^>]*>/gi)) if (new RegExp(`(?:property|name)\\s*=\\s*["']${n}["']`, 'i').test(m[0])) { const c = /content\s*=\s*("([^"]*)"|'([^']*)')/i.exec(m[0]); if (c) return solta(c[2] ?? c[3] ?? '').trim(); } return ''; };
/* dados estruturados que as lojas publicam para os buscadores */
function produto(h) {
  const L = []; const anda = o => { if (!o || typeof o !== 'object') return; if (Array.isArray(o)) return o.forEach(anda); if ([].concat(o['@type'] || []).some(t => /^(Product|ProductGroup|IndividualProduct)$/i.test(t))) L.push(o); for (const k of ['@graph', 'mainEntity', 'hasVariant', 'itemListElement']) if (o[k]) anda(o[k]); };
  for (const m of h.matchAll(/<script\b[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) { try { anda(JSON.parse(m[1].trim())); } catch { /* bloco com defeito */ } }
  const p = L[0]; if (!p) return { nome: '', linhas: [] }; const s = v => typeof v === 'string' || typeof v === 'number' ? String(v) : '', n = o => s(o) || s(o?.name) || s(o?.value);
  const li = [['Marca', n(p.brand) || n(p.manufacturer)], ['MPN', s(p.mpn)], ['Modelo', n(p.model)], ['SKU', s(p.sku)], ['Material', n(p.material)], ['Cor', s(p.color)], ...[].concat(p.additionalProperty || []).map(a => [s(a?.name), s(a?.value) + (a?.unitText ? ' ' + s(a.unitText) : '')])].filter(x => x[0] && x[1].trim()).map(x => x.join(': '));
  return { nome: solta(s(p.name)), linhas: li, texto: solta(s(p.description)).replace(/<[^>]+>/g, ' ') };
}
function lerHtml(h) {
  const p = produto(h), t = solta((/<title[^>]*>([\s\S]*?)<\/title>/i.exec(h) || [])[1] || '').trim(), og = meta(h, 'og:title');
  const corpo = h.replace(/<(script|style|noscript|svg|template|head|nav|footer)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<!--[\s\S]*?-->/g, ' ').replace(/<\/(td|th|dt)>/gi, ' | ').replace(/<(br|\/p|\/div|\/li|\/tr|\/dd|\/h\d|\/section|\/span)\b[^>]*>/gi, '\n').replace(/<[^>]+>/g, ' ');
  const texto = [p.linhas.join('\n'), p.texto || '', meta(h, 'og:description') || meta(h, 'description'), solta(corpo)].filter(Boolean).join('\n').replace(/[ \t\r\f\v\u00a0]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim();
  return { titulo: (p.nome || og || t).replace(/\s+/g, ' ').slice(0, 300), texto: texto.slice(0, 40000) };
}
async function abrir(u) {
  let x = publico(u);
  for (let i = 0; i < 5; i++) {
    const r = await fetch(x, { redirect: 'manual', signal: AbortSignal.timeout(9000), headers: { 'User-Agent': 'Mozilla/5.0 (compatible; ConfrariaDoTempo/1.0)', Accept: 'text/html,application/xhtml+xml', 'Accept-Language': 'pt-BR,pt;q=0.9,en;q=0.7' } });
    if (r.status >= 300 && r.status < 400 && r.headers.get('location')) { await r.body?.cancel(); x = publico(new URL(r.headers.get('location'), x).href); continue; }
    if (!r.ok || !/html/i.test(r.headers.get('content-type') || '')) { await r.body?.cancel(); return null; }
    const pedacos = []; let n = 0; const le = r.body.getReader(); while (n < 2500000) { const { done, value } = await le.read(); if (done) break; pedacos.push(value); n += value.length; } await le.cancel().catch(() => { });
    const b = new Uint8Array(n); let k = 0; for (const p of pedacos) { b.set(p, k); k += p.length; }
    const cs = /charset=["']?([\w-]+)/i.exec((r.headers.get('content-type') || '') + ' ' + new TextDecoder('latin1').decode(b.slice(0, 2048)))?.[1] || 'utf-8'; let h; try { h = new TextDecoder(cs).decode(b); } catch { h = new TextDecoder().decode(b); }
    return { url: x.href, ...lerHtml(h) };
  }
  return null;
}
async function tavily(caminho, corpo) {
  const k = Deno.env.get('TAVILY_API_KEY'); if (!k) throw new Aviso('Falta a chave da busca. Quem administra precisa criar o segredo TAVILY_API_KEY no Supabase.');
  const r = await fetch('https://api.tavily.com/' + caminho, { method: 'POST', signal: AbortSignal.timeout(20000), headers: { Authorization: 'Bearer ' + k, 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });
  if ([429, 432, 433].includes(r.status)) throw new Aviso('A cota grátis de buscas acabou por enquanto. Cole o link do produto ou cadastre à mão.');
  if (r.status === 401) throw new Aviso('A chave da busca não foi aceita. Quem administra precisa conferir o segredo TAVILY_API_KEY.');
  if (!r.ok) throw new Aviso('A busca na internet não respondeu. Tente de novo em alguns minutos.');
  return r.json();
}
async function procurar(q) {
  const j = await tavily('search', { query: `${q} watch relógio especificações reference diameter`, search_depth: 'basic', max_results: 8, include_raw_content: 'text', include_images: false, exclude_domains: ['youtube.com', 'instagram.com', 'facebook.com', 'pinterest.com', 'tiktok.com', 'reddit.com', 'x.com'] });
  return (j.results || []).map(r => ({ url: String(r.url || ''), titulo: String(r.title || '').slice(0, 300), texto: ((r.content || '') + '\n' + (r.raw_content || '')).slice(0, 14000) })).filter(r => /^https?:\/\//.test(r.url));
}
async function pagina(u) {
  const x = publico(u).href; let p = null; try { p = await abrir(x); } catch (e) { if (e instanceof Aviso) throw e; }
  /* loja que não abre para robôs, ou página montada só no navegador: tenta pelo serviço de leitura */
  if ((!p || p.texto.length < 400) && Deno.env.get('TAVILY_API_KEY')) try { const j = await tavily('extract', { urls: [x], format: 'text' }), r = j.results?.[0]; if (r?.raw_content) p = { url: x, titulo: p?.titulo || r.raw_content.trim().split('\n')[0].slice(0, 300), texto: r.raw_content.slice(0, 40000) }; } catch { /* fica com o que já leu */ }
  if (!p || !(p.titulo || p.texto)) throw new Aviso('Esta loja não deixa o site ler a página. Copie o texto dela e cole no campo abaixo.');
  return p;
}
Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    if (req.method !== 'POST') throw new Aviso('Pedido inválido.');
    const token = req.headers.get('Authorization') || '', chave = req.headers.get('apikey') || ''; if (!/^Bearer .+/.test(token) || !chave) return responde({ erro: 'Entre na sua conta para procurar.' }, 401);
    const { q, url } = await req.json(), busca = String(q || '').replace(/\s+/g, ' ').trim().slice(0, 120); if (!url && busca.length < 3) throw new Aviso('Escreva a marca e o modelo.');
    /* o banco confere se a pessoa é membro e se ainda tem buscas no dia */
    const quem = await banco('gastar_busca', {}, chave, token), paginas = url ? [await pagina(String(url).slice(0, 1000))] : await procurar(busca);
    if (paginas.length) await banco('registrar_buscas', { p_perfil: quem, p_paginas: paginas.map(p => ({ url: p.url, texto: (p.titulo + '\n' + p.texto).slice(0, 6000) })) }, secreta());
    return responde({ paginas });
  } catch (e) { if (!(e instanceof Aviso)) console.error(e); return responde({ erro: e instanceof Aviso ? e.message : 'A busca falhou. Tente de novo em alguns minutos.' }, 400); }
});
