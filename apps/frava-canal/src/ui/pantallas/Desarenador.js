import React from 'react';
import { Text } from 'react-native';
import { calcularDesarenador } from '../../calc/desarenador';
import { memoriaDesarenadorHtml, resultadosDesarenador, seccionDesarenador, METODOS_LONGITUD } from '../../draw/memoriaDesarenador';
import { svgPlantaDesarenador, laminaDesarenadorHtml, dxfDesarenador } from '../../draw/planos';
import { vista3dDesarenador } from '../../draw/vista3d';
import { BotonOptimizar } from '../optimizar';
import { VARIABLES_DISENO } from '../variablesDiseno';
import { BotonesMemoria, BotonesPlano, nombreDxf } from '../documento';
import { Opciones, Titulo } from '../piezas';
import { PanelDiseno } from '../panelEsquema';
import { useTema, F } from '../tema';
import { CAMPOS_CANAL, DatosNumericos, Mensajes, Resultados, useHerramienta } from './Resalto';

const INICIAL = {
  Q: '1', d: '0.5', rhoS: '2.65', h: '1.50', S: '0.02', v: '', C: '2',
  tLavado: '600', taludFondo: '6', b: '1.1', z: '0.5', n: '0.025', Sc: '0.002',
  metodo: '', grano: 'cuarzo',
};
const DATOS = ['Q', 'd', 'rhoS', 'h', 'S', 'v', 'tLavado', 'taludFondo'];
const LLEGADA = ['b', 'z', 'n', 'Sc'];
const ETIQUETAS = {
  ...CAMPOS_CANAL,
  d: ['Diámetro de partícula d', 'mm'],
  rhoS: ['Densidad del grano ρs', 'g/cm³'],
  h: ['Profundidad supuesta h', 'm'],
  S: ['Pendiente longitudinal del fondo', 'm/m'],
  v: ['Velocidad horizontal v (opcional)', 'm/s'],
  tLavado: ['Tiempo de lavado', 's'],
  taludFondo: ['Pendiente transversal (1:H)', 'H'],
  n: ['Coeficiente de Manning n'],
  Sc: ['Pendiente del canal de llegada', 'm/m'],
};
const CRESTAS = [['2', 'Creager'], ['1.84', 'Cresta aguda']];
const GRANOS = [['cuarzo', 'Cuarzo'], ['esferica', 'Arena esférica'], ['redondeada', 'Grano redondeado']];
const METODOS = [['', 'Mayor de los cuatro'], ...Object.entries(METODOS_LONGITUD)];

function calcular(d) {
  const valores = (claves) => Object.fromEntries(claves.map((clave) => {
    const texto = d[clave].trim();
    return [clave, texto ? Number(texto.replace(',', '.')) : NaN];
  }));
  const { Sc, ...llegada } = valores(LLEGADA);
  return calcularDesarenador({ ...valores(DATOS), v: d.v.trim() ? valores(['v']).v : undefined,
    C: Number(d.C), grano: d.grano, metodo: d.metodo || undefined, llegada: { ...llegada, S: Sc } });
}

export default function Desarenador(props) {
  const { C } = useTema();
  const estiloTexto = { fontFamily: F.texto, color: C.tinta, marginTop: 8 };
  const { acento, cabecera } = props;
  const { d, r, set, setD } = useHerramienta(INICIAL, calcular);
  return (
    <PanelDiseno acento={acento} cabecera={cabecera} valido={r.ok} vistas={[
      { id: '3d', etiqueta: '3D', generar: (opciones) => vista3dDesarenador(r, opciones) },
      { id: 'planta', etiqueta: 'Planta', generar: () => svgPlantaDesarenador(r) },
      { id: 'seccion', etiqueta: 'Sección', generar: () => seccionDesarenador(r) },
    ]} datos={<>
      <Titulo n="01">Datos del desarenador</Titulo>
      <DatosNumericos campos={DATOS} etiquetas={ETIQUETAS} d={d} set={set} />
      <Text style={estiloTexto}>Referencia para elegir d en hidroeléctricas · Villón, p. 104</Text>
      <Text style={estiloTexto}>Tabla 6.1 · Altura de caída / diámetro{'\n'}
        100–200 m / 0.6 mm · 200–300 m / 0.5 mm{'\n'}
        300–500 m / 0.3 mm · 500–1000 m / 0.1 mm</Text>
      <Text style={estiloTexto}>Tabla 6.2 · Turbina / diámetro{'\n'}
        Kaplan / 1–3 mm · Francis / 0.4–1 mm · Pelton / 0.2–0.4 mm</Text>
      <Text style={estiloTexto}>Tipo de grano para Owens</Text>
      <Opciones acento={acento} valor={d.grano} opciones={GRANOS} onChange={set('grano')} />
      <Text style={estiloTexto}>Perfil del vertedero</Text>
      <Opciones acento={acento} valor={d.C} opciones={CRESTAS} onChange={set('C')} />
      <Text style={estiloTexto}>Método de longitud</Text>
      <Opciones acento={acento} valor={d.metodo} opciones={METODOS} onChange={set('metodo')} />

      <Titulo n="02">Canal de llegada</Titulo>
      <DatosNumericos campos={LLEGADA} etiquetas={ETIQUETAS} d={d} set={set} />

    </>}>
      <Titulo n="03">Resultados</Titulo>
      {r.ok ? <>
        <Resultados valores={resultadosDesarenador(r)} />
        <Mensajes mensajes={r.avisos} />
      </> : <Mensajes mensajes={r.errores} error />}
      <BotonOptimizar acento={acento} d={d} setD={setD} calcular={calcular}
        resultadoActual={r} variables={VARIABLES_DISENO.desarenador(d)} etiquetas={ETIQUETAS} />
      <BotonesMemoria {...props} accion="memoria-desarenador" titulo="Memoria de desarenador"
        deshabilitado={!r.ok} generar={(meta) => memoriaDesarenadorHtml(r, meta)} />
      <BotonesPlano {...props} accion="desarenador" titulo="Plano de desarenador"
        deshabilitado={!r.ok} generarHtml={(meta) => laminaDesarenadorHtml(r, meta).html}
        generarDxf={(meta) => dxfDesarenador(r, meta)} nombreDxf={() => nombreDxf('desarenador', 'DS-01', new Date())} />
    </PanelDiseno>
  );
}
