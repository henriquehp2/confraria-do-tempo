/* Backup semanal no Google Drive: só para quem administra. O código do script fica em banco/backup.gs */
(() => {
  function criar({ D, cfg, esc, $, ocupado, recado, confirma }) {
    const data = v => new Date(v).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'America/Fortaleza' });
    async function codigo(c) {
      const r = await fetch('banco/backup.gs?v=' + Date.now()); if (!r.ok) throw new Error('O código não carregou. Recarregue a página e tente de novo.');
      const v = { BANCO: cfg.supabaseUrl, PUBLICA: cfg.supabaseChave, CHAVE: c.chave, SITE: location.origin + location.pathname, AVISAR: c.email };
      return (await r.text()).replace(/__(BANCO|PUBLICA|CHAVE|SITE|AVISAR)__/g, (_, k) => JSON.stringify(v[k] || ''));
    }
    async function painel(el) {
      let c; try { c = await D.backup(false); } catch (e) { el.innerHTML = `<h3>Backup no Google Drive</h3><p class="rV">${/backup|function/.test(e.message) ? 'Rode de novo o arquivo banco.sql no Supabase para criar esta parte.' : esc(e.message)}</p>`; return; } if (!el.isConnected) return;
      const dias = c.visto ? (Date.now() - new Date(c.visto)) / 864e5 : null, vivo = dias !== null && dias < 8, i = c.info || {};
      el.innerHTML = `<h3>Backup no Google Drive</h3><p class="${vivo ? 'enOn' : 'avisoF'}">${vivo ? `Em dia. Último backup em ${data(c.visto)}.` : c.visto ? `Parado. O último backup foi em ${data(c.visto)}. Abra o Apps Script e execute "fazerBackup" para ver o erro.` : c.desde ? 'O código foi gerado, mas nenhum backup terminou ainda.' : 'Desligado. Falta ligar a sua conta Google, uma vez só.'}</p>${c.visto ? `<p class="vNota">${+i.membros || 0} membros, ${+i.pecas || 0} peças e ${+i.fotos || 0} fotos na última cópia.</p>` : ''}
        <details${vivo ? '' : ' open'}><summary>${vivo ? 'Configuração' : 'Como ligar'}</summary><ol class="enS"><li>Gere o código. Ele tem uma chave que só aparece agora. <button type="button" class="bt vaz" id="bkC">Gerar e copiar código</button><div id="bkT"></div></li><li>Abra <a href="https://script.google.com/home/projects/create" target="_blank" rel="noopener">script.google.com</a> com a conta que vai guardar o backup. Crie um projeto novo, separado do projeto dos e-mails, apague o que houver e cole o código.</li><li>Salve, escolha <b>ligar</b> no alto da tela e clique em <b>Executar</b>. O Google pede a sua autorização. Como o script é seu, ele avisa que o app não foi verificado: abra "Avançado" para continuar.</li><li>Espere terminar, volte aqui, recarregue a página e confira se aparece "Em dia".</li></ol><p class="vNota">Roda todo domingo de madrugada e guarda as últimas 8 cópias na pasta "Backup Confraria do Tempo". Ela tem telefone e endereço de membros: não compartilhe.</p></details>`;
      const gerar = async () => {
        const t = await codigo(await D.backup(true)); let ok = false; try { await navigator.clipboard.writeText(t); ok = true; } catch (e) { }
        const a = document.createElement('textarea'); a.value = t; a.readOnly = true; a.rows = 8; a.setAttribute('aria-label', 'Código do backup'); a.style.cssText = 'width:100%;margin-top:10px'; a.onfocus = () => a.select(); $('#bkT', el).replaceChildren(a);
        ok ? recado('Código copiado.') : (a.focus(), recado('Copie o código da caixa.'));
      };
      $('#bkC', el).onclick = x => c.desde ? confirma('Gerar outro código?', 'O código atual do backup para de funcionar. Você precisa colar o novo no Apps Script.', 'Gerar', gerar) : ocupado(x.currentTarget, async () => { await gerar(); c.desde = 1; });
    }
    return { painel };
  }
  window.Backup = { criar };
})();
