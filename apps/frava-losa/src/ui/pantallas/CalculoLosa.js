import { camposEnCm } from '../../../../frava-canal/src/draw/numero';
import { avisosCuantia } from '../../draw/cuantiasLosa';
import PanelLosa from '../PanelLosa';
import { valoresNumericos } from '../../../../frava-agua/src/ui/datosPoblacion';
import { errorTramo } from '../../draw/acerosLosa';
import React from 'react';
import { Text, View } from 'react-native';
import { Texto, Titulo } from '../../../../frava-canal/src/ui/piezas';
import { DatosNumericos, Mensajes, Resultados, useHerramienta } from '../../../../frava-canal/src/ui/pantallas/Resalto';
import { BotonesMemoria } from '../../../../frava-canal/src/ui/documento';
import { useTema, E, F } from '../../../../frava-canal/src/ui/tema';
import { estado } from '../../draw/documentoLosa';
import { norma } from '../../calc/notas';
import { calcular, inicial, campos } from '../datos';
import { OBRAS } from '../menu';

export default function CalculoLosa({ tipo, memoria, resumen, children, Alternativas, PlanoTramo, ...props }) {
  const { C } = useTema();
  const { d, set, setD, r } = useHerramienta(() => camposEnCm(inicial[tipo], campos),
    datos => calcular(tipo, camposEnCm(datos, campos, true)));
  const [ancho, setAncho] = React.useState(tipo === 'nervada' ? '4.8' : '5');
  const [extensionSuperior, setExtension] = React.useState('1');
  const metros = valoresNumericos({ ancho, extensionSuperior }, ['ancho', 'extensionSuperior']);
  const medidas = PlanoTramo && tipo !== 'sinVigas' && !errorTramo(r, metros.ancho, metros.extensionSuperior)
    ? { ancho: metros.ancho, extension: metros.extensionSuperior } : undefined;
  const texto = Object.fromEntries(Object.entries(d).map(([k, v]) => [k, String(v)]));
  const inputs = (...lista) => <DatosNumericos campos={lista} etiquetas={campos} d={texto} set={set} />;
  const datos = r.ok && resumen(r.entrada, r.resultado);
  return <PanelLosa tipo={tipo} caso={r} medidas={medidas} acento={props.acento} datos={<>
    <Text style={{ color: C.gris, fontFamily: F.texto }}>{norma}</Text>
    {props.cabecera}
    <Titulo n="01">Datos de entrada</Titulo>
    <Texto>Los valores iniciales son un ejemplo. Sustitúyalos por los datos del proyecto.</Texto>
    {children({ d, inputs, set, setD })}
  </>}>
    <Titulo n="02">Resultados</Titulo>
    <Mensajes mensajes={r.errores} error />
    {r.ok && <>
      <Text style={{ fontFamily: F.textoB, color: C.tinta }}>Veredicto global · {estado(datos.controles.every(([, , ok]) => ok))}</Text>
      <Resultados valores={datos.filas} />
      {Alternativas && <Alternativas filas={datos.alternativas} />}
      <Titulo>Verificaciones</Titulo>
      {datos.controles.map(([titulo, limite, ok, calculado]) => {
        const partes = titulo.split(' · ');
        const fuente = partes.length > 1 ? partes.pop() : '';
        const nombre = partes.join(' · ');
        const flexion = limite.startsWith('φMn');
        const relacion = nombre === 'Relación l2/l1';
        const cita = fuente && fuente !== 'ficha' && !(flexion && tipo === 'panel') ? ' (' + fuente + ')' : '';
        return <View key={titulo} style={{ marginBottom: E.medio }}>
          <Text style={{ fontFamily: F.textoB, color: ok ? C.ok : C.mal }}>
            {nombre}{relacion ? ' = ' + calculado : ''} · {estado(ok)}
          </Text>
          {flexion ? <>
            <Texto>Límite y valor calculado</Texto>
            <Texto>{limite}{cita}. {calculado}</Texto>
          </> : <>
            {!relacion && <Texto>Calculado · {calculado}</Texto>}
            <Texto>{limite}{cita}</Texto>
          </>}
        </View>;
      })}
    </>}
    <Mensajes mensajes={r.avisos} />
    {r.ok && <Mensajes mensajes={avisosCuantia(datos.controles)} />}
    <Mensajes mensajes={r.notas} />
    <BotonesMemoria {...props} accion={'memoria-' + tipo} titulo={OBRAS.find(o => o.id === tipo).titulo}
      deshabilitado={!r.ok} generar={meta => memoria(r.entrada, r.resultado, { ...meta, medidas })} />
    {PlanoTramo && <PlanoTramo {...props} tipo={tipo} calculo={r}
      {...{ ancho, setAncho, extensionSuperior, setExtension, metros }} />}
  </PanelLosa>;
}
