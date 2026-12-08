import React, { useCallback, useMemo, useState } from 'react';
import { DatosNumericos, Mensajes, Resultados } from '../../../../frava-canal/src/ui/pantallas/Resalto';
import { Campo, Opciones, Titulo } from '../../../../frava-canal/src/ui/piezas';
import { PanelDiseno } from '../../../../frava-canal/src/ui/panelEsquema';
import { BotonOptimizar } from '../../../../frava-canal/src/ui/optimizar';
import { BotonesMemoria } from '../../../../frava-canal/src/ui/documento';
import { calcularSanitario, leerSanitario, DIAMETROS, METODOS, ROTULO, UNIONES } from '../../calc/sanitario';
import { vistaPlantaSanitario, vistaPerfilSanitario, vistaSeccionSanitario } from '../../draw/esquemasSanitario';
import { formatoBO } from '../../draw/perfilAduccion';
import { memoriaSanitarioHtml, TITULO } from '../../draw/memoriaSanitario';
import { valoresNumericos } from '../datosPoblacion';
import { variablesSanitario } from '../variablesDiseno';
import { conSugerencia } from './Tanque';

const INICIAL = {
  camaras: '', tramos: '', P: '', Dot: '', C: '80', CE: '10', QDC: '', Dmin: '100',
  k1: '', k2: '', metodo: 'harmon', freatico: 'bajo', union: 'plasticoGoma', limpieza: 'manual',
};
const ETIQUETAS = {
  P: ['Población de diseño', 'hab'],
  Dot: ['Dotación futura', 'l/hab·d'],
  C: ['Retorno C', '%'],
  CE: ['Conexiones erradas', '%'],
  QDC: ['Descargas sin cámara asignada', 'l/s'],
  Dmin: ['Diámetro mínimo', 'mm', { ayuda: '100 mm según NB 688:2007. Un mínimo mayor es un criterio local.' }],
  k1: ['Coeficiente diario k1'],
  k2: ['Coeficiente horario k2'],
};
const NOMBRES_CAUDAL = [
  ['QMD', 'Caudal medio diario'], ['QMH', 'Caudal máximo horario'], ['Qinf', 'Infiltración'],
  ['QCE', 'Conexiones erradas'], ['QDC', 'Descargas concentradas'], ['QDT', 'Caudal de diseño'],
];

export default function Sanitario(props) {
  const { acento, cabecera, poblacion } = props;
  const [d, setD] = useState(INICIAL);
  const [diametros, setDiametros] = useState(() => new Map());
  const [seccion, setSeccion] = useState(null);
  const set = (campo) => (valor) => setD((previo) => ({ ...previo, [campo]: valor }));
  const red = useMemo(() => leerSanitario(d.camaras, d.tramos), [d.camaras, d.tramos]);
  const camposDiametro = useMemo(() => red.tramos.map((t, i) => ({ id: t.id, campo: `diametro${i}` })), [red]);
  const entrada = useMemo(() => ({ ...d, ...Object.fromEntries(
    camposDiametro.map(({ id, campo }) => [campo, diametros.get(id) ?? ''])) }), [d, diametros, camposDiametro]);
  const calcular = useCallback((datos) => calcularSanitario({
    ...red, ...datos, camaras: red.camaras, tramos: red.tramos, poblacion,
    ...valoresNumericos(datos, Object.keys(ETIQUETAS)),
    diametrosPorTramo: Object.fromEntries(camposDiametro.filter(({ campo }) => datos[campo])
      .map(({ id, campo }) => [id, Number(datos[campo])])),
  }), [red, camposDiametro, poblacion]);
  const r = useMemo(() => calcular(entrada), [calcular, entrada]);
  const tramo = r.tramos.find((t) => t.id === seccion) ?? r.tramos[0];
  const etiquetas = {
    ...ETIQUETAS,
    P: conSugerencia(ETIQUETAS.P, poblacion?.Pf),
    Dot: conSugerencia(ETIQUETAS.Dot, poblacion?.Df),
    k1: conSugerencia(ETIQUETAS.k1, poblacion?.entrada?.k1),
    k2: conSugerencia(ETIQUETAS.k2, poblacion?.k2),
    ...Object.fromEntries(camposDiametro.map(({ id, campo }) => [campo, [`Ø ${id}`, 'mm']])),
  };
  const actualizar = (fn) => {
    const datos = fn(entrada);
    setD((viejo) => ({ ...viejo, C: datos.C, CE: datos.CE }));
    setDiametros(new Map(camposDiametro.map(({ id, campo }) => [id, datos[campo]])));
  };
  return (
    <PanelDiseno acento={acento} cabecera={cabecera} valido={r.ok} vistas={[
      { id: 'planta', etiqueta: 'Planta', generar: () => vistaPlantaSanitario(r) },
      { id: 'perfil', etiqueta: 'Perfil', generar: () => vistaPerfilSanitario(r) },
      { id: 'seccion', etiqueta: 'Sección', generar: () => vistaSeccionSanitario(tramo) },
    ]}>
      <Mensajes mensajes={[ROTULO]} />
      <Titulo>Red de colectores</Titulo>
      <Campo etiqueta="Cámaras" valor={d.camaras} onChange={set('camaras')} teclado="default"
        multiline numberOfLines={5} textAlignVertical="top" ayuda="id x y cotaTerreno [descarga en l/s]" />
      <Campo etiqueta="Tramos" valor={d.tramos} onChange={set('tramos')} teclado="default"
        multiline numberOfLines={5} textAlignVertical="top" ayuda="id cámaraA cámaraB [longitud en m] [P peatonal | V vehicular]" />
      <Titulo>Caudales de diseño</Titulo>
      <Opciones opciones={METODOS} valor={d.metodo} onChange={set('metodo')} acento={acento} />
      <DatosNumericos campos={['P', 'Dot', 'C', 'CE', 'QDC', 'Dmin', ...(d.metodo === 'k1k2' ? ['k1', 'k2'] : [])]}
        etiquetas={etiquetas} d={d} set={set} />
      <Opciones opciones={UNIONES} valor={d.union} onChange={set('union')} acento={acento} />
      <Opciones opciones={[['bajo', 'Freático bajo'], ['alto', 'Freático alto']]}
        valor={d.freatico} onChange={set('freatico')} acento={acento} />
      <Opciones opciones={[['manual', 'Limpieza manual'], ['mecanica', 'Limpieza mecánica']]}
        valor={d.limpieza} onChange={set('limpieza')} acento={acento} />
      {r.caudales?.ok && <Resultados valores={[
        ...NOMBRES_CAUDAL.map(([campo, nombre]) => [nombre, formatoBO(r.caudales[campo], 3), 'l/s']),
        ['Caudal unitario total', formatoBO(r.caudales.q, 6), 'l/(s·m)'],
      ]} />}
      {!!camposDiametro.length && <Titulo>Diámetros por tramo</Titulo>}
      {camposDiametro.map(({ id, campo }) => (
        <React.Fragment key={campo}>
          <Titulo>{id}</Titulo>
          <Opciones opciones={[['', 'Automático'], ...DIAMETROS.map((mm) => [String(mm), `${mm} mm`])]}
            valor={entrada[campo]} acento={acento} onChange={(valor) => setDiametros((previo) => new Map(previo).set(id, valor))} />
        </React.Fragment>
      ))}
      {tramo && r.ok && <>
        <Titulo>Tramo para la sección</Titulo>
        <Opciones opciones={r.tramos.map((t) => [t.id, t.id])} valor={tramo.id} onChange={setSeccion} acento={acento} />
      </>}
      <Mensajes mensajes={r.errores} error />
      <Mensajes mensajes={r.avisos} />
      {!!camposDiametro.length && <BotonOptimizar acento={acento} d={entrada} calcular={calcular}
        resultadoActual={r} setD={actualizar} variables={variablesSanitario(red.tramos)} etiquetas={etiquetas} />}
      <BotonesMemoria {...props} accion="memoria-sanitario" titulo={TITULO}
        deshabilitado={!r.ok} generar={(meta) => memoriaSanitarioHtml(r, meta)} />
    </PanelDiseno>
  );
}
