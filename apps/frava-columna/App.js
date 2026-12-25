import React from 'react';
import Armazon from '../frava-canal/src/ui/Armazon';
import { configurarLeads } from '../frava-canal/src/data/leads';
import { APP_ID, APP_VERSION } from './src/config';
import { MENU, TRAZOS } from './src/ui/menu';
import { AceroArmada, Madera } from './src/ui/pantallas/Axial';
import Diagrama from './src/ui/pantallas/Diagrama';
import Verificar from './src/ui/pantallas/Verificar';
import Esbeltez from './src/ui/pantallas/Esbeltez';
import Transversal from './src/ui/pantallas/Transversal';

configurarLeads({ app: APP_ID, version: APP_VERSION });

const PANTALLAS = { 'acero-armada': AceroArmada, madera: Madera, diagrama: Diagrama, verificar: Verificar, esbeltez: Esbeltez, transversal: Transversal };

export default function App() {
  return <Armazon nombre="Columna" prefijo="columna-" version={APP_VERSION}
    descripcion="Columnas de hormigón, acero y madera." proyecto="Columnas"
    obras={MENU} trazos={TRAZOS} pantallas={PANTALLAS} />;
}
