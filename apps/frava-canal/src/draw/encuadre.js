// El viewBox se ajusta en las unidades originales del SVG.
const limitar = (valor, min, max) => Math.max(min, Math.min(max, valor));
const raiz = /^(\s*(?:<\?xml[^>]*>\s*)?<svg\b[^>]*?\sviewBox\s*=\s*)(["'])(.*?)\2/s;

function cajaSvg(xml) {
  const caja = xml?.match(raiz)?.[3].trim().split(/[\s,]+/).map(Number);
  return caja?.length === 4 && caja.every(Number.isFinite) && caja[2] > 0 && caja[3] > 0 ? caja : null;
}

function encuadrar(xml, { zoom = 1, dx = 0, dy = 0 } = {}) {
  const caja = cajaSvg(xml);
  if (!caja || !(zoom > 1)) return xml;

  const [x, y, ancho, alto] = caja;
  const anchoVisible = ancho / zoom;
  const altoVisible = alto / zoom;
  const margenX = (ancho - anchoVisible) / 2;
  const margenY = (alto - altoVisible) / 2;
  const izquierda = x + margenX + limitar(dx, -margenX, margenX);
  const arriba = y + margenY + limitar(dy, -margenY, margenY);
  return xml.replace(raiz, (_, inicio, comilla) =>
    `${inicio}${comilla}${izquierda} ${arriba} ${anchoVisible} ${altoVisible}${comilla}`);
}

function cruzaCaja(a, b, { izq, der, arriba, abajo }) {
  let desde = 0, hasta = 1;
  for (const [i, min, max] of [[0, izq, der], [1, arriba, abajo]]) {
    const cambio = b[i] - a[i];
    if (cambio === 0) {
      if (a[i] < min || a[i] > max) return false;
      continue;
    }
    const t1 = (min - a[i]) / cambio, t2 = (max - a[i]) / cambio;
    desde = Math.max(desde, Math.min(t1, t2));
    hasta = Math.min(hasta, Math.max(t1, t2));
  }
  return desde <= hasta;
}

module.exports = { cruzaCaja, cajaSvg, encuadrar, limitar };
