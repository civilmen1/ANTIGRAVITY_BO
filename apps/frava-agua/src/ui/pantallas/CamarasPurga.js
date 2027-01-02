import React, { useCallback, useEffect } from 'react';
import { DatosNumericos, Mensajes, Resultados, formato } from '../../../../frava-canal/src/ui/pantallas/Resalto';
import { Opciones, Titulo, Texto } from '../../../../frava-canal/src/ui/piezas';
import { VACIOS } from '../ejemplos';
import { useEjemplo } from '../useEjemplo';
import { valoresNumericos } from '../datosPoblacion';
import { conectarPurgas } from '../conexionAduccion';
import { MATERIALES } from '../../calc/tuberias';
import { campos, descarga, memoriaCamarasPurgaHtml } from '../../draw/purga';
import { progresiva } from '../../draw/perfilAduccion';
import { PanelObraAgua, conSugerencia } from './Tanque';

export default function CamarasPurga(props) {
  const { aduccion, acento } = props;
  const calcular = useCallback(d => conectarPurgas({
    ...valoresNumericos(d, Object.keys(campos)), tipo: d.tipo, material: d.material, camara: d.camara,
  }, aduccion), [aduccion]);
  const { d, r, set, setD, controlEjemplo } = useEjemplo('camarasPurga', VACIOS.camarasPurga, aduccion, calcular);
  const { camara } = r.entrada;
  useEffect(() => {
    if (camara !== d.camara) setD(prev => ({ ...prev, camara }));
  }, [camara, d.camara, setD]);
  const lodos = (r.tipo ?? d.tipo) === 'lodos';
  const sugerencias = { ...r.sugerencias, De: r.entrada.D, presionTrabajo: r.sugerencias?.presionTrabajo ?? r.entrada.presionEstatica,
    d: r.d ?? r.sugerencias?.d };
  const etiquetas = Object.fromEntries(Object.entries(campos).map(([k, etiqueta]) => {
    const origen = aduccion && ['D', 'recubrimiento', 'presionEstatica', 'presionTrabajo'].includes(k)
      ? 'dato de Aducción' : k === 'd' ? 'selección automática según NB 689' : k === 'De' ? 'diámetro de aducción'
        : k === 'presionTrabajo' ? 'presión estática' : 'criterio del proyectista';
    return [k, conSugerencia(etiqueta, sugerencias[k], sugerencias[k] == null ? undefined : 'Campo vacío: ' + origen + '.', 4)];
  }));
  const numeros = claves => <DatosNumericos campos={claves} etiquetas={etiquetas} d={d} set={set} />;
  const v = r.vaciado;
  return <PanelObraAgua {...props} r={r} memoria={memoriaCamarasPurgaHtml} datos={<>
    {controlEjemplo}
    <Titulo n="01">Aducción y válvula</Titulo>
    {aduccion && r.camaras.length > 0 ? <Opciones acento={acento} valor={camara} onChange={set('camara')}
      opciones={r.camaras.map((p, i) => [i, p.etiqueta + ' · ' + progresiva(p.x)])} /> :
      <Opciones acento={acento} valor={d.tipo} onChange={set('tipo')} opciones={[['lodos', 'Lodos'], ['aire', 'Aire']]} />}
    <Opciones acento={acento} valor={d.material} onChange={set('material')} opciones={[
      ['', aduccion ? 'De Aducción · ' + MATERIALES[aduccion.entrada.material].nombre : 'Por defecto · PVC'],
      ...Object.entries(MATERIALES).map(([k, m]) => [k, m.nombre])]} />
    {numeros(['D', 'De', 'recubrimiento', 'presionEstatica', 'presionTrabajo', 'presionNominal', 'd'])}
    {lodos && !aduccion && <><Texto>Deja vacío el segundo ramal si solo hay uno.</Texto>{numeros(['L1', 'dz1', 'L2', 'dz2'])}</>}
    {lodos && numeros(descarga)}
    <Titulo n="02">Cámara y ventilación</Titulo>
    {numeros(['B', 'ejePiso', 'alturaEquipo', 'eMuro', 'eLosa', 'eTapa', 'ePobre', 'vuelo', 'resalto', 'drenaje', 'nivelAgua'])}
  </>}>
    <Titulo n="03">Resultados</Titulo>
    {r.ok && <Resultados valores={[
      [r.etiqueta, formato(r.d * 1000), 'mm'], ['Lado interior', formato(r.B), 'm'], ['Altura libre', formato(r.Hint), 'm'],
      ['Ventilación sobre terreno', formato(r.ventilacion), 'm'], ['Hormigón', formato(r.hormigon, 3), 'm³'],
      ['Hormigón pobre', formato(r.hormigonPobre, 3), 'm³'],
      ...(v ? [['Vaciado', formato(v.tiempo / 60), 'min'], ['Caudal inicial', formato(v.Qinicial * 1000), 'L/s'],
        ['Velocidad mínima', formato(v.vPrimerMinuto, 3), 'm/s'], ['Ramales sin aporte en 60 s', String(v.sinDescarga), '']]
        : r.vecinas ? [['Entrada de aire', formato(r.Qentrada * 1000), 'L/s'], ['Salida de aire', formato(r.Qsalida * 1000), 'L/s']] : []),
    ]} />}
    <Mensajes mensajes={r.errores} error />
    <Mensajes mensajes={[...r.avisos, ...r.notas]} />
  </PanelObraAgua>;
}
