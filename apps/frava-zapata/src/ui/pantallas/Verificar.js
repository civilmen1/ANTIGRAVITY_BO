import React from 'react';
import CalculoZapata from './CalculoZapata';

export default function Verificar(props) {
  return <CalculoZapata {...props} tipo="verificar" geometria={['B', 'L', 'h']} />;
}
