import React, { useState } from 'react';
import { Alert, Platform, View } from 'react-native';
import { Texto, Boton, Campo, Opciones, Titulo } from '../../../../frava-canal/src/ui/piezas';
import { BotonesMemoria } from '../../../../frava-canal/src/ui/documento';
import { Mensajes } from '../../../../frava-canal/src/ui/pantallas/Resalto';
import { calcular } from '../datos';
import { vacio, fhwa, origenes } from '../datosCostos';
import { memoriaCostosHtml } from '../../draw/memoriaCostos';
import { tablaAlternativas, decisionCostos, filasCostos, importarCostos, csvCostos } from '../../draw/tablaCostos';
import { Cuadro } from './CalculoPavimento';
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
  return lista.map(k => <Campo key={k} etiqueta={etiquetas[k]} valor={String(datos[k] ?? '')}
    teclado={['nombre', 'concepto', 'unidad', 'moneda', 'fecha', 'fuente', 'fuenteTasa'].includes(k) ? 'default' : 'decimal-pad'}
    onChange={v => guardar({ ...datos, [k]: v })} />);
}
function Lista({ partidas, filas, guardar }) {
  const tipo = partidas ? 'partida' : 'intervención';
  return <>
    {filas.map((f, i) => {
      const editar = valor => guardar(filas.map((x, j) => i === j ? valor : x));
      const capa = 'espesor' in f;
      return <View key={i}>
        {partidas && <Opciones valor={capa} opciones={[[true, 'Espesor'], [false, 'Cantidad']]}
          onChange={v => {
            if (v !== capa) editar({ concepto: f.concepto, precio: f.precio, [v ? 'espesor' : 'cantidad']: '' });
          }} />}
        {campos(f, editar, partidas ? ['concepto', ...(capa ? ['espesor'] : ['cantidad', 'unidad']), 'precio']
          : ['concepto', 'anio', 'costo', 'usuario', 'vida'])}
        {partidas && capa && <Texto>Precio por m³</Texto>}
        <Boton texto={'Quitar ' + tipo} onPress={() => guardar(filas.filter((_, j) => i !== j))} />
      </View>;
    })}
    <Boton texto={'Agregar ' + tipo} onPress={() => guardar([...filas, partidas ? { espesor: '' } : {}])} />
  </>;
}
function Opcion({ a, guardar, quitar, acento }) {
  return <>
    {campos(a, guardar, ['nombre'])}
    <Opciones acento={acento} opciones={[[true, 'Cumple'], [false, 'No cumple']]} valor={a.cumple}
      onChange={cumple => guardar({ ...a, cumple })} />
    <Opciones acento={acento} opciones={[[false, 'Directa'], [true, 'Por partidas']]} valor={!!a.partidas}
      onChange={usar => {
        if (usar === !!a.partidas) return;
        const { partidas, inversion, ...resto } = a;
        guardar(usar ? { ...resto, partidas: [{ espesor: '' }] } : resto);
      }} />
    {a.partidas ? <Lista partidas filas={a.partidas} guardar={partidas => guardar({ ...a, partidas })} />
      : campos(a, guardar, ['inversion'])}
    {campos(a, guardar, ['usuarioInicial', 'mantenimiento'])}
    <Titulo>Intervenciones</Titulo>
    <Lista filas={a.intervenciones ?? []} guardar={intervenciones => guardar({ ...a, intervenciones })} />
    {quitar && <Boton texto="Quitar alternativa" onPress={quitar} />}
  </>;
}

export default function Costos({ costos: d, guardarCostos, PanelPavimento, ...props }) {
  const [abierta, abrir] = useState(null);
  const [ejemplo, marcar] = useState(false);
  const caso = React.useMemo(() => calcular('costos', d), [d]);
  const { entrada, resultado: r, errores, avisos, ok } = caso;
  const cambiar = alternativas => guardarCostos({ ...d, alternativas });
  function reemplazar() {
    const aceptar = () => {
      guardarCostos(ejemplo ? vacio : fhwa);
      marcar(!ejemplo);
      abrir(null);
    };
    if (d === vacio || d === fhwa) return aceptar();
    const pregunta = '¿Reemplazar los datos ingresados?';
    if (Platform.OS === 'web') {
      if (window.confirm(pregunta)) aceptar();
    } else Alert.alert(pregunta, '', [{ text: 'Cancelar' }, { text: 'Reemplazar', onPress: aceptar }]);
  }
  const exportar = r && entrada.alternativas.map((a, i) => ({ ...a, inversion: r.alternativas[i].inversion }));
  return <PanelPavimento key={ejemplo ? "ejemplo" : "datos"} tipo="costos" caso={caso} acento={props.acento} datos={<>
    {props.cabecera}
    <Titulo n="01">Datos de entrada</Titulo>
    <Boton texto={ejemplo ? 'Vaciar datos' : 'Cargar ejemplo'} onPress={reemplazar} />
    <Texto>Ejemplo publicado en 1998 por la FHWA. Los importes del ejemplo no son precios de Bolivia.</Texto>
    {!ok && <Texto>Comparación económica no realizada · {d === vacio
      ? 'Faltan tasa y fuente, moneda, fecha y fuente de precios, inversiones y nivel de servicio.'
      : errores.slice(0, 3).map(x => x.split(' · ').slice(1).join(' · ')).join(' ')}</Texto>}
    {campos(d, guardarCostos, ['periodo', 'tasa', 'fuenteTasa', 'tasaMin', 'tasaMax'])}
    <Titulo>Precios constantes</Titulo>
    {campos(d.precios, precios => guardarCostos({ ...d, precios }), ['moneda', 'fecha', 'fuente'])}
    {campos(d, guardarCostos, ['area'])}
    <Titulo>Alternativas</Titulo>
    <Texto>Indica el nivel de servicio de cada alternativa. Mantenimiento, costos del usuario y vida útil son opcionales.</Texto>
    {d.alternativas.map((a, i) => <View key={i}>
      <Boton texto={(abierta === i ? 'Cerrar · ' : 'Editar · ') + (a.nombre || 'Alternativa ' + (i + 1))}
        onPress={() => abrir(abierta === i ? null : i)} />
      {a.origen && <Texto>Desde {origenes[a.origen]} · {a.origen === 'pca' ? '1984' : 'AASHTO 93'}</Texto>}
      {abierta === i && <Opcion a={a} acento={props.acento}
        guardar={v => cambiar(d.alternativas.map((x, j) => i === j ? v : x))}
        quitar={d.alternativas.length > 2 ? () => { cambiar(d.alternativas.filter((_, j) => j !== i)); abrir(null); } : null} />}
    </View>)}
    {d.alternativas.length < 6 && <Boton texto="Agregar alternativa"
      onPress={() => { abrir(d.alternativas.length); cambiar([...d.alternativas, { nombre: '' }]); }} />}
    <Planilla {...props} hoja="COSTOS" titulo="Planilla de costos" ejemplo={vacio.alternativas} filasDatos={filasCostos}
      ayuda="Año 0 para inversión y anual para mantenimiento. Excel guarda la inversión consolidada. Al importar, verifica el nivel de servicio."
      leer={filas => importarCostos(filas, entrada.periodo, d.alternativas)}
      importar={filas => { cambiar(filas); abrir(null); }} exportar={exportar ?? []}
      csv={() => csvCostos(entrada, r)} archivoCsv="costos.csv" habilitado={ok} />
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
  </PanelPavimento>;
}
