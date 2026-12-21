import React from 'react';
import CalculoZapata from './CalculoZapata';

export default function Dimensionar(props) {
  return <CalculoZapata {...props} tipo="dimensionar" geometria={['relacion', 'hMin']} />;
}
