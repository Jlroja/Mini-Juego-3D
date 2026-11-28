// Ventanas que aparecen durante el juego: las instrucciones, el cuadro que pide el nombre
// del estudiante y el panel con la reflexión de cada cabaña.
import { CABANAS } from '../datos/cabanas.js';
import { RUTAS } from '../config/rutas.js';

const CLAVE_NOMBRE = 'minijuego3d.estudiante2';   // (cambiada para olvidar los nombres de prueba guardados antes)
const NOMBRE_INICIAL = 'Javier Lasso';             // nombre que ya viene escrito al entrar a una cabaña

export function crearJuegoUI() {
  const $ = (id) => document.getElementById(id);
  const ui = {
    abierto: false,          // true mientras hay alguna ventana abierta
    alCambiar: null,         // el mundo lo usa para dejar de escuchar el teclado mientras tanto
  };
  let cerrarActual = null;

  function abrir(modal, alCerrar) {
    cerrarActual?.();
    modal.hidden = false;
    ui.abierto = true;
    ui.alCambiar?.(true);
    cerrarActual = () => {
      cerrarActual = null;
      modal.hidden = true;
      ui.abierto = false;
      ui.alCambiar?.(false);
      alCerrar?.();
    };
  }

  // Se cierra con Esc, con los botones marcados con data-cerrar o haciendo clic fuera de la caja
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Escape' && cerrarActual) { e.preventDefault(); cerrarActual(); }
  });
  for (const modal of document.querySelectorAll('.modal--juego')) {
    modal.addEventListener('click', (e) => {
      if (e.target === modal || e.target.closest('[data-cerrar]')) cerrarActual?.();
    });
  }

  // ---------- Instrucciones ----------
  $('listaTemas').innerHTML = CABANAS.map((c, i) =>
    `<li><span class="numero" style="background:${c.color}">${i + 1}</span>${c.titulo}</li>`).join('');
  ui.mostrarInstrucciones = () => abrir($('modalInstrucciones'));

  // ---------- Nombre del estudiante ----------
  const campo = $('campoNombre'), formulario = $('formNombre');
  campo.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.repeat) e.preventDefault(); });
  campo.addEventListener('input', () => campo.classList.remove('falta'));

  // Devuelve una promesa con el nombre escrito, o null si se cancela
  ui.pedirNombre = (datos, numero) => new Promise((resolver) => {
    let nombre = null;
    $('nombreCabana').innerHTML = `<span class="numero" style="background:${datos.color}">${numero}</span>${datos.titulo}`;
    try { campo.value = localStorage.getItem(CLAVE_NOMBRE) || NOMBRE_INICIAL; } catch (e) { campo.value = NOMBRE_INICIAL; }
    campo.classList.remove('falta');
    formulario.onsubmit = (e) => {
      e.preventDefault();
      const escrito = campo.value.trim();
      if (!escrito) { campo.classList.add('falta'); campo.focus(); return; }
      nombre = escrito;
      try { localStorage.setItem(CLAVE_NOMBRE, nombre); } catch (err) { /* ignorar */ }
      cerrarActual();
    };
    abrir($('modalNombre'), () => resolver(nombre));
    setTimeout(() => { campo.focus(); campo.select(); }, 40);
  });

  // ---------- Cortina para entrar y salir de las cabañas ----------
  // Oscurece la pantalla, ejecuta enMedio() (el cambio de lugar) cuando no se ve nada y vuelve a aclarar
  const cortina = $('fundido');
  ui.fundir = (enMedio) => new Promise((resolver) => {
    ui.abierto = true;
    ui.alCambiar?.(true);
    cortina.hidden = false;
    void cortina.offsetWidth;                // para que el navegador note el cambio y haga la transición
    cortina.classList.add('activo');
    setTimeout(() => { enMedio(); cortina.classList.remove('activo'); }, 380);
    setTimeout(() => {
      cortina.hidden = true;
      ui.abierto = false;
      ui.alCambiar?.(false);
      resolver();
    }, 760);
  });

  // ---------- El libro: reflexión del tema de la cabaña ----------
  // El texto (.md) se parte en páginas con una línea "---". La primera página (la portada)
  // se arma sola con el tema y el nombre de quien presenta.
  const textos = {};                         // reflexiones ya descargadas
  const libro = {
    modal: $('modalCabana'), hojas: $('libroHojas'), izq: $('paginaIzq'), der: $('paginaDer'),
    atras: $('libroAtras'), adelante: $('libroAdelante'), contador: $('libroContador'),
    paginas: [], pos: 0, girando: false, abiertoDe: null,
  };
  const dosPaginas = () => window.matchMedia('(min-width: 761px) and (min-aspect-ratio: 1/1)').matches;
  const paso = () => (dosPaginas() ? 2 : 1);

  // HTML de la página i (con su número abajo), o una hoja en blanco si no existe
  const pagina = (i) => {
    const contenido = libro.paginas[i];
    if (contenido == null) return '<div class="pagina pagina--blanca"></div>';
    const pie = i > 0 ? `<span class="pagina__numero">${i + 1}</span>` : '';
    return `<div class="pagina${i === 0 ? ' pagina--portada' : ''}"><div class="pagina__contenido">${contenido}</div>${pie}</div>`;
  };

  function mostrarPaginas() {
    const n = libro.paginas.length, p = paso();
    libro.pos = Math.max(0, Math.min(libro.pos - (libro.pos % p), n - 1));
    libro.hojas.classList.toggle('libro__hojas--una', p === 1);
    libro.izq.innerHTML = pagina(libro.pos);
    libro.der.innerHTML = p === 2 ? pagina(libro.pos + 1) : '';
    libro.atras.disabled = libro.pos === 0;
    libro.adelante.disabled = libro.pos + p >= n;
    const ultima = Math.min(libro.pos + p, n);
    libro.contador.textContent = n <= 1 ? '' : p === 2 && ultima - libro.pos === 2
      ? `Páginas ${libro.pos + 1}–${ultima} de ${n}` : `Página ${libro.pos + 1} de ${n}`;
  }

  // Pasa la hoja: dir = 1 hacia delante, -1 hacia atrás
  function pasarHoja(dir) {
    const p = paso(), nuevo = libro.pos + dir * p;
    if (libro.girando || nuevo < 0 || nuevo >= libro.paginas.length) return;
    if (p === 1 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      libro.pos = nuevo;
      mostrarPaginas();
      libro.izq.classList.remove('entra-adelante', 'entra-atras');
      void libro.izq.offsetWidth;
      libro.izq.classList.add(dir > 0 ? 'entra-adelante' : 'entra-atras');
      return;
    }
    // Dos páginas: una hoja de papel gira sobre el lomo, como en un libro de verdad
    const hoja = document.createElement('div');
    hoja.className = `libro__hoja libro__hoja--${dir > 0 ? 'adelante' : 'atras'}`;
    if (dir > 0) {
      hoja.innerHTML = `<div class="hoja__cara">${pagina(libro.pos + 1)}</div><div class="hoja__cara hoja__cara--reves">${pagina(nuevo)}</div>`;
      libro.der.innerHTML = pagina(nuevo + 1);              // debajo de la hoja ya está la página que sigue
    } else {
      hoja.innerHTML = `<div class="hoja__cara">${pagina(libro.pos)}</div><div class="hoja__cara hoja__cara--reves">${pagina(nuevo + 1)}</div>`;
      libro.izq.innerHTML = pagina(nuevo);
    }
    libro.girando = true;
    libro.hojas.append(hoja);
    hoja.addEventListener('animationend', () => {
      hoja.remove();
      libro.girando = false;
      libro.pos = nuevo;
      mostrarPaginas();
    }, { once: true });
  }

  libro.atras.addEventListener('click', () => pasarHoja(-1));
  libro.adelante.addEventListener('click', () => pasarHoja(1));
  window.addEventListener('keydown', (e) => {
    if (libro.modal.hidden) return;
    if (e.code === 'ArrowRight' || e.code === 'PageDown') { e.preventDefault(); pasarHoja(1); }
    if (e.code === 'ArrowLeft' || e.code === 'PageUp') { e.preventDefault(); pasarHoja(-1); }
  });
  window.addEventListener('resize', () => { if (!libro.modal.hidden && !libro.girando) mostrarPaginas(); });

  ui.mostrarCabana = (datos, numero, nombre) => new Promise((resolver) => {
    const portada = `
      <span class="portada__numero" style="background:${datos.color}">Cabaña ${numero}</span>
      <h2 class="portada__titulo" style="color:${datos.color}">${escapar(datos.titulo)}</h2>
      <div class="portada__adorno" style="background:${datos.color}"></div>
      <p class="portada__presenta">Presenta<b>${escapar(nombre)}</b></p>
      <p class="portada__curso">Universidad del Valle<br>Encuentros Vida Universitaria</p>`;
    $('libroTapa').style.setProperty('--color-tema', datos.color);
    libro.paginas = [portada, '<p class="pagina__cargando">Cargando…</p>'];
    libro.pos = 0;
    const deEste = libro.abiertoDe = {};
    mostrarPaginas();
    abrir(libro.modal, resolver);

    textos[datos.id] ??= fetch(`${RUTAS.contenidos}/${datos.id}.md`)
      .then((r) => { if (!r.ok) throw new Error(r.status); return r.text(); })
      .then(async (md) => { await precargarImagenes(md); return aPaginas(md); });
    textos[datos.id]
      .then((paginas) => { if (libro.abiertoDe === deEste) { libro.paginas = [portada, ...paginas]; mostrarPaginas(); } })
      .catch(() => {
        delete textos[datos.id];
        if (libro.abiertoDe !== deEste) return;
        libro.paginas = [portada, `<p>No se encontró el texto de este tema. Debe estar en <b>${RUTAS.contenidos}/${datos.id}.md</b></p>`];
        mostrarPaginas();
      });
  });

  return ui;
}

const escapar = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// Parte el texto en páginas (separadas por una línea "---") y convierte cada una en HTML
function aPaginas(texto) {
  return texto.split(/^\s*---+\s*$/m).map((t) => aHtml(t)).filter((html) => html.trim());
}

// Convierte el texto de una reflexión en HTML. Entiende lo básico:
// "# título", "- punto de lista", "> frase destacada", **negrita**, párrafos separados por una
// línea en blanco e imágenes: ![texto](imagenes/archivo.png). Para mostrar solo un pedazo de la
// imagen se agrega #x,y,ancho,alto (en % de la imagen): ![2020](imagenes/linea.png#1,38,32,35)
function aHtml(texto) {
  const limpiar = (t) => escapar(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  let html = '', enLista = false, parrafo = [];
  const cerrar = () => {
    if (parrafo.length) { html += `<p>${parrafo.join(' ')}</p>`; parrafo = []; }
    if (enLista) { html += '</ul>'; enLista = false; }
  };
  for (const cruda of texto.split(/\r?\n/)) {
    const linea = cruda.trim();
    const imagen = linea.match(/^!\[(.*?)\]\((.+?)\)$/);
    if (!linea) cerrar();
    else if (imagen) { cerrar(); html += htmlImagen(imagen[1], imagen[2]); }
    else if (linea.startsWith('#')) { cerrar(); html += `<h3>${limpiar(linea.replace(/^#+\s*/, ''))}</h3>`; }
    else if (linea.startsWith('>')) { cerrar(); html += `<blockquote>${limpiar(linea.replace(/^>\s*/, ''))}</blockquote>`; }
    else if (/^[-*]\s+/.test(linea)) {
      if (!enLista) { cerrar(); html += '<ul>'; enLista = true; }
      html += `<li>${limpiar(linea.replace(/^[-*]\s+/, ''))}</li>`;
    } else {
      if (enLista) cerrar();
      parrafo.push(limpiar(linea));
    }
  }
  cerrar();
  return html;
}

// Las rutas de las imágenes son relativas a public/contenidos/
const TAMANOS = new Map();                   // tamaño real de cada imagen ya cargada (para los recortes)
function rutaImagen(ruta) {
  return /^(https?:|\/|public\/)/.test(ruta) ? ruta : `public/contenidos/${ruta}`;
}
function htmlImagen(alt, ruta) {
  const [archivo, recorte] = ruta.split('#');
  const src = escapar(rutaImagen(archivo));
  const r = recorte?.split(',').map(Number);
  if (!r || r.length !== 4 || r.some(isNaN)) return `<figure class="pagina__imagen"><img src="${src}" alt="${escapar(alt)}"></figure>`;
  // Recorte: la imagen va de fondo, agrandada y corrida para que solo se vea ese pedazo
  const [x, y, w, h] = r;
  const t = TAMANOS.get(src) ?? { w: 4, h: 3 };
  const estilo = [
    `background-image:url('${src}')`,
    `background-size:${(100 / w) * 100}% ${(100 / h) * 100}%`,
    `background-position:${w < 100 ? (x / (100 - w)) * 100 : 0}% ${h < 100 ? (y / (100 - h)) * 100 : 0}%`,
    `--r:${(w * t.w) / (h * t.h)}`,
  ].join(';');
  return `<figure class="pagina__imagen"><div class="recorte" role="img" aria-label="${escapar(alt)}" style="${estilo}"></div></figure>`;
}

// Descarga las imágenes del texto antes de mostrarlo (así se conoce su tamaño y no parpadean)
function precargarImagenes(md) {
  const rutas = [...new Set([...md.matchAll(/!\[.*?\]\(([^)#]+)/g)].map((m) => escapar(rutaImagen(m[1].trim()))))];
  return Promise.all(rutas.map((src) => new Promise((listo) => {
    const img = new Image();
    img.onload = () => { TAMANOS.set(src, { w: img.naturalWidth, h: img.naturalHeight }); listo(); };
    img.onerror = listo;
    img.src = src;
  })));
}
