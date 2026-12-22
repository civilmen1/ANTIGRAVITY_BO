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
import { OBRAS, abrir, estadoInicial, recientes, volver, TRAZOS } from './src/ui/menu';
import Mezclas from './src/ui/Mezclas';
import { inicial } from './src/ui/datos';

configurarLeads({ app: APP_ID, version: APP_VERSION });
const FUENTES = {
  ArchivoBlack_400Regular: require('@expo-google-fonts/archivo-black/400Regular/ArchivoBlack_400Regular.ttf'),
  Archivo_400Regular: require('@expo-google-fonts/archivo/400Regular/Archivo_400Regular.ttf'),
  Archivo_700Bold: require('@expo-google-fonts/archivo/700Bold/Archivo_700Bold.ttf'),
  JetBrainsMono_500Medium: require('@expo-google-fonts/jetbrains-mono/500Medium/JetBrainsMono_500Medium.ttf'),
  JetBrainsMono_700Bold: require('@expo-google-fonts/jetbrains-mono/700Bold/JetBrainsMono_700Bold.ttf'),
};

const fecha = () => new Date().toLocaleDateString('es-BO');
const archivo = clave => 'mezclas-' + clave + '.json';

function ProyectoMezclas() {
  const [sesion, actualizar] = useState(null);
  const [tipo, navegar] = useState(estadoInicial);
  const [form, editar] = useState(inicial);
  const [pedido, pedir] = useState(null);
  const [ocupado, ocupar] = useState(false);
  const bloqueo = useRef(false);
  useEffect(() => {
    Promise.all(['depto', 'perfil', 'revision', 'menu'].map(k => leer(archivo(k), null)))
      .then(([depto, perfil, revision, menu]) => actualizar({
        depto: DEPARTAMENTOS.some(([d]) => d === depto) ? depto : null, perfil,
        revision: normalizarEstado(revision, fecha()),
        menu: Array.isArray(menu) ? [...new Set(menu.filter(id => abrir(null, id)))].slice(0, 3) : [],
      }));
    vaciarCola();
  }, []);
  useEffect(() => {
    const evento = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!volver(tipo)) return false;
      navegar(volver(tipo));
      return true;
    });
    return () => evento.remove();
  }, [tipo]);

  if (!sesion) return <ActivityIndicator />;
  const { depto, perfil, revision, menu } = sesion;
  const region = regionDe(depto), acento = REGIONES[region].color;
  function guardarDato(k, v) {
    guardar(archivo(k), v);
    actualizar(anterior => ({ ...anterior, [k]: v }));
  }
  if (!depto) return <ScrollView contentContainerStyle={s.pagina}>
    <Text style={s.marca}>FRAVA · 07/10</Text>
    <Text accessibilityRole="header" style={s.portada}>Dosificación de hormigones: ACI 211.1 y norma boliviana, lado a lado.</Text>
    <Text style={s.marca}>¿De qué departamento sos?</Text>
    {DEPARTAMENTOS.map(([dep, zona]) => <Pressable key={dep} accessibilityRole="button"
      onPress={() => guardarDato('depto', dep)} style={s.fila}>
      <Text style={s.titulo}>{dep}</Text><View style={{ width: 18, height: 18, backgroundColor: REGIONES[zona].color }} />
    </Pressable>)}
  </ScrollView>;

  const obra = OBRAS.find(o => o.id === tipo);
  if (!obra) return <Inicio obras={OBRAS} marca="FRAVA Mezclas" trazos={TRAZOS} version={APP_VERSION}
    proyecto={perfil?.proyecto || 'Mezclas'} depto={depto} acento={acento} ultimas={menu}
    onCambiarDepto={() => guardarDato('depto', null)} onAbrir={id => {
      guardarDato('menu', recientes(menu, id));
      navegar(abrir(tipo, id));
    }} />;

  const meta = p => ({ proyecto: p?.proyecto || 'Mezclas', usuario: p?.nombre || '',
    ubicacion: [p?.municipio, depto].filter(Boolean).join(', '), fecha: fecha(), version: APP_VERSION, ...revision });
  async function generar({ abrirArchivo, accion }, persona, previa = false) {
    if (bloqueo.current) return;
    bloqueo.current = true;
    ocupar(true);
    try {
      if (!previa) registrar('descarga', { telefono: persona?.telefono, accion, departamento: depto });
      await abrirArchivo(meta(persona), previa);
    } catch (error) {
      Alert.alert('No se pudo generar el archivo', String(error.message || error));
    } finally {
      bloqueo.current = false;
      ocupar(false);
    }
  }
  return <>
    <View style={s.fila}>
      <Boton texto="← Inicio" secundario onPress={() => navegar(volver(tipo))} />
      <Text accessibilityRole="header" style={s.titulo}>{obra.titulo}</Text>
    </View>
    <Mezclas obra={obra} form={form} set={k => v => editar(prev => ({ ...prev, [k]: v }))}
      acento={acento} meta={meta(perfil)} ocupado={ocupado}
      pedirDescarga={(abrirArchivo, accion) => perfil ? generar({ abrirArchivo, accion }, perfil) : pedir({ abrirArchivo, accion })}
      verMemoria={abrirArchivo => generar({ abrirArchivo }, perfil, true)}>
      <Text style={s.marca}>Proyecto · {meta(perfil).proyecto}</Text>
      <Revision estado={revision} acento={acento} onNuevaRevision={motivo => {
        const siguiente = nuevaRevision(revision, motivo, fecha());
        if (siguiente.error) return siguiente.error;
        guardarDato('revision', siguiente);
      }} />
    </Mezclas>
    <Registro visible={!!pedido} depto={depto} acento={acento} onCerrar={() => pedir(null)} onListo={p => {
      if (!pedido || bloqueo.current) return;
      guardarDato('perfil', p);
      registrar('registro', { ...p, departamento: depto, region });
      pedir(null);
      generar(pedido, p);
    }} />
  </>;
}

export default function App() {
  const [listo] = useFonts(FUENTES);
  return <SafeAreaProvider><SafeAreaView style={s.raiz}>
    <StatusBar style="dark" />
    {listo ? <ProyectoMezclas /> : <ActivityIndicator />}
  </SafeAreaView></SafeAreaProvider>;
}

const s = StyleSheet.create({
  raiz: { flex: 1, backgroundColor: C.papel },
  pagina: { padding: E.grande, width: '100%', maxWidth: 700, alignSelf: 'center' },
  marca: { fontFamily: F.monoB, fontSize: 15, color: C.tinta },
  portada: { fontFamily: F.display, fontSize: 32, lineHeight: 36, color: C.tinta, marginVertical: E.amplio },
  fila: { flexDirection: 'row', alignItems: 'center', padding: E.medio, gap: E.medio, borderBottomWidth: 1, borderColor: C.linea },
  titulo: { flex: 1, fontFamily: F.display, fontSize: 19, color: C.tinta },
});
