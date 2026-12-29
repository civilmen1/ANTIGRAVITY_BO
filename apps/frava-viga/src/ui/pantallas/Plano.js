import PanelViga from '../PanelViga';
import React from 'react';
import { Texto, Boton, Opciones, Titulo } from '../../../../frava-canal/src/ui/piezas';
import { DatosNumericos, Mensajes, Resultados, useHerramienta } from '../../../../frava-canal/src/ui/pantallas/Resalto';
import { BotonesPlano, nombreDxf } from '../../../../frava-canal/src/ui/documento';
import { escribirTexto } from '../../../../frava-canal/src/data/almacen';
import { compartir } from '../../../../frava-canal/src/data/compartir';
import { valoresNumericos } from '../../../../frava-agua/src/ui/datosPoblacion';
import { calcular, calcularSeccion, campos, camposForma, inicial, inicialV2, textoViga } from '../datos';
import { flexion } from '../../draw/memoriaFlexion';
import { flexionT } from '../../draw/memoriaFlexionT';
import { OBRAS } from '../menu';
import { cortante } from '../../draw/memoriaCortante';
import { estado } from '../../draw/documentoViga';
import { armadoViga, acerosVigaCsv, cortanteAlma } from '../../draw/acerosViga';
import { planoVigaDxf, planoVigaHtml } from '../../draw/planosViga';

const ejemplo = { L: inicial.flecha.L, ...inicial.flexion, barras: '', ...inicial.cortante };

const origenes = OBRAS.filter(o => ['flexion', 'flexionT'].includes(o.id)).map(o => [o.id, o.titulo]);
const formas = [['rectangular', 'Rectangular'], ['T', 'T'], ['L', 'L'], ['aislada', 'T aislada']];
const { Vu, fyt, ramas } = inicial.cortante;
const ejemploT = { ...inicialV2.flexionT, b: inicialV2.flexionT.bw, bf: 600, n1: '', n2: '', Vu, fyt, ramas };

function calcularPlano(datos) {
  const { L, Mu, barras, Vu, fyt, ramas, ...seccion } = datos;
  const f = datos.forma ? calcularSeccion('flexionT', datos) : calcular('flexion', { ...seccion, Mu, barras });
  const luz = valoresNumericos({ L }, ['L']).L;
  let c;
  try {
    const base = datos.forma ? cortanteAlma(f, datos) : { ...seccion, Vu, fyt, ramas };
    c = calcular('cortante', base);
    return { f, c, luz, armado: armadoViga(luz, f, c) };
  } catch (error) {
    return { f, c, luz, error: error.message };
  }
}

function Resumen({ memoria, salida }) {
  const { resultado, ok, avisos, errores } = salida;
  return <>
    <Mensajes mensajes={errores} error />
    {ok && <>
      <Texto>{estado(resultado.cumple)}</Texto>
      <Resultados valores={memoria.filas(resultado)} />
    </>}
    <Mensajes mensajes={avisos} />
  </>;
}

export default function Plano(props) {
  const [origen, setOrigen] = React.useState('flexion');
  const simple = useHerramienta(ejemplo, calcularPlano);
  const capas = useHerramienta(ejemploT, calcularPlano);
  const conCapas = origen === 'flexionT';
  const { d, set, r: { f, c, luz, armado, error } } = conCapas ? capas : simple;
  const texto = textoViga(d);
  const inputs = (...lista) => <DatosNumericos campos={lista} etiquetas={campos} d={texto} set={set} />;
  const caso = { ...f, entrada: { ...f.entrada, L: Number.isFinite(luz) && luz > 0 ? luz : undefined }, armado, corte: c?.resultado };
  return <PanelViga tipo="plano" caso={caso} acento={props.acento} datos={<>
    {props.cabecera}
    <Titulo>Origen de la sección</Titulo>
    <Opciones opciones={origenes} valor={origen} onChange={setOrigen} acento={props.acento} />
    <Titulo n="01">Sección y materiales</Titulo>
    <Texto>Los valores iniciales son un ejemplo. Sustitúyalos por los datos del proyecto.</Texto>
    {conCapas && <Opciones opciones={formas} valor={d.forma} onChange={set('forma')} acento={props.acento} />}
    {inputs('L', ...camposForma(d.forma ?? 'rectangular').filter(k => k !== 'L'))}
    {inputs('fc', 'fy', 'recubrimiento', 'estribo', 'diametro')}
    {f.entrada.h > 900 && inputs('diametroPiel')}
    {conCapas && inputs('separacionCapas')}
    <Titulo n="02">Flexión</Titulo>
    {inputs('Mu')}
    <Texto>Deje las cantidades en blanco para calcular las barras.</Texto>
    {conCapas ? inputs('n1', 'n2') : inputs('barras')}
    <Resumen memoria={conCapas ? flexionT : flexion} salida={f} />
    <Titulo n="03">Cortante</Titulo>
    {inputs('Vu', 'fyt', 'ramas')}
  </>}>
    {c && <Resumen memoria={cortante} salida={c} />}
    {error && f.ok && (!c || c.ok) && <Mensajes mensajes={[error]} error />}
    {armado && <ExportarPlano {...props} armado={armado} />}
  </PanelViga>;
}

export function ExportarPlano({ armado, ...props }) {
  const csv = () => {
    const nombre = 'viga-aceros.csv';
    return compartir(escribirTexto(nombre, acerosVigaCsv(armado)),
      { nombre, mimeType: 'text/csv', titulo: 'Planilla de aceros' });
  };
  return <>
    <BotonesPlano {...props} principal accion="viga" titulo="Plano de la viga"
      generarHtml={meta => planoVigaHtml(armado, meta)} generarDxf={meta => planoVigaDxf(armado, meta)}
      nombreDxf={() => nombreDxf('Viga', 'V-01', new Date())} />
    <Boton texto="Planilla de aceros (CSV)" acento={props.acento} deshabilitado={props.ocupado}
      onPress={() => props.pedirDescarga(csv, 'aceros-viga')} />
    <Texto>La planilla no incluye anclajes, empalmes ni ganchos. Los agrega el calculista.</Texto>
  </>;
}
