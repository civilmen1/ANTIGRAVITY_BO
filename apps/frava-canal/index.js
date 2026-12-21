import { registerRootComponent } from 'expo';
import { prepararEntorno } from './src/web/entorno';
import App from './App';

prepararEntorno();
registerRootComponent(App);
