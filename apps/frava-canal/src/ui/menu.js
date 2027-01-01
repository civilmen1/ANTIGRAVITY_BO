const OBRAS = [
  {
    id: 'canal',
    titulo: 'Canal',
    descripcion: 'Diseña la sección del canal, el bordo libre y los muros.',
    grupo: 'Conducción',
    entregables: ['Memoria', 'Plano A3', 'DXF', '3D'],
  },
  {
    id: 'remanso',
    titulo: 'Remanso',
    descripcion: 'Calcula perfiles de flujo gradualmente variado.',
    grupo: 'Conducción',
    entregables: ['Memoria', 'Plano A3', 'DXF', '3D'],
  },
  {
    id: 'infiltracion',
    titulo: 'Pérdidas por infiltración',
    descripcion: 'Estima las pérdidas del canal, el caudal final y el efecto del revestimiento.',
    grupo: 'Conducción',
    entregables: ['Memoria'],
  },
  {
    id: 'tomas',
    titulo: 'Tomas',
    descripcion: 'Dimensiona tomas laterales con azud, tomas tirolesas y galerías filtrantes.',
    grupo: 'Captación',
    entregables: ['Memoria', 'Plano A3', 'DXF', '3D'],
  },
  {
    id: 'rapidas',
    titulo: 'Rápidas y pozas',
    descripcion: 'Dimensiona rápidas lisas y escalonadas, caídas verticales y pozas SAF y USBR II, III y IV.',
    grupo: 'Caídas y disipación',
    entregables: ['Memoria', 'Plano A3', 'DXF', '3D'],
  },
  {
    id: 'resalto',
    titulo: 'Resalto hidráulico',
    descripcion: 'Calcula tirantes conjugados y pérdida de energía del resalto.',
    grupo: 'Caídas y disipación',
    entregables: ['Memoria', 'Plano A3', 'DXF', '3D'],
  },
  {
    id: 'caudales',
    titulo: 'Aforadores',
    descripcion: 'Calcula aforos en vertederos, compuertas, orificios y Parshall, y diseña Parshall en canal.',
    grupo: 'Medición',
    entregables: ['Memoria', 'Plano A3', 'DXF', '3D'],
  },
  {
    id: 'transiciones',
    titulo: 'Transiciones',
    descripcion: 'Diseña transiciones rectas y alabeadas entre canales',
    grupo: 'Obras de arte',
    entregables: ['Memoria', 'Plano A3', 'DXF', '3D'],
  },
  {
    id: 'desarenador',
    titulo: 'Desarenador',
    descripcion: 'Dimensiona desarenadores de lavado intermitente',
    grupo: 'Obras de arte',
    entregables: ['Memoria', 'Plano A3', 'DXF', '3D'],
  },
  {
    id: 'puenteCanal',
    titulo: 'Puente canal',
    descripcion: 'Diseña acueductos de sección rectangular con transiciones',
    grupo: 'Obras de arte',
    entregables: ['Memoria', 'Plano A3', 'DXF', '3D'],
  },
  {
    id: 'sifon',
    titulo: 'Sifón invertido',
    descripcion: 'Diseña sifones invertidos con barril circular',
    grupo: 'Obras de arte',
    entregables: ['Memoria', 'Plano A3', 'DXF', '3D'],
  },
  {
    id: 'alcantarilla',
    titulo: 'Alcantarilla',
    descripcion: 'Diseña alcantarillas de tubo bajo caminos (criterios USBR)',
    grupo: 'Obras de arte',
    entregables: ['Memoria', 'Plano A3', 'DXF', '3D'],
  },
  {
    id: 'tomaCanal',
    titulo: 'Toma de canal a canal',
    descripcion: 'Dimensiona una toma con caja, compuerta y tubería hacia un canal lateral',
    grupo: 'Obras de arte',
    entregables: ['Memoria', 'Plano A3', 'DXF', '3D'],
  },
];

function crearMenu(obras) {
  const estadoInicial = () => 'inicio';
  const abrir = (estado, id) => obras.some((obra) => obra.id === id) ? id : estado;
  const volver = (estado) => estado === 'inicio' ? null : estadoInicial();
  const recientes = (lista, id) => [...new Set([id, ...lista])].slice(0, 3);
  return { estadoInicial, abrir, volver, recientes };
}

// OBRAS reúne los diseños hidráulicos con variables de optimización.
const MENU = OBRAS.flatMap(obra => obra.id === 'infiltracion' ? [obra, {
  id: 'costos', titulo: 'Comparación económica', grupo: 'Conducción',
  descripcion: 'Compara el costo del ciclo de vida por metro de canal y la sensibilidad a la tasa real.',
  entregables: ['Memoria', 'CSV', 'Excel'],
}] : [obra]);

module.exports = { OBRAS, MENU, crearMenu, ...crearMenu(MENU) };
