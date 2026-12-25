import { useLayoutEffect, useState } from 'react';

const clave = 'frava-tema';

export function usePreferencia() {
  const [tema, elegir] = useState(() => {
    try {
      return globalThis.localStorage?.getItem(clave) ?? null;
    } catch {
      return null;
    }
  });
  return [tema, (nuevo) => {
    elegir(nuevo);
    try {
      globalThis.localStorage?.setItem(clave, nuevo);
    } catch {
      // El navegador puede bloquear el almacenamiento. La elección sigue en memoria.
    }
  }];
}

export function useFondo(modo, color) {
  useLayoutEffect(() => {
    document.documentElement.style.colorScheme = modo;
    document.body.style.backgroundColor = color;
  }, [modo, color]);
}
