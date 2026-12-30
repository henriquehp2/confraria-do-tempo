/* CONFIGURAÇÃO DO SITE
   Enquanto os dois primeiros campos estiverem vazios, o site funciona no modo pessoal:
   a coleção fica guardada só neste navegador.
   Para abrir o site à confraria, siga o LEIA-ME e cole aqui os dados do Supabase
   (Project Settings > API Keys). Use a chave "publishable" (ou "anon").
   NUNCA cole aqui a chave "secret" / "service_role". */
window.CONFRARIA = {
  supabaseUrl: 'https://ugpmxmtcpmgybythhqqv.supabase.co',
  supabaseChave: 'sb_publishable_4RUB489xFqJLvmroGrY_fQ_8XImbzID',

  /* Botão Contato: crie a chave grátis em https://web3forms.com com o e-mail que vai receber as mensagens.
     Sem a chave, o botão abre o programa de e-mail do visitante para o endereço abaixo. */
  contatoChave: '',
  contatoEmail: 'rickmmb@gmail.com',

  /* Links de afiliado: só aparecem em "Testar pulseiras", com o 3D Fiel desligado.
     Tipos: couro, aco, milanesa, nylon, borracha. Exemplo:
     { tipo: 'couro', loja: 'Shopee', url: 'https://...' } */
  afiliados: []
};
