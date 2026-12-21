const fs = require('node:fs');
const path = require('node:path');
const { calcularPlanos, planoVialDxf } = require('../src/draw/planosVial');
const { landXmlVial, dxfCivilVial } = require('../src/draw/civil3dVial');

try {
  const [, , entrada, carpeta] = process.argv;
  if (!entrada || !carpeta) throw new Error('Uso: node tools/planos_vial.js entrada.json carpeta');
  const casos = JSON.parse(fs.readFileSync(entrada, 'utf8'));
  if (!Array.isArray(casos)) throw new Error('Se requiere una lista de casos.');
  fs.mkdirSync(carpeta, { recursive: true });
  for (const caso of casos) {
    const { id, proyecto, georef } = caso;
    if (!id || typeof id !== 'string' || /[/\\]/.test(id)) throw new Error('Identificador inválido.');
    const guardar = (extension, contenido) => fs.writeFileSync(path.join(carpeta, id + extension), contenido);
    const modelo = calcularPlanos(caso);
    guardar('-seccion.dxf', planoVialDxf(modelo, 'seccion', { proyecto }));
    if (modelo.tipo === 'cajon') {
      guardar('-perfil.dxf', planoVialDxf(modelo, 'perfil', { proyecto }));
      guardar('-civil3d.dxf', dxfCivilVial(modelo, georef));
      guardar('.xml', landXmlVial(modelo, georef, { proyecto }));
    }
  }
} catch (error) {
  console.error('No se pudieron generar los planos:', error.message);
  process.exitCode = 1;
}
