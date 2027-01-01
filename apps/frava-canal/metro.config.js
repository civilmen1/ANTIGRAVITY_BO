const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
const agua = path.resolve(__dirname, '../frava-agua');
const compartidos = [path.join(agua, 'src'), path.resolve(__dirname, '../frava-vial')];
const paquetes = ['fflate', 'expo-document-picker', 'expo-clipboard'];
const modulos = Object.fromEntries(paquetes.map(nombre => [nombre, path.join(agua, 'node_modules', nombre)]));
config.watchFolders = [...compartidos, ...Object.values(modulos)];
config.resolver.extraNodeModules = modulos;
config.resolver.nodeModulesPaths = [path.join(__dirname, 'node_modules')];

config.resolver.resolveRequest = (contexto, nombre, plataforma) => {
  // En nativo Canal ya tiene selector de archivos y portapapeles en sus dependencias.
  if (plataforma !== 'web' && contexto.originModulePath === path.join(__dirname, 'src/costos/Planilla.js') &&
      ['expo-document-picker', 'expo-clipboard'].includes(nombre)) {
    return { type: 'sourceFile', filePath: path.join(__dirname, 'src/data/importarPlanilla.js') };
  }
  if (!nombre.startsWith('.') && !path.isAbsolute(nombre) &&
      config.watchFolders.some(dir => contexto.originModulePath.startsWith(dir + path.sep))) {
    contexto = { ...contexto, originModulePath: path.join(__dirname, 'App.js') };
  }
  return contexto.resolveRequest(contexto, nombre, plataforma);
};
module.exports = config;
