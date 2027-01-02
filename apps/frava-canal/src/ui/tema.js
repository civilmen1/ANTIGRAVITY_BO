import React, { createContext, useContext } from 'react';
import { StyleSheet, useColorScheme } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useFondo, usePreferencia } from './preferencia';

const light = {
  papel: '#EEF1F0',
  papel2: '#F7F9F8',
  tinta: '#0E1B26',
  gris: '#465460',
  linea: '#E2E4E5',
  fuerte: '#BCBFC2',
  naranja: '#FF5A1F',
  ok: '#14773F',
  mal: '#B42318',
  agua: '#0B6AA8',
  aguaClara: '#EAF5FC',
  obra: '#0B6AA8',
  aviso: '#785000',
  sobreAcento: '#FFFFFF',
  blanco: '#FFFFFF',
};

const dark = {
  papel: '#1B1D20',
  papel2: '#2A2E33',
  tinta: '#F2F0E8',
  gris: '#B9B7AE',
  linea: '#383A3D',
  fuerte: '#595B5B',
  naranja: '#FF5A1F',
  ok: '#79DDA1',
  mal: '#FF918B',
  agua: '#6FB7EB',
  aguaClara: '#20384B',
  obra: '#6FB7EB',
  aviso: '#FFCD75',
  sobreAcento: '#1B1D20',
  blanco: '#23262A',
};

export const F = {
  texto: 'Archivo_400Regular',
  textoB: 'Archivo_700Bold',
  mono: 'JetBrainsMono_500Medium',
  monoB: 'JetBrainsMono_700Bold',
};

export const R = { pequeno: 8, medio: 12, grande: 16 };
export const E = { minimo: 4, pequeno: 8, medio: 12, grande: 16, amplio: 24 };

const paletas = { light, dark };
const Tema = createContext(null);

export function ProveedorTema({ children }) {
  const sistema = useColorScheme() === 'dark' ? 'dark' : 'light';
  const [preferencia, elegir] = usePreferencia();
  const modo = preferencia === 'dark' || preferencia === 'light' ? preferencia : sistema;
  useFondo(modo, paletas[modo].papel);
  if (preferencia === undefined) return null;
  const oscuro = modo === 'dark';
  const cambiar = () => elegir(oscuro ? 'light' : 'dark');
  return <Tema.Provider value={{ C: paletas[modo], modo, oscuro, cambiar }}>
    <StatusBar style={oscuro ? 'light' : 'dark'} />
    {children}
  </Tema.Provider>;
}

export function crearEstilos(definir) {
  return { light: StyleSheet.create(definir(light)), dark: StyleSheet.create(definir(dark)) };
}

export function useTema(hojas) {
  const tema = useContext(Tema);
  return hojas ? { ...tema, s: hojas[tema.modo] } : tema;
}

export const papelDibujo = { backgroundColor: light.blanco, borderRadius: R.pequeno, overflow: 'hidden' };
