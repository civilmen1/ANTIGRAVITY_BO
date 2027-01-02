import AguaDentellon from '../AguaDentellon';
import { escribirTexto } from '../../../../frava-canal/src/data/almacen';
import { compartir } from '../../../../frava-canal/src/data/compartir';
import { planillaMuro, acerosMuroCsv } from '../../draw/acerosMuro';
import PanelMuro from '../PanelMuro';
import React from 'react';
import { Text } from 'react-native';
import { Texto, Titulo, Boton, Opciones } from '../../../../frava-canal/src/ui/piezas';
import { DatosNumericos, Mensajes, Resultados, useHerramienta } from '../../../../frava-canal/src/ui/pantallas/Resalto';
import { BotonesMemoria, BotonesPlano, nombreDxf } from '../../../../frava-canal/src/ui/documento';
import { useTema, F } from '../../../../frava-canal/src/ui/tema';
import { num } from '../../../../frava-canal/src/draw/controlDocumento';
import { estado } from '../../draw/documentoMuro';
import { planoMuroHtml, planoMuroDxf } from '../../draw/planosMuro';
import { armaduras } from '../../draw/croquisArmado';
import { memoriaArmadoHtml, filasElemento, filasDetalle } from '../../draw/memoriaArmado';
import { filasCuantia } from '../../draw/cuantiasMuro';
import { calcularArmado } from '../../calc/armado';
import { calcular, inicial, campos, geometria, suelo, completar, conSismo } from '../datos';
import { OBRAS } from '../menu';

const ejemplo = Object.fromEntries(Object.entries(inicial.armado).map(([k, v]) => [k, typeof v === 'boolean' ? v : String(v)]));
const resolver = d => calcular('armado', d, calcularArmado);

export default function Armado(props) {
  const { C } = useTema();
  const { d, set, r: salida } = useHerramienta(ejemplo, resolver);
  const { entrada, resultado: r } = salida;
  const planilla = r && planillaMuro(entrada, r);
  const compartirAceros = () => {
    const nombre = 'muro-armado.csv';
    const uri = escribirTexto(nombre, acerosMuroCsv(planilla));
    return compartir(uri, { nombre, mimeType: 'text/csv', titulo: 'Planilla de aceros' });
  };
  const titulo = OBRAS.find(o => o.id === 'armado').titulo;
  const inputs = lista => <DatosNumericos campos={lista} etiquetas={campos} d={d} set={set} />;
  return <PanelMuro tipo="armado" caso={salida} acento={props.acento} datos={<>
    {props.cabecera}
    <Titulo n="01">Datos de entrada</Titulo>
    <Texto>Los valores iniciales son un ejemplo. Sustitúyalos por los datos del proyecto.</Texto>
    <Titulo>Pantalla y zapata</Titulo>
    {inputs(geometria)}
    <Titulo>Suelo · del estudio geotécnico</Titulo>
    {inputs(suelo)}
    <AguaDentellon datos={completar('armado', d)} set={set} acento={props.acento} />
    <Titulo>Acción horizontal</Titulo>
    <Texto>Use kh = 0 para evaluar solo el caso estático.</Texto>
    {inputs(['kh'])}
    {conSismo(d) && <>
      {inputs(['kv', 'puntoSismo'])}
      <Texto>Inercia del relleno sobre el talón</Texto>
      <Opciones opciones={[[true, 'Incluir'], [false, 'Excluir']]} valor={d.inerciaRelleno}
        onChange={set('inerciaRelleno')} acento={props.acento} />
    </>}
    <Titulo>Hormigón y acero</Titulo>
    {inputs(['fc', 'fy', 'recubrimientoPantalla', 'recubrimientoZapata',
      'diametroPantalla', 'diametroHorizontal', 'diametroZapata', 'diametroTemperatura'])}
    <Titulo>Controlar la fisuración de la zapata</Titulo>
    <Texto>Control voluntario, recomendable con agua. C.10.6 se refiere a vigas y losas en una dirección.</Texto>
    <Opciones opciones={[[false, 'No'], [true, 'Sí']]} valor={d.fisuracionZapata ?? false}
      onChange={set('fisuracionZapata')} acento={props.acento} />
  </>}>
    <Titulo n="02">Resultados por metro de muro</Titulo>
    <Mensajes mensajes={salida.errores} error />
    {salida.ok && <>
      <Text style={{ fontFamily: F.textoB, color: r.cumple ? C.ok : C.mal }}>Veredicto global · {estado(r.cumple)}</Text>
      {armaduras(entrada, r).map(({ nombre, e, rotulo }) => {
        if (e === r.dentellon?.longitudinal) return <React.Fragment key={nombre}>
          <Titulo>{nombre}</Titulo><Texto>{rotulo} · Longitud de cada barra por metro de muro · 1 m</Texto>
          <Resultados valores={[[ 'Acero mínimo', num(e.As), 'mm²'], ['Acero provisto', num(e.AsProvisto), 'mm²']]} />
        </React.Fragment>;
        const cumple = e.cumple ?? e.cumpleSeparacion;
        return <React.Fragment key={nombre}>
          <Titulo>{nombre}{e.cara && ' · cara ' + e.cara}</Titulo>
          <Text style={{ fontFamily: F.textoB, color: cumple ? C.ok : C.mal }}>
            {estado(cumple)} · {rotulo}{e.capas && (e.capas === 1 ? ' · 1 capa' : ' · 2 capas')}
          </Text>
          {e.combinacionM && <>
            <Texto>Gobierna Mu · {e.combinacionM}</Texto>
            <Texto>Gobierna Vu · {e.combinacionV}</Texto>
          </>}
          {e.anclajeInterior && <Texto>Anclaje exterior · {e.anclaje.tipo ?? 'No cabe'} · Interior · {e.anclajeInterior.tipo ?? 'No cabe'}</Texto>}
          <Resultados valores={e.Vu != null ? filasElemento(e) : [
            ...(e === r.horizontal ? [['Cuantía mínima', num(100 * e.cuantia), '%']] : []),
            ['Acero total', num(e.As, 0), 'mm²/m'],
            ['Acero provisto por capa', num(e.AsProvisto, 0), 'mm²/m'],
          ]} />
        </React.Fragment>;
      })}
      <Titulo>Gancho · {estado(r.pantalla.anclaje.cumple)} · Junta · {estado(r.junta.cumple)}</Titulo>
      <Resultados valores={filasDetalle(r)} />
      <Titulo>Cuantías de acero</Titulo>
      <Resultados valores={filasCuantia(entrada, r).map(([control, valor, limite, cumple]) =>
        [control, `${valor} ${limite.replace(' (εt = 0.004)', '')}`, cumple])} />
      <Boton texto="Llevar a la comparación económica" onPress={() => props.comparar('armado', entrada, r)} />
    </>}
    <Mensajes mensajes={salida.avisos} />
    <Mensajes mensajes={salida.notas} />
    <BotonesMemoria {...props} accion="memoria-armado" titulo={titulo}
      deshabilitado={!salida.ok} generar={meta => memoriaArmadoHtml(entrada, r, meta)} />
    {salida.ok && <BotonesPlano {...props} accion="armado" titulo={titulo}
      generarHtml={meta => planoMuroHtml('armado', salida, meta)} generarDxf={meta => planoMuroDxf('armado', salida, meta)}
      nombreDxf={() => nombreDxf('Muro', 'armado', new Date())} />}
    {planilla && <Boton texto="Planilla de aceros (CSV)" acento={props.acento} deshabilitado={props.ocupado}
      onPress={() => props.pedirDescarga(compartirAceros, 'aceros-armado')} />}
  </PanelMuro>;
}
