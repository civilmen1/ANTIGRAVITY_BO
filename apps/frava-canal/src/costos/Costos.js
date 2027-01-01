import React, { useState } from 'react';
import { Alert, Platform, View } from 'react-native';
import { Texto, Boton, Campo, Opciones, Titulo } from '../ui/piezas';
import { BotonesMemoria } from '../ui/documento';
import { Mensajes } from '../ui/pantallas/Resalto';
import { esEjemplo, ejemplo as marcaEjemplo } from './datosCostos';
import { num } from '../draw/numero';
import { tablaAlternativas, decisionCostos, filasCostos, csvCostos } from './tablaCostos';
import { Cuadro } from './Cuadro';
import Planilla from './Planilla';

const etiquetas = {
  periodo: 'Período (años)', tasa: 'Tasa real anual (%)', tasaMin: 'Tasa mínima (%) · opcional',
  tasaMax: 'Tasa máxima (%) · opcional', fuenteTasa: 'Fuente y fecha de la tasa', moneda: 'Moneda',
  fecha: 'Fecha de los precios', fuente: 'Fuente de los precios', area: 'Área para capas (m²)',
  nombre: 'Nombre', inversion: 'Inversión directa', usuarioInicial: 'Usuario durante la construcción',
  mantenimiento: 'Mantenimiento anual', concepto: 'Concepto', espesor: 'Espesor (cm)', cantidad: 'Cantidad',
  unidad: 'Unidad', precio: 'Precio unitario', anio: 'Año', costo: 'Costo', usuario: 'Usuario', vida: 'Vida (años)',
};
function campos(datos, guardar, lista) {
  return lista.map(k => <Campo key={k} etiqueta={etiquetas[k]} valor={k === 'cantidad' && datos.clave && typeof datos[k] === 'number' ? num(datos[k]) : String(datos[k] ?? '')}
    teclado={['nombre', 'concepto', 'unidad', 'moneda', 'fecha', 'fuente', 'fuenteTasa'].includes(k) ? 'default' : 'decimal-pad'}
    onChange={v => guardar({ ...datos, [k]: v })} />);
}
function Lista({ partidas, espesores, filas, guardar }) {
  const tipo = partidas ? 'partida' : 'intervención';
  return <>
    {filas.map((f, i) => {
      const editar = valor => guardar(filas.map((x, j) => i === j ? valor : x));
      const capa = 'espesor' in f;
      return <View key={i}>
        {partidas && espesores && <Opciones valor={capa} opciones={[[true, 'Espesor'], [false, 'Cantidad']]}
          onChange={v => {
            if (v !== capa) editar({ concepto: f.concepto, precio: f.precio, [v ? 'espesor' : 'cantidad']: '' });
          }} />}
        {campos(f, editar, partidas ? ['concepto', ...(capa ? ['espesor'] : ['cantidad', 'unidad']), 'precio']
          : ['concepto', 'anio', 'costo', 'usuario', 'vida'])}
        {partidas && f.nota && <Texto>{f.nota}</Texto>}
        {partidas && capa && <Texto>Precio por m³</Texto>}
        <Boton texto={'Quitar ' + tipo} onPress={() => guardar(filas.filter((_, j) => i !== j))} />
      </View>;
    })}
    <Boton texto={'Agregar ' + tipo} onPress={() => guardar([...filas, espesores ? { espesor: '' } : {}])} />
  </>;
}
function Opcion({ a, espesores, guardar, quitar, acento }) {
  return <>
    {campos(a, guardar, ['nombre'])}
    {a.origen && !espesores ? <Texto>{a.cumple ? 'Cumple' : 'No cumple'}</Texto> :
      <Opciones acento={acento} opciones={[[true, 'Cumple'], [false, 'No cumple']]} valor={a.cumple}
      onChange={cumple => guardar({ ...a, cumple })} />}
    <Opciones acento={acento} opciones={[[false, 'Directa'], [true, 'Por partidas']]} valor={!!a.partidas}
      onChange={usar => {
        if (usar === !!a.partidas) return;
        const { partidas, inversion, ...resto } = a;
        guardar(usar ? { ...resto, partidas: [espesores ? { espesor: '' } : {}] } : resto);
      }} />
    {a.partidas ? <Lista partidas espesores={espesores} filas={a.partidas} guardar={partidas => guardar({ ...a, partidas })} />
      : campos(a, guardar, ['inversion'])}
    {campos(a, guardar, ['usuarioInicial', 'mantenimiento'])}
    <Titulo>Intervenciones</Titulo>
    <Lista filas={a.intervenciones ?? []} guardar={intervenciones => guardar({ ...a, intervenciones })} />
    {quitar && <Boton texto="Quitar alternativa" onPress={quitar} />}
  </>;
}

export function useCostos(configCostos) {
  const { vacio, llevarDiseno } = configCostos;
  const [costos, guardarCostos] = useState(vacio);
  return abrirObra => ({
    configCostos, costos,
    guardarCostos: d => guardarCostos(esEjemplo(costos) && d !== vacio ? { ...d, [marcaEjemplo]: true } : d),
    comparar: (tipo, entrada, resultado) => {
      const nuevo = llevarDiseno(costos, tipo, entrada, resultado);
      if (nuevo) guardarCostos(nuevo);
      else {
        const mensaje = configCostos.avisoLimite ?? 'Ya hay seis alternativas. Quita una antes de llevar otro diseño.';
        if (Platform.OS === 'web') window.alert(mensaje);
        else Alert.alert('Comparación económica', mensaje);
      }
      abrirObra('costos');
    },
  });
}

export default function Costos({ costos: d, guardarCostos, configCostos, ...props }) {
  const { Panel, archivos, calcular, importarCostos, memoriaCostosHtml, vacio, fhwa, origenes, procedencia, faltan, espesores } = configCostos;
  const [abierta, abrir] = useState(null);
  const ejemplo = esEjemplo(d);
  const caso = React.useMemo(() => calcular(d), [d]);
  const { entrada, resultado: r, errores, avisos, ok } = caso;
  const cambiar = alternativas => guardarCostos({ ...d, alternativas });
  function reemplazar() {
    const aceptar = () => {
      guardarCostos(ejemplo ? vacio : fhwa);
      abrir(null);
    };
    if (d === vacio || d === fhwa) return aceptar();
    const pregunta = '¿Reemplazar los datos ingresados?';
    if (Platform.OS === 'web') {
      if (window.confirm(pregunta)) aceptar();
    } else Alert.alert(pregunta, '', [{ text: 'Cancelar' }, { text: 'Reemplazar', onPress: aceptar }]);
  }
  const exportar = r && entrada.alternativas.map((a, i) => ({ ...a, inversion: r.alternativas[i].inversion }));
  return <Panel key={ejemplo ? "ejemplo" : "datos"} tipo="costos" caso={caso} acento={props.acento} datos={<>
    {props.cabecera}
    <Titulo n="01">Datos de entrada</Titulo>
    <Boton texto={ejemplo ? 'Vaciar datos' : 'Cargar ejemplo'} onPress={reemplazar} />
    <Texto>Ejemplo publicado en 1998 por la FHWA. Los importes del ejemplo no son precios de Bolivia.</Texto>
    {!ok && <Texto>Comparación económica no realizada · {d === vacio
      ? faltan
      : errores.slice(0, 3).map(x => x.split(' · ').slice(1).join(' · ')).join(' ')}</Texto>}
    {!ok && <Mensajes mensajes={avisos} />}
    {campos(d, guardarCostos, ['periodo', 'tasa', 'fuenteTasa', 'tasaMin', 'tasaMax'])}
    <Titulo>Precios constantes</Titulo>
    {campos(d.precios, precios => guardarCostos({ ...d, precios }), ['moneda', 'fecha', 'fuente'])}
    {espesores && campos(d, guardarCostos, ['area'])}
    <Titulo>Alternativas</Titulo>
    <Texto>Indica el nivel de servicio de cada alternativa. Mantenimiento, costos del usuario y vida útil son opcionales.</Texto>
    {d.alternativas.map((a, i) => <View key={i}>
      <Boton texto={(abierta === i ? 'Cerrar · ' : 'Editar · ') + (a.nombre || 'Alternativa ' + (i + 1))}
        onPress={() => abrir(abierta === i ? null : i)} />
      {a.origen && <Texto>Desde {configCostos.tituloOrigen?.(a.origen) ?? origenes[a.origen]} · {procedencia(a.origen)}</Texto>}
      {abierta === i && <Opcion a={a} espesores={espesores} acento={props.acento}
        guardar={v => cambiar(d.alternativas.map((x, j) => i === j ? v : x))}
        quitar={d.alternativas.length > 2 ? () => { cambiar(d.alternativas.filter((_, j) => j !== i)); abrir(null); } : null} />}
    </View>)}
    {d.alternativas.length < 6 && <Boton texto="Agregar alternativa"
      onPress={() => { abrir(d.alternativas.length); cambiar([...d.alternativas, { nombre: '' }]); }} />}
    <Planilla {...props} archivos={archivos} hoja="COSTOS" titulo="Planilla de costos" ejemplo={vacio.alternativas} filasDatos={filas => filasCostos(filas, configCostos.baseCostos)}
      ayuda="Año 0 para inversión y anual para mantenimiento. Excel guarda la inversión consolidada. Al importar, verifica el nivel de servicio."
      leer={filas => importarCostos(filas, entrada.periodo, d.alternativas)}
      importar={filas => { cambiar(filas); abrir(null); }} exportar={exportar ?? []}
      csv={() => csvCostos(entrada, r, configCostos.baseCostos)} archivoCsv="costos.csv" habilitado={ok} />
  </>}>
    <Titulo n="02">Comparación económica</Titulo>
    {ok && <>
      <Texto>{decisionCostos(entrada, r)}</Texto>
      <Texto>Importes en {entrada.precios.moneda}</Texto>
      <Cuadro filas={tablaAlternativas(r)} />
      <Mensajes mensajes={avisos.filter(m => !r.decision.includes(m))} />
    </>}
    <BotonesMemoria {...props} accion="memoria-costos" titulo="Comparación económica"
      deshabilitado={!ok} generar={meta => memoriaCostosHtml(entrada, r, meta)} />
  </Panel>;
}
