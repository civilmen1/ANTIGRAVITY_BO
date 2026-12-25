import React, { useState } from 'react';
import { DatosNumericos, Mensajes, Resultados } from '../../../../frava-canal/src/ui/pantallas/Resalto';
import { Interruptor, Opciones, Titulo } from '../../../../frava-canal/src/ui/piezas';
import { PanelDiseno } from '../../../../frava-canal/src/ui/panelEsquema';
import { BotonOptimizar } from '../../../../frava-canal/src/ui/optimizar';
import { BotonesMemoria, BotonesPlano, nombreDxf } from '../../../../frava-canal/src/ui/documento';
import { ROTULO, DIAMETROS, calcularVertiente, calcularTomaRio } from '../../calc/captacion';
import { TITULO_CAPTACION, memoriaCaptacionHtml } from '../../draw/memoriaCaptacion';
import { dxfCaptacion, laminaCaptacionHtml, vistaCaptacion } from '../../draw/planosCaptacion';
import { vista3dCaptacion } from '../../draw/vista3dCaptacion';
import { formatoBO as fmt } from '../../draw/perfilAduccion';
import { valoresNumericos } from '../datosPoblacion';
import { variablesCaptacion } from '../variablesDiseno';

const TIPOS = [['ladera', 'Vertiente de ladera'], ['fondo', 'Vertiente de fondo'],
  ['lateral', 'Toma lateral'], ['tirolesa', 'Toma tirolesa']];
const ETIQUETAS = {
  Qdis: ['Caudal de diseño', 'L/s'], QminFuente: ['Aforo de estiaje', 'L/s'],
  QmaxFuente: ['Caudal máximo de la vertiente', 'L/s'], Dc: ['Diámetro de salida', 'mm'],
  dCriba: ['Orificio de la criba', 'mm'], E: ['Borde libre', 'm'],
  Srebose: ['Pendiente de rebose', '%'], nRebose: ['Manning del rebose'],
  Drebose: ['Diámetro de rebose', 'mm'], dPantalla: ['Orificio de pantalla', 'mm'],
  cSol: ['Concentración de sólidos (opcional)', 'kg/m³'], tSol: ['Acumulación (opcional)', 'd'],
  rhoSol: ['Densidad de sólidos', 'kg/m³'],
  Qmaxd: ['Caudal máximo diario', 'L/s'], QminRio: ['Caudal mínimo diario (Tr ≥ 5 años)', 'L/s'],
  TrCrecida: ['Período de retorno de crecida', 'años'], c: ['Factor de área efectiva'],
  va: ['Velocidad de aproximación', 'm/s'], sGruesa: ['Espaciamiento de reja gruesa', 'm'],
  tBarra: ['Espesor de barra', 'm'], lBarra: ['Longitud de barra', 'm'],
  H: ['Carga de la toma', 'm'], Z: ['Desnivel', 'm'], M: ['Coeficiente de vertedero'],
  K: ['Corrección por barrotes'], separacion: ['Separación de barrotes de la toma', 'm'],
  barrote: ['Ancho de barrote de la toma', 'm'], Vr: ['Velocidad del río', 'm/s'],
  Vc: ['Velocidad del canal', 'm/s'], anchoCanal: ['Ancho del canal', 'm'],
  Qmax: ['Caudal máximo de crecida', 'L/s'], Brio: ['Ancho del río', 'm'],
  a: ['Separación de la rejilla de fondo', 'm'], t: ['Espesor de rejilla de fondo', 'm'],
  b: ['Ancho de la rejilla', 'm'], L: ['Longitud de rejilla', 'm'],
  alfa: ['Inclinación', '°'], mu: ['Coeficiente de descarga'], obstruccion: ['Fracción obstruida'],
  V0: ['Velocidad inicial de galería', 'm/s'], V1: ['Velocidad final de galería', 'm/s'],
  n: ['Manning de galería'], anchoGaleria: ['Ancho de galería', 'm'],
  fcc: ['Reducción climática de caudal (opcional)', '%'],
};
const INICIAL = {
  tipo: 'ladera', hayTanque: true, forma: 'rectangular', Dc: '50.8', dCriba: '5', E: '0.30',
  Srebose: '2', nRebose: '0.010', Drebose: '', dPantalla: '50.8', rhoSol: '2000',
  TrCrecida: '20', c: '2', va: '0.80', sGruesa: '0.020', tBarra: '0.0127', lBarra: '0.40',
  K: '0.85', separacion: '0.20', barrote: '0.10', alfa: '20', mu: '0.62',
  obstruccion: '0.20', V0: '1', V1: '2', n: '0.025',
};
const RIO = ['QminRio', 'TrCrecida', 'c', 'va', 'sGruesa', 'tBarra', 'lBarra', 'fcc'];
const LATERAL = ['H', 'Z', 'M', 'K', 'separacion', 'barrote', 'Vr', 'Vc', 'anchoCanal'];
const TIROLESA = ['Qmax', 'Brio', 'a', 't', 'b', 'L', 'alfa', 'mu', 'obstruccion', 'V0', 'V1', 'n', 'anchoGaleria'];
const COMERCIALES = DIAMETROS.map((mm) => [String(mm), `${fmt(mm, 1)} mm`]);

function calcularFormulario(d, poblacion) {
  const v = Object.fromEntries(Object.entries(valoresNumericos(d, Object.keys(ETIQUETAS)))
    .filter(([, valor]) => valor !== undefined));
  const Qdis = v.Qdis ?? (d.hayTanque ? poblacion?.Qmaxd : poblacion?.Qmaxh);
  const { tipo, hayTanque, forma } = d;
  if (tipo === 'ladera' || tipo === 'fondo') return calcularVertiente({ ...v, tipo, Qdis });
  const Qmaxd = hayTanque ? Qdis : v.Qmaxd ?? poblacion?.Qmaxd;
  return calcularTomaRio({ ...v, tipo, hayTanque, forma, Qmaxd, Qmaxh: hayTanque ? undefined : Qdis,
    Q: Qdis / 1000, Qdis: Qdis / 1000, Qmax: v.Qmax / 1000 });
}

export default function Captacion(props) {
  const { acento, cabecera, poblacion } = props;
  const [d, setD] = useState(INICIAL);
  const set = (campo) => (valor) => setD((anterior) => ({ ...anterior, [campo]: valor }));
  const calcular = (datos) => calcularFormulario(datos, poblacion);
  const r = calcular(d);
  const rio = d.tipo === 'lateral' || d.tipo === 'tirolesa';
  const caudal = d.hayTanque ? poblacion?.Qmaxd : poblacion?.Qmaxh;
  const etiquetas = {
    ...ETIQUETAS,
    Qdis: [...ETIQUETAS.Qdis, { placeholder: caudal == null ? undefined : fmt(caudal, 3) }],
    Qmaxd: [...ETIQUETAS.Qmaxd, { placeholder: poblacion?.Qmaxd == null ? undefined : fmt(poblacion.Qmaxd, 3) }],
  };
  const codigo = rio ? 'TO-01' : 'CV-01';
  return (
    <PanelDiseno avisoInicial="Completa el caudal de diseño y los datos de la fuente para ver la captación."
      cabecera={cabecera} acento={acento} valido={r.ok} vistas={[
      { id: '3d', etiqueta: '3D', generar: (opciones) => vista3dCaptacion(r, opciones) },
      { id: 'planta', etiqueta: 'Planta', generar: () => vistaCaptacion(r, 'planta') },
      { id: 'corte', etiqueta: 'Corte', generar: () => vistaCaptacion(r, 'corte') },
    ]} datos={<>
      <Mensajes mensajes={[ROTULO]} />
      <Opciones opciones={TIPOS} valor={d.tipo} onChange={set('tipo')} acento={acento} />
      <Titulo>Hay tanque o planta</Titulo>
      <Interruptor value={d.hayTanque} onValueChange={set('hayTanque')} accessibilityLabel="Hay tanque o planta" />
      <DatosNumericos campos={['Qdis', ...(rio && !d.hayTanque ? ['Qmaxd'] : [])]} etiquetas={etiquetas} d={d} set={set} />
      {rio ? <>
        <Titulo>Geometría de la toma</Titulo>
        <DatosNumericos campos={d.tipo === 'lateral' ? LATERAL : TIROLESA} etiquetas={etiquetas} d={d} set={set} />
        <Titulo>Reja gruesa y verificaciones</Titulo>
        <Opciones opciones={[['rectangular', 'Rectangular'], ['circular', 'Circular'], ['parabolica', 'Parabólica']]}
          valor={d.forma} onChange={set('forma')} acento={acento} />
        <DatosNumericos campos={RIO} etiquetas={etiquetas} d={d} set={set} />
      </> : <>
        <DatosNumericos campos={['QminFuente', 'QmaxFuente', 'dCriba', 'E', 'Srebose', 'nRebose',
          'cSol', 'tSol', 'rhoSol']} etiquetas={etiquetas} d={d} set={set} />
        <Titulo>Diámetro de salida</Titulo>
        <Opciones opciones={COMERCIALES} valor={d.Dc} onChange={set('Dc')} acento={acento} />
        {d.tipo === 'ladera' && <>
          <Titulo>Orificio de pantalla</Titulo>
          <Opciones opciones={COMERCIALES} valor={d.dPantalla} onChange={set('dPantalla')} acento={acento} />
        </>}
        <Titulo>Diámetro de rebose</Titulo>
        <Opciones opciones={[['', 'Automático'], ...COMERCIALES]} valor={d.Drebose} onChange={set('Drebose')} acento={acento} />
      </>}
    </>}>
      <Mensajes mensajes={r.errores} error />
      <Mensajes mensajes={r.avisos} />
      {r.cambioClimatico?.resultado && <Mensajes mensajes={[r.cambioClimatico.resultado]} />}
      {r.ok && <Resultados valores={rio ? [
        ['Caudal captado', fmt(r.Qcaptado), 'L/s'], ['Área efectiva de reja', fmt(r.reja.Af, 4), 'm²'],
        ['Barras', String(r.reja.n)], ['Ancho de reja', fmt(r.reja.W, 3), 'm'],
      ] : [
        ['Velocidad de salida', fmt(r.v), 'm/s'], ['Altura de muros', fmt(r.alturaTotal), 'm'],
        ['Lado interior', fmt(r.lado), 'm'], ['Rebose', fmt(r.Drebose, 1), 'mm'], ['Limpieza', fmt(r.Dlimpieza, 1), 'mm'],
      ]} />}
      {!rio && <BotonOptimizar acento={acento} d={d} setD={setD} calcular={calcular} resultadoActual={r}
        variables={variablesCaptacion(d.tipo)} etiquetas={etiquetas} />}
      <BotonesMemoria {...props} accion="memoria-captacion" titulo={TITULO_CAPTACION} deshabilitado={!r.ok}
        generar={(meta) => memoriaCaptacionHtml(r, meta)} />
      <BotonesPlano {...props} accion="plano-captacion" titulo="Plano de captación" deshabilitado={!r.ok}
        generarHtml={(meta) => laminaCaptacionHtml(r, meta)} generarDxf={(meta) => dxfCaptacion(r, meta)}
        nombreDxf={() => nombreDxf('captacion', codigo, new Date())} />
    </PanelDiseno>
  );
}
