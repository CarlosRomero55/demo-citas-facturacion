// Gráficos de barras de una serie con Chart.js (CDN). Siempre incluyen una tabla accesible.
import { h, dinero } from '../ui.js';

const activos = new Set();

function css(nombre) { return getComputedStyle(document.documentElement).getPropertyValue(nombre).trim(); }

export function graficoBarras({ etiquetas, valores, moneda = false, horizontal = false, alto = 240, titulo = '', conTabla = true }) {
  const canvas = h('canvas', { role: 'img', 'aria-label': `${titulo}. Ver la tabla de datos debajo.` });
  const caja = h('div', { class: 'grafico', style: { height: `${alto}px` } }, canvas);
  const fmt = (v) => (moneda ? dinero(v) : String(v));
  const tablaDatos = h('details', { class: 'datos-tabla' }, h('summary', {}, 'Ver datos en tabla'),
    h('table', { class: 'tabla tabla-mini' },
      h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Concepto'), h('th', { scope: 'col', class: 'num' }, 'Valor'))),
      h('tbody', {}, etiquetas.map((e, i) => h('tr', {}, h('td', {}, e), h('td', { class: 'num' }, fmt(valores[i])))))));
  const envoltura = h('figure', { class: 'figura' }, caja, conTabla ? tablaDatos : null);

  let intentos = 0;
  const montar = () => {
    if (!canvas.isConnected) { if (++intentos < 60) requestAnimationFrame(montar); return; }
    if (!window.Chart) { caja.replaceChildren(h('p', { class: 'sub' }, 'Gráfico no disponible sin conexión; revisa la tabla de datos.')); tablaDatos.open = true; return; }
    for (const c of activos) if (!c.canvas.isConnected) { c.destroy(); activos.delete(c); }
    const acento = css('--acento') || '#0f766e';
    const tinta = css('--tinta-2') || '#555';
    const linea = css('--linea') || '#e5e5e5';
    const ejeValor = { beginAtZero: true, grid: { color: linea }, border: { display: false }, ticks: { color: tinta, callback: (v) => (moneda ? `$${v}` : v) } };
    const ejeCat = { grid: { display: false }, border: { color: linea }, ticks: { color: tinta } };
    const chart = new window.Chart(canvas, {
      type: 'bar',
      data: { labels: etiquetas, datasets: [{ data: valores, backgroundColor: acento, hoverBackgroundColor: acento, borderRadius: 4, borderSkipped: 'start', maxBarThickness: horizontal ? 22 : 28 }] },
      options: {
        indexAxis: horizontal ? 'y' : 'x', responsive: true, maintainAspectRatio: false, animation: false,
        plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => fmt(c.parsed[horizontal ? 'x' : 'y']) } } },
        scales: horizontal ? { x: ejeValor, y: ejeCat } : { x: ejeCat, y: ejeValor },
      },
    });
    activos.add(chart);
  };
  requestAnimationFrame(montar);
  return envoltura;
}
