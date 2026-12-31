// Resolver las dependencias compartidas con una sola instancia de React en Muro.
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const raiz = __dirname;
const canal = path.resolve(raiz, '../frava-canal/src');
const config = getDefaultConfig(raiz);

// El lector XLSX usa la misma instalación que Agua.
const fflate = path.resolve(raiz, '../frava-agua/node_modules/fflate');
config.watchFolders = [fflate, canal, path.resolve(raiz, '../frava-agua/src'), path.resolve(raiz, '../frava-vial'), path.resolve(raiz, '../frava-pavimento/src'), path.resolve(raiz, '../frava-zapata/src'), path.resolve(raiz, '../frava-viga/src')];
config.resolver.nodeModulesPaths = [path.resolve(raiz, 'node_modules')];

const esPaquete = (nombre) => !nombre.startsWith('.') && !path.isAbsolute(nombre);
config.resolver.resolveRequest = (contexto, nombre, plataforma) => {
  if (nombre === 'fflate') return contexto.resolveRequest(contexto, fflate, plataforma);
  if (config.watchFolders.some(dir => contexto.originModulePath.startsWith(dir + path.sep)) && esPaquete(nombre)) {
    // Resolver como si lo pidiera App.js de esta app.
    return contexto.resolveRequest(
      { ...contexto, originModulePath: path.join(raiz, 'App.js') }, nombre, plataforma);
  }
  return contexto.resolveRequest(contexto, nombre, plataforma);
};

module.exports = config;
