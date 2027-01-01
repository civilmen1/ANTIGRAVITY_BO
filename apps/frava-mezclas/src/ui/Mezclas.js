import { alternativaHormigon } from './datosCostos';
import LlevarCostos from './LlevarCostos';
import { num as numeroVisible } from '../../../frava-canal/src/draw/numero';
import { PanelDiseno } from '../../../frava-canal/src/ui/panelEsquema';
import { vistasMezclas } from '../draw/vistasMezclas';
import React, { useState } from 'react';
import { View, Text } from 'react-native';
import { Campo, Opciones, Boton, Titulo } from '../../../frava-canal/src/ui/piezas';
import { Mensajes, Resultados } from '../../../frava-canal/src/ui/pantallas/Resalto';
import { BotonesMemoria } from '../../../frava-canal/src/ui/documento';
import { escribirTexto } from '../../../frava-canal/src/data/almacen';
import { compartir } from '../../../frava-canal/src/data/compartir';
import { useTema, crearEstilos, F } from '../../../frava-canal/src/ui/tema';
import { nombres, reglas } from '../calc/resistenciaMedia';
import { asentamientoRecomendado } from '../calc/tablas';
import { catalogo, comparacion, estado, planilla } from '../draw/filas';
import { documentoMezclas, verificaciones } from '../draw/documentoMezclas';
import { Tabla as TablaEnsayos } from './Asfalto';
import { intervaloAire } from '../calc/durabilidad';
import { camposDurabilidad, titulosPrueba, leerPruebas, clases, grupos, opcionales, calcularObra, entradaFormulario } from './datos';

function Grupo({ grupo: [titulo, campos], form, set, acento, multiple }) {
  const { s } = useTema(estilos);
  const aire = intervaloAire(form['exposicion.F'], form.tmn, multiple ? 35 : Number(String(form.fc).replace(',', '.')));
  return <>
    <Titulo>{titulo}</Titulo>
    {campos.map(([k, etiqueta, unidad, opciones]) => {
      if (multiple && ['fc', 'uso'].includes(k)) return null;
      if (!opciones) return <View key={k}><Campo etiqueta={etiqueta} unidad={unidad} accessibilityLabel={etiqueta}
        valor={form[k]} onChange={set(k)} />
        {k === 'ensayo.aire' && aire.aireLimites && <Text style={s.ayuda}>Aire requerido {aire.aireRequerido} % · intervalo {aire.aireLimites.join('–')} %</Text>}
        {k === 'cementante.puzolana' && <Text style={s.ayuda}>Incluya las adiciones del cemento. Use porcentajes del total de cementantes.</Text>}
      </View>;
      const clase = k.startsWith('exposicion.') && form[k];
      return <View key={k}>
        <Text style={s.etiqueta}>{etiqueta}{unidad ? ' · ' + unidad : ''}</Text>
        <Opciones opciones={opciones} valor={form[k]} onChange={set(k)} acento={acento} />
        {k === 'cementante.tipo' && <Text style={s.ayuda}>La marca o clase resistente, por ejemplo IP-40, no acredita resistencia a sulfatos. Para un IP se necesita MS o HS, o un ensayo de expansión.</Text>}
        {clase && <Text style={s.ayuda}>{clase} · {clases[clase[0]][clase[1]]}</Text>}
        {k === 'asentamiento' && <View style={s.guia}>
          <Text style={s.etiqueta}>Asentamiento recomendado · mm</Text>
          {Object.entries(asentamientoRecomendado).map(([obra, limites]) =>
            <Text style={s.texto} key={obra}>{obra} · {limites.join('–')}</Text>)}
        </View>}
      </View>;
    })}
  </>;
}

function Comparativa({ caso }) {
  const { C, s } = useTema(estilos);
  const { entrada: d, resultado: r } = caso;
  const linea = (valores, encabezado) => <View style={s.linea}>
    {reglas.map((k, i) => <Text key={k} style={[s.celda, encabezado && s.fuerte,
      k === d.regla && s.elegida]}>{valores[i]}</Text>)}
  </View>;
  return <>
    <Text style={[s.etiqueta, { color: r.cumple ? C.ok : C.mal }]}>{nombres[d.regla]} · {estado(r.cumple)}</Text>
    <Resultados valores={[['Agua de diseño', r.agua.toFixed(1), 'kg/m³'], ['Aire', r.aire.toFixed(1), '%'],
      ['a/c máxima', r.acMaximo?.toFixed(2) ?? '—', ''], ['Grava compactada', numeroVisible(r.volumenGrava), 'm³/m³']]} />
    {linea(Object.values(nombres), true)}
    {comparacion(r).map(([t, u, ...valores]) => <View key={t}>
      {t === 'Arena por bolsa' && <Titulo>Por bolsa de 50 kg</Titulo>}
      {t === 'Cemento total' && <Titulo>Total de obra</Titulo>}
      <Text style={s.rotulo}>{t}{u ? ' · ' + u : ''}</Text>
      {linea(valores)}
    </View>)}
    <Titulo>Verificaciones</Titulo>
    {verificaciones(caso).map(([t, calculado, limite, veredicto]) => <View key={t} style={s.control}>
      <View style={{ flex: 1 }}>
        <Text style={s.texto}>{t.split(' · ')[0]} · {limite}</Text>
        <Text style={s.texto}>Calculado {calculado}</Text>
      </View>
      <Text style={[s.fuerte, { color: veredicto === 'Cumple' ? C.ok : veredicto === 'No verificado' ? C.gris : C.mal }]}>{veredicto}</Text>
    </View>)}
    <Text style={s.etiqueta}>Veredicto global · {nombres[d.regla]}<Text style={{ color: r.cumple ? C.ok : C.mal }}> · {estado(r.cumple)}</Text></Text>
    <Mensajes mensajes={r.avisos} />
  </>;
}

function Tabla({ casos }) {
  const { C, s } = useTema(estilos);
  const k = casos[0].entrada.regla;
  return <>
    <Text style={s.etiqueta}>{nombres[k]} · kg/m³</Text>
    <Text style={s.ayuda}>Agua por añadir y áridos húmedos. H-10 y H-15 son hormigones simples.</Text>
    <View style={s.linea}>{['Grado', 'Cem.', 'Agua', 'Arena', 'Grava'].map(t =>
      <Text key={t} style={[s.celda, s.fuerte]}>{t}</Text>)}</View>
    {catalogo(casos).map(([grado, uso, c, w, a, g, veredicto], i) => {
      const r = casos[i].resultado;
      return <View key={grado} style={s.grado}>
        <View style={s.linea}>{[grado, c, w, a, g].map((v, j) =>
          <Text key={j} style={[s.celda, { fontSize: 12 }]}>{v}</Text>)}</View>
        <Text style={{ color: r.cumple ? C.ok : C.mal }}>{uso} · {veredicto}</Text>
        <Mensajes mensajes={r.avisos.filter(m => !reglas.some(otra => otra !== k && m.startsWith(nombres[otra])))} />
      </View>;
    })}
  </>;
}

export default function Mezclas({ obra, form, set, cabecera, comparar, ...props }) {
  const { s } = useTema(estilos);
  const [abierto, plegar] = useState(false);
  const [verDurabilidad, mostrarDurabilidad] = useState(false);
  const multiple = obra.id === 'catalogo';
  const { casos, errores, ok } = calcularObra(obra.id, entradaFormulario(form, multiple));
  const durabilidad = camposDurabilidad(form, multiple);
  const grupo = g => <Grupo key={g[0]} grupo={g} form={form} set={set} acento={props.acento} multiple={multiple} />;
  function descargar() {
    const nombre = multiple ? 'mezcla-catalogo.csv' : 'mezcla-h' + casos[0].entrada.fc + '-dosificacion.csv';
    return compartir(escribirTexto(nombre, planilla(casos)), { nombre, mimeType: 'text/csv', titulo: obra.titulo });
  }
  return <PanelDiseno acento={props.acento} valido={ok} vistas={ok ? vistasMezclas(obra.id, casos) : []}
    datos={<>
    {cabecera}
    <Titulo n="01">Datos de entrada</Titulo>
    <Text style={s.texto}>El diseño y la tabla comparten materiales. Sustituya el ejemplo por los datos de laboratorio.</Text>
    {grupos.map(grupo)}
    {durabilidad.length > 0 && <>
      <Boton texto={(verDurabilidad ? '− Ocultar' : '+ Ver') + ' Cemento y durabilidad'}
        onPress={() => mostrarDurabilidad(!verDurabilidad)} />
      {verDurabilidad && grupo(['Cemento y durabilidad', durabilidad])}
    </>}
    <Boton secundario texto={(abierto ? '− Ocultar' : '+ Ver') + ' opcionales y laboratorio'} onPress={() => plegar(!abierto)} />
    {abierto && <>
      <Text style={s.texto}>Deje en blanco lo que no corresponda. Los ensayos sustituyen los valores de tabla.</Text>
      {opcionales.map(grupo)}
      <Titulo>Mezclas de prueba</Titulo>
      <Text style={s.ayuda}>C.5.3.3.2 · Use los materiales de obra y la edad fijada para f’c. Ingrese al menos dos mezclas y deje vacía la a/c de ensayo. En F0 puede dejar el aire en blanco.</Text>
      <TablaEnsayos filas={[titulosPrueba, ...(form.pruebas ?? [])]} cambiar={set('pruebas')}
        leer={leerPruebas} plantilla="mezclas-de-prueba" pedirDescarga={props.pedirDescarga} />
    </>}
  </>}>
    <Titulo n="02">Resultados</Titulo>
    <Mensajes mensajes={errores} error />
    {ok && <>
      {multiple ? <Tabla casos={casos} /> : <Comparativa caso={casos[0]} />}
      <Titulo>Observaciones</Titulo>
      {casos[0].notas.map(t => <Text style={s.ayuda} key={t}>{t}</Text>)}
    </>}
    {!multiple && <LlevarCostos comparar={comparar} alternativa={alternativaHormigon(casos[0].entrada, casos[0].resultado)} />}
    <BotonesMemoria {...props} accion={'memoria-' + obra.id} titulo={obra.titulo} deshabilitado={!ok}
      generar={meta => documentoMezclas(casos, meta)} />
    <Boton texto="Descargar planilla (CSV)" acento={props.acento} deshabilitado={!ok || props.ocupado}
      onPress={() => props.pedirDescarga(descargar, 'csv-' + obra.id)} />
  </PanelDiseno>;
}

const estilos = crearEstilos((C) => ({
  texto: { fontFamily: F.texto, color: C.tinta, lineHeight: 20 },
  etiqueta: { fontFamily: F.textoB, color: C.tinta, marginBottom: 8 },
  ayuda: { fontFamily: F.texto, color: C.gris, lineHeight: 19, marginBottom: 12 },
  guia: { backgroundColor: C.papel2, padding: 12, marginBottom: 14 },
  linea: { flexDirection: 'row', alignItems: 'stretch' },
  celda: { flex: 1, minWidth: 0, textAlign: 'center', fontFamily: F.mono, color: C.tinta, fontSize: 13, paddingVertical: 8 },
  fuerte: { fontFamily: F.textoB },
  elegida: { backgroundColor: C.aguaClara, color: C.agua, fontFamily: F.monoB },
  rotulo: { textAlign: 'center', fontSize: 13, fontFamily: F.textoB, color: C.gris, backgroundColor: C.papel2, padding: 5 },
  control: { flexDirection: 'row', gap: 8, paddingVertical: 6 },
  grado: { paddingBottom: 6, borderBottomWidth: 1, borderColor: C.linea },
}));
