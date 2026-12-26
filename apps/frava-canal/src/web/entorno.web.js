// Ajustes para el navegador, que se cargan antes que la app:
// - Alert.alert de react-native-web no muestra nada: se usa window.alert / window.confirm.
// - Contenido centrado con ancho máximo en escritorio y fondo con el color de papel de FRAVA.
const { Alert } = require('react-native');

function alerta(titulo, mensaje, botones) {
  const texto = [titulo, mensaje].filter(Boolean).join('\n\n');
  if (!Array.isArray(botones) || botones.length === 0) {
    window.alert(texto);
    return;
  }
  if (botones.length === 1) {
    window.alert(texto);
    botones[0].onPress?.();
    return;
  }
  const cancelar = botones.find((b) => b.style === 'cancel') ?? botones[0];
  const aceptar = botones.find((b) => b !== cancelar) ?? botones[botones.length - 1];
  (window.confirm(texto) ? aceptar : cancelar).onPress?.();
}

const CSS = `
html,body{background:#F6F8F7;margin:0}
#root{display:flex;min-height:100vh}
#root>div{width:100%;max-width:960px;margin:0 auto;box-shadow:0 0 0 1px rgba(20,19,15,.06)}
`;

function prepararEntorno() {
  if (typeof window === 'undefined') return;
  Alert.alert = alerta;
  if (!document.getElementById('frava-web')) {
    const estilo = document.createElement('style');
    estilo.id = 'frava-web';
    estilo.textContent = CSS;
    document.head.appendChild(estilo);
  }
  document.documentElement.lang = 'es';
}

module.exports = { prepararEntorno, alerta };
