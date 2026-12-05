import React from 'react';
import { View, Text, TextInput, Pressable, StyleSheet } from 'react-native';
import { C, E, F, R } from './tema';

export function Campo({ etiqueta, unidad, valor, onChange, ayuda, teclado = 'decimal-pad', ...resto }) {
  return (
    <View style={s.campo}>
      <Text style={s.etiqueta}>{etiqueta}</Text>
      <View style={s.cajaInput}>
        <TextInput
          style={s.input}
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

export function Opciones({ opciones, valor, onChange, acento }) {
  return (
    <View style={s.opciones}>
      {opciones.map(([v, t]) => {
        const activo = v === valor;
        return (
          <Pressable
            key={v}
            onPress={() => onChange(v)}
            style={[s.opcion, activo && { backgroundColor: C.tinta, borderColor: C.tinta }]}
            accessibilityRole="button"
            accessibilityState={{ selected: activo }}
          >
            <Text style={[s.opcionTxt, activo && { color: C.papel }]}>{t}</Text>
            {activo ? <View style={[s.marca, { backgroundColor: acento ?? C.agua }]} /> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

export function Boton({ texto, onPress, acento, secundario, deshabilitado }) {
  // Sombra dura desplazada: un bloque de tinta detrás del botón (funciona igual en Android).
  return (
    <View style={[s.botonCaja, deshabilitado && { opacity: 0.45 }]}>
      <View style={s.botonSombra} />
      <Pressable
        onPress={onPress}
        disabled={deshabilitado}
        accessibilityRole="button"
        style={({ pressed }) => [
          s.boton,
          { backgroundColor: secundario ? C.blanco : (acento ?? C.agua) },
          pressed && { transform: [{ translateX: 4 }, { translateY: 4 }] },
        ]}
      >
        <Text style={[s.botonTxt, secundario && { color: C.tinta }]}>{texto}</Text>
      </Pressable>
    </View>
  );
}

export function Titulo({ n, children }) {
  return (
    <View style={s.titulo}>
      <Text style={s.tituloN}>{n}</Text>
      <Text style={s.tituloTxt}>{children}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  campo: { marginBottom: E.medio, flex: 1 },
  etiqueta: { fontFamily: F.textoB, fontSize: 12, color: C.tinta, textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: E.minimo },
  cajaInput: { borderRadius: R.medio, flexDirection: 'row', alignItems: 'center', borderWidth: 2, borderColor: C.tinta, backgroundColor: C.blanco },
  input: { flex: 1, minWidth: 0, fontFamily: F.monoB, fontSize: 18, color: C.tinta, paddingHorizontal: E.medio, paddingVertical: E.pequeno },
  unidad: { fontFamily: F.mono, fontSize: 13, color: C.gris, paddingRight: E.medio },
  ayuda: { fontFamily: F.texto, fontSize: 12, color: C.gris, marginTop: E.minimo },
  opciones: { flexDirection: 'row', flexWrap: 'wrap', gap: E.pequeno, marginBottom: E.medio },
  opcion: { borderRadius: R.pequeno, borderWidth: 2, borderColor: C.tinta, paddingHorizontal: E.medio, paddingVertical: E.pequeno, backgroundColor: C.blanco },
  opcionTxt: { fontFamily: F.textoB, fontSize: 13, color: C.tinta },
  marca: { position: 'absolute', left: E.pequeno, right: E.pequeno, bottom: -E.minimo, height: E.minimo, borderRadius: R.pequeno },
  botonCaja: { marginBottom: 16, marginRight: 4 },
  botonSombra: { position: 'absolute', top: 4, left: 4, right: -4, bottom: -4, backgroundColor: C.tinta },
  boton: { borderWidth: 2, borderColor: C.tinta, paddingVertical: 14, paddingHorizontal: 16 },
  botonTxt: { fontFamily: F.display, fontSize: 15, color: C.blanco, letterSpacing: 0.5, textAlign: 'center' },
  titulo: { flexDirection: 'row', alignItems: 'baseline', marginTop: 22, marginBottom: 10, borderTopWidth: 3, borderColor: C.tinta, paddingTop: 8 },
  tituloN: { fontFamily: F.monoB, fontSize: 13, color: C.gris, marginRight: 8 },
  tituloTxt: { fontFamily: F.display, fontSize: 18, color: C.tinta, letterSpacing: -0.3 },
});
