// Web: abre la memoria o la lámina en una ventana nueva y lanza el diálogo de impresión,
// donde el usuario elige «Guardar como PDF». Vista previa y descarga hacen lo mismo.
const AVISO = 'Permite ventanas emergentes para imprimir o guardar el PDF.';

function prepararHtml(html, apaisado) {
  // Si el documento ya define su página (p. ej. el Cuadro 1 en A4 apaisado), se respeta.
  if (/@page/i.test(html)) return html;
  const pagina = `<style>@page{size:${apaisado ? 'A3 landscape' : 'A4 portrait'};margin:0}`
    + '@media print{html,body{-webkit-print-color-adjust:exact;print-color-adjust:exact}}</style>';
  return /<\/head>/i.test(html) ? html.replace(/<\/head>/i, `${pagina}</head>`) : pagina + html;
}

async function abrirDocumento(html, { titulo, apaisado } = {}) {
  const ventana = window.open('', '_blank');
  if (!ventana) {
    window.alert(AVISO);
    return;
  }
  ventana.document.open();
  ventana.document.write(prepararHtml(html, apaisado));
  ventana.document.close();
  if (titulo && !ventana.document.title) ventana.document.title = titulo;
  const imprimir = () => { ventana.focus(); ventana.print(); };
  if (ventana.document.readyState === 'complete') setTimeout(imprimir, 300);
  else ventana.addEventListener('load', () => setTimeout(imprimir, 300));
}

module.exports = { abrirDocumento, prepararHtml, AVISO };
