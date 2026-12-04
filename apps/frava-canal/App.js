import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, ScrollView, StyleSheet, Pressable, Share, Alert, ActivityIndicator } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { SvgXml } from 'react-native-svg';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { useFonts } from 'expo-font';
// Solo los pesos que usamos (importar el paquete entero mete ~40 fuentes al APK).
const ArchivoBlack_400Regular = require('@expo-google-fonts/archivo-black/400Regular/ArchivoBlack_400Regular.ttf');
const Archivo_400Regular = require('@expo-google-fonts/archivo/400Regular/Archivo_400Regular.ttf');
const Archivo_700Bold = require('@expo-google-fonts/archivo/700Bold/Archivo_700Bold.ttf');
const JetBrainsMono_500Medium = require('@expo-google-fonts/jetbrains-mono/500Medium/JetBrainsMono_500Medium.ttf');
const JetBrainsMono_700Bold = require('@expo-google-fonts/jetbrains-mono/700Bold/JetBrainsMono_700Bold.ttf');

import { calcularCanal, REVESTIMIENTOS } from './src/calc/canal';
import { svgSeccion, laminaHtml, dxfSeccion } from './src/draw/seccion';
import { memoriaHtml } from './src/draw/memoria';
import { REGIONES, DEPARTAMENTOS, regionDe } from './src/data/region';
import { leer, guardar, escribirTexto } from './src/data/almacen';
import { registrar, vaciarCola } from './src/data/leads';
import { ENLACE_DESCARGA } from './src/config';
import { C, F } from './src/ui/tema';
import { Campo, Opciones, Boton, Titulo } from './src/ui/piezas';
import Registro from './src/ui/Registro';

const INICIAL = { Q: '0.50', S: '0.001', z: '1', b: '0.50', espesor: '7.5', longitud: '100', modo: 'fijo', revestimiento: 'concreto', criterioBL: 'usbr' };
const num = (s) => Number(String(s).replace(',', '.'));
const f = (x, d = 2) => (Number.isFinite(x) ? x.toFixed(d) : '—');

function Pantalla() {
  const [listo, setListo] = useState(false);
  const [depto, setDepto] = useState(null);
  const [d, setD] = useState(INICIAL);
  const [perfil, setPerfil] = useState(null);
  const [pedido, setPedido] = useState(null); // acción que espera el registro
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    (async () => {
      setDepto(await leer('depto.json', null));
      setPerfil(await leer('perfil.json', null));
      setListo(true);
      vaciarCola();
    })();
  }, []);

  const esTierra = d.revestimiento === 'tierra';
  const region = REGIONES[regionDe(depto)];
  const r = useMemo(() => calcularCanal({
    Q: num(d.Q), S: num(d.S), z: num(d.z), b: num(d.b), modo: d.modo,
    revestimiento: d.revestimiento, espesor: num(d.espesor) / 100, longitud: num(d.longitud),
    criterioBL: d.criterioBL,
  }), [d]);
  const set = (k) => (v) => setD((p) => ({ ...p, [k]: v }));

  if (!listo) return <View style={s.centro}><ActivityIndicator color={C.tinta} /></View>;
  if (!depto) return <ElegirDepto onElegir={(dep) => { guardar('depto.json', dep); setDepto(dep); }} />;

  const meta = () => ({
    proyecto: perfil?.proyecto || 'Canal de riego',
    usuario: perfil?.nombre || '',
    ubicacion: [perfil?.municipio, depto].filter(Boolean).join(', '),
  });

  const resumen = () => ({
    Q: r.entrada.Q, S: r.entrada.S, z: r.entrada.z, b: r.b, y: Number(r.y.toFixed(3)),
    H: r.H, revestimiento: r.entrada.revestimiento, cumple: r.cumple,
  });

  async function ejecutar(accion, p = perfil) {
    setOcupado(true);
    try {
      registrar('descarga', { telefono: p?.telefono, accion, departamento: depto, diseno: resumen() });
      const m = {
        ...meta(),
        proyecto: p?.proyecto || 'Canal de riego',
        usuario: p?.nombre || '',
        fecha: new Date().toLocaleDateString('es-BO'),
      };
      if (accion === 'memoria') {
        const { uri } = await Print.printToFileAsync({ html: memoriaHtml(r, m), width: 595, height: 842 });
        await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: 'Memoria de cálculo' });
      } else if (accion === 'plano') {
        const { html } = laminaHtml(r, m);
        const { uri } = await Print.printToFileAsync({ html, width: 1191, height: 842 });
        await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: 'Plano tipo A3' });
      } else if (accion === 'dxf') {
        const uri = escribirTexto(`canal_CR-01_${Date.now()}.dxf`, dxfSeccion(r, m));
        await Sharing.shareAsync(uri, { mimeType: 'application/dxf', dialogTitle: 'Sección en DXF' });
      }
    } catch (e) {
      Alert.alert('No se pudo generar', String(e?.message || e));
    } finally {
      setOcupado(false);
    }
  }

  const pedir = (accion) => {
    if (!r.ok) return Alert.alert('Revisa los datos', r.errores.join('\n'));
    if (!perfil) return setPedido(accion);
    ejecutar(accion);
  };

  return (
    <SafeAreaView style={s.raiz} edges={['top', 'bottom']}>
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
        <View style={s.cabecera}>
          <Text style={s.marca}>FRAVA <Text style={s.marcaN}>· 01/10</Text></Text>
          <Pressable onPress={() => setDepto(null)}><Text style={s.depto}>{depto} ▾</Text></Pressable>
        </View>
        <Text style={[s.slogan, { color: region.color }]}>{region.slogan}</Text>
        <Text style={s.bajada}>{region.bajada}</Text>
        <View style={[s.franja, { backgroundColor: region.color }]} />

        <Titulo n="01">Datos del canal</Titulo>
        <View style={s.fila}>
          <Campo etiqueta="Caudal Q" unidad="m³/s" valor={d.Q} onChange={set('Q')} />
          <View style={{ width: 10 }} />
          <Campo etiqueta="Pendiente S" unidad="m/m" valor={d.S} onChange={set('S')} ayuda="0.001 = 1 por mil" />
        </View>
        <Text style={s.etq}>Revestimiento</Text>
        <Opciones acento={region.color} valor={d.revestimiento} onChange={set('revestimiento')}
          opciones={Object.entries(REVESTIMIENTOS).map(([k, v]) => [k, `${v.nombre} · n ${v.n}`])} />
        <View style={s.fila}>
          <Campo etiqueta="Talud z" unidad="H:1V" valor={d.z} onChange={set('z')} ayuda="0 = rectangular" />
          {!esTierra && (
            <>
              <View style={{ width: 10 }} />
              <Campo etiqueta="Espesor" unidad="cm" valor={d.espesor} onChange={set('espesor')} />
            </>
          )}
        </View>
        <Text style={s.etq}>Ancho de fondo</Text>
        <Opciones acento={region.color} valor={d.modo} onChange={set('modo')}
          opciones={[['fijo', 'Lo pongo yo'], ['eficiente', 'Máxima eficiencia']]} />
        {d.modo === 'fijo' ? <Campo etiqueta="Ancho de fondo b" unidad="m" valor={d.b} onChange={set('b')} /> : null}
        <Text style={s.etq}>Bordo libre</Text>
        <Opciones acento={region.color} valor={d.criterioBL} onChange={set('criterioBL')}
          opciones={[['usbr', 'USBR (conservador)'], ['practico', 'Práctico y/3']]} />
        <Campo etiqueta="Longitud del tramo" unidad="m" valor={d.longitud} onChange={set('longitud')} ayuda={esTierra ? 'Para el cómputo de excavación' : 'Para el cómputo de concreto y excavación'} />

        <Titulo n="02">Resultado</Titulo>
        {r.ok ? (
          <>
            <View style={s.grilla}>
              {[['TIRANTE y', f(r.y, 3), 'm'], ['ANCHO b', f(r.b), 'm'], ['ALTURA H', f(r.H), 'm'], ['VELOCIDAD', f(r.V), 'm/s'],
                ['BORDO LIBRE', f(r.BL), 'm'], ['FROUDE', f(r.Fr), r.regimen.toLowerCase()]].map(([a, v, u]) => (
                <View key={a} style={s.celda}>
                  <Text style={s.celdaEt}>{a}</Text>
                  <Text style={s.celdaV}>{v}<Text style={s.celdaU}> {u}</Text></Text>
                </View>
              ))}
            </View>
            <View style={s.figura}>
              <SvgXml xml={svgSeccion(r, { ancho: 360, alto: 200 })} width="100%" height="100%" />
            </View>
            {r.verificaciones.map((v) => (
              <View key={v.id} style={s.ver}>
                <Text style={[s.verMarca, { backgroundColor: v.ok ? C.ok : C.mal }]}>{v.ok ? 'OK' : 'NO'}</Text>
                <Text style={s.verTxt}>{v.texto}</Text>
              </View>
            ))}
            <Text style={s.computo}>
              {!esTierra && <Text>Concreto ≈ <Text style={s.mono}>{f(r.concretoTotal, 1)} m³</Text> · </Text>}
              Excavación ≈ <Text style={s.mono}>{f(r.excavacionTotal, 1)} m³</Text> en {d.longitud} m
            </Text>
            {!r.cumple ? <Text style={s.aviso}>Algo no cierra. Cambia el ancho, la pendiente o el revestimiento antes de construir.</Text> : null}
          </>
        ) : (
          r.errores.map((e) => <Text key={e} style={s.aviso}>{e}</Text>)
        )}

        <Titulo n="03">Llevátelo</Titulo>
        {ocupado ? <ActivityIndicator color={C.tinta} style={{ marginBottom: 14 }} /> : null}
        <Boton texto="MEMORIA DE CÁLCULO · PDF" onPress={() => pedir('memoria')} deshabilitado={ocupado} />
        <Boton texto="PLANO TIPO A3 · PDF" acento={region.color} onPress={() => pedir('plano')} deshabilitado={ocupado} />
        <Boton texto="SECCIÓN PARA CAD · DXF" secundario onPress={() => pedir('dxf')} deshabilitado={ocupado} />
        <Pressable onPress={() => Share.share({ message: `${region.compartir} ${ENLACE_DESCARGA}` })}>
          <Text style={s.compartir}>Pasásela a quien está por construir un canal →</Text>
        </Pressable>

        <Text style={s.pie}>
          Cálculo de flujo uniforme (Manning) en tramo recto. No reemplaza la firma de un ingeniero civil.
          FRAVA regala 10 apps de ingeniería: esta es la primera.
        </Text>
      </ScrollView>

      <Registro
        visible={!!pedido}
        depto={depto}
        acento={region.color}
        onCerrar={() => setPedido(null)}
        onListo={async (p) => {
          guardar('perfil.json', p);
          setPerfil(p);
          registrar('registro', { ...p, departamento: depto, region: regionDe(depto), diseno: resumen() });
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
  scroll: { padding: 18, paddingBottom: 40 },
  cabecera: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  marca: { fontFamily: F.display, fontSize: 20, color: C.tinta, letterSpacing: 1 },
  marcaN: { fontFamily: F.mono, fontSize: 13, color: C.gris, letterSpacing: 0 },
  depto: { fontFamily: F.textoB, fontSize: 13, color: C.tinta, borderBottomWidth: 2, borderColor: C.tinta },
  slogan: { fontFamily: F.display, fontSize: 44, lineHeight: 46, letterSpacing: -1.5, marginTop: 18 },
  bajada: { fontFamily: F.texto, fontSize: 17, color: C.tinta, marginTop: 4 },
  hola: { fontFamily: F.display, fontSize: 34, lineHeight: 37, color: C.tinta, marginTop: 28, marginBottom: 6, letterSpacing: -1 },
  franja: { height: 6, marginTop: 14, width: 64 },
  fila: { flexDirection: 'row' },
  etq: { fontFamily: F.textoB, fontSize: 12, color: C.tinta, textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 6 },
  grilla: { flexDirection: 'row', flexWrap: 'wrap', borderLeftWidth: 2, borderTopWidth: 2, borderColor: C.tinta },
  celda: { width: '50%', borderRightWidth: 2, borderBottomWidth: 2, borderColor: C.tinta, padding: 10, backgroundColor: '#fff' },
  celdaEt: { fontFamily: F.textoB, fontSize: 11, color: C.gris, letterSpacing: 0.6 },
  celdaV: { fontFamily: F.monoB, fontSize: 26, color: C.tinta, marginTop: 2 },
  celdaU: { fontFamily: F.mono, fontSize: 13, color: C.gris },
  figura: { height: 200, marginVertical: 12, borderWidth: 2, borderColor: C.tinta, backgroundColor: '#fff' },
  ver: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  verMarca: { fontFamily: F.monoB, fontSize: 11, color: '#fff', paddingHorizontal: 6, paddingVertical: 2, marginRight: 8, overflow: 'hidden' },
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
