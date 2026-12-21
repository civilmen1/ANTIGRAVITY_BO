import React from 'react';
import { ScrollView, Text } from 'react-native';
import { Boton, Titulo } from '../../../../frava-canal/src/ui/piezas';
import { DatosNumericos, Mensajes, Resultados, useHerramienta } from '../../../../frava-canal/src/ui/pantallas/Resalto';
import { BotonesPlano, nombreDxf } from '../../../../frava-canal/src/ui/documento';
import { escribirTexto } from '../../../../frava-canal/src/data/almacen';
import { compartir } from '../../../../frava-canal/src/data/compartir';
import { E } from '../../../../frava-canal/src/ui/tema';
import { valoresNumericos } from '../../../../frava-agua/src/ui/datosPoblacion';
import { calcular, campos, inicial } from '../datos';
import { flexion } from '../../draw/memoriaFlexion';
import { cortante } from '../../draw/memoriaCortante';
import { estado } from '../../draw/documentoViga';
import { armadoViga, acerosVigaCsv } from '../../draw/acerosViga';
import { planoVigaDxf, planoVigaHtml } from '../../draw/planosViga';

const ejemplo = { L: inicial.flecha.L, ...inicial.flexion, barras: '', ...inicial.cortante };

function calcularPlano({ L, Mu, barras, Vu, fyt, ramas, ...seccion }) {
  const f = calcular('flexion', { ...seccion, Mu, barras });
  const c = calcular('cortante', { ...seccion, Vu, fyt, ramas });
  const luz = valoresNumericos({ L }, ['L']).L;
  try {
    return { f, c, armado: armadoViga(luz, f, c) };
  } catch (error) {
    return { f, c, error: error.message };
  }
}

function Resumen({ memoria, salida }) {
  const { resultado, ok, avisos, errores } = salida;
  return <>
    <Mensajes mensajes={errores} error />
    {ok && <>
      <Text>{estado(resultado.cumple)}</Text>
      <Resultados valores={memoria.filas(resultado)} />
    </>}
    <Mensajes mensajes={avisos} />
  </>;
}

export default function Plano(props) {
  const { d, set, r: { f, c, armado, error } } = useHerramienta(ejemplo, calcularPlano);
  const texto = Object.fromEntries(Object.entries(d).map(([k, v]) => [k, String(v)]));
  const inputs = (...lista) => <DatosNumericos campos={lista} etiquetas={campos} d={texto} set={set} />;
  const csv = () => {
    const nombre = 'viga-aceros.csv';
    return compartir(escribirTexto(nombre, acerosVigaCsv(armado)),
      { nombre, mimeType: 'text/csv', titulo: 'Planilla de aceros' });
  };
  return <ScrollView contentContainerStyle={{ padding: E.grande, paddingBottom: E.amplio }} keyboardShouldPersistTaps="handled">
    {props.cabecera}
    <Titulo n="01">Sección y materiales</Titulo>
    <Text>Los valores iniciales son un ejemplo. Sustitúyalos por los datos del proyecto.</Text>
    {inputs('L', 'b', 'h', 'fc', 'fy', 'recubrimiento', 'estribo', 'diametro')}
    <Titulo n="02">Flexión</Titulo>
    {inputs('Mu')}
    <Text>Deje las barras en blanco para calcular la cantidad.</Text>
    {inputs('barras')}
    <Resumen memoria={flexion} salida={f} />
    <Titulo n="03">Cortante</Titulo>
    {inputs('Vu', 'fyt', 'ramas')}
    <Resumen memoria={cortante} salida={c} />
    {error && f.ok && c.ok && <Mensajes mensajes={[error]} error />}
    {armado && <>
      <BotonesPlano {...props} accion="viga" titulo="Plano de la viga"
        generarHtml={meta => planoVigaHtml(armado, meta)} generarDxf={meta => planoVigaDxf(armado, meta)}
        nombreDxf={() => nombreDxf('Viga', 'V-01', new Date())} />
      <Boton texto="Planilla de aceros (CSV)" acento={props.acento} deshabilitado={props.ocupado}
        onPress={() => props.pedirDescarga(csv, 'aceros-viga')} />
      <Text>La planilla no incluye anclajes, empalmes ni ganchos. Los agrega el calculista.</Text>
    </>}
  </ScrollView>;
}
