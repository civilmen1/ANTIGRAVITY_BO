const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
const agua = path.resolve(__dirname, '../frava-agua');
const compartidos = [path.join(agua, 'src'), path.resolve(__dirname, '../frava-vial')];
const fflate = path.join(agua, 'node_modules/fflate');
config.watchFolders = [...compartidos, fflate];
config.resolver.extraNodeModules = { fflate };
config.resolver.nodeModulesPaths = [path.join(__dirname, 'node_modules')];

config.resolver.resolveRequest = (contexto, nombre, plataforma) => {
  if (!nombre.startsWith('.') && !path.isAbsolute(nombre) &&
      config.watchFolders.some(dir => contexto.originModulePath.startsWith(dir + path.sep))) {
    contexto = { ...contexto, originModulePath: path.join(__dirname, 'App.js') };
  }
  return contexto.resolveRequest(contexto, nombre, plataforma);
};
module.exports = config;
