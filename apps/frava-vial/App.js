import React from 'react';
import Armazon from '../frava-canal/src/ui/Armazon';
import { configurarLeads } from '../frava-canal/src/data/leads';
import { APP_ID, APP_VERSION } from './src/config';
import { OBRAS, TRAZOS } from './src/ui/menu';
import Estructura from './src/ui/pantallas/Estructura';
import Cajon from './src/ui/pantallas/Cajon';
import Cuneta from './src/ui/pantallas/Cuneta';

configurarLeads({ app: APP_ID, version: APP_VERSION });

const PANTALLAS = { cajon: Cajon, estructura: Estructura, cuneta: Cuneta };

export default function App() {
  return <Armazon nombre="Vial" prefijo="vial-" version={APP_VERSION}
    descripcion="Alcantarillas cajón y cunetas." proyecto="Drenaje vial"
    obras={OBRAS} trazos={TRAZOS} pantallas={PANTALLAS} />;
}
