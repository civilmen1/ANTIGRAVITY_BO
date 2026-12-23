/* Interacción progresiva para la portada de apps.frava.com.bo (sin dependencias). */
(() => {
  const raiz = document.documentElement;
  const btnTema = document.getElementById('tema');
  const etiquetaTema = btnTema && btnTema.querySelector('.tema-etiqueta');
  const buscador = document.getElementById('buscador');
  const botonesFiltro = [...document.querySelectorAll('.filtro')];
  const grupos = [...document.querySelectorAll('section.grupo')];
  const estado = document.getElementById('estado-busqueda');
  const sinResultados = document.getElementById('sin-resultados');
  const btnReset = document.getElementById('btn-reset');
  const metaTema = document.querySelector('meta[name="theme-color"]');
  const esquemaSistema = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

  const normalizar = (texto) =>
    texto
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');

  const leerTemaGuardado = () => {
    try {
      const guardado = localStorage.getItem('frava-tema');
      return guardado === 'dark' || guardado === 'light' ? guardado : null;
    } catch {
      return null;
    }
  };

  const aplicarTema = (tema) => {
    const oscuro = tema === 'dark';
    raiz.dataset.theme = oscuro ? 'dark' : 'light';
    if (btnTema) {
      btnTema.setAttribute('aria-label', oscuro ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro');
    }
    if (etiquetaTema) etiquetaTema.textContent = oscuro ? 'Claro' : 'Oscuro';
    if (metaTema) metaTema.setAttribute('content', oscuro ? '#1B1D20' : '#14130F');
  };

  aplicarTema(leerTemaGuardado() || (esquemaSistema && esquemaSistema.matches ? 'dark' : 'light'));

  if (esquemaSistema && typeof esquemaSistema.addEventListener === 'function') {
    esquemaSistema.addEventListener('change', (ev) => {
      if (!leerTemaGuardado()) aplicarTema(ev.matches ? 'dark' : 'light');
    });
  }

  if (btnTema) {
    btnTema.addEventListener('click', () => {
      const siguiente = raiz.dataset.theme === 'dark' ? 'light' : 'dark';
      aplicarTema(siguiente);
      try { localStorage.setItem('frava-tema', siguiente); } catch {}
    });
  }

  let filtroActivo = 'todas';

  const aplicarFiltros = () => {
    const termino = buscador ? normalizar(buscador.value.trim()) : '';
    let visibles = 0;

    for (const grupo of grupos) {
      const claveGrupo = grupo.getAttribute('data-grupo');
      const coincideGrupo = filtroActivo === 'todas' || claveGrupo === filtroActivo;
      const tarjetas = [...grupo.querySelectorAll('a.app')];
      let visiblesEnGrupo = 0;

      for (const tarjeta of tarjetas) {
        const texto = normalizar(tarjeta.textContent || '');
        const mostrar = coincideGrupo && (!termino || texto.includes(termino));
        tarjeta.hidden = !mostrar;
        if (mostrar) {
          visiblesEnGrupo += 1;
          visibles += 1;
        }
      }
      grupo.hidden = visiblesEnGrupo === 0;
    }

    if (sinResultados) sinResultados.hidden = visibles > 0;
    if (estado) {
      if (filtroActivo === 'todas' && !termino) {
        estado.hidden = true;
        estado.textContent = '';
      } else {
        estado.hidden = false;
        estado.textContent = visibles === 1
          ? 'Mostrando 1 aplicación'
          : `Mostrando ${visibles} aplicaciones`;
      }
    }
  };

  for (const boton of botonesFiltro) {
    boton.addEventListener('click', () => {
      filtroActivo = boton.getAttribute('data-filtro') || 'todas';
      for (const b of botonesFiltro) {
        const activo = b === boton;
        b.classList.toggle('activo', activo);
        b.setAttribute('aria-pressed', activo ? 'true' : 'false');
      }
      aplicarFiltros();
    });
  }

  if (buscador) {
    buscador.addEventListener('input', aplicarFiltros);
    buscador.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape' && buscador.value) {
        buscador.value = '';
        aplicarFiltros();
      }
    });
  }

  if (btnReset) {
    btnReset.addEventListener('click', () => {
      filtroActivo = 'todas';
      if (buscador) buscador.value = '';
      for (const b of botonesFiltro) {
        const activo = b.getAttribute('data-filtro') === 'todas';
        b.classList.toggle('activo', activo);
        b.setAttribute('aria-pressed', activo ? 'true' : 'false');
      }
      aplicarFiltros();
      if (buscador) buscador.focus();
    });
  }

  document.addEventListener('keydown', (ev) => {
    if (
      ev.key === '/' &&
      buscador &&
      !ev.ctrlKey &&
      !ev.metaKey &&
      !ev.altKey &&
      document.activeElement !== buscador &&
      !['INPUT', 'TEXTAREA', 'SELECT'].includes((document.activeElement && document.activeElement.tagName) || '')
    ) {
      ev.preventDefault();
      buscador.focus();
    }
  });
})();
