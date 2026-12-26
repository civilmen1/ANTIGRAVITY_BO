import React from 'react';
import { View, Text, TextInput, Pressable } from 'react-native';
import { useTema, crearEstilos, E, F, R } from './tema';

export function Texto({ style, ...props }) {
  const { s } = useTema(estilos);
  return <Text {...props} style={[s.texto, style]} />;
}

export function Campo({ etiqueta, unidad, valor, onChange, ayuda, teclado = 'decimal-pad', style, ...resto }) {
  const { C, s } = useTema(estilos);
  const [foco, enfocar] = React.useState(false);
  return (
    <View style={s.campo}>
      <Text style={s.etiqueta}>{etiqueta}</Text>
      <View style={[s.cajaInput, foco && s.foco]}>
        <TextInput
          accessibilityLabel={etiqueta}
          onFocus={() => enfocar(true)}
          onBlur={() => enfocar(false)}
          style={[s.input, teclado === 'default' && { fontFamily: F.texto }, style]}
          value={valor}
          onChangeText={onChange}
          keyboardType={teclado}
          placeholderTextColor={C.gris}
          {...resto}
        />
        {unidad ? <Text style={s.unidad}>{unidad}</Text> : null}
      </View>
      {ayuda ? <Text style={s.ayuda}>{ayuda}</Text> : null}
    </View>
  );
}

export function Opciones({ opciones, valor, onChange }) {
  const { C, s } = useTema(estilos);
  return (
    <View style={s.opciones}>
      {opciones.map(([v, t]) => {
        const activo = v === valor;
        return (
          <Pressable
            key={v}
            onPress={() => onChange(v)}
            style={[s.opcion, activo && s.activa]}
            accessibilityRole="button"
            accessibilityState={{ selected: activo }} aria-pressed={activo}
          >
            <Text style={[s.opcionTxt, activo && { color: C.agua }]}>{t}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Boton({ texto, onPress, principal = false, deshabilitado }) {
  const { C, s } = useTema(estilos);
  return (
    <Pressable accessibilityRole="button" disabled={deshabilitado} onPress={onPress}
      style={({ pressed, focused }) => [s.boton, principal && s.principal, focused && s.foco,
        pressed && s.activa, deshabilitado && s.inactivo]}>
      {({ pressed }) => <Text style={[s.botonTxt, principal && !pressed && { color: C.sobreAcento },
        deshabilitado && { color: C.gris }]}>{texto}</Text>}
    </Pressable>
  );
}

export function Interruptor({ value, onValueChange, accessibilityLabel }) {
  const { s } = useTema(estilos);
  return <Pressable accessibilityRole="switch" accessibilityLabel={accessibilityLabel}
    accessibilityState={{ checked: value }} aria-checked={value} onPress={() => onValueChange(!value)} style={s.interruptor}>
    <View style={[s.pista, value && s.encendido]}><View style={s.circulo} /></View>
  </Pressable>;
}

export function Titulo({ n, children }) {
  const { s } = useTema(estilos);
  return (
    <View style={s.titulo}>
      {n != null && <Text style={s.tituloN}>{n}</Text>}
      <Text style={s.tituloTxt}>{children}</Text>
    </View>
  );
}

const control = (C) => ({
  minHeight: 44, minWidth: 44, maxWidth: '100%', borderRadius: R.pequeno, borderWidth: 1,
  borderColor: C.fuerte, backgroundColor: C.blanco, justifyContent: 'center',
});
const estilos = crearEstilos((C) => ({
  texto: { fontFamily: F.texto, fontSize: 14, lineHeight: 20, color: C.tinta, marginVertical: 4 },
  campo: { marginBottom: E.grande, flexGrow: 1, flexShrink: 1, minWidth: 0 },
  etiqueta: { fontFamily: F.textoB, fontSize: 14, lineHeight: 20, color: C.tinta, marginBottom: 4 },
  cajaInput: { ...control(C), flexDirection: 'row', alignItems: 'center' },
  foco: { borderColor: C.agua, outlineColor: C.agua, outlineWidth: 2, outlineOffset: 2 },
  input: { flex: 1, minWidth: 0, minHeight: 44, fontFamily: F.mono, fontSize: 16, color: C.tinta,
    paddingHorizontal: 12, paddingVertical: 8, outlineWidth: 0 },
  unidad: { fontFamily: F.texto, fontSize: 14, color: C.gris, paddingRight: 12, maxWidth: '50%' },
  ayuda: { fontFamily: F.texto, fontSize: 13, lineHeight: 18, color: C.gris, marginTop: 4 },
  opciones: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  opcion: { ...control(C), paddingHorizontal: 12, paddingVertical: 8 },
  activa: { backgroundColor: C.aguaClara, borderColor: C.agua },
  opcionTxt: { fontFamily: F.textoB, fontSize: 14, color: C.gris, textAlign: 'center' },
  interruptor: { minHeight: 44, width: 48, justifyContent: 'center' },
  pista: { borderRadius: 16, padding: 4, backgroundColor: C.gris },
  encendido: { alignItems: 'flex-end', backgroundColor: C.agua },
  circulo: { width: 20, height: 20, borderRadius: 12, backgroundColor: C.sobreAcento },
  boton: { ...control(C), paddingVertical: 12, paddingHorizontal: 16, marginBottom: 12 },
  principal: { backgroundColor: C.agua, borderColor: C.agua },
  inactivo: { backgroundColor: C.papel, borderColor: C.linea },
  botonTxt: { fontFamily: F.textoB, fontSize: 15, color: C.agua, textAlign: 'center' },
  titulo: { flexDirection: 'row', alignItems: 'baseline', marginTop: 20, marginBottom: 12, gap: 8 },
  tituloN: { fontFamily: F.textoB, fontSize: 13, color: C.gris },
  tituloTxt: { flex: 1, fontFamily: F.textoB, fontSize: 18, color: C.tinta },
}));
