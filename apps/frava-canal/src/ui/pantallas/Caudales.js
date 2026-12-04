import React, { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { memoriaAforoHtml } from '../../draw/memoriaAforo';
import { laminaAforoHtml, dxfAforo } from '../../draw/planos';
import { vista3dAforo } from '../../draw/vista3d';
import { BotonesMemoria, BotonesPlano, nombreDxf } from '../documento';
import { calcularAforoUI, camposAforo, GARGANTAS, INICIAL_AFORO, TIPOS_AFORO } from '../herramientas';
import { Opciones, Titulo } from '../piezas';
import { C, F } from '../tema';
import { CAMPOS_CANAL, DatosNumericos, Esquema, formato, Mensajes, Resultados, useHerramienta } from './Resalto';

const ETIQUETAS = {
  ...CAMPOS_CANAL,
  b: ['Ancho de compuerta b', 'm'],
  L: ['Longitud de cresta L', 'm'],
  N: ['Contracciones laterales N', undefined, { teclado: 'number-pad' }],
  h: ['Carga h', 'm'],
  Ha: ['Carga aguas arriba Ha', 'm'],
  Hb: ['Carga aguas abajo Hb (opcional)', 'm'],
  a: ['Abertura a', 'm'],
  diametro: ['Diámetro del orificio', 'm'],
  ancho: ['Ancho del orificio', 'm'],
  alto: ['Altura del orificio', 'm'],
  Cd: ['Coeficiente de descarga Cd'],
  Cc: ['Coeficiente de contracción Cc'],
};

export default function Caudales(props) {
  const { acento, meta } = props;
  const [vista, setVista] = useState('3d');
  const { d, r, set } = useHerramienta(INICIAL_AFORO, calcularAforoUI);
  const inverso = d.tipo === 'compuerta' ? 'Abertura a' : d.tipo === 'parshall' ? 'Carga Ha' : 'Carga h';
  const generar = (datos) => memoriaAforoHtml(r, datos);
  // La memoria contiene el esquema de aforo, cuyo generador es privado.
  const esquema = r.ok && vista === 'seccion' ? generar(meta).match(/<svg\b[\s\S]*?<\/svg>/)?.[0] : null;
  return (
    <>
      <Titulo n="01">Datos de aforo</Titulo>
      <Opciones acento={acento} valor={d.tipo} onChange={set('tipo')} opciones={TIPOS_AFORO} />
      <Text style={s.etiqueta}>Qué calcular</Text>
      <Opciones acento={acento} valor={d.modo} onChange={set('modo')}
        opciones={[['Q', 'Caudal Q'], ['inverso', inverso]]} />
      {camposAforo(d).map((clave) => {
        if (clave === 'forma') return (
          <React.Fragment key={clave}>
            <Text style={s.etiqueta}>Forma del orificio</Text>
            <Opciones acento={acento} valor={d.forma} onChange={set('forma')}
              opciones={[['circular', 'Circular'], ['rectangular', 'Rectangular']]} />
          </React.Fragment>
        );
        if (clave === 'W') return (
          <React.Fragment key={clave}>
            <Text style={s.etiqueta}>Garganta Parshall</Text>
            <Opciones acento={acento} valor={d.W} onChange={set('W')}
              opciones={GARGANTAS.map((w) => [w, w])} />
          </React.Fragment>
        );
        return <DatosNumericos key={clave} campos={[clave]} etiquetas={ETIQUETAS} d={d} set={set} />;
      })}

      <Titulo n="02">Resultados</Titulo>
      {r.ok ? (
        <>
          <Resultados valores={[
            ['Caudal Q', formato(r.Q, 5), 'm³/s'],
            ...(r.variableResuelta ? [[inverso, formato(r[r.variableResuelta]), 'm']] : []),
          ]} />
          {r.coeficientes.map(({ nombre, valor, estado }) => (
            <Text key={nombre} style={s.coeficiente}>{nombre} = {valor} · {estado}</Text>
          ))}
          <Mensajes mensajes={r.avisos} />
          <Esquema acento={acento} etiqueta="Esquema" vista={vista} setVista={setVista}
            xml={vista === '3d' ? vista3dAforo(r) : esquema} />
        </>
      ) : <Mensajes mensajes={r.errores} error />}
      <BotonesMemoria {...props} accion="memoria-aforo" titulo="Memoria de aforo"
        deshabilitado={!r.ok} generar={generar} />
      <BotonesPlano {...props} accion="aforo" titulo="Plano de aforo"
        deshabilitado={!r.ok} generarHtml={(meta) => laminaAforoHtml(r, meta).html}
        generarDxf={(meta) => dxfAforo(r, meta)} nombreDxf={() => nombreDxf('aforo', 'AF-01', new Date())} />
    </>
  );
}

const s = StyleSheet.create({
  etiqueta: { fontFamily: F.textoB, fontSize: 12, color: C.tinta, marginBottom: 4 },
  coeficiente: { fontFamily: F.texto, color: C.tinta, marginTop: 8 },
});
