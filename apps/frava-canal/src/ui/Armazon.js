import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, BackHandler, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { leer, guardar } from '../data/almacen';
import { registrar, vaciarCola } from '../data/leads';
import { DEPARTAMENTOS, regionDe } from '../data/region';
import Registro from './Registro';
import Revision from './Revision';
import { nuevaRevision, normalizarEstado } from './revisiones';
import { useTema, crearEstilos, ProveedorTema, F } from './tema';
import { crearMenu } from './menu';
import Inicio, { Barra, ElegirDepto, FUENTES } from './Inicio';

const fechaDocumento = () => new Date().toLocaleDateString('es-BO');

function Pantalla({ nombre, descripcion, proyecto, prefijo, obras, trazos, version, pantallas, conectar }) {
  const { C, s } = useTema(estilos);
  const { abrir, estadoInicial, recientes, volver } = crearMenu(obras);
  const archivo = clave => prefijo + clave + '.json';
  const [listo, setListo] = useState(false);
  const [depto, setDepto] = useState(null);
  const [perfil, setPerfil] = useState(null);
  const [revision, setRevision] = useState(null);
  const [herramienta, setHerramienta] = useState(estadoInicial);
  const [ultimas, setUltimas] = useState([]);
  const [visitadas, setVisitadas] = useState([]);
  const [pedido, setPedido] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const ejecutando = useRef(false);

  useEffect(() => {
    async function cargar() {
      const [dep, p, rev, menu] = await Promise.all([
        leer(archivo('depto'), null), leer(archivo('perfil'), null), leer(archivo('revision'), null), leer(archivo('menu'), []),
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
  const acento = C.agua;
  const obra = obras.find(({ id }) => id === herramienta);
  const meta = (p) => ({
    proyecto: p?.proyecto || proyecto, usuario: p?.nombre || '',
    ubicacion: [p?.municipio, depto].filter(Boolean).join(', '),
    fecha: fechaDocumento(), version, ...revision, hoja: 1, hojas: 1,
  });

  function seleccionarDepto(dep) {
    guardar(archivo('depto'), dep);
    setDepto(dep);
  }

  function abrirObra(id) {
    const destino = abrir(herramienta, id);
    if (destino === herramienta) return;
    const lista = recientes(ultimas, destino);
    guardar(archivo('menu'), lista);
    setUltimas(lista);
    setVisitadas((previo) => previo.includes(destino) ? previo : [...previo, destino]);
    setHerramienta(destino);
  }

  function registrarRevision(motivo) {
    const siguiente = nuevaRevision(revision, motivo, fechaDocumento());
    if (siguiente.error) return siguiente.error;
    guardar(archivo('revision'), siguiente);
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
    guardar(archivo('perfil'), p);
    setPerfil(p);
    setPedido(null);
    ejecutar(pedido, p, false, true);
  }

  return (
    <SafeAreaView style={s.raiz} edges={['top', 'bottom']}>
      {!listo ? <View style={s.centro}><ActivityIndicator color={C.tinta} /></View> : !depto ? (
        <ElegirDepto nombre={nombre} descripcion={descripcion} onElegir={seleccionarDepto} />
      ) : <>
        {obra ? (
          <Barra titulo={obra.titulo} onInicio={() => setHerramienta(volver(herramienta))} />
        ) : (
          <Inicio obras={obras} marca={nombre} trazos={trazos} version={version}
            proyecto={meta(perfil).proyecto} depto={depto} acento={acento} ultimas={ultimas}
            onAbrir={abrirObra} onCambiarDepto={() => setDepto(null)} />
        )}
        {visitadas.map((id) => {
          const Herramienta = pantallas[id];
          return (
            <View key={id} style={id === herramienta ? s.raiz : s.oculta}>
              <Herramienta {...conectar?.(id, abrirObra, region)} acento={acento} meta={meta(perfil)} ocupado={ocupado}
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

export default function Armazon(props) {
  return <ProveedorTema><Contenido {...props} /></ProveedorTema>;
}

function Contenido(props) {
  const { C, s } = useTema(estilos);
  const [fuentes] = useFonts(FUENTES);
  if (!fuentes) return <View style={s.centro}><ActivityIndicator color={C.tinta} /></View>;
  return <SafeAreaProvider><Pantalla {...props} /></SafeAreaProvider>;
}

const estilos = crearEstilos((C) => ({
  raiz: { flex: 1, backgroundColor: C.papel },
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: C.papel },
  oculta: { display: 'none' },
  texto: { fontFamily: F.textoB, color: C.tinta, fontSize: 14 },
}));
