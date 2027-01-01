import Costos, { useCostos } from '../frava-canal/src/costos/Costos';
import { vistasCostos } from '../frava-canal/src/costos/graficasCostos';
import { PanelDiseno } from '../frava-canal/src/ui/panelEsquema';
import { leerBytes } from '../frava-agua/src/data/archivos';
import { escribirXlsx, leerXlsx } from '../frava-agua/src/calc/xlsx';
import { filasTexto } from '../frava-agua/src/calc/tablaPuntos';
import * as costos from './src/ui/datosCostos';
import { memoriaCostosHtml } from './src/draw/memoriaCostos';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, BackHandler, Text } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { leer, guardar } from '../frava-canal/src/data/almacen';
import { configurarLeads, registrar, vaciarCola } from '../frava-canal/src/data/leads';
import { DEPARTAMENTOS, regionDe } from '../frava-canal/src/data/region';
import Inicio, { Barra, ElegirDepto, FUENTES } from '../frava-canal/src/ui/Inicio';
import Registro from '../frava-canal/src/ui/Registro';
import Revision from '../frava-canal/src/ui/Revision';
import { nuevaRevision, normalizarEstado } from '../frava-canal/src/ui/revisiones';
import { useTema, crearEstilos, ProveedorTema, F } from '../frava-canal/src/ui/tema';
import { APP_ID, APP_VERSION } from './src/config';
import { OBRAS, abrir, estadoInicial, recientes, volver, TRAZOS } from './src/ui/menu';
import Mezclas from './src/ui/Mezclas';
import Asfalto from './src/ui/Asfalto';
import { inicial } from './src/ui/datos';

configurarLeads({ app: APP_ID, version: APP_VERSION });
const fecha = () => new Date().toLocaleDateString('es-BO');
const archivo = clave => 'mezclas-' + clave + '.json';

function PanelCostos({ caso, ...props }) {
  return <PanelDiseno {...props} valido={caso.ok} vistas={vistasCostos(caso)} />;
}

const configCostos = { ...costos, Panel: PanelCostos, memoriaCostosHtml,
  archivos: { leerBytes, escribirXlsx, leerXlsx, filasTexto, numFmt: [null, '0', null, '0.00', '0.00', '0'] } };
const pantallas = { asfalto: Asfalto, costos: Costos, diseno: Mezclas, catalogo: Mezclas };

function ProyectoMezclas() {
  const conectarCostos = useCostos(configCostos);
  const { C, s } = useTema(estilos);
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
  const region = regionDe(depto), acento = C.agua;
  function guardarDato(k, v) {
    guardar(archivo(k), v);
    actualizar(anterior => ({ ...anterior, [k]: v }));
  }
  if (!depto) return <ElegirDepto nombre="Mezclas" onElegir={dep => guardarDato('depto', dep)}
    descripcion="Compara la dosificación de hormigón según ACI 211.1 y la norma boliviana." />;

  function abrirObra(id) {
    guardarDato('menu', recientes(menu, id));
    navegar(abrir(tipo, id));
  }
  const obra = OBRAS.find(o => o.id === tipo);
  if (!obra) return <Inicio obras={OBRAS} marca="Mezclas" trazos={TRAZOS} version={APP_VERSION}
    proyecto={perfil?.proyecto || 'Mezclas'} depto={depto} acento={acento} ultimas={menu}
    onCambiarDepto={() => guardarDato('depto', null)} onAbrir={abrirObra} />;

  const Pantalla = pantallas[tipo];
  const comparacion = conectarCostos(abrirObra);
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
  const cabecera = <>
      <Text style={s.marca}>Proyecto · {meta(perfil).proyecto}</Text>
      <Revision estado={revision} acento={acento} onNuevaRevision={motivo => {
        const siguiente = nuevaRevision(revision, motivo, fecha());
        if (siguiente.error) return siguiente.error;
        guardarDato('revision', siguiente);
      }} />
  </>;
  return <>
    <Barra titulo={obra.titulo} onInicio={() => navegar(volver(tipo))} />
    <Pantalla cabecera={cabecera} {...(tipo === 'costos' ? comparacion : { comparar: comparacion.comparar })}
      obra={obra} form={form} set={k => v => editar(prev => ({ ...prev, [k]: v }))}
      acento={acento} meta={meta(perfil)} ocupado={ocupado}
      pedirDescarga={(abrirArchivo, accion) => perfil ? generar({ abrirArchivo, accion }, perfil) : pedir({ abrirArchivo, accion })}
      verMemoria={abrirArchivo => generar({ abrirArchivo }, perfil, true)} />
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
  return <ProveedorTema><Contenido /></ProveedorTema>;
}

function Contenido() {
  const { s } = useTema(estilos);
  const [listo] = useFonts(FUENTES);
  return <SafeAreaProvider><SafeAreaView style={s.raiz}>
    {listo ? <ProyectoMezclas /> : <ActivityIndicator />}
  </SafeAreaView></SafeAreaProvider>;
}

const estilos = crearEstilos((C) => ({
  raiz: { flex: 1, backgroundColor: C.papel },
  marca: { fontFamily: F.textoB, fontSize: 14, color: C.tinta },
}));
