import React from 'react';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Boton, Titulo } from './piezas';
import { escribirTexto } from '../data/almacen';

export { nombreDxf } from './nombres';

export async function abrirDocumento(html, { vistaPrevia, titulo, apaisado }) {
  const opciones = { html, width: apaisado ? 1191 : 595, height: 842 };
  if (vistaPrevia) {
    return Print.printAsync(apaisado ? { ...opciones, orientation: Print.Orientation.landscape } : opciones);
  }
  const { uri } = await Print.printToFileAsync(opciones);
  await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: titulo });
}

export function BotonesMemoria({ acento, meta, pedirDescarga, verMemoria, accion, titulo, generar, ocupado, deshabilitado }) {
  const abrir = (datos, vistaPrevia) => abrirDocumento(generar(datos), { titulo, vistaPrevia });
  return (
    <>
      <Titulo n="03">Memoria de cálculo</Titulo>
      <Boton texto="Ver memoria" secundario deshabilitado={ocupado || deshabilitado}
        onPress={() => verMemoria(() => abrir(meta, true))} />
      <Boton texto="Descargar memoria (PDF)" acento={acento} deshabilitado={ocupado || deshabilitado}
        onPress={() => pedirDescarga(abrir, accion)} />
    </>
  );
}

export async function compartirDxf(nombreArchivo, textoDxf) {
  const uri = escribirTexto(nombreArchivo, textoDxf);
  await Sharing.shareAsync(uri, { mimeType: 'application/dxf', dialogTitle: 'Sección en DXF' });
}

export function BotonesPlano({
  acento, meta, ocupado, deshabilitado, verMemoria, pedirDescarga, accion, titulo, generarHtml, generarDxf, nombreDxf,
}) {
  const bloqueado = ocupado || deshabilitado;
  const abrir = (datos, vistaPrevia) => abrirDocumento(generarHtml(datos), { titulo, vistaPrevia, apaisado: true });
  const abrirDxf = (datos) => compartirDxf(nombreDxf(), generarDxf(datos));
  return (
    <>
      <Titulo n="04">Plano</Titulo>
      <Boton texto="Ver plano" secundario deshabilitado={bloqueado}
        onPress={() => verMemoria(() => abrir(meta, true))} />
      <Boton texto="Descargar plano (PDF A3)" acento={acento} deshabilitado={bloqueado}
        onPress={() => pedirDescarga(abrir, `plano-${accion}`)} />
      <Boton texto="Descargar DXF" acento={acento} deshabilitado={bloqueado}
        onPress={() => pedirDescarga(abrirDxf, `dxf-${accion}`)} />
    </>
  );
}
