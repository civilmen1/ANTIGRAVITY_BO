import React, { useState } from 'react';
import { Modal, View, Text, ScrollView, Pressable, Linking, KeyboardAvoidingView, Platform } from 'react-native';
import { useTema, crearEstilos, F } from './tema';
import { Campo, Opciones, Boton } from './piezas';
import { PRIVACIDAD_URL } from '../config';

const ROLES = [
  ['ingeniero', 'Ingeniero/a'], ['tecnico', 'Técnico/a'], ['regante', 'Regante / productor'],
  ['municipio', 'Municipio / gobernación'], ['estudiante', 'Estudiante'], ['otro', 'Otro'],
];

// Celular boliviano: 8 dígitos que empiezan en 6 o 7 (se aceptan espacios y +591).
export const celularValido = (t) => /^[67]\d{7}$/.test(String(t).replace(/\D/g, '').replace(/^591/, ''));
const correoValido = (t) => !t || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t.trim());

export default function Registro({ visible, depto, acento, onCerrar, onListo }) {
  const { C, s } = useTema(estilos);
  const [p, setP] = useState({ nombre: '', telefono: '', email: '', rol: 'ingeniero', municipio: '', proyecto: '' });
  const [acepta, setAcepta] = useState(false);
  const [error, setError] = useState('');
  const set = (k) => (v) => setP((x) => ({ ...x, [k]: v }));

  const enviar = () => {
    if (p.nombre.trim().length < 3) return setError('Escribe tu nombre.');
    if (!celularValido(p.telefono)) return setError('El celular debe tener 8 dígitos (6… o 7…).');
    if (!correoValido(p.email)) return setError('Revisa el correo.');
    if (!acepta) return setError('Necesitamos tu permiso para guardar los datos.');
    setError('');
    onListo({
      ...p,
      nombre: p.nombre.trim(),
      telefono: p.telefono.replace(/\D/g, '').replace(/^591/, ''),
      email: p.email.trim(),
      consentimiento: { acepta: true, fecha: new Date().toISOString(), texto: 'contacto-frava-v1' },
    });
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onCerrar}>
      <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.papel }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
          <View style={s.cab}>
            <Text style={s.titulo}>Antes de descargar</Text>
            <Pressable accessibilityRole="button" onPress={onCerrar} style={{ minHeight: 44, justifyContent: 'center' }}><Text style={s.cerrar}>cerrar</Text></Pressable>
          </View>
          <Text style={s.txt}>
            Es gratis. Te pedimos tus datos una sola vez para poner tu nombre en la memoria y en el plano,
            y para avisarte de novedades de FRAVA.
          </Text>
          <Campo etiqueta="Nombre completo" teclado="default" valor={p.nombre} onChange={set('nombre')} autoCapitalize="words" />
          <Campo etiqueta="Celular (WhatsApp)" teclado="phone-pad" valor={p.telefono} onChange={set('telefono')} placeholder="7xxxxxxx" />
          <Campo etiqueta="Correo (opcional)" teclado="email-address" valor={p.email} onChange={set('email')} autoCapitalize="none" />
          <Text style={s.etq}>¿A qué te dedicas?</Text>
          <Opciones opciones={ROLES} valor={p.rol} onChange={set('rol')} acento={acento} />
          <Campo etiqueta={`Municipio o comunidad (${depto})`} teclado="default" valor={p.municipio} onChange={set('municipio')} />
          <Campo etiqueta="Nombre del proyecto (sale en el plano)" teclado="default" valor={p.proyecto} onChange={set('proyecto')} placeholder="Canal principal …" />

          <Pressable onPress={() => setAcepta(!acepta)} style={s.check} accessibilityRole="checkbox" accessibilityState={{ checked: acepta }} aria-checked={acepta}>
            <View style={[s.caja, acepta && { backgroundColor: C.agua }]}>{acepta ? <Text style={s.tic}>✓</Text> : null}</View>
            <Text style={s.checkTxt}>
              Acepto que FRAVA guarde estos datos y el diseño que calculé para contactarme por WhatsApp o correo.
              Puedo pedir que los borren cuando quiera.
            </Text>
          </Pressable>
          <Pressable accessibilityRole="link" style={{ minHeight: 44, justifyContent: 'center' }}
            onPress={() => Linking.openURL(PRIVACIDAD_URL)}>
            <Text style={s.link}>Política de privacidad</Text>
          </Pressable>
          {error ? <Text style={s.error}>{error}</Text> : null}
          <Boton texto="Descargar" principal onPress={enviar} />
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const estilos = crearEstilos((C) => ({
  scroll: { maxWidth: 640, width: '100%', alignSelf: 'center', padding: 16, paddingTop: 40, paddingBottom: 40 },
  cab: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  titulo: { flex: 1, fontFamily: F.textoB, fontSize: 22, color: C.tinta, letterSpacing: -0.8 },
  cerrar: { fontFamily: F.textoB, fontSize: 14, color: C.gris, textDecorationLine: 'underline' },
  txt: { fontFamily: F.texto, fontSize: 15, color: C.tinta, marginVertical: 12, lineHeight: 21 },
  etq: { fontFamily: F.textoB, fontSize: 12, color: C.tinta, marginBottom: 8 },
  check: { flexDirection: 'row', alignItems: 'flex-start', marginVertical: 10 },
  caja: { width: 24, height: 24, borderWidth: 1, borderColor: C.agua, borderRadius: 8, marginRight: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: C.blanco },
  tic: { color: C.sobreAcento, fontFamily: F.textoB, fontSize: 14 },
  checkTxt: { flex: 1, fontFamily: F.texto, fontSize: 13, color: C.tinta, lineHeight: 18 },
  link: { color: C.agua, textDecorationLine: 'underline', fontFamily: F.textoB },
  error: { fontFamily: F.textoB, color: C.mal, marginBottom: 10 },
}));
