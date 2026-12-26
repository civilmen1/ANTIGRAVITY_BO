import { useEffect, useState } from 'react';
import { leer, guardar } from '../data/almacen';

export function usePreferencia() {
  const [tema, elegir] = useState(undefined);
  useEffect(() => {
    leer('tema.json', null).then(elegir);
  }, []);
  return [tema, (nuevo) => {
    elegir(nuevo);
    guardar('tema.json', nuevo);
  }];
}

// En el teléfono la vista raíz ya cubre toda la pantalla.
export function useFondo() {}
