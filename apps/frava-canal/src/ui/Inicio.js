import React from 'react';
import { Alert, Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { OBRAS } from './menu';
import IconoObra from './iconos';
import { useTema, crearEstilos, E, F, R } from './tema';
import { DEPARTAMENTOS, REGIONES } from '../data/region';

export const FUENTES = {
  Archivo_400Regular: require('@expo-google-fonts/archivo/400Regular/Archivo_400Regular.ttf'),
  Archivo_700Bold: require('@expo-google-fonts/archivo/700Bold/Archivo_700Bold.ttf'),
  JetBrainsMono_500Medium: require('@expo-google-fonts/jetbrains-mono/500Medium/JetBrainsMono_500Medium.ttf'),
  JetBrainsMono_700Bold: require('@expo-google-fonts/jetbrains-mono/700Bold/JetBrainsMono_700Bold.ttf'),
};

function Marca({ nombre }) {
  const { s } = useTema(estilos);
  return <View style={s.marca}>
    <View style={s.franja} />
    <Text style={s.logo}>FRAVA</Text>
    <Text accessibilityRole="header" style={s.nombre}>{nombre}</Text>
  </View>;
}

export function ElegirDepto({ nombre, descripcion, onElegir }) {
  const { s } = useTema(estilos);
  return <ScrollView contentContainerStyle={s.portada}>
    <Marca nombre={nombre} />
    <Text style={s.descripcion}>{descripcion}</Text>
    <Text accessibilityRole="header" style={s.pregunta}>¿En qué departamento está tu proyecto?</Text>
    <View style={s.lista}>
      {DEPARTAMENTOS.map(([dep, region]) => (
        <Pressable key={dep} accessibilityRole="button" onPress={() => onElegir(dep)}
          style={({ pressed, hovered, focused }) => [s.fila, (pressed || hovered || focused) && s.presionada]}>
          <View style={[s.muestra, { backgroundColor: REGIONES[region].color }]} />
          <Text style={s.dep}>{dep}</Text>
          <Text style={s.flecha}>›</Text>
        </Pressable>
      ))}
    </View>
  </ScrollView>;
}

export function Barra({ titulo, onInicio }) {
  const { s } = useTema(estilos);
  return <View style={s.barra}>
    <View style={s.interior}>
      <Pressable accessibilityRole="button" style={s.volver} onPress={onInicio}>
        <Text style={s.deptoTxt}>← Inicio</Text>
      </Pressable>
      <Text accessibilityRole="header" style={s.obra}>{titulo}</Text>
    </View>
  </View>;
}

export default function Inicio({ version, proyecto, depto, ultimas, onAbrir, onCambiarDepto, obras = OBRAS, marca = 'Canal', trazos }) {
  const { C, s, oscuro, cambiar } = useTema(estilos);
  const grupos = [...new Set(obras.map(({ grupo }) => grupo))];
  const { width } = useWindowDimensions();
  const amplia = width >= 900;
  const [ancho, medir] = React.useState(Math.min(width, 1160) - 2 * E.grande);
  const columnas = amplia ? (ancho >= 1100 ? 4 : 3) : 2;
  const anchoBaldosa = Math.floor((ancho - (columnas - 1) * E.medio) / columnas);

  const baldosas = (obras) => (
    <View style={s.grilla}>
      {obras.map(({ id, titulo, descripcion, entregables }) => (
        <Pressable key={id} accessibilityRole="button" accessibilityLabel={`${titulo}. ${descripcion}`}
          onPress={() => onAbrir(id)}
          onLongPress={() => Alert.alert(titulo, `${descripcion}\n\n${entregables.join(' · ')}`)}
          style={({ pressed, hovered, focused }) => [s.baldosa, !amplia && s.compacta, { width: anchoBaldosa }, (pressed || hovered || focused) && s.presionada]}>
          <View style={s.icono}><IconoObra id={id} color={C.agua} trazos={trazos} /></View>
          <Text style={[s.titulo, !amplia && s.tituloMovil]}>{titulo}</Text>
          {amplia && <Text style={s.descripcion}>{descripcion}</Text>}
        </Pressable>
      ))}
    </View>
  );

  return (
    <ScrollView contentContainerStyle={s.contenido}>
      <View style={s.cabecera} onLayout={({ nativeEvent }) => medir(nativeEvent.layout.width)}>
        <View style={s.identidad}>
          <Marca nombre={marca} />
          <Text style={s.version}>v{version}</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={`Cambiar departamento. ${depto}`}
          style={s.departamento} onPress={onCambiarDepto}>
          <Text style={[s.titulo, s.deptoTxt]}>{depto} ▾</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={cambiar}
          accessibilityLabel={oscuro ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
          style={({ pressed, hovered, focused }) => [s.departamento, s.tema, (pressed || hovered || focused) && s.presionada]}>
          <Text style={s.simbolo}>{oscuro ? '☀︎' : '☾'}</Text>
        </Pressable>
      </View>
      <Text style={s.proyecto}>Proyecto · {proyecto}</Text>
      {ultimas.length > 0 && (
        <View style={s.grupo}>
          <Text accessibilityRole="header" style={s.encabezado}>Continuar</Text>
          {baldosas(ultimas.map((id) => obras.find((obra) => obra.id === id)).filter(Boolean))}
        </View>
      )}
      {grupos.map((grupo) => (
        <View key={grupo} style={s.grupo}>
          <Text accessibilityRole="header" style={s.encabezado}>{grupo}</Text>
          {baldosas(obras.filter((obra) => obra.grupo === grupo))}
        </View>
      ))}
      <Text style={s.pie}>Unidades SI · Fuentes citadas en cada memoria</Text>
    </ScrollView>
  );
}

const centrado = { width: '100%', maxWidth: 1160, alignSelf: 'center', paddingHorizontal: E.grande };
const fila = { flexDirection: 'row', alignItems: 'center', gap: E.pequeno };
const estilos = crearEstilos((C) => ({
  portada: { ...centrado, maxWidth: 560, paddingVertical: 32, gap: 12 },
  marca: { ...fila, flexWrap: 'wrap' },
  franja: { width: 20, height: 4, backgroundColor: C.naranja },
  logo: { fontFamily: F.textoB, fontSize: 16, letterSpacing: 1, color: C.tinta },
  nombre: { fontFamily: F.textoB, fontSize: 20, color: C.tinta },
  descripcion: { fontFamily: F.texto, fontSize: 15, lineHeight: 21, color: C.gris },
  pregunta: { fontFamily: F.textoB, fontSize: 22, lineHeight: 28, color: C.tinta, marginTop: 12 },
  lista: { backgroundColor: C.blanco, borderRadius: R.grande, borderWidth: 1, borderColor: C.linea, overflow: 'hidden' },
  fila: { ...fila, minHeight: 52, paddingHorizontal: 16, borderBottomWidth: 1, borderColor: C.linea },
  muestra: { width: 8, height: 8, borderRadius: 4 },
  dep: { flex: 1, fontFamily: F.texto, fontSize: 16, color: C.tinta },
  flecha: { fontFamily: F.texto, fontSize: 22, color: C.agua },
  barra: { backgroundColor: C.blanco, borderBottomWidth: 1, borderColor: C.linea },
  interior: { ...centrado, ...fila, minHeight: 55, gap: 16 },
  volver: { minHeight: 44, justifyContent: 'center' },
  obra: { flex: 1, fontFamily: F.textoB, fontSize: 17, color: C.tinta },
  contenido: { ...centrado, paddingVertical: 24 },
  cabecera: { ...fila, justifyContent: 'space-between' },
  identidad: { flex: 1, gap: 4 },
  version: { fontFamily: F.texto, fontSize: 12, color: C.gris },
  departamento: { minHeight: 44, justifyContent: 'center', borderRadius: R.pequeno, paddingHorizontal: 12,
    backgroundColor: C.blanco, borderWidth: 1, borderColor: C.linea },
  tema: { width: 44, paddingHorizontal: 0, alignItems: 'center' },
  simbolo: { fontSize: 24, color: C.agua },
  deptoTxt: { fontFamily: F.textoB, fontSize: 14, color: C.agua },
  proyecto: { fontFamily: F.texto, fontSize: 15, color: C.gris, marginTop: 12 },
  grupo: { marginTop: 24 },
  encabezado: { fontFamily: F.textoB, fontSize: 18, color: C.tinta, marginBottom: 12 },
  grilla: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  baldosa: { minHeight: 104, gap: 8, padding: 16, borderWidth: 1, borderColor: C.linea,
    borderRadius: R.medio, backgroundColor: C.blanco },
  compacta: { padding: 12 },
  tituloMovil: { fontSize: 14 },
  presionada: { backgroundColor: C.papel2, borderColor: C.agua },
  icono: { alignSelf: 'flex-start' },
  titulo: { fontFamily: F.textoB, fontSize: 16, lineHeight: 20, color: C.tinta },
  pie: { fontFamily: F.texto, fontSize: 12, color: C.gris, marginTop: 24 },
}));
