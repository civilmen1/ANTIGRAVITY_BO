const tipos = [['puntual', 'Puntual'], ['lineal', 'Lineal'], ['uniforme', 'Uniforme']];
const posiciones = [['interior', 'Interior'], ['borde', 'Borde'], ['junta', 'Junta'], ['esquina', 'Esquina']];
const clases = [['estanteria', 'Estantería definida'], ['dinamica', 'Dinámica'], ['otra', 'Otra']];
const modos = [['verificar', 'Verificar'], ['dimensionar', 'Buscar espesor']];
const juntas = [['sin', 'Sin junta'], ['serrada', 'Serrada'], ['dilatacion', 'Dilatación']];

const rotulos = Object.fromEntries([...tipos, ...posiciones, ...clases, ...modos, ...juntas]);

module.exports = { tipos, posiciones, clases, modos, juntas, rotulos };
