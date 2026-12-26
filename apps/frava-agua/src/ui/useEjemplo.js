import React, { useEffect, useRef, useState } from 'react';
import { Alert, Platform } from 'react-native';
import { Boton, Texto } from '../../../frava-canal/src/ui/piezas';
import { useHerramienta } from '../../../frava-canal/src/ui/pantallas/Resalto';
import { apertura, estadoEjemplo } from './ejemplos';

const sinCalculo = () => null;

export function useEjemplo(tipo, vacio, origen, calcular = sinCalculo) {
  const publicado = tipo !== 'poblacion' && !!origen;
  const [inicio] = useState(() => apertura(tipo, origen, vacio));
  const [cargado, marcar] = useState(!publicado);
  const estado = useHerramienta(inicio, calcular);
  const { d, setD } = estado;
  // Armazon conserva las pantallas ocultas. Solo sincronizar formularios intactos.
  const automatico = useRef(inicio);
  useEffect(() => {
    if (tipo === 'poblacion' || d !== automatico.current || cargado !== publicado) return;
    automatico.current = apertura(tipo, origen, vacio);
    setD(automatico.current);
    marcar(!publicado);
  }, [publicado, origen, tipo, vacio, d, setD, cargado]);

  const { quedan, modificado, siguiente } = estadoEjemplo(tipo, d, vacio, cargado);
  const texto = quedan ? 'Vaciar datos' : 'Cargar ejemplo';
  const aplicar = () => {
    // Si se recarga el ejemplo antes de publicar, sigue siendo un ejemplo intacto.
    const recibeAduccion = tipo === 'tanque' || tipo === 'rompePresion' || tipo === 'camarasPurga';
    automatico.current = recibeAduccion && !quedan && !publicado ? siguiente : null;
    marcar(!quedan);
    setD(siguiente);
  };
  const confirmar = () => {
    if (!modificado) return aplicar();
    const mensaje = '¿Reemplazar los datos modificados?';
    if (Platform.OS === 'web') {
      if (window.confirm(mensaje)) aplicar();
    } else Alert.alert(texto, mensaje, [
      { text: 'Cancelar', style: 'cancel' },
      { text: texto, style: 'destructive', onPress: aplicar },
    ]);
  };
  const controlEjemplo = <>
    {quedan && <Texto>Los valores iniciales son un ejemplo. Sustitúyalos por los datos del proyecto.</Texto>}
    <Boton texto={texto} secundario onPress={confirmar} />
  </>;
  return { ...estado, controlEjemplo };
}
