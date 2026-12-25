import React, { useCallback, useMemo, useState } from 'react';
import { DatosNumericos, Mensajes, Resultados } from '../../../../frava-canal/src/ui/pantallas/Resalto';
import { Opciones, Titulo } from '../../../../frava-canal/src/ui/piezas';
import { PanelDiseno } from '../../../../frava-canal/src/ui/panelEsquema';
import { BotonOptimizar } from '../../../../frava-canal/src/ui/optimizar';
import { BotonesMemoria, BotonesPlano, nombreDxf } from '../../../../frava-canal/src/ui/documento';
import { calcularSanitario, DIAMETROS, METODOS, ROTULO, UNIONES } from '../../calc/sanitario';
import { vistaPlantaSanitario, vistaPerfilSanitario, vistaSeccionSanitario } from '../../draw/esquemasSanitario';
import { caminoColector, codigoColector, dxfColector, laminaColectorHtml, particionarColector } from '../../draw/laminaColector';
import { PROYECTO_SANITARIO, entradaMemoria } from '../../draw/documentoAgua';
import { CODIGO_CAMARA, elegirCamara, laminaCamaraHtml, dxfCamara } from '../../draw/laminaCamara';
import { vista3dCamara } from '../../draw/vista3dCamara';
import { formatoBO } from '../../draw/perfilAduccion';
import { memoriaSanitarioHtml, TITULO } from '../../draw/memoriaSanitario';
import { valoresNumericos } from '../datosPoblacion';
import { variablesSanitario } from '../variablesDiseno';
import { conSugerencia } from './Tanque';
import Exportaciones from '../Exportaciones';
import TablaPuntos, { cambiarCelda } from '../TablaPuntos';
import { BASE, EXTRAS, leerTablaPuntos, aSanitario } from '../../calc/tablaPuntos';

const INICIAL = {
  filas: [], P: '', Dot: '', C: '80', CE: '10', QDC: '', Dmin: '100',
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
// App proporciona el proyecto general cuando el usuario deja el nombre vacío.
const metaSanitaria = (meta) => ({
  ...meta, proyecto: !meta.proyecto || meta.proyecto === 'Sistema de agua potable' ? PROYECTO_SANITARIO : meta.proyecto,
});
const NOMBRES_CAUDAL = [
  ['QMD', 'Caudal medio diario'], ['QMH', 'Caudal máximo horario'], ['Qinf', 'Infiltración'],
  ['QCE', 'Conexiones erradas'], ['QDC', 'Descargas concentradas'], ['QDT', 'Caudal de diseño'],
];

export default function Sanitario(props) {
  const { acento, cabecera, poblacion } = props;
  const [d, setD] = useState(INICIAL);
  const [seccion, setSeccion] = useState(null);
  const [camara, setCamara] = useState(null);
  const [inicio, setInicio] = useState('');
  const [hoja, setHoja] = useState(1);
  const set = (campo) => (valor) => setD((previo) => ({ ...previo, [campo]: valor }));
  const tabla = useMemo(() => leerTablaPuntos(d.filas, { extras: EXTRAS.sanitario }), [d.filas]);
  const red = useMemo(() => aSanitario(tabla), [tabla]);
  const camposDiametro = useMemo(() => red.tramos.map((t, i) => ({ id: t.id, campo: `diametro${i}` })), [red]);
  const entrada = useMemo(() => ({ ...d, ...Object.fromEntries(
    camposDiametro.map(({ id, campo }) => [campo, String(red.diametrosPorTramo[id] ?? '')])) }), [d, red, camposDiametro]);
  const calcular = useCallback((datos) => calcularSanitario({
    ...red, ...datos, camaras: red.camaras, tramos: red.tramos, poblacion,
    ...valoresNumericos(datos, Object.keys(ETIQUETAS)),
    diametrosPorTramo: Object.fromEntries(camposDiametro.filter(({ campo }) => datos[campo])
      .map(({ id, campo }) => [id, Number(datos[campo])])),
  }), [red, camposDiametro, poblacion]);
  const r = useMemo(() => calcular(entrada), [calcular, entrada]);
  const c = r.caudales ?? {};
  const datosMemoria = () => entradaMemoria('sanitario', d.filas, d, {
    ...Object.fromEntries(Object.entries(ETIQUETAS).map(([campo, [nombre, unidad]]) =>
      [campo, [nombre, unidad, {
        P: c.P, Dot: c.Dot, C: c.C * 100, CE: c.CE * 100, QDC: 0,
        Dmin: INICIAL.Dmin, k1: c.k1, k2: c.k2,
      }[campo], campo === 'Dmin' ? r.citas.hidraulica : r.citas.caudales]])),
    metodo: ['Método de punta', '', INICIAL.metodo, r.citas.caudales],
    freatico: ['Nivel freático', '', INICIAL.freatico, r.citas.caudales],
    union: ['Unión', '', INICIAL.union, r.citas.caudales],
    limpieza: ['Limpieza', '', INICIAL.limpieza, r.citas.distancia],
  }, INICIAL);
  const elegida = elegirCamara(r, camara)?.id;
  const tramo = r.tramos.find((t) => t.id === seccion) ?? r.tramos[0];
  const origen = r.tramos.some((t) => t.a === inicio) ? inicio : '';
  const redPerfil = useMemo(() => ({ ...r, tramos: caminoColector(r, origen) }), [r, origen]);
  const hojas = useMemo(() => r.ok ? particionarColector(r, { ...props.meta, inicio: origen }) : [],
    [r, origen, props.meta]);
  const numeroHoja = hojas.some((h) => h.numero === hoja) ? hoja : 1;
  const etiquetas = {
    ...ETIQUETAS,
    P: conSugerencia(ETIQUETAS.P, poblacion?.Pf),
    Dot: conSugerencia(ETIQUETAS.Dot, poblacion?.Df),
    k1: conSugerencia(ETIQUETAS.k1, poblacion?.entrada?.k1),
    k2: conSugerencia(ETIQUETAS.k2, poblacion?.k2),
    ...Object.fromEntries(camposDiametro.map(({ id, campo }) => [campo, [`Ø ${id}`, 'mm']])),
  };
  const filaOrigen = (id) => d.filas.findIndex((fila) => fila[0]?.trim() === red.tramos.find((t) => t.id === id)?.a);
  const columnaDiametro = BASE.length + EXTRAS.sanitario.findIndex(([campo]) => campo === 'diametro');
  const actualizar = (fn) => {
    const datos = fn(entrada);
    const filas = camposDiametro.reduce((actuales, { id, campo }) =>
      datos[campo] === entrada[campo] ? actuales : cambiarCelda(actuales, filaOrigen(id), columnaDiametro, datos[campo]), d.filas);
    setD({ ...d, C: datos.C, CE: datos.CE, filas });
  };
  return (
    <PanelDiseno avisoInicial="Completa la red de colectores y los caudales para ver el esquema."
      acento={acento} cabecera={cabecera} valido={r.ok} vistas={[
      { id: '3d', etiqueta: '3D cámara', generar: (opciones) => vista3dCamara(r, elegida, opciones) },
      { id: 'planta', etiqueta: 'Planta', generar: () => vistaPlantaSanitario(r) },
      { id: 'perfil', etiqueta: 'Perfil', generar: () => vistaPerfilSanitario(redPerfil) },
      { id: 'seccion', etiqueta: 'Sección', generar: () => vistaSeccionSanitario(tramo) },
    ]} datos={<>
      <Mensajes mensajes={[ROTULO]} />
      <Titulo>Red de colectores</Titulo>
      <TablaPuntos {...props} tipo="sanitario" filas={d.filas} onChange={set('filas')} tabla={tabla}
        errores={red.errores} avisos={red.avisos} />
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
            valor={entrada[campo]} acento={acento} onChange={(valor) => set('filas')(cambiarCelda(d.filas, filaOrigen(id), columnaDiametro, valor))} />
        </React.Fragment>
      ))}
      {tramo && r.ok && <>
        <Titulo>Tramo para la sección</Titulo>
        <Opciones opciones={r.tramos.map((t) => [t.id, t.id])} valor={tramo.id} onChange={setSeccion} acento={acento} />
      </>}
      {r.ok && <>
        <Titulo>Cámara de inspección en 3D</Titulo>
        <Opciones opciones={r.camaras.map((c) => [c.id, c.id])}
          valor={elegida}
          onChange={setCamara} acento={acento} />
        <Titulo>Cámara de inicio del perfil</Titulo>
        <Opciones opciones={[['', 'Colector más largo'], ...r.tramos.map((t) => [t.a, t.a])]}
          valor={origen} onChange={(valor) => { setInicio(valor); setHoja(1); }} acento={acento} />
      </>}
    </>}>
      <Mensajes mensajes={r.errores.filter((error) => !red.errores.includes(error))} error />
      <Mensajes mensajes={r.avisos} />
      {!!camposDiametro.length && <BotonOptimizar acento={acento} d={entrada} calcular={calcular}
        resultadoActual={r} setD={actualizar} variables={variablesSanitario(red.tramos)} etiquetas={etiquetas} />}
      <BotonesMemoria {...props} accion="memoria-sanitario" titulo={TITULO}
        deshabilitado={!r.ok} generar={(meta) => memoriaSanitarioHtml(r, metaSanitaria(meta), datosMemoria())} />
      {hojas.length > 1 && <>
        <Titulo>Hoja para el DXF</Titulo>
        <Opciones opciones={hojas.map(({ numero }) => [numero, codigoColector(numero)])}
          valor={numeroHoja} onChange={setHoja} acento={acento} />
      </>}
      <BotonesPlano {...props} accion="colector" titulo="Perfil longitudinal del colector" deshabilitado={!r.ok}
        generarHtml={(meta) => laminaColectorHtml(r, { ...metaSanitaria(meta), inicio: origen }).html}
        generarDxf={(meta) => dxfColector(r, { ...metaSanitaria(meta), inicio: origen }, numeroHoja)}
        nombreDxf={() => nombreDxf('colector', codigoColector(numeroHoja), new Date())} />
      <Titulo>Lámina cámara</Titulo>
      <BotonesPlano {...props} accion="camara" titulo="Lámina cámara" deshabilitado={!r.ok}
        generarHtml={(meta) => laminaCamaraHtml(r, metaSanitaria(meta), elegida)}
        generarDxf={(meta) => dxfCamara(r, metaSanitaria(meta), elegida)}
        nombreDxf={() => nombreDxf('camara', CODIGO_CAMARA, new Date())} />
      <Exportaciones {...props} tipo="sanitario" r={r} tabla={tabla} prepararMeta={metaSanitaria} />
    </PanelDiseno>
  );
}
