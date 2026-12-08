import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, BackHandler, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { leer, guardar } from '../frava-canal/src/data/almacen';
import { configurarLeads, registrar, vaciarCola } from '../frava-canal/src/data/leads';
import { DEPARTAMENTOS, REGIONES, regionDe } from '../frava-canal/src/data/region';
import Inicio from '../frava-canal/src/ui/Inicio';
import { Boton } from '../frava-canal/src/ui/piezas';
import Registro from '../frava-canal/src/ui/Registro';
import Revision from '../frava-canal/src/ui/Revision';
import { nuevaRevision, normalizarEstado } from '../frava-canal/src/ui/revisiones';
import { C, E, F } from '../frava-canal/src/ui/tema';
import { APP_ID, APP_VERSION } from './src/config';
import { ZONA_POR_REGION } from './src/calc/poblacion';
import { TRAZOS_AGUA } from './src/ui/iconos';
import { OBRAS, abrir, estadoInicial, recientes, volver } from './src/ui/menu';
import Aduccion from './src/ui/pantallas/Aduccion';
import Poblacion from './src/ui/pantallas/Poblacion';
import Tanque from './src/ui/pantallas/Tanque';
import RompePresion from './src/ui/pantallas/RompePresion';
import Red from './src/ui/pantallas/Red';
import Captacion from './src/ui/pantallas/Captacion';
import Pluvial from './src/ui/pantallas/Pluvial';
import Sumidero from './src/ui/pantallas/Sumidero';
import Sanitario from './src/ui/pantallas/Sanitario';

configurarLeads({ app: APP_ID, version: APP_VERSION });

const PANTALLAS = { captacion: Captacion, poblacion: Poblacion, aduccion: Aduccion, tanque: Tanque, rompePresion: RompePresion, red: Red, sanitario: Sanitario, pluvial: Pluvial, sumidero: Sumidero };
const fechaDocumento = () => new Date().toLocaleDateString('es-BO');
const FUENTES = {
  ArchivoBlack_400Regular: require('@expo-google-fonts/archivo-black/400Regular/ArchivoBlack_400Regular.ttf'),
  Archivo_400Regular: require('@expo-google-fonts/archivo/400Regular/Archivo_400Regular.ttf'),
  Archivo_700Bold: require('@expo-google-fonts/archivo/700Bold/Archivo_700Bold.ttf'),
  JetBrainsMono_500Medium: require('@expo-google-fonts/jetbrains-mono/500Medium/JetBrainsMono_500Medium.ttf'),
  JetBrainsMono_700Bold: require('@expo-google-fonts/jetbrains-mono/700Bold/JetBrainsMono_700Bold.ttf'),
};

function ElegirDepto({ onElegir }) {
  return (
    <ScrollView contentContainerStyle={s.contenido}>
      <Text style={s.marca}>FRAVA · 09/10</Text>
      <Text accessibilityRole="header" style={s.portada}>Agua potable y alcantarillado, calculados en el celular.</Text>
      <Text style={s.texto}>¿De qué departamento sos?</Text>
      {DEPARTAMENTOS.map(([dep, region]) => (
        <Pressable key={dep} accessibilityRole="button" onPress={() => onElegir(dep)} style={s.departamento}>
          <Text style={s.deptoTexto}>{dep}</Text>
          <View style={[s.muestra, { backgroundColor: REGIONES[region].color }]} />
        </Pressable>
      ))}
    </ScrollView>
  );
}

function Pantalla() {
  const [listo, setListo] = useState(false);
  const [depto, setDepto] = useState(null);
  const [perfil, setPerfil] = useState(null);
  const [revision, setRevision] = useState(null);
  const [herramienta, setHerramienta] = useState(estadoInicial);
  const [ultimas, setUltimas] = useState([]);
  const [poblacion, setPoblacion] = useState(null);
  const [visitadas, setVisitadas] = useState([]);
  const [pedido, setPedido] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const ejecutando = useRef(false);

  useEffect(() => {
    async function cargar() {
      const [dep, p, rev, menu] = await Promise.all([
        leer('depto.json', null), leer('perfil.json', null), leer('revision.json', null), leer('menu.json', []),
      ]);
      setDepto(DEPARTAMENTOS.some(([nombre]) => nombre === dep) ? dep : null);
      setPerfil(p);
      setRevision(normalizarEstado(rev, fechaDocumento()));
      setUltimas(Array.isArray(menu) ? [...new Set(menu.filter((id) => abrir(null, id) !== null))].slice(0, 3) : []);
      setListo(true);
      vaciarCola();
    }
    cargar();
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

  const region = regionDe(depto);
  const acento = REGIONES[region].color;
  const obra = OBRAS.find(({ id }) => id === herramienta);
  const meta = (p) => ({
    proyecto: p?.proyecto || 'Sistema de agua potable', usuario: p?.nombre || '',
    ubicacion: [p?.municipio, depto].filter(Boolean).join(', '),
    fecha: fechaDocumento(), version: APP_VERSION, ...revision, hoja: 1, hojas: 1,
  });

  function seleccionarDepto(dep) {
    guardar('depto.json', dep);
    setDepto(dep);
  }

  function abrirObra(id) {
    const destino = abrir(herramienta, id);
    if (destino === herramienta) return;
    const lista = recientes(ultimas, destino);
    guardar('menu.json', lista);
    setUltimas(lista);
    setVisitadas((previo) => previo.includes(destino) ? previo : [...previo, destino]);
    setHerramienta(destino);
  }

  function registrarRevision(motivo) {
    const siguiente = nuevaRevision(revision, motivo, fechaDocumento());
    if (siguiente.error) return siguiente.error;
    guardar('revision.json', siguiente);
    setRevision(siguiente);
  }

  async function ejecutar({ abrir: abrirArchivo, accion }, p, previa = false, nuevoPerfil = false) {
    if (ejecutando.current) return;
    ejecutando.current = true;
    setOcupado(true);
    try {
      if (nuevoPerfil) registrar('registro', { ...p, departamento: depto, region });
      if (!previa) registrar('descarga', { telefono: p?.telefono, accion, departamento: depto });
      await abrirArchivo(meta(p), previa);
    } catch (error) {
      Alert.alert('No se pudo generar', String(error?.message || error));
    } finally {
      ejecutando.current = false;
      setOcupado(false);
    }
  }

  function pedirDescarga(abrirArchivo, accion) {
    const documento = { abrir: abrirArchivo, accion };
    if (ejecutando.current || pedido) return;
    if (!perfil) setPedido(documento);
    else ejecutar(documento, perfil);
  }

  function guardarPerfil(p) {
    if (!pedido || ejecutando.current) return;
    guardar('perfil.json', p);
    setPerfil(p);
    setPedido(null);
    ejecutar(pedido, p, false, true);
  }

  return (
    <SafeAreaView style={s.raiz} edges={['top', 'bottom']}>
      <StatusBar style="dark" />
      {!listo ? <View style={s.centro}><ActivityIndicator color={C.tinta} /></View> : !depto ? (
        <ElegirDepto onElegir={seleccionarDepto} />
      ) : <>
        {obra ? (
          <View style={s.barra}>
            <Boton texto="← Inicio" secundario onPress={() => setHerramienta(volver(herramienta))} />
            <Text accessibilityRole="header" style={s.obra}>{obra.titulo}</Text>
          </View>
        ) : (
          <Inicio obras={OBRAS} marca="FRAVA Agua" trazos={TRAZOS_AGUA} version={APP_VERSION}
            proyecto={meta(perfil).proyecto} depto={depto} acento={acento} ultimas={ultimas}
            onAbrir={abrirObra} onCambiarDepto={() => setDepto(null)} />
        )}
        {visitadas.map((id) => {
          const Herramienta = PANTALLAS[id];
          return (
            <View key={id} style={id === herramienta ? s.raiz : s.oculta}>
              <Herramienta poblacion={poblacion} publicarPoblacion={setPoblacion} acento={acento} zonaInicial={ZONA_POR_REGION[region]} meta={meta(perfil)} ocupado={ocupado}
                pedirDescarga={pedirDescarga} verMemoria={(abrirArchivo) => ejecutar({ abrir: abrirArchivo }, perfil, true)}
                cabecera={<>
                  <Text style={s.texto}>Proyecto · {meta(perfil).proyecto}</Text>
                  <Revision estado={revision} acento={acento} onNuevaRevision={registrarRevision} />
                </>} />
            </View>
          );
        })}
        <Registro visible={!!pedido} depto={depto} acento={acento}
          onCerrar={() => setPedido(null)} onListo={guardarPerfil} />
      </>}
    </SafeAreaView>
  );
}

export default function App() {
  const [fuentes] = useFonts(FUENTES);
  if (!fuentes) return <View style={s.centro}><ActivityIndicator color={C.tinta} /></View>;
  return <SafeAreaProvider><Pantalla /></SafeAreaProvider>;
}

const s = StyleSheet.create({
  raiz: { flex: 1, backgroundColor: C.papel },
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: C.papel },
  oculta: { display: 'none' },
  contenido: { padding: E.grande, paddingBottom: E.amplio },
  marca: { fontFamily: F.monoB, fontSize: 16, color: C.tinta },
  portada: { fontFamily: F.display, fontSize: 32, lineHeight: 36, color: C.tinta, marginVertical: E.amplio },
  texto: { fontFamily: F.textoB, color: C.tinta, fontSize: 14 },
  departamento: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingVertical: E.medio, borderBottomWidth: 1, borderColor: C.linea,
  },
  deptoTexto: { fontFamily: F.display, fontSize: 20, color: C.tinta },
  muestra: { width: 20, height: 20 },
  barra: {
    flexDirection: 'row', alignItems: 'center', gap: E.medio,
    paddingHorizontal: E.medio, borderBottomWidth: 1, borderColor: C.linea, backgroundColor: C.blanco,
  },
  obra: { flex: 1, fontFamily: F.display, fontSize: 19, color: C.tinta },
});
