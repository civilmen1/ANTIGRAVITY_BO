import React from 'react';
import Armazon from '../frava-canal/src/ui/Armazon';
import { configurarLeads } from '../frava-canal/src/data/leads';
import { APP_ID, APP_VERSION } from './src/config';
import { OBRAS, TRAZOS } from './src/ui/menu';
import Panel from './src/ui/pantallas/Panel';
import Plano from './src/ui/pantallas/Plano';
import SinVigas from './src/ui/pantallas/SinVigas';
import Directo from './src/ui/pantallas/Directo';
import UnaDireccion from './src/ui/pantallas/UnaDireccion';
import Vigueta from './src/ui/pantallas/Vigueta';
import Nervada from './src/ui/pantallas/Nervada';

configurarLeads({ app: APP_ID, version: APP_VERSION });

const PANTALLAS = { sinVigas: SinVigas, panel: Panel, directo: Directo, unaDireccion: UnaDireccion, nervada: Nervada, vigueta: Vigueta, plano: Plano };

export default function App() {
  return <Armazon nombre="Losa" prefijo="losa-" version={APP_VERSION}
    descripcion="Losas en una y dos direcciones · momentos, armado y cortante." proyecto="Losas"
    obras={OBRAS} trazos={TRAZOS} pantallas={PANTALLAS} />;
}
