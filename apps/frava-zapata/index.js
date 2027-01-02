import { registerRootComponent } from 'expo';
import { prepararEntorno } from '../frava-canal/src/web/entorno';
import App from './App';

prepararEntorno();
registerRootComponent(App);
