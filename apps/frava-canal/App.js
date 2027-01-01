import Costos, { useCostos } from './src/costos/Costos';
import { vistasCostos } from './src/costos/graficasCostos';
import * as costos from './src/ui/datosCostos';
import { memoriaCostosHtml } from './src/draw/memoriaCostos';
import { leerBytes } from '../frava-agua/src/data/archivos';
import { escribirXlsx, leerXlsx } from '../frava-agua/src/calc/xlsx';
import { filasTexto } from '../frava-agua/src/calc/tablaPuntos';
import { num as numeroVisible } from './src/draw/numero';
import { vistasCanal, vistasMapas } from './src/draw/disenoCanal';
import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, Pressable, Share, Alert, ActivityIndicator, BackHandler } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { useFonts } from 'expo-font';
import { BotonOptimizar } from './src/ui/optimizar';
import { VARIABLES_DISENO } from './src/ui/variablesDiseno';
import { calcularCanal, pendienteDesdeMm } from './src/calc/canal';
import { REVESTIMIENTOS, SECCIONES, SUELOS } from './src/calc/revestimientos';
import { svgSeccion, laminaHtml, dxfSeccion } from './src/draw/seccion';
import { memoriaHtml } from './src/draw/memoria';
import { REGIONES, regionDe } from './src/data/region';
import { leer, guardar } from './src/data/almacen';
import { registrar, vaciarCola } from './src/data/leads';
import { APP_VERSION, ENLACE_DESCARGA } from './src/config';
import { useTema, crearEstilos, ProveedorTema, F } from './src/ui/tema';
import { Campo, Opciones, Boton, Titulo, Interruptor } from './src/ui/piezas';
import Registro from './src/ui/Registro';
import Revision from './src/ui/Revision';
import { normalizarEstado, nuevaRevision } from './src/ui/revisiones';
import { abrirDocumento, compartirDxf } from './src/ui/documento';
import Inicio, { Barra, ElegirDepto, FUENTES } from './src/ui/Inicio';
import { SECCION_TRAPECIAL } from './src/ui/iconos';
import { MENU, estadoInicial, abrir, volver, recientes } from './src/ui/menu';
import { PanelDiseno } from './src/ui/panelEsquema';
import Resalto, { Mensajes, Resultados } from './src/ui/pantallas/Resalto';
import Remanso from './src/ui/pantallas/Remanso';
import Caudales from './src/ui/pantallas/Caudales';
import Desarenador from './src/ui/pantallas/Desarenador';
import Sifon from './src/ui/pantallas/Sifon';
import Alcantarilla from './src/ui/pantallas/Alcantarilla';
import TomaCanal from './src/ui/pantallas/TomaCanal';
import Infiltracion from './src/ui/pantallas/Infiltracion';
import PuenteCanal from './src/ui/pantallas/PuenteCanal';
import Tomas from './src/ui/pantallas/Tomas';
import Rapidas from './src/ui/pantallas/Rapidas';
import Transiciones from './src/ui/pantallas/Transiciones';
import {
  INICIAL, CONDICIONES_TIERRA, opcionesRevestimiento, normalizar, entradaMotor, camposVisibles, cambiarUnidadPendiente, sugerenciaB,
} from './src/ui/formulario';

const FORMAS = {
  trapezoidal: { nombre: 'Trapezoidal', trazo: SECCION_TRAPECIAL },
  triangular: { nombre: 'Triangular', trazo: 'M2 4 L12 16 L22 4' },
  rectangular: { nombre: 'Rectangular', trazo: 'M3 4 V16 H21 V4' },
  parabolica: { nombre: 'Parabólica', trazo: 'M2 4 Q12 28 22 4' },
  circular: { nombre: 'Circular', trazo: 'M12 2 A8 8 0 1 1 12 18 A8 8 0 1 1 12 2 Z' },
};
const UNIDADES_PENDIENTE = ['m/m', '%', '‰'];
const OPCIONES_SUELO = Object.entries(SUELOS).map(([clave, suelo]) => [
  clave, `${suelo.nombre} · v máx. ${suelo.vMax} m/s (agua limpia) · z ≥ ${suelo.zMin}`,
]);
const OPCIONES_N_MAMPOSTERIA = Object.entries(REVESTIMIENTOS.mamposteria.variantesN).map(
  ([clave, { n }]) => [clave, `n = ${n.toFixed(3)} (${clave === 'chow' ? 'Chow' : 'Horton/Villón'})`],
);
const DOCUMENTOS = [
  { accion: 'memoria', nombre: 'Memoria de cálculo', descarga: 'Descargar PDF' },
  { accion: 'plano', nombre: 'Plano tipo A3', descarga: 'Descargar PDF' },
  { accion: 'dxf', nombre: 'Sección para CAD', descarga: 'Descargar DXF' },
];

function PanelCostos({ caso, ...props }) {
  return <PanelDiseno {...props} valido={caso.ok} vistas={vistasCostos(caso)} />;
}

const configCostos = { ...costos, Panel: PanelCostos, memoriaCostosHtml,
  archivos: { leerBytes, escribirXlsx, leerXlsx, filasTexto, numFmt: [null, '0', null, '0.00', '0.00', '0'] } };

const PANTALLAS = { costos: Costos, resalto: Resalto, remanso: Remanso, caudales: Caudales, tomas: Tomas, rapidas: Rapidas, transiciones: Transiciones, desarenador: Desarenador, puenteCanal: PuenteCanal, sifon: Sifon, alcantarilla: Alcantarilla, tomaCanal: TomaCanal, infiltracion: Infiltracion };

const f = (x, d = 2) => (Number.isFinite(x) ? numeroVisible(x, d) : '—');

const fechaDocumento = () => new Date().toLocaleDateString('es-BO');

function observacionesCanal(resultado) {
  return {
    ...resultado,
    avisos: [
      ...(resultado.avisos ?? []),
      ...(resultado.verificaciones ?? []).filter(({ ok }) => !ok).map(({ texto }) => texto),
    ],
  };
}

const calcularCanalUI = (datos) => observacionesCanal(calcularCanal(entradaMotor(datos)));

function Pantalla() {
  const { C, s } = useTema(estilos);
  const [herramienta, setHerramienta] = useState(estadoInicial);
  const [visitadas, setVisitadas] = useState([]);
  const [ultimas, setUltimas] = useState([]);
  const [listo, setListo] = useState(false);
  const [depto, setDepto] = useState(null);
  const [d, setD] = useState(INICIAL);
  const [perfil, setPerfil] = useState(null);
  const [estadoRevision, setEstadoRevision] = useState(null);
  const [pedido, setPedido] = useState(null); // acción que espera el registro
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    (async () => {
      const [departamento, datosPerfil, revisionGuardada, menuGuardado] = await Promise.all([
        leer('depto.json', null),
        leer('perfil.json', null),
        leer('revision.json', null),
        leer('menu.json', []),
      ]);
      setDepto(departamento);
      setPerfil(datosPerfil);
      setEstadoRevision(normalizarEstado(revisionGuardada, fechaDocumento()));
      const idsValidos = Array.isArray(menuGuardado)
        ? menuGuardado.filter((id) => MENU.some((obra) => obra.id === id))
        : [];
      setUltimas([...new Set(idsValidos)].slice(0, 3));
      setListo(true);
      vaciarCola();
    })();
  }, []);

  useEffect(() => {
    const suscripcion = BackHandler.addEventListener('hardwareBackPress', () => {
      const destino = volver(herramienta);
      if (destino === null) return false;
      setHerramienta(destino);
      return true;
    });
    return () => suscripcion.remove();
  }, [herramienta]);

  const abrirObra = (id) => {
    const destino = abrir(herramienta, id);
    if (destino === herramienta) return;
    const siguientes = recientes(ultimas, destino);
    guardar('menu.json', siguientes);
    setUltimas(siguientes);
    setVisitadas((lista) => lista.includes(destino) ? lista : [...lista, destino]);
    setHerramienta(destino);
  };

  const comparacion = useCostos(configCostos)(abrirObra);
  const campos = camposVisibles(d);
  const sugerencia = sugerenciaB(d);
  const esTierra = campos.includes('suelo');
  const parabolica = d.seccion === 'parabolica';
  const circular = d.seccion === 'circular';
  const region = REGIONES[regionDe(depto)];
  const entrada = useMemo(() => entradaMotor(d), [d]);
  const r = useMemo(() => calcularCanal(entrada), [entrada]);
  const set = (k) => (v) => setD((p) => normalizar({ ...p, [k]: v }));

  if (!listo) return <View style={s.centro}><ActivityIndicator color={C.tinta} /></View>;
  if (!depto) return <SafeAreaView style={s.raiz}>
    <ElegirDepto nombre="Canal" descripcion="Calcula el flujo y dimensiona canales de riego y obras de arte."
      onElegir={(dep) => { guardar('depto.json', dep); setDepto(dep); }} />
  </SafeAreaView>;

  const meta = (p) => ({
    proyecto: p?.proyecto || 'Canal de riego',
    usuario: p?.nombre || '',
    ubicacion: [p?.municipio, depto].filter(Boolean).join(', '),
    fecha: fechaDocumento(),
    version: APP_VERSION,
    ...estadoRevision,
    hoja: 1,
    hojas: 1,
  });

  const registrarRevision = (motivo) => {
    const siguiente = nuevaRevision(estadoRevision, motivo, fechaDocumento());
    if (siguiente.error) return siguiente.error;
    guardar('revision.json', siguiente);
    setEstadoRevision(siguiente);
  };

  const resumen = () => ({
    Q: r.entrada.Q, S: r.entrada.S, z: r.entrada.z, b: r.b, y: Number(r.y.toFixed(3)),
    H: r.H, revestimiento: r.entrada.revestimiento, cumple: r.cumple, seccion: r.seccion, suelo: r.suelo,
  });

  async function ejecutar({ accion, abrir, diseno }, p = perfil, vistaPrevia = false) {
    setOcupado(true);
    try {
      if (!vistaPrevia) {
        registrar('descarga', { telefono: p?.telefono, accion, departamento: depto, diseno });
      }
      await abrir(meta(p), vistaPrevia);
    } catch (e) {
      Alert.alert('No se pudo generar', String(e?.message || e));
    } finally {
      setOcupado(false);
    }
  }

  const pedirDocumento = (documento, vistaPrevia = false) => {
    if (ocupado) return;
    if (!vistaPrevia && !perfil) return setPedido(documento);
    ejecutar(documento, perfil, vistaPrevia);
  };

  const pedir = (accion, vistaPrevia = false) => {
    if (!r.ok) return Alert.alert('Revisa los datos', r.errores.join('\n'));
    pedirDocumento({
      accion,
      diseno: resumen(),
      async abrir(m, previa) {
        if (accion === 'dxf' && !previa) {
          return compartirDxf(`canal_CR-01_${Date.now()}.dxf`, dxfSeccion(r, m));
        }
        const memoria = accion === 'memoria';
        await abrirDocumento(memoria ? memoriaHtml(r, m) : laminaHtml(r, m).html, {
          vistaPrevia: previa, titulo: memoria ? 'Memoria de cálculo' : 'Plano tipo A3', apaisado: !memoria,
        });
      },
    }, vistaPrevia);
  };

  const obraActual = MENU.find(({ id }) => id === herramienta);
  const metaActual = meta(perfil);

  const cabecera = (
    <>
      <Text style={s.etq}>Proyecto · {metaActual.proyecto}</Text>
      <Revision estado={estadoRevision} acento={C.agua} onNuevaRevision={registrarRevision} />
    </>
  );

  const contenidoCanal = visitadas.includes('canal') && (
    <PanelDiseno acento={C.agua} cabecera={cabecera} valido={r.ok} vistas={[
      ...vistasCanal('canal', r),
      { id: 'seccion', etiqueta: 'Sección', generar: () => svgSeccion(r, { ancho: 360, alto: 200 }) },
      ...vistasMapas('canal', r),
    ]} datos={<>
      <Titulo n="01">Tipo de sección</Titulo>
      <Opciones acento={C.agua} valor={d.seccion} onChange={set('seccion')}
        opciones={SECCIONES.map((tipo) => [
          tipo,
          <React.Fragment>
            <Svg width={20} height={17} viewBox="0 0 24 20">
              <Path d={FORMAS[tipo].trazo} fill="none" stroke={tipo === d.seccion ? C.agua : C.tinta} strokeWidth={2} />
            </Svg>
            {` ${FORMAS[tipo].nombre}`}
          </React.Fragment>,
        ])} />

      <Titulo n="02">Datos del canal</Titulo>
      <Campo etiqueta="Caudal Q" unidad="m³/s" valor={d.Q} onChange={set('Q')} />
      <View style={s.fila}>
        <Campo etiqueta="Pendiente S" valor={d.S} onChange={set('S')}
          ayuda={d.S.trim() && Number.isFinite(entrada.S)
            ? `= ${f(pendienteDesdeMm(entrada.S, '%'))} % = ${f(pendienteDesdeMm(entrada.S, '‰'))} ‰` : undefined} />
        <View style={s.unidades}>
          <Text style={s.etq}>Unidad</Text>
          <Opciones acento={C.agua} valor={d.unidadPendiente}
            opciones={UNIDADES_PENDIENTE.map((unidad) => [unidad, unidad])}
            onChange={(unidad) => setD((prev) => cambiarUnidadPendiente(prev, unidad))} />
        </View>
      </View>
      <Text style={s.etq}>Revestimiento</Text>
      <Opciones acento={C.agua} valor={d.revestimiento} onChange={set('revestimiento')}
        opciones={opcionesRevestimiento(d.seccion)} />
      {d.revestimiento === 'mamposteria' && (
        <>
          <Text style={s.etq}>Rugosidad de Manning</Text>
          <Opciones acento={C.agua} valor={d.varianteN} onChange={set('varianteN')}
            opciones={OPCIONES_N_MAMPOSTERIA} />
        </>
      )}
      {esTierra && (
        <>
          <Text style={s.etq}>Tipo de suelo</Text>
          <Opciones acento={C.agua} valor={d.suelo} onChange={set('suelo')} opciones={OPCIONES_SUELO} />
          {CONDICIONES_TIERRA.filter(([clave]) => campos.includes(clave)).map(([clave, etiqueta]) => (
            <View key={clave} style={[s.fila, { alignItems: 'center' }]}>
              <Text style={s.verTxt}>{etiqueta}</Text>
              <Interruptor accessibilityLabel={etiqueta} value={d[clave] === true} onValueChange={set(clave)} />
            </View>
          ))}
        </>
      )}
      {campos.includes('z') && <Campo etiqueta="Talud z" unidad="H:1V" valor={d.z} onChange={set('z')} />}
      {campos.includes('espesor') && <Campo etiqueta="Espesor" unidad="cm" valor={d.espesor} onChange={set('espesor')} />}
      {d.revestimiento === 'geomembrana' && (
        <Text style={s.ayuda}>Espesor fijo · {REVESTIMIENTOS.geomembrana.espesor * 1000} mm</Text>
      )}
      <Text style={s.etq}>Criterio de diseño</Text>
      <Opciones acento={C.agua} valor={d.modo} onChange={set('modo')}
        opciones={[['automatico', 'Automático (recomendado)'], ['fijo', 'Lo pongo yo']]} />
      {r.ok && (
        <Text style={s.ayuda}>
          {r.criterio}{d.modo === 'automatico' && esTierra ? ' (canal sin revestir)' : ''}
        </Text>
      )}
      {campos.includes('b') && <Campo etiqueta="Ancho de fondo b" unidad="m" valor={d.b} onChange={set('b')} />}
      {sugerencia && (
        <View style={s.fila}>
          <Text style={s.ayuda}>{sugerencia.texto}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Usar el ancho de fondo sugerido"
            onPress={() => set('b')(sugerencia.b.toFixed(2))} style={{ minHeight: 44, minWidth: 44 }}>
            <Text style={[s.ayuda, s.usar]}>Usar</Text>
          </Pressable>
        </View>
      )}
      {campos.includes('D') && <Campo etiqueta="Diámetro D" unidad="m" valor={d.D} onChange={set('D')} />}
      {campos.includes('definirParabola') && (
        <>
          <Text style={s.etq}>Definir por</Text>
          <Opciones acento={C.agua} valor={d.definirParabola ?? 'p'} onChange={set('definirParabola')}
            opciones={[['p', 'p'], ['espejo', 'Espejo T y altura H']]} />
        </>
      )}
      {campos.includes('T') && <Campo etiqueta="Espejo T" unidad="m" valor={d.T} onChange={set('T')} />}
      {campos.includes('H') && <Campo etiqueta="Altura H" unidad="m" valor={d.H} onChange={set('H')} />}
      {campos.includes('p') && <Campo etiqueta="Parámetro p" unidad="m"
        valor={d.p} onChange={set('p')}
        ayuda={r.ok ? `T a la altura H = ${f(r.Tcorona)} m` : undefined} />}
      <Text style={s.etq}>Bordo libre</Text>
      <Opciones acento={C.agua} valor={d.criterioBL} onChange={set('criterioBL')}
        opciones={[['usbr', 'USBR (conservador)'], ['practico', 'Práctico y/3']]} />
      <Campo etiqueta="Longitud del tramo" unidad="m" valor={d.longitud} onChange={set('longitud')} ayuda={esTierra ? 'Para el cómputo de excavación' : 'Para el cómputo de revestimiento y excavación'} />

    </>}>
      <Titulo n="03">Resultado</Titulo>
      {r.ok ? (
        <>
          <Resultados valores={[['Tirante y', f(r.y, 3), 'm'], [circular ? 'Ø D' : parabolica ? 'Parámetro p' : 'Ancho b', f(circular ? r.diametro : parabolica ? r.p : r.b), 'm'], ['Altura H', f(r.H), 'm'], ['Velocidad', f(r.V), 'm/s'],
              ['Bordo libre', f(r.BL), 'm'], ['Froude', f(r.Fr), r.regimen.toLowerCase()]]} />
          {r.verificaciones.map((v) => (
            <View key={v.id} style={s.ver}>
              <Text style={[s.verMarca, { backgroundColor: v.ok ? C.ok : v.id === 'talud' ? C.aviso : C.mal }]}>
                {v.ok ? 'Cumple' : v.id === 'talud' ? 'Aviso' : 'No cumple'}
              </Text>
              <Text style={[s.verTxt, !v.ok && v.id === 'talud' && { color: C.aviso }]}>{v.texto}</Text>
            </View>
          ))}
          <Mensajes mensajes={r.avisos} />
          <Text style={s.computo}>
            {!esTierra && <Text>Revestimiento ≈ <Text style={s.mono}>{f(r.cantidadRevestimiento, 1)} {r.unidadRevestimiento}</Text> · </Text>}
            Excavación ≈ <Text style={s.mono}>{f(r.excavacionTotal, 1)} m³</Text> en {d.longitud} m
          </Text>
          {r.verificaciones.some((v) => !v.ok && v.id !== 'talud') ? <Text style={s.aviso}>Algo no cierra. Cambia el ancho, la pendiente o el revestimiento antes de construir.</Text> : null}
        </>
      ) : (
        r.errores.map((e) => <Text key={e} style={s.aviso}>{e}</Text>)
      )}

      <Boton texto="Llevar a la comparación económica" deshabilitado={!r.ok} onPress={() => {
        const alternativa = costos.alternativaCanal(entrada, r);
        comparacion.comparar(alternativa.origen, alternativa);
      }} />
      <BotonOptimizar acento={C.agua} d={d} setD={setD} calcular={calcularCanalUI}
        resultadoActual={observacionesCanal(r)} variables={VARIABLES_DISENO.canal(d)}
        etiquetas={{ b: ['Ancho de fondo b'], z: ['Talud z'], D: ['Diámetro D'], p: ['Parámetro p'],
          T: ['Espejo T'], H: ['Altura H'], revestimiento: ['Revestimiento', null, opcionesRevestimiento(d.seccion)] }} />

      <Titulo n="04">Vista previa y descarga</Titulo>
      {ocupado && <ActivityIndicator color={C.tinta} style={{ marginBottom: 14 }} />}
      {DOCUMENTOS.map(({ accion, nombre, descarga }) => (
        <View key={accion}>
          <Text style={s.etq}>{nombre}</Text>
          <View style={s.fila}>
            <Boton texto="Ver" secundario onPress={() => pedir(accion, true)} deshabilitado={ocupado} />
            <View style={s.descarga}>
              <Boton texto={descarga} principal={accion === 'memoria'}
                onPress={() => pedir(accion)} deshabilitado={ocupado} />
            </View>
          </View>
          {accion === 'dxf' && <Text style={s.ayuda}>Ver abre la vista previa del plano PDF con la misma lámina.</Text>}
        </View>
      ))}
      <Pressable accessibilityRole="button" style={{ minHeight: 44 }} onPress={() => Share.share({ message: `${region.compartir} ${ENLACE_DESCARGA}` })}>
        <Text style={s.compartir}>Compártela a quien está por construir un canal →</Text>
      </Pressable>

      <Text style={s.pie}>
        Cálculo de flujo uniforme (Manning) en tramo recto. No reemplaza la firma de un ingeniero civil.
        FRAVA regala 10 apps de ingeniería: esta es la primera.
      </Text>
    </PanelDiseno>
  );

  return (
    <SafeAreaView style={s.raiz} edges={['top', 'bottom']}>
      {obraActual ? (
        <Barra titulo={obraActual.titulo} onInicio={() => setHerramienta(volver(herramienta))} />
      ) : (
        <Inicio obras={MENU} version={APP_VERSION} proyecto={metaActual.proyecto} depto={depto} acento={C.agua}
          ultimas={ultimas} onAbrir={abrirObra} onCambiarDepto={() => setDepto(null)} />
      )}
      {visitadas.map((id) => {
        const VistaHerramienta = PANTALLAS[id];
        return (
          <View key={id} style={id === herramienta ? s.raiz : s.oculta}>
            {VistaHerramienta ? (
              <VistaHerramienta {...(id === 'costos' ? comparacion : {})} cabecera={cabecera} acento={C.agua} meta={metaActual} ocupado={ocupado}
                pedirDescarga={(abrirArchivo, accion) => pedirDocumento({ accion, abrir: abrirArchivo })}
                verMemoria={(abrirArchivo) => pedirDocumento({ abrir: abrirArchivo }, true)} />
            ) : contenidoCanal}
          </View>
        );
      })}

      <Registro
        visible={!!pedido}
        depto={depto}
        acento={C.agua}
        onCerrar={() => setPedido(null)}
        onListo={async (p) => {
          guardar('perfil.json', p);
          setPerfil(p);
          registrar('registro', { ...p, departamento: depto, region: regionDe(depto), diseno: pedido.diseno });
          const a = pedido;
          setPedido(null);
          ejecutar(a, p);
        }}
      />
    </SafeAreaView>
  );
}

export default function App() {
  return <ProveedorTema><Contenido /></ProveedorTema>;
}

function Contenido() {
  const { C, s } = useTema(estilos);
  const [fuentes] = useFonts(FUENTES);
  if (!fuentes) return <View style={s.centro}><ActivityIndicator color={C.tinta} /></View>;
  return <SafeAreaProvider><Pantalla /></SafeAreaProvider>;
}

const estilos = crearEstilos((C) => ({
  raiz: { flex: 1, backgroundColor: C.papel },
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: C.papel },
  oculta: { display: 'none' },
  fila: { flexDirection: 'row', gap: 8 },
  unidades: { maxWidth: '58%' },
  descarga: { flex: 1 },
  ayuda: { fontFamily: F.texto, fontSize: 12, color: C.gris, marginBottom: 12 },
  usar: { fontFamily: F.textoB, color: C.tinta, textDecorationLine: 'underline' },
  etq: { fontFamily: F.textoB, fontSize: 14, lineHeight: 20, color: C.tinta, marginBottom: 4 },
  ver: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  verMarca: { fontFamily: F.textoB, fontSize: 12, color: C.sobreAcento, paddingHorizontal: 6, paddingVertical: 2, marginRight: 8, overflow: 'hidden' },
  verTxt: { fontFamily: F.texto, fontSize: 14, color: C.tinta, flex: 1 },
  computo: { fontFamily: F.texto, fontSize: 14, color: C.tinta, marginTop: 6 },
  mono: { fontFamily: F.monoB },
  aviso: { fontFamily: F.textoB, fontSize: 14, color: C.mal, marginTop: 8 },
  compartir: { fontFamily: F.textoB, fontSize: 15, color: C.tinta, textDecorationLine: 'underline', marginTop: 4 },
  pie: { fontFamily: F.texto, fontSize: 12, color: C.gris, marginTop: 28, lineHeight: 17 },
}));
