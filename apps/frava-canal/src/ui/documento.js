import React from 'react';
import { Boton, Titulo } from './piezas';
import { escribirTexto } from '../data/almacen';
import { compartir } from '../data/compartir';
import { abrirDocumento } from './imprimir';

export { nombreDxf } from './nombres';

export { abrirDocumento };

export function BotonesMemoria({ principal = true, meta, pedirDescarga, verMemoria, accion, titulo, generar, ocupado, deshabilitado }) {
  const abrir = (datos, vistaPrevia) => abrirDocumento(generar(datos), { titulo, vistaPrevia });
  return (
    <>
      <Titulo n="03">Memoria de cálculo</Titulo>
      <Boton texto="Ver memoria" secundario deshabilitado={ocupado || deshabilitado}
        onPress={() => verMemoria(() => abrir(meta, true))} />
      <Boton texto="Descargar memoria (PDF)" principal={principal} deshabilitado={ocupado || deshabilitado}
        onPress={() => pedirDescarga(abrir, accion)} />
    </>
  );
}

export async function compartirDxf(nombreArchivo, textoDxf) {
  const uri = escribirTexto(nombreArchivo, textoDxf);
  await compartir(uri, { mimeType: 'application/dxf', nombre: nombreArchivo, titulo: 'Sección en DXF' });
}

export function BotonesPlano({
  principal = false, meta, ocupado, deshabilitado, verMemoria, pedirDescarga, accion, titulo, generarHtml, generarDxf, nombreDxf,
}) {
  const bloqueado = ocupado || deshabilitado;
  const abrir = (datos, vistaPrevia) => abrirDocumento(generarHtml(datos), { titulo, vistaPrevia, apaisado: true });
  const abrirDxf = (datos) => compartirDxf(nombreDxf(), generarDxf(datos));
  return (
    <>
      <Titulo n="04">Plano</Titulo>
      <Boton texto="Ver plano" secundario deshabilitado={bloqueado}
        onPress={() => verMemoria(() => abrir(meta, true))} />
      <Boton texto="Descargar plano (PDF A3)" principal={principal} deshabilitado={bloqueado}
        onPress={() => pedirDescarga(abrir, `plano-${accion}`)} />
      <Boton texto="Descargar DXF" secundario deshabilitado={bloqueado}
        onPress={() => pedirDescarga(abrirDxf, `dxf-${accion}`)} />
    </>
  );
}
