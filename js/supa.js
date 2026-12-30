/* carrega a biblioteca do banco apenas quando o site está configurado */
if (window.CONFRARIA && window.CONFRARIA.supabaseUrl && window.CONFRARIA.supabaseChave) document.write('<script src="vendor/supabase.js"><\/script>');
