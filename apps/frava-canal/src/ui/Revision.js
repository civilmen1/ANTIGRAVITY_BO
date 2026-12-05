import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Boton, Campo } from './piezas';
import { C, F } from './tema';

export default function Revision({ estado, acento, onNuevaRevision }) {
  const [abierto, setAbierto] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [error, setError] = useState('');
  const ultima = estado.revisiones[estado.revisiones.length - 1];

  const agregar = () => {
    const mensaje = onNuevaRevision(motivo);
    setError(mensaje || '');
    if (!mensaje) setMotivo('');
  };

  return (
    <View style={s.bloque}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: abierto }}
        style={s.cabecera} onPress={() => setAbierto(!abierto)}>
        <Text style={s.titulo}>Revisión del documento {abierto ? '▴' : '▾'}</Text>
        <Text style={s.detalle}>Rev. {estado.revision} · {ultima.motivo}</Text>
      </Pressable>
      {abierto && (
        <>
          <View style={s.historial}>
            {estado.revisiones.map(({ rev, fecha, motivo: descripcion }) => (
              <Text key={rev} style={s.detalle}>Rev. {rev} · {fecha} · {descripcion}</Text>
            ))}
          </View>
          <Campo etiqueta="Motivo de la revisión" accessibilityLabel="Motivo de la revisión"
            teclado="default" valor={motivo} onChange={setMotivo} style={s.entrada} />
          {error ? <Text accessibilityLiveRegion="polite" style={s.error}>{error}</Text> : null}
          <Boton texto="Nueva revisión" acento={acento} onPress={agregar} />
        </>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  bloque: { borderTopWidth: 2, borderColor: C.tinta, marginTop: 8 },
  cabecera: { minHeight: 44, justifyContent: 'center', paddingVertical: 8 },
  titulo: { fontFamily: F.textoB, fontSize: 15, color: C.tinta },
  detalle: { fontFamily: F.texto, fontSize: 14, color: C.gris },
  historial: { gap: 6, marginBottom: 12 },
  entrada: {
    flex: 1, minWidth: 0, minHeight: 44, fontFamily: F.monoB, fontSize: 18,
    color: C.tinta, paddingHorizontal: 10, paddingVertical: 8,
  },
  error: { fontFamily: F.textoB, color: C.mal, marginBottom: 10 },
});
