// FRAVA Agua reutiliza módulos de FRAVA Canal (tema, piezas, panel de esquema, láminas, optimizador)
// sin copiarlos. Metro vigila esa carpeta, y todo paquete npm que pidan esos módulos se resuelve desde
// el node_modules de ESTA app, para que React y React Native existan una sola vez en el bundle.
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const raiz = __dirname;
const canal = path.resolve(raiz, '../frava-canal/src');
const config = getDefaultConfig(raiz);

config.watchFolders = [canal];
config.resolver.nodeModulesPaths = [path.resolve(raiz, 'node_modules')];

const esPaquete = (nombre) => !nombre.startsWith('.') && !path.isAbsolute(nombre);
config.resolver.resolveRequest = (contexto, nombre, plataforma) => {
  if (contexto.originModulePath.startsWith(canal + path.sep) && esPaquete(nombre)) {
    // Resolver como si lo pidiera App.js de esta app.
    return contexto.resolveRequest(
      { ...contexto, originModulePath: path.join(raiz, 'App.js') }, nombre, plataforma);
  }
  return contexto.resolveRequest(contexto, nombre, plataforma);
};

module.exports = config;
