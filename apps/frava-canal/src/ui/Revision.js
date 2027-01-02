import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Boton, Campo } from './piezas';
import { useTema, crearEstilos, F } from './tema';

export default function Revision({ estado, acento, onNuevaRevision }) {
  const { s } = useTema(estilos);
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
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: abierto }} aria-expanded={abierto}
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
            teclado="default" valor={motivo} onChange={setMotivo} />
          {error ? <Text accessibilityLiveRegion="polite" style={s.error}>{error}</Text> : null}
          <Boton texto="Nueva revisión" acento={acento} onPress={agregar} />
        </>
      )}
    </View>
  );
}

const estilos = crearEstilos((C) => ({
  bloque: { borderBottomWidth: 1, borderColor: C.linea, marginTop: 8 },
  cabecera: { minHeight: 44, justifyContent: 'center', paddingVertical: 8 },
  titulo: { fontFamily: F.textoB, fontSize: 14, color: C.agua },
  detalle: { fontFamily: F.texto, fontSize: 14, color: C.gris },
  historial: { gap: 6, marginBottom: 12 },
  error: { fontFamily: F.textoB, color: C.mal, marginBottom: 10 },
}));
