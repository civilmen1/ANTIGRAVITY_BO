import React from 'react';
import { Text, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { Boton, Campo, Opciones, Titulo } from '../../../../frava-canal/src/ui/piezas';
import { C, E } from '../../../../frava-canal/src/ui/tema';
import { inicial } from '../datos';
import { camposPiso, filasPiso, tablasPiso, memoriaPisoHtml } from '../../draw/memoriaPiso';
import { filasCargas, csvCargas, importarCargas, unidades } from '../../draw/cargasPiso';
import { altoPlanta, plantaPiso, seccionPiso, curvaPiso } from '../../draw/graficosPiso';
import CalculoPavimento, { Cuadro, usePavimento } from './CalculoPavimento';
import Planilla from './Planilla';

const tipos = [['puntual', 'Puntual'], ['lineal', 'Lineal'], ['uniforme', 'Uniforme']];
const posiciones = [['interior', 'Interior'], ['borde', 'Borde'], ['junta', 'Junta'], ['esquina', 'Esquina']];
const clases = [['estanteria', 'Estantería definida'], ['dinamica', 'Dinámica'], ['otra', 'Otra']];
const defectos = { lado: 100, placa: 0, separacion: 300, e: 5, fy: 500, f: 1.5 };

function campos(datos, claves, editar) {
  return claves.map(k => <Campo key={k} etiqueta={camposPiso[k][0]} unidad={camposPiso[k][1]}
    valor={String(datos[k] ?? defectos[k] ?? '')} onChange={v => editar({ [k]: v })} />);
}

function Carga({ c, i, acento, reemplazar, quitar }) {
  const editar = cambios => reemplazar({ ...c, ...cambios });
  const { tipo, apoyos = 1, ubicacion = 'interior' } = c;
  const puntual = tipo === 'puntual';
  const lugares = posiciones.filter(([lugar]) => {
    if (apoyos === 4) return lugar === 'interior';
    return lugar !== 'esquina' || (puntual && apoyos === 1);
  });
  return <View style={{ borderTopWidth: 1, borderColor: C.linea, paddingTop: E.medio }}>
    <Campo etiqueta={'Carga ' + (i + 1)} teclado="default" valor={c.nombre ?? ''} onChange={nombre => editar({ nombre })} />
    <Opciones acento={acento} valor={tipo} opciones={tipos} onChange={nuevo => {
      if (nuevo !== tipo) reemplazar({ nombre: c.nombre ?? '', clase: c.clase ?? 'otra', tipo: nuevo, valor: '' });
    }} />
    <Campo etiqueta={puntual ? 'Carga por apoyo' : 'Carga'} unidad={unidades[tipo]}
      valor={String(c.valor)} onChange={valor => editar({ valor })} />
    <Opciones acento={acento} valor={c.clase ?? 'otra'} opciones={clases} onChange={clase => editar({ clase })} />
    {puntual && <>
      <Opciones acento={acento} valor={apoyos} opciones={[[1, '1 apoyo'], [2, '2 apoyos'], [4, '4 apoyos']]}
        onChange={cantidad => {
          const { x, y, ...resto } = c;
          reemplazar({ ...resto, apoyos: cantidad,
            ubicacion: cantidad === 4 || (cantidad === 2 && ubicacion === 'esquina') ? 'interior' : ubicacion,
            ...(cantidad > 1 ? { x: x ?? '' } : {}), ...(cantidad === 4 ? { y: y ?? '' } : {}) });
        }} />
      {campos(c, ['lado', 'placa', ...(apoyos > 1 ? ['x'] : []), ...(apoyos === 4 ? ['y'] : [])], editar)}
    </>}
    {tipo !== 'uniforme' && <Opciones acento={acento} opciones={lugares} valor={ubicacion}
      onChange={ubicacion => editar({ ubicacion })} />}
    <Boton secundario texto={'Quitar carga ' + (i + 1)} onPress={quitar} />
  </View>;
}

function Detalle({ e, r }) {
  const [flexion, punzon] = r.cargas ? tablasPiso(r) : [];
  return <>
    {r.cargas && <>
      <Titulo>Planta por carga</Titulo>
      <SvgXml xml={plantaPiso(r.cargas)} width="100%" height={altoPlanta(r.cargas)} />
      <Titulo>Sección esquemática</Titulo>
      <SvgXml xml={seccionPiso(e, r)} width="100%" height={r.h * 0.21 + 72} />
      <Titulo>Flexión por carga</Titulo>
      <Cuadro filas={flexion} />
      {punzon.length > 1 && <>
        <Titulo>Punzonamiento por apoyo (kN)</Titulo>
        <Cuadro filas={punzon} />
      </>}
    </>}
    <Titulo>Relación según el espesor</Titulo>
    <Text>El límite es 1. Se omiten los espesores con geometría no válida.</Text>
    <SvgXml xml={curvaPiso(r)} width="100%" height={210} />
  </>;
}

export default function Piso(props) {
  const { d, cambiar, calculo } = usePavimento('piso');
  const { acento } = props;
  const { junta, retraccion, cargas, modo = 'verificar' } = d;
  const actualizar = cambios => cambiar(prev => ({ ...prev, ...cambios }));
  const editarJunta = valores => actualizar({ junta: { ...junta, ...valores } });
  return <CalculoPavimento {...props} tipo="piso" calculo={calculo} filas={filasPiso} memoria={memoriaPisoHtml}
    detalle={r => <Detalle e={calculo.entrada} r={r} />}>
    <Opciones acento={acento} opciones={[['verificar', 'Verificar'], ['dimensionar', 'Buscar espesor']]}
      valor={modo} onChange={modo => actualizar({ modo, h: modo === 'dimensionar' ? null : d.h ?? calculo.resultado?.h ?? '' })} />
    {modo === 'verificar' && campos(d, ['h'], actualizar)}
    {campos(d, ['fck', 'k', 'fR1', 'fR4'], actualizar)}
    <Titulo>Junta y pasadores</Titulo>
    <Opciones acento={acento} opciones={[['sin', 'Sin junta'], ['serrada', 'Serrada'], ['dilatacion', 'Dilatación']]}
      valor={junta?.tipo ?? 'sin'} onChange={tipo => actualizar({ junta: tipo === 'sin' ? null
        : { ...(junta ?? inicial.piso.junta), tipo, pasador: junta?.pasador ?? (tipo === 'dilatacion' ? 20 : null) } })} />
    {junta?.tipo === 'serrada' && <Opciones acento={acento} opciones={[[true, 'Con pasador'], [false, 'Sin pasador']]}
      valor={junta.pasador != null} onChange={v => v ? editarJunta({ pasador: junta.pasador ?? 16 }) : actualizar({ junta: { tipo: 'serrada' } })} />}
    {junta?.pasador != null && campos(junta, ['pasador', 'separacion', 'e'], editarJunta)}
    <Titulo>Acero equivalente de retracción</Titulo>
    <Opciones acento={acento} opciones={[[true, 'Calcular'], [false, 'Omitir']]} valor={!!retraccion}
      onChange={v => actualizar({ retraccion: v ? retraccion ?? inicial.piso.retraccion : null })} />
    {retraccion && campos(retraccion, ['L', 'fy', 'f'], valores => actualizar({ retraccion: { ...retraccion, ...valores } }))}
    <Titulo>Cargas</Titulo>
    {cargas.map((c, i) => <Carga key={i} c={c} i={i} acento={acento}
      reemplazar={nueva => actualizar({ cargas: cargas.map((x, j) => i === j ? nueva : x) })}
      quitar={() => actualizar({ cargas: cargas.filter((_, j) => i !== j) })} />)}
    <Boton texto="Agregar carga" acento={acento} deshabilitado={cargas.length >= 20}
      onPress={() => actualizar({ cargas: [...cargas, { tipo: 'puntual', valor: '' }] })} />
    <Planilla {...props} hoja="CARGAS" titulo="Planilla de cargas" ejemplo={inicial.piso.cargas}
      ayuda="Valor en kN por apoyo, kN/m para lineal o kN/m² para uniforme. Dimensiones en mm. Conserva el orden de la plantilla."
      filasDatos={filasCargas} leer={importarCargas} importar={cargas => actualizar({ cargas })}
      csv={() => csvCargas(calculo.entrada.cargas)} archivoCsv="piso-cargas.csv" habilitado={calculo.ok} />
  </CalculoPavimento>;
}
