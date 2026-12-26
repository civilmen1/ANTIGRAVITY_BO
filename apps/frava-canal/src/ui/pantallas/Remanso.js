import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { svgPerfil, memoriaRemansoHtml } from '../../draw/perfilRemanso';
import { svgPlantaRemanso, laminaRemansoHtml, dxfRemanso } from '../../draw/planos';
import { vista3dRemanso } from '../../draw/vista3d';
import { BotonOptimizar } from '../optimizar';
import { VARIABLES_DISENO } from '../variablesDiseno';
import { BotonesMemoria, BotonesPlano, nombreDxf } from '../documento';
import { cambiarUnidadPendiente } from '../formulario';
import { calcularRemansoUI, camposRemanso, INICIAL_REMANSO } from '../herramientas';
import { Opciones, Titulo } from '../piezas';
import { PanelDiseno } from '../panelEsquema';
import { useTema, crearEstilos, F } from '../tema';
import { CAMPOS_CANAL, DatosNumericos, formato, Mensajes, OPCIONES_SECCION, Resultados, useHerramienta } from './Resalto';

const SECCIONES = OPCIONES_SECCION.filter(([tipo]) => tipo !== 'parabolica');
const UNIDADES = ['m/m', '%', '‰'].map((unidad) => [unidad, unidad]);
const ETIQUETAS = {
  ...CAMPOS_CANAL,
  n: ['Rugosidad de Manning n'],
  S0: ['Pendiente S₀', undefined, { teclado: 'numbers-and-punctuation' }],
  y1: ['Tirante inicial y₁', 'm'],
  y2: ['Tirante final y₂', 'm'],
  dx: ['Paso Δx', 'm', { teclado: 'numbers-and-punctuation', ayuda: 'Δx negativo = hacia aguas arriba' }],
  tramos: ['Número de tramos', undefined, { teclado: 'number-pad' }],
};

function TablaTramos({ filas }) {
  const { s } = useTema(estilos);
  return (
    <ScrollView horizontal><View style={s.tabla}>
      <View style={s.fila}>
        {['Tramo', 'x (m)', 'y (m)', 'Δx (m)'].map((titulo) => <Text key={titulo} style={s.cabecera}>{titulo}</Text>)}
      </View>
      {filas.map(({ x, y, dx }, i) => i % 5 === 0 || i === filas.length - 1 ? (
        <View key={i} style={s.fila}>
          {[i, formato(x, 2), formato(y), formato(dx, 2)].map((valor, columna) => (
            <Text key={columna} style={s.celda}>{valor}</Text>
          ))}
        </View>
      ) : null)}
    </View></ScrollView>
  );
}

function calcular(d) {
  const r = calcularRemansoUI(d);
  return { ...r, avisos: r.aviso ? [r.aviso] : [] };
}

export default function Remanso(props) {
  const { s } = useTema(estilos);
  const { acento, cabecera } = props;
  const { d, r, set, setD } = useHerramienta(INICIAL_REMANSO, calcular);
  const campos = camposRemanso(d);
  const cambiarUnidad = (unidad) => setD((prev) => ({
    ...prev, unidadPendiente: unidad,
    S0: cambiarUnidadPendiente({ S: prev.S0, unidadPendiente: prev.unidadPendiente }, unidad).S,
  }));
  return (
    <PanelDiseno acento={acento} cabecera={cabecera} valido={r.ok} vistas={[
      { id: '3d', etiqueta: '3D', generar: (opciones) => vista3dRemanso(r, opciones) },
      { id: 'planta', etiqueta: 'Planta', generar: () => svgPlantaRemanso(r) },
      { id: 'seccion', etiqueta: 'Perfil', generar: () => svgPerfil(r) },
    ]} datos={<>
      <Titulo n="01">Datos de remanso</Titulo>
      <Opciones acento={acento} valor={d.seccion} onChange={set('seccion')} opciones={SECCIONES} />
      <DatosNumericos campos={campos.slice(0, 3)} etiquetas={ETIQUETAS} d={d} set={set} />
      <Text style={s.etiqueta}>Unidad de pendiente</Text>
      <Opciones acento={acento} valor={d.unidadPendiente} onChange={cambiarUnidad} opciones={UNIDADES} />
      <DatosNumericos campos={campos.slice(3, -2)} etiquetas={ETIQUETAS} d={d} set={set} />
      <Text style={s.etiqueta}>Método</Text>
      <Opciones acento={acento} valor={d.metodo} onChange={set('metodo')}
        opciones={[['directo', 'Directo: hasta y₂'], ['tramosFijos', 'Tramos fijos: Δx']]} />
      <DatosNumericos campos={campos.slice(-2)} etiquetas={ETIQUETAS} d={d} set={set} />

    </>}>
      <Titulo n="02">Resultados</Titulo>
      {r.ok ? (
        <>
          <Resultados valores={[
            ['Perfil', r.perfil.tipo + r.perfil.zona], ['Tirante normal yn', formato(r.yn), 'm'],
            ['Tirante crítico yc', formato(r.yc), 'm'], ['Longitud L', formato(r.L, 2), 'm'],
          ]} />
          <Mensajes mensajes={r.avisos} />
          <TablaTramos filas={r.filas} />
        </>
      ) : <Mensajes mensajes={r.errores} error />}
      <BotonOptimizar acento={acento} d={d} setD={setD} calcular={calcular}
        resultadoActual={r} variables={VARIABLES_DISENO.remanso(d)} etiquetas={ETIQUETAS} />
      <BotonesMemoria {...props} accion="memoria-remanso" titulo="Memoria de remanso"
        deshabilitado={!r.ok} generar={(meta) => memoriaRemansoHtml(r, meta)} />
      <BotonesPlano {...props} accion="remanso" titulo="Plano de remanso"
        deshabilitado={!r.ok} generarHtml={(meta) => laminaRemansoHtml(r, meta).html}
        generarDxf={(meta) => dxfRemanso(r, meta)} nombreDxf={() => nombreDxf('remanso', 'RM-01', new Date())} />
    </PanelDiseno>
  );
}

const estilos = crearEstilos((C) => ({
  etiqueta: { fontFamily: F.textoB, fontSize: 12, color: C.tinta, marginBottom: 4 },
  tabla: { backgroundColor: C.blanco, width: 416, borderWidth: 1, borderColor: C.linea },
  fila: { flexDirection: 'row', borderBottomWidth: 1, borderColor: C.linea },
  cabecera: { flex: 1, padding: 6, fontFamily: F.textoB, color: C.tinta },
  celda: { flex: 1, padding: 6, fontFamily: F.mono, color: C.tinta, fontSize: 12 },
}));
