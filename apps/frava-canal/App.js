import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, ScrollView, StyleSheet, Pressable, Switch, Share, Alert, ActivityIndicator, BackHandler } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import Svg, { Path } from 'react-native-svg';
import { useFonts } from 'expo-font';
// Solo los pesos que usamos (importar el paquete entero mete ~40 fuentes al APK).
const ArchivoBlack_400Regular = require('@expo-google-fonts/archivo-black/400Regular/ArchivoBlack_400Regular.ttf');
const Archivo_400Regular = require('@expo-google-fonts/archivo/400Regular/Archivo_400Regular.ttf');
const Archivo_700Bold = require('@expo-google-fonts/archivo/700Bold/Archivo_700Bold.ttf');
const JetBrainsMono_500Medium = require('@expo-google-fonts/jetbrains-mono/500Medium/JetBrainsMono_500Medium.ttf');
const JetBrainsMono_700Bold = require('@expo-google-fonts/jetbrains-mono/700Bold/JetBrainsMono_700Bold.ttf');

import { BotonOptimizar } from './src/ui/optimizar';
import { VARIABLES_DISENO } from './src/ui/variablesDiseno';
import { calcularCanal, pendienteDesdeMm } from './src/calc/canal';
import { REVESTIMIENTOS, SECCIONES, SUELOS } from './src/calc/revestimientos';
import { svgSeccion, laminaHtml, dxfSeccion } from './src/draw/seccion';
import { svgPlantaCanal } from './src/draw/planos';
import { vista3dCanal } from './src/draw/vista3d';
import { memoriaHtml } from './src/draw/memoria';
import { REGIONES, DEPARTAMENTOS, regionDe } from './src/data/region';
import { leer, guardar } from './src/data/almacen';
import { registrar, vaciarCola } from './src/data/leads';
import { APP_VERSION, ENLACE_DESCARGA } from './src/config';
import { C, E, F, R } from './src/ui/tema';
import { Campo, Opciones, Boton, Titulo } from './src/ui/piezas';
import Registro from './src/ui/Registro';
import Revision from './src/ui/Revision';
import { normalizarEstado, nuevaRevision } from './src/ui/revisiones';
import { abrirDocumento, compartirDxf } from './src/ui/documento';
import Inicio from './src/ui/Inicio';
import { SECCION_TRAPECIAL } from './src/ui/iconos';
import { OBRAS, estadoInicial, abrir, volver, recientes } from './src/ui/menu';
import { PanelDiseno } from './src/ui/panelEsquema';
import Resalto, { Mensajes } from './src/ui/pantallas/Resalto';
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
  { accion: 'memoria', nombre: 'Memoria de cálculo', descarga: 'DESCARGAR PDF' },
  { accion: 'plano', nombre: 'Plano tipo A3', descarga: 'DESCARGAR PDF' },
  { accion: 'dxf', nombre: 'Sección para CAD', descarga: 'DESCARGAR DXF' },
];

const PANTALLAS = { resalto: Resalto, remanso: Remanso, caudales: Caudales, tomas: Tomas, rapidas: Rapidas, transiciones: Transiciones, desarenador: Desarenador, puenteCanal: PuenteCanal, sifon: Sifon, alcantarilla: Alcantarilla, tomaCanal: TomaCanal, infiltracion: Infiltracion };

const f = (x, d = 2) => (Number.isFinite(x) ? x.toFixed(d) : '—');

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
        ? menuGuardado.filter((id) => OBRAS.some((obra) => obra.id === id))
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
  if (!depto) return <ElegirDepto onElegir={(dep) => { guardar('depto.json', dep); setDepto(dep); }} />;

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

  const obraActual = OBRAS.find(({ id }) => id === herramienta);
  const metaActual = meta(perfil);

  const cabecera = (
    <>
      <Text style={s.etq}>Proyecto · {metaActual.proyecto}</Text>
      <Revision estado={estadoRevision} acento={region.color} onNuevaRevision={registrarRevision} />
    </>
  );

  const contenidoCanal = visitadas.includes('canal') && (
    <PanelDiseno acento={region.color} cabecera={cabecera} valido={r.ok} vistas={[
      { id: '3d', etiqueta: '3D', generar: (opciones) => vista3dCanal(r, opciones) },
      { id: 'planta', etiqueta: 'Planta', generar: () => svgPlantaCanal(r) },
      { id: 'seccion', etiqueta: 'Sección', generar: () => svgSeccion(r, { ancho: 360, alto: 200 }) },
    ]}>
      <Titulo n="01">Tipo de sección</Titulo>
      <Opciones acento={region.color} valor={d.seccion} onChange={set('seccion')}
        opciones={SECCIONES.map((tipo) => [
          tipo,
          <React.Fragment>
            <Svg width={20} height={17} viewBox="0 0 24 20">
              <Path d={FORMAS[tipo].trazo} fill="none" stroke={tipo === d.seccion ? C.papel : C.tinta} strokeWidth={2} />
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
          <Opciones acento={region.color} valor={d.unidadPendiente}
            opciones={UNIDADES_PENDIENTE.map((unidad) => [unidad, unidad])}
            onChange={(unidad) => setD((prev) => cambiarUnidadPendiente(prev, unidad))} />
        </View>
      </View>
      <Text style={s.etq}>Revestimiento</Text>
      <Opciones acento={region.color} valor={d.revestimiento} onChange={set('revestimiento')}
        opciones={opcionesRevestimiento(d.seccion)} />
      {d.revestimiento === 'mamposteria' && (
        <>
          <Text style={s.etq}>Rugosidad de Manning</Text>
          <Opciones acento={region.color} valor={d.varianteN} onChange={set('varianteN')}
            opciones={OPCIONES_N_MAMPOSTERIA} />
        </>
      )}
      {esTierra && (
        <>
          <Text style={s.etq}>Tipo de suelo</Text>
          <Opciones acento={region.color} valor={d.suelo} onChange={set('suelo')} opciones={OPCIONES_SUELO} />
          {CONDICIONES_TIERRA.filter(([clave]) => campos.includes(clave)).map(([clave, etiqueta]) => (
            <View key={clave} style={[s.fila, { alignItems: 'center' }]}>
              <Text style={s.verTxt}>{etiqueta}</Text>
              <Switch accessibilityLabel={etiqueta} value={d[clave] === true} onValueChange={set(clave)} />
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
      <Opciones acento={region.color} valor={d.modo} onChange={set('modo')}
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
            onPress={() => set('b')(sugerencia.b.toFixed(2))} hitSlop={6}>
            <Text style={[s.ayuda, s.usar]}>Usar</Text>
          </Pressable>
        </View>
      )}
      {campos.includes('D') && <Campo etiqueta="Diámetro D" unidad="m" valor={d.D} onChange={set('D')} />}
      {campos.includes('definirParabola') && (
        <>
          <Text style={s.etq}>Definir por</Text>
          <Opciones acento={region.color} valor={d.definirParabola ?? 'p'} onChange={set('definirParabola')}
            opciones={[['p', 'p'], ['espejo', 'Espejo T y altura H']]} />
        </>
      )}
      {campos.includes('T') && <Campo etiqueta="Espejo T" unidad="m" valor={d.T} onChange={set('T')} />}
      {campos.includes('H') && <Campo etiqueta="Altura H" unidad="m" valor={d.H} onChange={set('H')} />}
      {campos.includes('p') && <Campo etiqueta="Parámetro p" unidad="m"
        valor={d.p} onChange={set('p')}
        ayuda={r.ok ? `T a la altura H = ${f(r.Tcorona)} m` : undefined} />}
      <Text style={s.etq}>Bordo libre</Text>
      <Opciones acento={region.color} valor={d.criterioBL} onChange={set('criterioBL')}
        opciones={[['usbr', 'USBR (conservador)'], ['practico', 'Práctico y/3']]} />
      <Campo etiqueta="Longitud del tramo" unidad="m" valor={d.longitud} onChange={set('longitud')} ayuda={esTierra ? 'Para el cómputo de excavación' : 'Para el cómputo de revestimiento y excavación'} />

      <Titulo n="03">Resultado</Titulo>
      {r.ok ? (
        <>
          <View style={s.grilla}>
            {[['TIRANTE y', f(r.y, 3), 'm'], [circular ? 'Ø D' : parabolica ? 'PARÁMETRO p' : 'ANCHO b', f(circular ? r.diametro : parabolica ? r.p : r.b), 'm'], ['ALTURA H', f(r.H), 'm'], ['VELOCIDAD', f(r.V), 'm/s'],
              ['BORDO LIBRE', f(r.BL), 'm'], ['FROUDE', f(r.Fr), r.regimen.toLowerCase()]].map(([a, v, u]) => (
              <View key={a} style={s.celda}>
                <Text style={s.celdaEt}>{a}</Text>
                <Text style={s.celdaV}>{v}<Text style={s.celdaU}> {u}</Text></Text>
              </View>
            ))}
          </View>
          {r.verificaciones.map((v) => (
            <View key={v.id} style={s.ver}>
              <Text style={[s.verMarca, { backgroundColor: v.ok ? C.ok : v.id === 'talud' ? C.aviso : C.mal }]}>
                {v.ok ? 'OK' : v.id === 'talud' ? 'AVISO' : 'NO'}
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

      <BotonOptimizar acento={region.color} d={d} setD={setD} calcular={calcularCanalUI}
        resultadoActual={observacionesCanal(r)} variables={VARIABLES_DISENO.canal(d)}
        etiquetas={{ b: ['Ancho de fondo b'], z: ['Talud z'], D: ['Diámetro D'], p: ['Parámetro p'],
          T: ['Espejo T'], H: ['Altura H'], revestimiento: ['Revestimiento', null, opcionesRevestimiento(d.seccion)] }} />

      <Titulo n="04">Vista previa y descarga</Titulo>
      {ocupado && <ActivityIndicator color={C.tinta} style={{ marginBottom: 14 }} />}
      {DOCUMENTOS.map(({ accion, nombre, descarga }) => (
        <View key={accion}>
          <Text style={s.etq}>{nombre}</Text>
          <View style={s.fila}>
            <Boton texto="VER" secundario onPress={() => pedir(accion, true)} deshabilitado={ocupado} />
            <View style={s.descarga}>
              <Boton texto={descarga} acento={accion === 'dxf' ? C.obra : accion === 'plano' ? region.color : C.agua}
                onPress={() => pedir(accion)} deshabilitado={ocupado} />
            </View>
          </View>
          {accion === 'dxf' && <Text style={s.ayuda}>VER abre la vista previa del plano PDF con la misma lámina.</Text>}
        </View>
      ))}
      <Pressable onPress={() => Share.share({ message: `${region.compartir} ${ENLACE_DESCARGA}` })}>
        <Text style={s.compartir}>Pasásela a quien está por construir un canal →</Text>
      </Pressable>

      <Text style={s.pie}>
        Cálculo de flujo uniforme (Manning) en tramo recto. No reemplaza la firma de un ingeniero civil.
        FRAVA regala 10 apps de ingeniería: esta es la primera.
      </Text>
    </PanelDiseno>
  );

  return (
    <SafeAreaView style={s.raiz} edges={['top', 'bottom']}>
      <StatusBar style="dark" />
      {obraActual ? (
        <View style={s.barra}>
          <Pressable accessibilityRole="button" onPress={() => setHerramienta(volver(herramienta))}
            style={s.inicio}>
            <Text style={s.inicioTxt}>← Inicio</Text>
          </Pressable>
          <Text accessibilityRole="header" style={s.obra}>{obraActual.titulo}</Text>
        </View>
      ) : (
        <Inicio version={APP_VERSION} proyecto={metaActual.proyecto} depto={depto} acento={region.color}
          ultimas={ultimas} onAbrir={abrirObra} onCambiarDepto={() => setDepto(null)} />
      )}
      {visitadas.map((id) => {
        const VistaHerramienta = PANTALLAS[id];
        return (
          <View key={id} style={id === herramienta ? s.raiz : s.oculta}>
            {VistaHerramienta ? (
              <VistaHerramienta cabecera={cabecera} acento={region.color} meta={metaActual} ocupado={ocupado}
                pedirDescarga={(abrirArchivo, accion) => pedirDocumento({ accion, abrir: abrirArchivo })}
                verMemoria={(abrirArchivo) => pedirDocumento({ abrir: abrirArchivo }, true)} />
            ) : contenidoCanal}
          </View>
        );
      })}

      <Registro
        visible={!!pedido}
        depto={depto}
        acento={region.color}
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

function ElegirDepto({ onElegir }) {
  return (
    <SafeAreaView style={s.raiz}>
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={s.scroll}>
        <Text style={s.marca}>FRAVA <Text style={s.marcaN}>· 01/10</Text></Text>
        <Text style={s.hola}>Tu canal de riego, calculado en el celular.</Text>
        <Text style={s.bajada}>¿De qué departamento sos?</Text>
        {DEPARTAMENTOS.map(([dep, reg]) => (
          <Pressable key={dep} onPress={() => onElegir(dep)} style={s.dep}>
            <Text style={s.depTxt}>{dep}</Text>
            <View style={[s.depMarca, { backgroundColor: REGIONES[reg].color }]} />
          </Pressable>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

export default function App() {
  const [fuentes] = useFonts({
    ArchivoBlack_400Regular, Archivo_400Regular, Archivo_700Bold, JetBrainsMono_500Medium, JetBrainsMono_700Bold,
  });
  if (!fuentes) return <View style={s.centro}><ActivityIndicator color={C.tinta} /></View>;
  return <SafeAreaProvider><Pantalla /></SafeAreaProvider>;
}

const s = StyleSheet.create({
  raiz: { flex: 1, backgroundColor: C.papel },
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: C.papel },
  oculta: { display: 'none' },
  barra: {
    flexDirection: 'row', alignItems: 'center', gap: E.medio,
    paddingHorizontal: E.grande, paddingVertical: E.pequeno,
    borderBottomWidth: 1, borderColor: C.linea, backgroundColor: C.blanco,
  },
  inicio: {
    minHeight: 44, justifyContent: 'center', paddingHorizontal: E.medio,
    borderRadius: R.medio, backgroundColor: C.papel2,
  },
  inicioTxt: { fontFamily: F.textoB, fontSize: 14, color: C.tinta },
  obra: { flex: 1, fontFamily: F.display, fontSize: 19, color: C.tinta },
  scroll: { padding: 18, paddingBottom: 40 },
  marca: { fontFamily: F.display, fontSize: 20, color: C.tinta, letterSpacing: 1 },
  marcaN: { fontFamily: F.mono, fontSize: 13, color: C.gris, letterSpacing: 0 },
  bajada: { fontFamily: F.texto, fontSize: 17, color: C.tinta, marginTop: 4 },
  hola: { fontFamily: F.display, fontSize: 34, lineHeight: 37, color: C.tinta, marginTop: 28, marginBottom: 6, letterSpacing: -1 },
  fila: { flexDirection: 'row', gap: 10 },
  unidades: { marginTop: 1 },
  descarga: { flex: 1 },
  ayuda: { fontFamily: F.texto, fontSize: 12, color: C.gris, marginBottom: 12 },
  usar: { fontFamily: F.textoB, color: C.tinta, textDecorationLine: 'underline' },
  etq: { fontFamily: F.textoB, fontSize: 12, color: C.tinta, textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 6 },
  grilla: { flexDirection: 'row', flexWrap: 'wrap', padding: 4, backgroundColor: C.aguaClara, borderWidth: 2, borderColor: C.tinta },
  celda: { width: '48%', margin: '1%', padding: 10, backgroundColor: C.blanco },
  celdaEt: { fontFamily: F.textoB, fontSize: 11, color: C.gris, letterSpacing: 0.6 },
  celdaV: { fontFamily: F.monoB, fontSize: 26, color: C.tinta, marginTop: 2 },
  celdaU: { fontFamily: F.mono, fontSize: 13, color: C.gris },
  ver: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  verMarca: { fontFamily: F.monoB, fontSize: 11, color: C.blanco, paddingHorizontal: 6, paddingVertical: 2, marginRight: 8, overflow: 'hidden' },
  verTxt: { fontFamily: F.texto, fontSize: 14, color: C.tinta, flex: 1 },
  computo: { fontFamily: F.texto, fontSize: 14, color: C.tinta, marginTop: 6 },
  mono: { fontFamily: F.monoB },
  aviso: { fontFamily: F.textoB, fontSize: 14, color: C.mal, marginTop: 8 },
  compartir: { fontFamily: F.textoB, fontSize: 15, color: C.tinta, textDecorationLine: 'underline', marginTop: 4 },
  pie: { fontFamily: F.texto, fontSize: 12, color: C.gris, marginTop: 28, lineHeight: 17 },
  dep: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 2, borderColor: C.tinta, paddingVertical: 14 },
  depTxt: { fontFamily: F.display, fontSize: 22, color: C.tinta },
  depMarca: { width: 22, height: 22 },
});
