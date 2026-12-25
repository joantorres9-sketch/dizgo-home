/* DIZGO — página principal: moneda por país, gráficas, simuladores, diagnóstico, captura de
   contactos y botón de ayuda. Sin librerías externas. */
(() => {
'use strict';
const API = /^(localhost|127\.0\.0\.1)$/.test(location.hostname)
  ? (new URLSearchParams(location.search).get('api') || 'http://localhost:3000')
  : 'https://app.dizgo.app';
const WA = '573244044773';
const $ = id => document.getElementById(id), $$ = s => [...document.querySelectorAll(s)];
const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const C = { prod: 'var(--g-prod)', pauta: 'var(--g-pauta)', dev: 'var(--g-dev)', fijo: 'var(--g-fijo)', gan: 'var(--g-gan)', otro: 'var(--g-otro)' };

/* ── Países y moneda ─────────────────────────────────────────────── */
// [nombre, moneda, formato, decimales, unidades por dólar (respaldo si /api/tasas no responde), indicativo, zonas horarias]
const PAISES = {
  COL: ['Colombia', 'COP', 'es-CO', 0, 3420, '57', ['America/Bogota']],
  ECU: ['Ecuador', 'USD', 'en-US', 2, 1, '593', ['America/Guayaquil', 'Pacific/Galapagos']],
  MEX: ['México', 'MXN', 'es-MX', 2, 19.9, '52', ['America/Mexico_City', 'America/Monterrey', 'America/Cancun', 'America/Merida', 'America/Tijuana', 'America/Hermosillo', 'America/Chihuahua', 'America/Mazatlan']],
  PER: ['Perú', 'PEN', 'es-PE', 2, 3.5, '51', ['America/Lima']],
  CHL: ['Chile', 'CLP', 'es-CL', 0, 1013, '56', ['America/Santiago', 'America/Punta_Arenas']],
  ARG: ['Argentina', 'ARS', 'es-AR', 0, 1630, '54', ['America/Argentina/Buenos_Aires', 'America/Buenos_Aires', 'America/Argentina/Cordoba']],
  PAN: ['Panamá', 'USD', 'en-US', 2, 1, '507', ['America/Panama']],
  CRI: ['Costa Rica', 'CRC', 'es-CR', 0, 443, '506', ['America/Costa_Rica']],
  GTM: ['Guatemala', 'GTQ', 'es-GT', 2, 7.65, '502', ['America/Guatemala']],
  PRY: ['Paraguay', 'PYG', 'es-PY', 0, 6180, '595', ['America/Asuncion']],
  VEN: ['Venezuela', 'USD', 'en-US', 2, 1, '58', ['America/Caracas']],
  ESP: ['España', 'EUR', 'es-ES', 2, .93, '34', ['Europe/Madrid', 'Atlantic/Canary']],
  OTRO: ['Otro país', 'USD', 'en-US', 2, 1, '', []],
};
let tasas = null, pais = 'COL';
try {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  pais = Object.keys(PAISES).find(k => PAISES[k][6].includes(tz)) || (tz.startsWith('America/Argentina/') ? 'ARG' : tz.startsWith('Europe/') ? 'ESP' : /Bogota|^$|UTC/.test(tz) ? 'COL' : 'OTRO');
  const g = localStorage.getItem('dz_pais'); if (PAISES[g]) pais = g;
} catch (e) { /* sin almacenamiento: queda el país por zona horaria */ }
const tasa = k => (tasas && tasas[PAISES[k][1]]) || PAISES[k][4];
const num = (v, d = 0) => Number(v).toLocaleString('es-CO', { maximumFractionDigits: d, minimumFractionDigits: 0 });
const pct = (v, d = 1) => num(v, d) + '\u00a0%';
function $m(v, k = pais) {
  const [, mon, loc, dec] = PAISES[k], d = dec && Math.abs(v) < 1000 && v % 1 ? dec : 0;
  const s = new Intl.NumberFormat(loc, { style: 'currency', currency: mon, currencyDisplay: 'narrowSymbol', minimumFractionDigits: d, maximumFractionDigits: d }).format(Math.abs(v) < .005 ? 0 : v);
  const m = s.match(/^(-?[\d.,\s]+)\s*([^\d\s]+)$/); // el símbolo siempre va al inicio
  return (m ? `${m[2]} ${m[1].trim()}` : s).replace(/^\$\s/, '$').replace(/^-\$\s/, '-$');
}
// Forma corta para los ejes: $2,4 M
function $c(v) {
  const a = Math.abs(v), sim = $m(1).replace(/[\d.,\s]/g, ''), n = a >= 1e6 ? num(a / 1e6, a >= 1e7 ? 0 : 1) + ' M' : a >= 1e4 ? num(a / 1e3) + ' mil' : num(a, a < 10 && a % 1 ? 1 : 0);
  return (v < 0 ? '-' : '') + sim + n;
}
// Lleva un valor de ejemplo en pesos colombianos a la moneda elegida, redondeado a dos cifras
function deCOP(v) {
  if (pais === 'COL') return v;
  const x = v / tasa('COL') * tasa(pais), e = 10 ** (Math.floor(Math.log10(x)) - 1); return +(Math.round(x / e) * e).toFixed(2);
}

/* ── Gráficas ────────────────────────────────────────────────────── */
const mk = t => `class="mk" tabindex="0" data-t="${esc(t)}" aria-label="${esc(t)}" role="img"`;
// Las gráficas se dibujan al ancho real de su contenedor, para que el texto conserve el tamaño en celular
const ancho = (id, resp) => { const e = $(id); if (!e) return resp; const c = getComputedStyle(e); return Math.round(e.clientWidth - parseFloat(c.paddingLeft) - parseFloat(c.paddingRight)) || resp; };
const leyenda = s => `<ul class="ley">${s.map(x => `<li><i style="background:${x.c}"></i>${esc(x.n)}<b>${esc(x.t)}</b></li>`).join('')}</ul>`;
function dona(segs, a, b) {
  const tot = segs.reduce((s, x) => s + x.v, 0) || 1, R = 62, r = 48; let ang = -Math.PI / 2;
  const P = (q, t) => `${(74 + q * Math.cos(t)).toFixed(2)} ${(74 + q * Math.sin(t)).toFixed(2)}`;
  const arcos = segs.filter(x => x.v > 0).map(x => {
    const w = Math.min(x.v / tot, .9999) * 2 * Math.PI, h = Math.min(.018, w / 4), i = ang + h, f = ang + w - h, G = w > Math.PI ? 1 : 0; ang += w;
    return `<path ${mk(`${x.n}: ${x.t}`)} fill="${x.c}" d="M${P(R, i)}A${R} ${R} 0 ${G} 1 ${P(R, f)}L${P(r, f)}A${r} ${r} 0 ${G} 0 ${P(r, i)}Z"/>`;
  }).join('');
  return `<div class="dona"><svg viewBox="0 0 148 148">${arcos}<text class="v" x="74" y="75" text-anchor="middle" style="font:700 21px Manrope">${esc(a)}</text><text x="74" y="92" text-anchor="middle" style="font-size:11.5px">${esc(b)}</text></svg>${leyenda(segs)}</div>`;
}
function barras(filas) {
  const mx = Math.max(...filas.map(f => Math.abs(f.v))) || 1;
  return filas.map(f => `<div class="fila"><span>${esc(f.n)}</span><span class="p"><i ${mk(`${f.n}: ${f.t}`)} style="width:${(Math.max(0, f.v) / mx * 44).toFixed(1)}%;background:${f.c || C.gan}"></i><b>${esc(f.t)}</b></span></div>`).join('');
}
function escala(mn, mx) {
  const s = (mx - mn) || 1, p = 10 ** Math.floor(Math.log10(s / 4)), k = [1, 2, 5, 10].find(q => s / (q * p) <= 5) * p;
  const a = Math.floor(mn / k) * k, r = []; for (let v = a; v < mx + k * .999; v += k) r.push(Math.abs(v) < k / 1e6 ? 0 : v); return r;
}
// series: [{n, c, y:[]}], x:[etiquetas], marca:{i, t} línea vertical de referencia
function lineas({ series, x, fy = $c, ft = $m, marca, cada = 1, titulo = '' }) {
  const W = ancho('res', 620), H = W < 480 ? 230 : 260,  L = 62, D = 14, A = 22, B = 28, all = series.flatMap(s => s.y), T = escala(Math.min(0, ...all), Math.max(...all));
  const n = x.length - 1, X = i => L + i / n * (W - L - D), Y = v => A + (1 - (v - T[0]) / (T[T.length - 1] - T[0])) * (H - A - B);
  const g = T.map(t => `<line class="${t === 0 ? 'ej' : 'gd'}" x1="${L}" x2="${W - D}" y1="${Y(t)}" y2="${Y(t)}"/><text x="${L - 8}" y="${Y(t) + 4}" text-anchor="end">${fy(t)}</text>`).join('');
  const ex = x.map((t, i) => i % (W < 480 ? cada * 2 : cada) ? '' : `<text x="${X(i)}" y="${H - 8}" text-anchor="${i === n ? 'end' : 'middle'}">${esc(t)}</text>`).join('');
  const ls = series.map(s => `<path fill="none" stroke="${s.c}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" d="M${s.y.map((v, i) => `${X(i).toFixed(1)} ${Y(v).toFixed(1)}`).join('L')}"/>`).join('');
  let mr = '';
  if (marca && marca.i >= 0 && marca.i <= n) { const mx = X(marca.i), der = mx > W * .62; mr = `<line x1="${mx}" x2="${mx}" y1="${A - 6}" y2="${H - B}" stroke="var(--suave)" stroke-width="1.5" stroke-dasharray="6 4"/><text class="v" x="${mx + (der ? -8 : 8)}" y="${A + 2}" text-anchor="${der ? 'end' : 'start'}">${esc(marca.t)}</text>`; }
  const zonas = x.map((t, i) => `<rect ${mk(`${titulo}${t}\n` + series.map(s => `${s.n}: ${ft(s.y[i])}`).join('\n'))} x="${X(i) - (W - L - D) / n / 2}" y="${A}" width="${(W - L - D) / n}" height="${H - A - B}" fill="transparent"/>`).join('');
  return (series.length > 1 ? `<div class="ley-l">${series.map(s => `<span><i style="background:${s.c}"></i>${esc(s.n)}</span>`).join('')}</div>` : '') + `<svg viewBox="0 0 ${W} ${H}" width="100%">${g}${ex}${mr}${ls}${zonas}</svg>`;
}
function columnas(d, { c = C.gan, H = 190, fT } = {}) {
  const W = 340, mx = Math.max(...d.map(x => x.v)), bw = 76, s = 104, x0 = (W - s * d.length) / 2;
  return `<svg viewBox="0 0 ${W} ${H}" width="100%"><line class="ej" x1="0" x2="${W}" y1="${H - 26}" y2="${H - 26}"/>${d.map((x, i) => { const h = x.v / mx * (H - 58), cx = x0 + s * (i + .5), y = H - 26 - h;
    return `<path ${mk(`${x.n}: ${fT ? fT(x) : x.t}`)} fill="${x.c || c}" d="M${cx - bw / 2} ${H - 26}V${y + 4}q0-4 4-4h${bw - 8}q4 0 4 4V${H - 26}Z"/><text class="v" x="${cx}" y="${y - 8}" text-anchor="middle" style="font-size:14px">${x.t}</text><text x="${cx}" y="${H - 8}" text-anchor="middle" style="font-size:13px">${x.n}</text>`; }).join('')}</svg>`;
}
// Aquí se muestra el resumen; el detalle se pide por WhatsApp y Joan lo envía en PDF
const INF = `<div class="inf"><h3>En el informe</h3><ul><li>Las cinco mejoras comparadas</li><li>El valor de cada costo del mes</li><li>Una recomendación de Joan para su caso</li></ul><a class="b b-2" href="#lead">Pedir el PDF</a></div>`;
const MAS = t => `<p class="mas">${t} <a href="#lead">Pedir el PDF</a></p>`;

const tt = $('tt');
function verTT(e) {
  const m = e.target.closest && e.target.closest('[data-t]'); if (!m) return tt.classList.remove('on');
  tt.innerHTML = m.dataset.t.split('\n').map(esc).join('<br>'); tt.classList.add('on');
  const r = m.getBoundingClientRect(), x = e.clientX || r.left + r.width / 2, y = e.clientY || r.top, w = tt.offsetWidth, h = tt.offsetHeight;
  tt.style.left = Math.max(8, Math.min(innerWidth - w - 8, x + 14)) + 'px'; tt.style.top = (y - h - 12 < 8 ? y + 18 : y - h - 12) + 'px';
}
document.addEventListener('pointermove', verTT); document.addEventListener('pointerdown', verTT); document.addEventListener('focusin', verTT);
addEventListener('scroll', () => tt.classList.remove('on'), { passive: true });

/* ── Simuladores ─────────────────────────────────────────────────── */
// t: '$' dinero, '%' porcentaje, 'n' cantidad. Los valores iniciales son un ejemplo editable.
const calcEntrega = v => {
  const enviados = v.pedidos * (1 - v.cancel / 100), entregados = enviados * (1 - v.dev / 100), devueltos = enviados - entregados;
  const ventas = entregados * v.precio, producto = entregados * v.costo, flete = entregados * v.flete, fdev = devueltos * v.fdev, pauta = v.pedidos * v.pauta, com = ventas * v.com / 100;
  const total = producto + flete + com + fdev + pauta + v.fijos;
  return { enviados, entregados, devueltos, ventas, producto, flete, com, fdev, pauta, fijos: v.fijos, total, gan: ventas - total };
};
const SIMS = {
  ganancia: {
    intro: 'Para tiendas con pago contraentrega. Cambie los valores por los suyos.', interes: 'consultoria', nombre: 'Ganancia del mes',
    campos: [
      ['pedidos', 'Pedidos generados al mes', 'n', 600], ['precio', 'Precio de venta', '$', 89900], ['costo', 'Costo del producto', '$', 32000],
      ['flete', 'Flete por pedido entregado', '$', 15500], ['fdev', 'Cobro por pedido devuelto', '$', 18000, 'Lo que le descuenta la transportadora.'],
      ['pauta', 'Publicidad por pedido generado', '$', 13000, 'Inversión del mes dividida entre todos los pedidos.'],
      ['cancel', 'Pedidos que se cancelan', '%', 25], ['dev', 'Enviados que se devuelven', '%', 18], ['com', 'Comisiones y recaudo', '%', 3, 'Sobre las ventas entregadas.'], ['fijos', 'Gastos fijos del mes', '$', 2500000, 'Equipo, plataforma, arriendo, herramientas.'],
    ],
    calc(v) {
      const r = calcEntrega(v), mg = r.ventas ? r.gan / r.ventas * 100 : 0, p = x => pct(r.ventas ? x / r.ventas * 100 : 0);
      const pal = [['Bajar las devoluciones 5 puntos', { dev: Math.max(0, v.dev - 5) }], ['Bajar las cancelaciones 5 puntos', { cancel: Math.max(0, v.cancel - 5) }], ['Subir el precio 5 %', { precio: v.precio * 1.05 }], ['Bajar 10 % la publicidad por pedido', { pauta: v.pauta * .9 }], ['Negociar 5 % el producto', { costo: v.costo * .95 }]]
        .map(([n, c]) => ({ n, v: calcEntrega({ ...v, ...c }).gan - r.gan })).sort((a, b) => b.v - a.v);
      const segs = [['Producto', r.producto, C.prod], ['Fletes y comisiones', r.flete + r.com, C.otro], ['Publicidad', r.pauta, C.pauta], ['Devoluciones', r.fdev, C.dev], ['Gastos fijos', r.fijos, C.fijo], ...(r.gan > 0 ? [['Le queda', r.gan, C.gan]] : [])].map(([n, x, c]) => ({ n, v: x, c, t: p(x) }));
      return {
        kpis: [['Ganancia del mes', $m(r.gan)], ['Margen sobre ventas', pct(mg)], ['Pedidos entregados', num(r.entregados)], ['Ganancia por entrega', $m(r.entregados ? r.gan / r.entregados : 0)]],
        html: `<div class="gr"><div class="g"><h3>Adónde va cada venta</h3><p>Ventas entregadas: ${$m(r.ventas)}</p>${dona(segs, pct(mg, 0), r.gan >= 0 ? 'le queda' : 'margen')}</div>
          <div class="g"><h3>Qué mueve más su ganancia</h3><p>Lo que sumaría cada mejora al mes, con lo demás igual</p>${barras(pal.slice(0, 2).map(x => ({ ...x, t: '+' + $m(x.v) })))}</div></div>
          <p class="lectura">${r.gan > 0 ? `De ${num(v.pedidos)} pedidos generados se entregan ${num(r.entregados)}. La mejora con más efecto hoy es <strong>${pal[0].n.toLowerCase()}</strong>: ${$m(pal[0].v)} más al mes.` : `Con estos valores el mes cierra en ${$m(r.gan)}. El primer paso sugerido es <strong>${pal[0].n.toLowerCase()}</strong>, que aporta ${$m(pal[0].v)} al mes.`}</p>${INF}`,
        resumen: `Ganancia del mes ${$m(r.gan)} (${pct(mg)}), ${num(v.pedidos)} pedidos, ${num(r.entregados)} entregados`,
      };
    },
  },
  precio: {
    intro: 'Encuentre el precio que cubre todo y le deja el margen que busca.', interes: 'consultoria', nombre: 'Precio de venta',
    campos: [
      ['costo', 'Costo del producto', '$', 32000], ['flete', 'Flete de entrega', '$', 15500], ['emp', 'Empaque y administración', '$', 2500],
      ['pauta', 'Publicidad por pedido entregado', '$', 21000], ['dev', 'Enviados que se devuelven', '%', 18], ['fdev', 'Cobro por pedido devuelto', '$', 18000],
      ['com', 'Comisiones y recaudo', '%', 3, 'Pasarela, plataforma o recaudo, sobre el precio.'], ['mar', 'Margen que quiere ganar', '%', 15],
    ],
    calc(v) {
      const dv = Math.min(v.dev, 95) / 100, reparto = v.fdev * dv / (1 - dv), base = v.costo + v.flete + v.emp + v.pauta + reparto;
      const P = m => { const q = 1 - (v.com + m) / 100; return q > .02 ? base / q : NaN; }, pv = P(v.mar);
      if (!isFinite(pv)) return { kpis: [['Precio sugerido', 'Revise los porcentajes'], ['Costo por entrega', $m(base)], ['Margen', pct(v.mar)], ['Comisiones', pct(v.com)]], html: '<p class="lectura">La suma de margen y comisiones se acerca al 100 %. Baje uno de los dos para calcular un precio.</p>', resumen: '' };
      const segs = [['Producto', v.costo, C.prod], ['Flete y empaque', v.flete + v.emp, C.otro], ['Publicidad', v.pauta, C.pauta], ['Devoluciones', reparto, C.dev], ['Comisiones', pv * v.com / 100, C.fijo], ['Le queda', pv * v.mar / 100, C.gan]].map(([n, x, c]) => ({ n, v: x, c, t: $m(Math.round(x * 100) / 100) }));
      const op = [v.mar - 5, v.mar, v.mar + 5].filter(m => m >= 0 && isFinite(P(m)));
      const f = x => $m(PAISES[pais][3] ? Math.round(x * 100) / 100 : Math.ceil(x / 100) * 100);
      return {
        kpis: [['Precio sugerido', f(pv)], ['Le queda por entrega', $m(pv * v.mar / 100)], ['Costo por entrega', $m(base)], ['Veces el costo del producto', v.costo ? num(pv / v.costo, 1) + ' veces' : 'Sin costo']],
        html: `<div class="gr"><div class="g"><h3>De qué se compone el precio</h3><p>Cada parte, en ${PAISES[pais][1]}</p>${dona(segs, pct(v.mar, 0), 'le queda')}</div>
          <div class="g"><h3>Precio según el margen</h3><p>Compare antes de decidir</p>${barras(op.map(m => ({ n: `Margen de ${pct(m)}`, v: P(m), t: f(P(m)), c: m === v.mar ? C.gan : C.otro })))}${MAS('La comparación completa va en el informe.')}</div></div>
          <p class="lectura">Vender a ${f(pv)} cubre el producto, la entrega, la publicidad y las devoluciones, y le deja ${$m(pv * v.mar / 100)} por pedido entregado. Los gastos fijos salen de ese valor.</p>`,
        resumen: `Precio sugerido ${f(pv)} con margen de ${pct(v.mar)}, costo por entrega ${$m(base)}`,
      };
    },
  },
  equilibrio: {
    intro: 'Cuántas ventas necesita para cubrir el mes y desde dónde empieza a ganar.', interes: 'consultoria', nombre: 'Punto de equilibrio',
    campos: [
      ['fijos', 'Gastos fijos del mes', '$', 4800000, 'Arriendo, equipo, plataformas, servicios.'], ['precio', 'Precio de venta promedio', '$', 89900],
      ['cv', 'Costo variable por venta', '$', 69000, 'Producto, flete, publicidad y comisiones.'], ['uds', 'Ventas entregadas hoy al mes', 'n', 320], ['meta', 'Ganancia que quiere al mes', '$', 3000000],
    ],
    calc(v) {
      const mc = v.precio - v.cv;
      if (mc <= 0) return { kpis: [['Punto de equilibrio', 'Ajuste el precio'], ['Aporte por venta', $m(mc)], ['Precio', $m(v.precio)], ['Costo variable', $m(v.cv)]], html: '<p class="lectura">El precio debe ser mayor que el costo variable para que cada venta aporte a los gastos fijos. Pruebe con otro precio o revise el costo.</p>', resumen: '' };
      const pe = Math.ceil(v.fijos / mc), pm = Math.ceil((v.fijos + v.meta) / mc), g = v.uds * mc - v.fijos, tope = Math.max(pe * 1.6, v.uds * 1.2, pm * 1.1, 10), paso = tope / 12, xs = [...Array(13)].map((_, i) => Math.round(i * paso));
      const ing = xs.map(x => x * v.precio), cos = xs.map(x => v.fijos + x * v.cv);
      return {
        kpis: [['Punto de equilibrio', `${num(pe)} ventas`], ['En dinero', $m(pe * v.precio)], ['Ventas para su meta', num(pm)], ['Resultado con sus ventas de hoy', $m(g)]],
        html: `<div class="g"><h3>Ingresos y costos según las ventas del mes</h3><p>Donde se cruzan las líneas, el negocio cubre todo. A la derecha empieza la ganancia.</p>${lineas({ series: [{ n: 'Ingresos', c: C.gan, y: ing }, { n: 'Costos totales', c: C.pauta, y: cos }], x: xs.map(x => num(x)), cada: 2, marca: { i: pe / paso, t: `Equilibrio: ${num(pe)}` }, titulo: 'Ventas: ' })}</div>
          <p class="lectura">Cada venta aporta ${$m(mc)} a los gastos fijos. ${g >= 0 ? `Hoy vende ${num(v.uds - pe)} por encima del equilibrio y gana ${$m(g)} al mes.` : `Le faltan <strong>${num(pe - v.uds)} ventas</strong> al mes para cubrir los gastos fijos, unas ${num(Math.ceil((pe - v.uds) / 26))} más por día hábil.`}</p>`,
        resumen: `Punto de equilibrio ${num(pe)} ventas (${$m(pe * v.precio)}), resultado actual ${$m(g)}`,
      };
    },
  },
  omnicanal: {
    intro: 'Si tiene tienda física, calcule cuánto puede aportar el canal digital en su primer año.', interes: 'consultoria', nombre: 'Tienda física a digital',
    campos: [
      ['tienda', 'Ventas mensuales de la tienda', '$', 45000000], ['margen', 'Margen bruto del producto', '%', 40, 'Lo que queda después de pagar la mercancía.'],
      ['meta', 'Ventas digitales al mes 12', '%', 30, 'Como porcentaje de lo que vende la tienda.'], ['pauta', 'Publicidad digital', '%', 12, 'Sobre las ventas digitales.'],
      ['envio', 'Costo de envío', '%', 9, 'Sobre las ventas que se despachan.'], ['recoge', 'Clientes que recogen en tienda', '%', 30, 'Estos pedidos no pagan envío.'],
      ['fijo', 'Gasto fijo digital al mes', '$', 900000, 'Plataforma, atención, fotos.'], ['inv', 'Inversión inicial', '$', 4000000],
    ],
    calc(v) {
      const tc = (v.margen - v.pauta - v.envio * (1 - v.recoge / 100)) / 100, m12 = v.tienda * v.meta / 100, vs = [0, ...[...Array(12)].map((_, i) => m12 * (i + 1) / 12)];
      let ac = -v.inv; const caja = vs.map((x, i) => i ? (ac += x * tc - v.fijo) : ac), mes = caja.findIndex((x, i) => i && x >= 0), ap = vs.reduce((s, x, i) => s + (i ? x * tc - v.fijo : 0), 0);
      const xs = vs.map((_, i) => i ? 'Mes ' + i : 'Inicio'), ah = m12 * v.envio * v.recoge / 1e4;
      return {
        kpis: [['Recupera la inversión', mes > 0 ? `en el mes ${mes}` : 'después del año'], ['Ventas digitales al mes 12', $m(m12)], ['Aporte del primer año', $m(ap)], ['Queda de cada 100 vendidos', num(tc * 100, 1)]],
        html: `<div class="g"><h3>Dinero acumulado del canal digital</h3><p>Descuenta la inversión inicial, la publicidad, los envíos y el gasto fijo digital.</p>${lineas({ series: [{ n: 'Acumulado', c: C.gan, y: caja }], x: xs, cada: 3, marca: mes > 0 ? { i: mes, t: `Recupera: mes ${mes}` } : null })}</div>
          <p class="lectura">${tc <= 0 ? 'Con este margen, la publicidad y los envíos se llevan el aporte del canal. Empiece por los productos de mayor margen y por el retiro en tienda.' : `Que ${pct(v.recoge)} de los clientes recoja en su local ahorra ${$m(ah)} de envíos en el mes 12 y lleva visitas a la tienda. ${mes > 0 ? `La inversión se recupera en el mes ${mes}.` : 'Para recuperar la inversión dentro del año, revise el gasto fijo o la meta de ventas.'}`}</p>`,
        resumen: `Canal digital: ${$m(m12)} al mes 12, recuperación ${mes > 0 ? 'en el mes ' + mes : 'después del año'}, tienda vende ${$m(v.tienda)}`,
      };
    },
  },
};
const PREG = [
  ['¿Sabe cuánto le cuesta vender cada producto, con envíos, devoluciones y publicidad?', ['Sí, tengo el costo completo por producto', 'Sé el costo del producto, los demás no', 'Hago un cálculo aproximado', 'Todavía no lo he calculado']],
  ['¿Sabe cuántas ventas necesita al mes para cubrir sus gastos fijos?', ['Sí, calculo mi punto de equilibrio cada mes', 'Lo estimo, sin datos exactos', 'Vendo lo que puedo y reviso al final', 'Todavía no lo he calculado']],
  ['¿Compara sus metas de venta con los resultados reales?', ['Cada semana, con un tablero', 'Una vez al mes', 'Cuando algo llama la atención', 'Aún no llevo seguimiento']],
  ['De cada 100 pedidos que le entran, ¿sabe cuántos terminan en dinero en su cuenta?', ['Sí, sé cuántos se pierden en cada paso', 'Sé cuántos se entregan, no dónde se pierden los demás', 'Solo cuento los pedidos que entran', 'Nunca lo he medido']],
  ['¿Mide sus devoluciones o cambios y conoce las razones?', ['Sí, y tengo un plan de mejora', 'Las mido, sin plan de mejora', 'Sé que existen, sin analizarlas', 'Aún no las mido']],
  ['¿Sabe cuánto gana el negocio al mes después de pagar todo?', ['Sí, tengo un estado de resultados al día', 'Sé si gané, sin la cifra exacta', 'Lo intuyo por el saldo del banco', 'Todavía no lo sé con certeza']],
];
const valores = {}, hechos = {}, vista = $('sim-vista'), panel = $('sim-panel');
let act = 'ganancia', D = { i: 0, r: [] }, ult = null;
const leer = t => { let s = String(t).replace(/[^\d.,-]/g, ''); const dec = PAISES[pais][3];
  if (/[.,]\d{1,2}$/.test(s) && (dec || !/\.\d{3}/.test(s))) { const i = Math.max(s.lastIndexOf('.'), s.lastIndexOf(',')); s = s.slice(0, i).replace(/[.,]/g, '') + '.' + s.slice(i + 1); } else s = s.replace(/[.,]/g, '');
  const x = parseFloat(s); return isFinite(x) ? Math.max(0, x) : 0; };
const escribir = (v, t) => t === '$' ? num(v, PAISES[pais][3]) : num(v, 2);

function iniciarValores() { Object.entries(SIMS).forEach(([k, s]) => { hechos[k] = new Set(); valores[k] = Object.fromEntries(s.campos.map(c => [c[0], c[2] === '$' ? deCOP(c[3]) : c[3]])); }); }
// Avance de cada pestaña: cuántos datos del ejemplo ya cambió el visitante por los suyos
function avance() {
  $$('.tabs button').forEach(b => { const k = b.dataset.sim, dg = k === 'diagnostico', n = dg ? D.r.length : hechos[k].size, t = dg ? PREG.length : SIMS[k].campos.length;
    b.classList.toggle('lleno', n >= t); b.querySelector('small').textContent = n >= t ? 'Completo' : `${n} de ${t} ${dg ? 'respuestas' : 'datos suyos'}`; b.querySelector('.av i').style.width = n / t * 100 + '%'; });
}
$$('.tabs button').forEach(b => b.insertAdjacentHTML('beforeend', '<small></small><span class="av"><i></i></span>'));
function pintarSim() {
  const s = SIMS[act], sim = $m(1).replace(/[\d.,\s]/g, '');
  vista.innerHTML = `<div class="kpis" aria-live="polite" id="kpis"></div><div class="sim-c"><div class="campos"><p>${s.intro}</p>${s.campos.map(([k, l, t, , h]) =>
    `<div class="campo${hechos[act].has(k) ? ' lleno' : ''}"><label for="c-${k}">${l}</label><div class="ent">${t === '$' ? `<span>${sim}</span>` : ''}<input id="c-${k}" data-k="${k}" data-tipo="${t}" inputmode="decimal" autocomplete="off" value="${escribir(valores[act][k], t)}">${t === '%' ? '<span class="d">%</span>' : ''}</div>${h ? `<small>${h}</small>` : ''}</div>`).join('')}</div><div class="res" id="res"></div></div>`;
  vista.querySelectorAll('input').forEach(i => {
    i.oninput = () => { let v = leer(i.value); if (i.dataset.tipo === '%') v = Math.min(v, 100); valores[act][i.dataset.k] = v; hechos[act].add(i.dataset.k); i.closest('.campo').classList.add('lleno'); avance(); calcular(); };
    i.onblur = () => { i.value = escribir(valores[act][i.dataset.k], i.dataset.tipo); };
    i.onfocus = () => i.select();
  });
  avance(); calcular(); $('lead').hidden = false;
}
function calcular() {
  const r = SIMS[act].calc(valores[act]);
  $('kpis').innerHTML = r.kpis.map(([a, b]) => `<div><span>${a}</span><b>${b}</b></div>`).join(''); $('res').innerHTML = r.html;
  ult = { sim: act, nombre: SIMS[act].nombre, resumen: r.resumen, datos: { ...valores[act], moneda: PAISES[pais][1] } };
}
function pintarDiag() {
  avance();
  const { i, r } = D;
  if (i < PREG.length) {
    $('lead').hidden = true;
    vista.innerHTML = `<div class="diag dq"><div class="dq-c"><span>Pregunta ${i + 1} de ${PREG.length}</span><div class="prog"><i style="width:${(i + 1) / PREG.length * 100}%"></i></div><h3 tabindex="-1">${PREG[i][0]}</h3></div><p class="dq-p">Toque la respuesta que más se parece a su negocio</p><div class="ops">${PREG[i][1].map((o, j) => `<button type="button" data-j="${j}" class="${r[i] === 3 - j ? 'on' : ''}"><i aria-hidden="true"></i>${o}</button>`).join('')}</div>${i ? '<button type="button" class="atras">Volver a la pregunta anterior</button>' : ''}</div>`;
    vista.querySelectorAll('.ops button').forEach(b => { b.onclick = () => {
      if (b.parentElement.dataset.ya) return; // evita que un doble toque salte una pregunta
      b.parentElement.dataset.ya = 1; vista.querySelectorAll('.ops button').forEach(x => x.classList.toggle('on', x === b));
      D.r[i] = 3 - b.dataset.j;
      // Se alcanza a ver la marca antes de pasar a la siguiente
      setTimeout(() => { if (!b.isConnected) return; D.i = i + 1; pintarDiag(); const h = vista.querySelector('h3'); if (h) h.focus({ preventScroll: true }); }, 320);
    }; });
    const a = vista.querySelector('.atras'); if (a) a.onclick = () => { D.i--; pintarDiag(); };
    return;
  }
  const p = Math.round(r.reduce((a, b) => a + b, 0) / (PREG.length * 3) * 100);
  const [lv, tx] = p >= 80 ? ['Bases sólidas', 'Su negocio ya se maneja con datos. El siguiente paso es automatizar el seguimiento y crecer con el mismo margen.']
    : p >= 55 ? ['En desarrollo', 'Tiene buena parte de la información. Falta unirla en un solo tablero para decidir cada semana con cifras.']
      : p >= 30 ? ['Por estructurar', 'Hay una oportunidad clara: conocer el costo completo y el punto de equilibrio antes de invertir más en publicidad.']
        : ['Punto de partida', 'Este es el mejor momento para ordenar los números. Con costos, equilibrio y un control semanal, el cambio se nota rápido.'];
  window.dzDiag = { pct: p, lv };
  const temas = ['Costo por producto', 'Punto de equilibrio', 'Seguimiento de metas', 'Pedidos que se cobran', 'Devoluciones', 'Resultado del mes'];
  // Qué hacer primero en cada tema y con qué simulador
  const HACER = [
    ['Sume producto, envío, devoluciones y publicidad de cada producto.', 'precio', 'Calcular mi precio'],
    ['Calcule cuántas ventas cubren sus gastos fijos del mes.', 'equilibrio', 'Calcular mi equilibrio'],
    ['Fije una meta de ganancia al mes y compárela cada semana con lo real.', 'ganancia', 'Ver mi ganancia'],
    ['Cuente cuántos pedidos pasan cada paso: confirmado, despachado, entregado y pagado.', 'ganancia', 'Ver cuánto se pierde'],
    ['Anote cada devolución con su causa y mire cuánto le cuesta.', 'ganancia', 'Medir su efecto'],
    ['Reste todos los costos y gastos a lo que vendió en el mes.', 'ganancia', 'Ver mi ganancia']];
  const NIV = ['Sin datos', 'Inicial', 'Parcial', 'Al día'], ETAPAS = ['Punto de partida', 'Por estructurar', 'En desarrollo', 'Bases sólidas'], eta = ETAPAS.indexOf(lv);
  const faltan = temas.map((n, k) => ({ n, k, v: r[k] })).filter(t => t.v < 3).sort((a, b) => a.v - b.v || a.k - b.k).slice(0, 3);
  vista.innerHTML = `<div class="diag dq dr"><div class="dr-c"><svg viewBox="0 0 120 120" role="img" aria-label="Resultado: ${p} %"><circle cx="60" cy="60" r="50"/><circle class="v" cx="60" cy="60" r="50" pathLength="100" stroke-dasharray="${p} 100" transform="rotate(-90 60 60)"${p ? '' : ' visibility="hidden"'}/><text x="60" y="70" text-anchor="middle">${p} %</text></svg>
    <div><span>Su resultado</span><h3 tabindex="-1">${lv}</h3><p>${tx}</p></div></div>
    <ol class="etapas">${ETAPAS.map((e, k) => `<li class="${k === eta ? 'on' : k < eta ? 'ya' : ''}"${k === eta ? ' aria-current="step"' : ''}>${e}</li>`).join('')}</ol>
    <div class="dr-g"><section><h4>Su avance por tema</h4>${temas.map((n, k) => `<div class="tema n${r[k]}"><b>${n}</b><span>${NIV[r[k]]}</span><i></i><i></i><i></i></div>`).join('')}</section>
    <section><h4>${faltan.length ? 'Empiece por aquí' : 'Siguiente paso'}</h4>${faltan.length ? `<ol class="dr-p">${faltan.map((t, k) => `<li><em>${k + 1}</em><div><b>${t.n}</b><p>${HACER[t.k][0]}</p><button type="button" data-ir="${HACER[t.k][1]}">${HACER[t.k][2]}</button></div></li>`).join('')}</ol>` : '<p>Ya tiene al día los seis temas. Use el simulador para probar qué pasa si vende más o cambia sus precios.</p><button type="button" class="ir" data-ir="ganancia">Probar escenarios</button>'}</section></div>
    <button type="button" class="atras">Repetir el diagnóstico</button></div>`;
  vista.querySelectorAll('[data-ir]').forEach(b => { b.onclick = () => abrir(b.dataset.ir, true); });
  vista.querySelector('.atras').onclick = () => { D = { i: 0, r: [] }; pintarDiag(); };
  ult = { sim: 'diagnostico', nombre: 'Diagnóstico del negocio', resumen: `Diagnóstico: ${p} % (${lv})`, datos: Object.fromEntries(temas.map((t, k) => [t, r[k]])) };
  $('lead').hidden = false;
}
const tabs = $$('.tabs button');
function abrir(k, bajar) {
  if (!SIMS[k] && k !== 'diagnostico') return;
  act = k; ult = null; $('lead-ok').hidden = true; $('lead-form').hidden = false;
  tabs.forEach(b => { const on = b.dataset.sim === k; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; if (on) { panel.setAttribute('aria-labelledby', b.id); const c = b.parentElement; c.scrollLeft = b.offsetLeft - c.offsetLeft - 20; } });
  k === 'diagnostico' ? pintarDiag() : pintarSim();
  if (bajar) $('simuladores').scrollIntoView();
}
tabs.forEach((b, i) => { b.onclick = () => abrir(b.dataset.sim); b.onkeydown = e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { const n = tabs[(i + d + tabs.length) % tabs.length]; abrir(n.dataset.sim); n.focus(); } }; });
$$('[data-abrir]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); abrir(a.dataset.abrir, true); }));

/* ── Contactos ───────────────────────────────────────────────────── */
// Origen de la visita (?utm_source=instagram…): se guarda con el contacto para saber qué red trae clientes
const utm = (() => { const q = new URLSearchParams(location.search), o = {}; ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content'].forEach(k => { if (q.get(k)) o[k] = q.get(k).slice(0, 80); });
  try { if (Object.keys(o).length) sessionStorage.setItem('dz_utm', JSON.stringify(o)); else return JSON.parse(sessionStorage.getItem('dz_utm') || '{}'); } catch (e) { /* sin almacenamiento */ } return o; })();
// Abre el asesor virtual (widget de bot.dizgo.app). Con texto, lo envía como primer mensaje de la persona.
function asesor(txt) {
  const b = document.querySelector('.cw-btn'), pn = document.querySelector('.cw-panel');
  if (!b || !pn) return window.open(`https://wa.me/${WA}${txt ? '?text=' + encodeURIComponent(txt) : ''}`, '_blank', 'noopener');
  if (!txt || !pn.classList.contains('open')) b.click();
  if (txt) { pn.querySelector('textarea').value = txt; pn.querySelector('.cw-send').click(); }
}
$('lead-form').addEventListener('submit', async e => {
  e.preventDefault();
  const n = $('l-nombre').value.trim(), av = $('l-aviso'), p = PAISES[pais]; const w = dzTel('l-wa'); av.textContent = '';
  if (n.length < 2) { av.textContent = 'Escriba su nombre.'; return $('l-nombre').focus(); }
  const ap = $('l-apellidos').value.trim(); if (ap.length < 2) { av.textContent = 'Escriba sus apellidos.'; return $('l-apellidos').focus(); }
  if (w.length < 7) { av.textContent = 'Escriba su número de celular completo.'; return $('l-wa').focus(); }
  const co = $('l-correo').value.trim(); if (co && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(co)) { av.textContent = 'Revise el correo o déjelo vacío.'; return $('l-correo').focus(); }
  if (!$('l-ok').checked) { av.textContent = 'Marque la autorización para poder contactarle.'; return $('l-ok').focus(); }
  const b = e.target.querySelector('button[type=submit]'), t0 = b.textContent, u = ult || {}; b.disabled = true; b.textContent = 'Enviando…';
  let ok = false;
  try {
    const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 9000);
    const r = await fetch(`${API}/api/public/leads`, { method: 'POST', signal: ctl.signal, headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nombre: `${n} ${ap}`, whatsapp: w, pais: p[0], interes: 'consultoria', acepta: true, website: $('l-web').value, herramienta: u.sim, resumen: [co && `Correo: ${co}`, u.resumen].filter(Boolean).join('. '), datos: co ? { correo: co, ...u.datos } : u.datos, utm, pagina: location.pathname }) });
    clearTimeout(tm); ok = r.ok && (await r.json()).ok === true;
  } catch (err) { ok = false; }
  b.disabled = false; b.textContent = t0;
  const wa = `https://wa.me/${WA}?text=${encodeURIComponent(`Hola, Joan. Soy ${n} ${ap}. Usé el simulador "${u.nombre}" de www.dizgo.app.\n${u.resumen || ''}\nQuiero recibir el informe en PDF con el detalle.`)}`;
  $('lead-form').hidden = true; const caja = $('lead-ok'); caja.hidden = false;
  caja.innerHTML = ok
    ? `<h3>Listo, ${esc(n.split(' ')[0])}. Su solicitud quedó guardada.</h3><p>Joan le escribe por WhatsApp para enviarle el informe. El asesor virtual puede resolver sus dudas mientras tanto.</p><div class="bs" style="margin-top:16px"><button type="button" class="b b-2" data-bot>Hablar con el asesor virtual</button></div><p style="margin-top:14px;font-size:15px">También puede <a class="enl" href="${wa}" target="_blank" rel="noopener">escribirle a Joan por WhatsApp</a> o <a class="enl" href="#agendar">elegir hora para la llamada gratuita</a>.</p>`
    : `<h3>Falta un paso, ${esc(n.split(' ')[0])}</h3><p>Envíe el resultado por WhatsApp para que Joan lo reciba. El mensaje ya va escrito.</p><div class="bs" style="margin-top:16px"><a class="b b-3" href="${wa}" target="_blank" rel="noopener">Enviar por WhatsApp</a></div>`;
  const bb = caja.querySelector('[data-bot]');
  if (bb) bb.onclick = () => { bb.disabled = true; asesor(`Hola, soy ${n} ${ap}. Mi celular es +${w}. Usé el simulador "${u.nombre}" en la página: ${u.resumen || ''}. Ya pedí el informe en PDF y quiero que me orienten.`); };
  caja.querySelector('h3').tabIndex = -1; caja.querySelector('h3').focus();
  window.dzSim = u.resumen; if (!$('ag-nombre').value) { $('ag-nombre').value = `${n} ${ap}`; ponerInd('ag-wa', $('l-wa-i').value); $('ag-wa-i').dataset.tocado = '1'; $('ag-wa').value = $('l-wa').value; if (co && $('ag-email')) $('ag-email').value = co; }
});
const urlC = s => `https://www.dizgo.app/?utm_source=${s}&utm_medium=compartir#${act === 'diagnostico' ? 'diagnostico' : 'sim-' + act}`;
$('c-wa').onclick = () => window.open(`https://wa.me/?text=${encodeURIComponent('Vender mucho no siempre es ganar. Con este simulador gratuito puede ver cuánto le queda a su negocio cada mes: ' + urlC('whatsapp'))}`, '_blank', 'noopener');
$('c-link').onclick = async e => { const b = e.currentTarget; try { await navigator.clipboard.writeText(urlC('enlace')); b.textContent = 'Enlace copiado'; } catch (x) { prompt('Copie el enlace:', urlC('enlace')); } setTimeout(() => { b.textContent = 'Copiar enlace'; }, 2500); };

/* ── Caso real y mercado ─────────────────────────────────────────── */
function fijas() {
  const cop = v => $m(v, 'COL');
  $('g-hero').innerHTML = `<div class="barra">${[['Producto, flete y recaudo', 57.8, C.prod], ['Publicidad', 28.1, C.pauta], ['Devoluciones', 4.5, C.dev], ['Queda', 9.6, C.gan]].map(([n, v, c]) => `<span ${mk(`${n}: $${num(v, 1)}`)} style="width:${v}%;background:${c}"></span>`).join('')}</div>` +
    leyenda([['Producto y envío', 57.8, C.prod], ['Publicidad', 28.1, C.pauta], ['Devoluciones', 4.5, C.dev], ['Queda', 9.6, C.gan]].map(([n, v, c]) => ({ n, c, t: '$' + num(v, 1) })));
  $('g-estado').innerHTML = dona([['Entregados', 57.7, C.gan], ['Devueltos', 9.7, C.dev], ['Cancelados', 32.6, C.otro]].map(([n, v, c]) => ({ n, v, c, t: num(v, 1) })), '57,7', 'entregados');
  const pasos = [['Ventas entregadas', 3206, C.prod], ['Producto, flete y recaudo', -1855, C.otro], ['Publicidad', -900, C.pauta], ['Devoluciones', -144, C.dev], ['Queda antes de fijos', 307, C.gan]];
  let ac = 0; const W = ancho('g-cascada', 620), chico = W < 480, bh = 14, f = chico ? 50 : 40, x0 = chico ? 1 : 200, X = v => x0 + v / 3206 * (W - x0 - 96);
  $('g-cascada').innerHTML = `<svg viewBox="0 0 ${W} ${pasos.length * f}" width="100%">${pasos.map(([n, v, c], i) => { const a = i === 4 ? 0 : v < 0 ? ac + v : 0, l = Math.abs(v); if (i < 4) ac += v; const y = i * f + (chico ? 26 : 13), t = cop(v * 1000);
    return `${i && !chico ? `<line class="ej" x1="${X(i === 4 ? v : a + l)}" x2="${X(i === 4 ? v : a + l)}" y1="${y - f + bh}" y2="${y}"/>` : ''}<text x="0" y="${chico ? y - 8 : y + 11}" style="font-size:14px;fill:var(--texto)">${n}</text><rect ${mk(`${n}: ${t}`)} x="${X(a)}" y="${y}" width="${X(l) - X(0)}" height="${bh}" rx="3" fill="${c}"/><text class="v" x="${X(a + l) + 9}" y="${y + 11}" style="font-size:13.5px">${t}</text>`; }).join('')}</svg>`;
  $('g-col').innerHTML = columnas([{ n: '2019', v: 35.8, t: '35,8' }, { n: '2024', v: 130.9, t: '130,9' }, { n: '2025', v: 145.4, t: '145,4' }], { fT: x => `$${x.t} billones` });
  $('g-cour').innerHTML = barras([['Inter Rapidísimo', 1200], ['Coordinadora', 893], ['Servientrega', 727], ['Envía', 491], ['4-72', 464], ['TCC', 413]].map(([n, v], i) => ({ n, v, t: '$' + num(v), c: i ? C.prod : C.gan })));
}

/* ── País, precios y arranque ────────────────────────────────────── */
// Servicios: precio fijo en dólares ("u75"). Planes de la app: precio en pesos, como los cobra Wompi ("89000").
// Todos se muestran en dólares y en la moneda del visitante
const enCop = t => String(t)[0] === 'u' ? Math.round(+t.slice(1) * tasa('COL') / 100) * 100 : +t;
const enUSD = v => 'USD ' + num(v / tasa('COL'));
function enLocal(v, k = pais) {
  const mo = PAISES[k][1]; if (mo === 'USD') return ''; if (mo === 'COP') return `${$m(v, 'COL')} COP`;
  const x = v / tasa('COL') * tasa(k); return `${$m(x < 1000 ? Math.round(x) : Math.round(x / 10) * 10, k)} ${mo}`;
}
window.dzPrecio = (t, k) => [enUSD(enCop(t)), enLocal(enCop(t), k)].filter(Boolean).join(' · ');
let tasaDia = '';
const unDolar = k => { const x = tasa(k); return `1 dólar = ${$m(PAISES[k][2] === 'es-CO' ? Math.round(x) : Math.round(x * 100) / 100, k)} ${PAISES[k][1]}`; };
window.dzTasa = k => PAISES[k][1] === 'USD' ? '' : `${tasaDia ? 'Tasa del ' + tasaDia : 'Tasa de referencia'}: ${unDolar(k)}`;
function precios() {
  $$('[data-usd]').forEach(e => { e.textContent = enUSD(enCop(e.dataset.usd)); });
  $$('[data-loc]').forEach(e => { e.textContent = enLocal(enCop(e.dataset.loc)); });
  $$('[data-los]').forEach(e => { e.textContent = dzPrecio(e.dataset.los, e.closest('.ag') ? $('ag-pais').value : pais); });
  const mo = PAISES[pais][1];
  const uno = unDolar(pais);
  $$('[data-tasa]').forEach(e => { e.textContent = (e.dataset.tasa === 'usd' ? 'Precio fijo en dólares.' : 'Precio fijo en pesos colombianos.') + (mo === 'USD' ? (e.dataset.tasa === 'usd' ? '' : ' El valor en dólares se actualiza cada día.') : ` ${tasaDia ? 'Tasa del ' + tasaDia : 'Tasa de referencia'}: ${uno}. La conversión se actualiza cada día.`); });
  if (window.dzResumen) dzResumen();
}
// Publicaciones de Instagram, la más reciente primero. Para agregar una: sus láminas en /assets/ig/<carpeta>/01.webp… y una línea aquí; "u" es su enlace.
const PUBS = [
  { c: 'costos-ocultos', t: 'Costos ocultos', d: 'Cinco costos ocultos del contraentrega que se comen la rentabilidad.', n: 7, u: 'https://www.instagram.com/p/DhT4C85jWkW/' },
  { c: 'whatsapp', t: 'Confirmación por WhatsApp', d: 'Cómo automatizar la confirmación de pedidos por WhatsApp.', n: 7 },
];
function publicacion(i) {
  const p = PUBS[i], c = $('carr');
  $('pubs').innerHTML = PUBS.map((x, k) => `<button type="button" data-i="${k}" class="${k === i ? 'on' : ''}" aria-pressed="${k === i}">${x.t}</button>`).join('');
  c.innerHTML = Array.from({ length: p.n }, (_, k) => `<img src="/assets/ig/${p.c}/0${k + 1}.webp" width="600" height="750" loading="lazy" alt="${p.t}, lámina ${k + 1} de ${p.n}">`).join('');
  c.scrollLeft = 0;
  $('carr-p').innerHTML = p.d + (p.u ? ` <a href="${p.u}" target="_blank" rel="noopener">Ver en Instagram</a>` : '');
}
$('pubs').onclick = e => { const b = e.target.closest('button'); if (!b) return; const i = +b.dataset.i; publicacion(i); $('pubs').children[i].focus(); };
publicacion(0);
const ops = Object.entries(PAISES).map(([k, p]) => `<option value="${k}">${p[0]}</option>`).join('');
$('pais').innerHTML = ops; $('ag-pais').innerHTML = ops;
// Celular: bandera e indicativo del país del visitante, que se pueden cambiar. [nombre, indicativo, ejemplo, bandera]
const EJ = { COL: '300 123 4567', ECU: '99 123 4567', MEX: '55 1234 5678', PER: '912 345 678', CHL: '9 1234 5678', ARG: '11 2345 6789', PAN: '6123 4567', CRI: '8312 3456', GTM: '5123 4567', PRY: '961 456 789', VEN: '412 123 4567', ESP: '612 345 678' };
const TELS = Object.fromEntries(Object.keys(EJ).map(k => [k, [PAISES[k][0], PAISES[k][5], EJ[k], document.querySelector(`#mp-l [data-p="${k}"] img`).src]]));
Object.assign(TELS, {
  BOL: ['Bolivia', '591', '71234567', 'data:image/webp;base64,UklGRhYBAABXRUJQVlA4IAoBAACwCACdASo4ACoAPrVQo0wnJL+iJXgMy/AWiWYAzBkANZs4tJy9BB5gP2A9cDTAOeq/Zn4bAVJBuWfYwOpZVwYdiJGTx9M7G7d+5Mc60QAA/srI/di+bWw5Hk9M2ZAvKGU+j0F5Qyn/0mz+Js7LcKDeVSBGWh138bx/VONq5oi/tlZ5G++9ITdZXk9cJ/wujZVVORuyqoQLcDPcvtwKP/QhSPjG7z5Qf2ehS8sU427trnsqQj4JSam8UXhwfBo88z5sD7vxO8DoTAkkyxQlx5UqXVq31CZcRgkf1fLHBzbgAZzgxt2PbNrY2u7+/5TXZpG+SUbNn7+o+HMGm7N5uTKPNAzI/7eEu2wAAA=='],
  BRA: ['Brasil', '55', '11 91234 5678', 'data:image/webp;base64,UklGRjACAABXRUJQVlA4ICQCAADQDQCdASo4ACoAPrVMoEmnJKMhLVZskOAWiWwAwCA5f/eycOFzCQX8Uv9V5wDcAfsN6yHSAf9jqAN4j/Zj0mWiCtnlk/7esvaAOU/gR2ox/zeYTOBC+k8cUmqivCEYYEbpiymHQtt7OdM8ZEAGM7fDhLbY9CpCQAD+bVQMZ0TV/rSNCDv4YER6tLDQh3/5SvG662lHCrf8FFz7GOKfg5Vp7bJlziIt9ydwLpjg03Y5FPRyqCZ+LBkgOHKxRFPkqrbQm/FcC4PxjB/JQhFgP1GsE1FW8qPSC8N5EXgptbTrJKDN6sKA72hcIC2SulhffUf5Em5kDwwRTIubJ2BzrFE/YxFOwjhFyT7kzvLrdgmqRK7/5/3eA8jBNQTrKFZ6HtT/HK8QQbjyDoowM4jVhEPbwoCkA0ZVMGwfxhewHzTCkiO84KDEu8Rt2v7KOEmBSMmsyHVJsGOy1F4DnOfgxFBcCWLLOcP3h2K+/qq0i+M9hD6Wvj/7O2V0h/1ShYfjDLNzKYwJGZ1b6msqGZ2EKIsP7aqgTcE6S8VwauAC98Afy45R0ieq02o4B+M0zWXY/lro3+dXg6ScjrxjAbX626Cne54idpln1KJJ7GidrwFrB6pku7IWvxEso+tsopK6LUF9VJyeL6zVO02njbf2U0NXAljkzaflWXo0PfdzFCFykU3L1vS2sBs3wm3IAqPMll/2X58gRaxcclIDugfvYjuYAAAAAA=='],
  CAN: ['Canadá', '1', '506 234 5678', 'data:image/webp;base64,UklGRk4BAABXRUJQVlA4IEIBAABQCACdASo4ACoAPrVKoUonJCMhqrgM+OAWiWYAyQ2hfquhVolHiA59UkQNpvJIf63WQ4zVic81ZcuzROtqJDKXIs6aOkyy7A7W+jAA/tjWfb92Bfm7lxbLxdWxmidWh+BdEtv/LQ8MbVJHiZjzX3g0oJkCUeMpsgibABo4/VPnrnyFzzsuumy6Y6t6Mk73+lpUOVuqrC7kEpRvQLVceAUA/I8d47dTqArnU6mtPieil7H5O7HMYWeZjlIQFEAFse5hnvYk2FkKSuYODrt/55TyBFgvehMSxQd/2v9j15C78uqZMzA5vmWtF4j4CzavdXCdbTvEjSdghwfgGE7RQrrGXMLl1yXK3daAyPteT8EOAnvOqe8soe+DL7SR4GtcdbDcl6t+t65rUMfKyiU0vMUkPLQtqlN4n9g9ocrRdJ04AAAA'],
  SLV: ['El Salvador', '503', '7012 3456', 'data:image/webp;base64,UklGRuIAAABXRUJQVlA4INYAAACQBgCdASo4ACoAPrVKo0unP6MhrVM7a/AWiWIAx8V/94e32AHpYb+S8/q9hQ8H2679A9ZaURpwblSpUpNAAP7ucWPhs/4P5eB+//G8f67vzmfbuYx3w0P+tXuv6X1zPaDjqUn2sphzNwfW2gc6suD/J6UWtTwrVT/ZxlpcHhDM1XskqhThoMJM1JbgrT72PdRtzJzqNuRVyCaOuP/1I42eJlh+x+p35HVRS4Hi8P+Zr/g3ZaaLppwt2mVtLUrdAwqz/wIDOz3TYvJslHToPD8la84AAAAA'],
  USA: ['Estados Unidos', '1', '201 555 0123', 'data:image/webp;base64,UklGRlwCAABXRUJQVlA4IFACAABwDQCdASo4ACoAPrVOokynJCMiKrv4AOAWiWgAxQe1k/4Ax4gH6ge//dx37Adn/dQf1WegP53MAdgTw79oMZD+dfof5LXYn6jdNBnP+qP+d7hXRsCX45XdoRK6VHFXLVOG/qRfj6Kz3po37K2YhVVqtYSn9AD+5ogzdkIcBMldEbwnSmK97FJLcyCD2k5mOcuBl0shpv2fFIvIS/WNw9TW+Dotq0RRnbDA5wRvwvh38QXsj3niuez5/G94TJsjSWnAjGqobwBCtwmsLub2GEv9MLvrY8o18r42sqeq10nv1hxnfmula10dDuq1ulEL5MdawAdIjUCraMwVUwxZL0BTSx4+j1U+1Myf+JcVlFPDxhgwsCCANVnPlcvZHvPFc9nz8ILKaX6GBgX4f8aANXFlINQbdNDDmdb+HMlDJBGqM3KU0gqJdGkp1GhPkf3X6+/RZctW4gIObbzC4MWjHQ4j3RrXnDi//HapvM/sXc4V/iCGr15rHq2ovO2iMhNkpyMNI6Cd6KWIOAOwo20GWHV2wm0RB9uev7RfZJtnNpgq85MPG1B3xxNfSTcYUWHSaH8f7gD6nMTGSZ6o6oxtrsNcryH+L2PO5KH964WIf3W86K65gyJdlsv5JguFuILlcVdeGdLVWhe+yB4UmQnKtEM5IMz2WkNG4BbcjRTeUUFceB9A3cVfotWbokOw04xm9nV2ufCNrg3UZ5Nl8hybDzoAHHwiAGmj9r9B0OICe7CtF9gU/bz4b1rfZwOOK9HTtvf/+Wh/CPR+iKh97F9ucwAA'],
  HND: ['Honduras', '504', '9123 4567', 'data:image/webp;base64,UklGRv4AAABXRUJQVlA4IPIAAABQBwCdASo4ACoAPrVOo0onJCOhqrgMAOAWiUAZkNAJMBb3QtjtzESUQmsRpjEtgS6SD7Xs/YT78l+sZaf+BDNx7LEAAP7wuR/my/5zM+hff/ggtqNrps8+zd+22/17/68E0OtT2udnMkXM3nTjC/6JmljS09upAoTCqfoN9p816MuvkppX/0JgdSz4eVQoo6QEdvhjOE49XyYfZY4rdD918TdHfz2a4hS1U5KvTJLJ2cdrngMGKou1ls4UnHEmDGUkASqcDGtAbpOR2wujFUBw+MRIjkUwLt/UAtwk2p/1dL0iaAQsAtKRmFAKEYcwAAAAAA=='],
  NIC: ['Nicaragua', '505', '8123 4567', 'data:image/webp;base64,UklGRsgAAABXRUJQVlA4ILwAAACwBgCdASo4ACoAPrVMn0onP6KhtVIIA/AWiUAZL1QKX/2xMEA9e4C35k7hE97bNuL5cce/uX/gyL7ykc+fKAD+2IY/gEf1eD9C+//JT+3ffg2UPJW05Q8v/yDHsa58LFSUcKu/+K6Qwa5YnXR8CAAFVbHSm3kTFBzSu1QtqV2n2P6uCmXh2vVYjaGxHOAIDLblZcjBGrRfDxsVWcg4/tJc8eVEMSwO2W2MiXQTuVtyypYqixfIQsEdFXcAAA=='],
  DOM: ['República Dominicana', '1', '809 234 5678', 'data:image/webp;base64,UklGRhIBAABXRUJQVlA4IAYBAAAwCACdASo4ACoAPrVIoEonJCMhtVIKAOAWiWYAsSYBXL55/N+RM2tL/15n67YG5nWzO3rEvgOJEy2GoQZRMbtG8enJrIKKcK0/AAD+9Bi2RzHlfVxPWfcZZz+nBFvJ6rgregFMq4p8LBg/6TZ/IM2ls7gLar1qLNELl/u4fyjvGlvwvP/VClAo4LWiVev+Kd5b4ClEiKOS6Rb08zzfc6LLZdMe8BkOJsI9P9F7ZEKwLBIBSxfsND1OIddpHilXZIlPwvBaC81Gr7X6LjGyznfTpXevRvZj++xf+Q0aY8orNw5EG9f/E72ZlOJyVY6XMmqqM2WXZkAjm2ZJqC+akRdXeQHoAAAA'],
  URY: ['Uruguay', '598', '94 231 234', 'data:image/webp;base64,UklGRnQBAABXRUJQVlA4IGgBAAAQCQCdASo4ACoAPrVSpE4nJCMiKBVY4OAWiWwAxemQfb/4e2rgsHrottyggNXqFlVavcFhlFLDsrdcXBhgwsDzohzU25D36c/7Z8tJWAfILsAA/viy0LYJ7GBfJ21zUwH3uLZZQQwABbh/I994hwguHF8wo+pLf6DFQC3S51ZgkNjj8oRzR4nksfVWu4/SMINEk8KfMo2fEbuIrZ1Gq+t4l8GL0AyAmgts+grdy/DV1nsoZKbQKZrMEcZXcucExt/G9VjyUD1GP/3ExuCEVel2OCJgIz1gdQL0o+ybbVfK4ipZQKhRzT9hdEeNg5UkYfrz4ej5IuqylNHc2+sRkWBMaflvvrOu514euqudczHKRux1yub7qQFA6WsFeMiS9SpPAVVm7GcPSaaPDK4aPnjgP2C4NiOQC2dhyef0IGeo9abxP/bniT/wVTcb3/0PudbSCfxatyb73c8kX98zyoqo0dwT/VpwAAA='],
  OTRO: ['Otro indicativo', '', '+ indicativo y número', ''],
});
const opsTel = Object.entries(TELS).sort((a, b) => (a[0] === 'OTRO') - (b[0] === 'OTRO') || a[1][0].localeCompare(b[1][0], 'es')).map(([k, t]) => `<option value="${k}">${t[0]}${t[1] ? ` (+${t[1]})` : ''}</option>`).join('');
function ponerInd(id, k) {
  if (!TELS[k]) k = 'OTRO';
  const [, ind, ej, img] = TELS[k], v = $(id + '-v');
  $(id + '-i').value = k; $(id).placeholder = ind ? 'Ej.: ' + ej : ej;
  v.innerHTML = (img ? `<img src="${img}" width="28" height="21" alt="">` : '') + `<b>${ind ? '+' + ind : 'Otro'}</b>`;
}
// Si pegan el número con "+", reconoce el país y deja solo el número
function separarTel(id) {
  const t = $(id).value.trim(); if (!/^(\+|00)/.test(t)) return;
  const n = t.replace(/\D/g, '').replace(/^00/, ''), act = $(id + '-i').value, va = k => TELS[k][1] && n.startsWith(TELS[k][1]);
  const k = va(act) ? act : Object.keys(TELS).filter(va).sort((a, b) => TELS[b][1].length - TELS[a][1].length || (b === 'USA') - (a === 'USA'))[0];
  if (!k) return ponerInd(id, 'OTRO');
  ponerInd(id, k); $(id).value = n.slice(TELS[k][1].length);
}
// Número completo, solo dígitos y con indicativo; vacío si está incompleto
function dzTel(id) {
  separarTel(id);
  const k = $(id + '-i').value, ind = TELS[k][1]; let n = $(id).value.replace(/\D/g, '');
  if (!ind) return n.length >= 9 && n.length <= 15 ? n : '';
  if (n.length > 10 && n.startsWith(ind) && n.length - ind.length >= 8) n = n.slice(ind.length);
  n = n.replace(/^0+/, ''); if (n.length < 7 || (k === 'COL' && n.length !== 10)) return '';
  if (k === 'ARG' && n.length === 10) n = '9' + n; // WhatsApp pide el 9 en los celulares argentinos
  return (ind + n).length <= 15 ? ind + n : '';
}
window.dzTel = dzTel;
['l-wa', 'ag-wa'].forEach(id => {
  $(id + '-i').innerHTML = opsTel;
  $(id + '-i').onchange = e => { e.target.dataset.tocado = '1'; ponerInd(id, e.target.value); $(id).focus(); };
  $(id).addEventListener('change', () => separarTel(id));
});
const MON = { COP: 'pesos colombianos', USD: 'dólares', MXN: 'pesos mexicanos', PEN: 'soles', CLP: 'pesos chilenos', ARS: 'pesos argentinos', CRC: 'colones', GTQ: 'quetzales', PYG: 'guaraníes', EUR: 'euros' };
function ponerPais(k, guardar) {
  const [np, mo, , , , ind] = PAISES[k];
  $('pais-hero').textContent = ind ? `Con valores para ${np}, en ${MON[mo]}. También funciona para otros países de Latinoamérica y España.` : `Funciona para negocios de cualquier país, con valores en ${MON[mo]}.`;
  pais = k; $('pais').value = k; if (!$('ag-pais').dataset.tocado) $('ag-pais').value = k;
  ['l-wa', 'ag-wa'].forEach(id => { if (!$(id + '-i').dataset.tocado) ponerInd(id, k); });
  if (guardar) try { localStorage.setItem('dz_pais', k); } catch (e) { /* sin almacenamiento */ }
  iniciarValores(); precios(); verMapa(k); if (SIMS[act]) pintarSim();
}
// Mapa: crecimiento de las ventas en línea en 2025. [cifra, qué mide, monto, fuente, enlace]
const MAPA = {
  COL: ['11,1 %', 'crecieron las ventas en línea en 2025', '$145,4 billones de pesos en el año', 'Cámara Colombiana de Comercio Electrónico', 'https://forbes.co/2026/02/19/tecnologia/comercio-electronico-en-colombia-alcanzo-1454-billones-en-ventas-en-2025'],
  ECU: ['14 %', 'crecieron las ventas en línea en 2025, aproximadamente', 'USD 7.000 millones en el año', 'Cámara Ecuatoriana de Comercio Electrónico', 'https://www.forbes.com.ec/negocios/los-ecuatorianos-compran-us-8000-millones-linea-n104213'],
  MEX: ['19,2 %', 'crecieron las ventas en línea en 2025', '941.000 millones de pesos mexicanos en el año', 'Asociación Mexicana de Venta Online', 'https://www.jornada.com.mx/2026/03/12/economia/020n2eco?partner=rss'],
  PAN: ['Sin dato', 'oficial reciente del crecimiento', 'Las estimaciones privadas van de USD 1.200 a 2.600 millones al año', '', ''],
  PER: ['18 %', 'crecieron las ventas en línea en el primer semestre de 2025', 'USD 8.700 millones en esos seis meses', 'Cámara Peruana de Comercio Electrónico', 'https://forbes.pe/economia-y-finanzas/2025-07-11/ventas-por-comercio-electronico-alcanzaron-los-us8-700-millones-durante-el-primer-semestre-segun-capece'],
  CHL: ['9 %', 'crecieron las ventas en línea en 2025, sin contar la inflación', 'Cerca de USD 10.000 millones en el año', 'Cámara de Comercio de Santiago', 'https://www.ccs.cl/2026/03/26/comercio-electronico-bordeo-los-us-10-mil-millones-en-2025/'],
  PRY: ['23 %', 'crecieron las ventas en línea en 2025, aproximadamente', 'Entre 7 y 10 % de las ventas del comercio minorista', 'Cámara Paraguaya de Comercio Electrónico', 'https://www.abc.com.py/economia/2026/01/07/comercio-electronico-crece-23-y-conquista-a-ocho-de-cada-10-consumidores/'],
  VEN: ['125 %', 'creció el comercio en línea en 2025, según su gremio', 'El gremio no reporta el monto', 'Cámara Venezolana de Comercio Electrónico', 'https://sports.revistafactordeexito.com/posts/70150/comercio-electronico-crecio-un-125-durante-el-2025-en-venezuela'],
  ARG: ['55 %', 'creció la facturación en línea en 2025, con inflación de 31 %', '$34 billones de pesos argentinos en el año', 'Cámara Argentina de Comercio Electrónico', 'https://mercado.com.ar/tendencias/comercio-electronico-el-estudio-anual-de-cace-midio-34-033-238-millones-en-2025'],
  GTM: ['26 %', 'de crecimiento anual proyectado hasta 2027', 'USD 2.700 millones en 2024', 'Cámara de Comercio de Guatemala, vía ICEX', 'https://www.icex.es/es/radar-icex/comercio-digital/noticias/2025/11/el-comercio-electronico-en-guatemala-crece-a-doble-digito-y-se-consolida-como-motor-economico-digital'],
  CRI: ['9 a 13 %', 'de crecimiento anual proyectado hasta 2029', 'USD 6.400 millones en 2024', 'Informe e-País de ICEX', 'https://www.icex.es/content/dam/icex/centros/costa-rica/documentos/2025/informe-epais-comercio-electronico-costa-rica-2025-resumen-ejecutivo.pdf'],
  ESP: ['20,6 %', 'creció el comercio en línea en 2025', '114.800 millones de euros en el año', 'CNMC', 'https://www.cnmc.es/prensa/comercio-electronico-20260703'],
};
function verMapa(k) {
  if (!MAPA[k]) k = 'COL';
  const [c, q, m, f, u] = MAPA[k];
  $('mp-d').innerHTML = `<h3>${PAISES[k][0]}</h3><p class="mp-c">${c}</p><p>${q}</p><p class="mp-m">${m}</p>${f ? `<p class="mp-s">Fuente: <a href="${u}" target="_blank" rel="noopener">${f}</a></p>` : ''}`;
  $$('#mp-l button').forEach(b => b.setAttribute('aria-pressed', b.dataset.p === k));
  const v = document.querySelector('.mapa-v svg');
  v.querySelectorAll('.mp').forEach(g => g.classList.toggle('on', g.dataset.p === k)); v.append(v.querySelector(`.mp[data-p="${k}"]`));
}
$$('#mp-l button').forEach(b => { b.onclick = () => verMapa(b.dataset.p); });
$$('.mapa-v .mp').forEach(g => { g.onclick = () => verMapa(g.dataset.p); });
$('pais').onchange = e => ponerPais(e.target.value, true);
$('ag-pais').onchange = e => { e.target.dataset.tocado = '1'; if (!$('ag-wa-i').dataset.tocado) ponerInd('ag-wa', e.target.value); precios(); };
fijas(); ponerPais(pais);
$('lt-n').oninput = e => { const n = +e.target.value; $('lt-v').textContent = n; $('lt-t').textContent = $m(n * 9000 * 21.9, 'COL'); };
let an = innerWidth, tr; addEventListener('resize', () => { if (innerWidth === an) return; an = innerWidth; clearTimeout(tr); tr = setTimeout(() => { fijas(); if (SIMS[act]) calcular(); }, 150); });
let tocado = false; panel.addEventListener('input', () => { tocado = true; }, { once: true });
fetch(API + '/api/tasas').then(r => r.json()).then(d => { if (d && d.rates) { tasas = d.rates; const f = new Date(d.actualizado); if (!isNaN(f)) tasaDia = f.toLocaleDateString('es-CO', { day: 'numeric', month: 'long', timeZone: 'UTC' }); precios(); if (!tocado && pais !== 'COL') ponerPais(pais); } }).catch(() => { /* quedan las tasas de respaldo */ });

function porHash() { const h = location.hash.slice(1); if (h === 'diagnostico') abrir('diagnostico', true); else if (h.startsWith('sim-')) abrir(h.slice(4), true); }
addEventListener('hashchange', porHash); abrir('ganancia'); porHash();

const mb = $('menu-b'), menu = $('menu'), cerrarMenu = () => { menu.classList.remove('on'); mb.setAttribute('aria-expanded', 'false'); };
mb.onclick = () => mb.setAttribute('aria-expanded', menu.classList.toggle('on'));
menu.addEventListener('click', e => { if (e.target.closest('a')) cerrarMenu(); });

/* ── Ayuda: reúne el asesor virtual, WhatsApp, la agenda y la app ── */
/* ── Embudo en celular: figura continua; al tocar una etapa se abre su detalle ── */
(() => {
  const L = $('emb'), M = $('emb-m'); if (!L || !M) return;
  const li = [...L.children];
  M.innerHTML = '<p>Toque una etapa para ver qué se pierde</p>' + li.map((l, i) => { const e = l.querySelector('.et'), m = l.querySelector('.me');
    return `<button type="button" aria-pressed="false" style="${e.getAttribute('style')}"><span><b>${i + 1}. ${e.querySelector('b').textContent}</b><small>${e.querySelector('span').textContent}${m ? ` <em>${m.textContent.replace(' pedidos', '')}</em>` : ''}</small></span></button>`; }).join('');
  const bs = [...M.querySelectorAll('button')];
  const ver = k => { bs.forEach((b, i) => b.setAttribute('aria-pressed', i === k)); li.forEach((l, i) => l.classList.toggle('on', i === k)); };
  bs.forEach((b, i) => { b.onclick = () => { ver(i); const r = L.getBoundingClientRect(); if (r.top + 150 > innerHeight) L.scrollIntoView({ block: 'end', behavior: 'smooth' }); }; });
  li.forEach((l, i) => { l.style.counterReset = `e ${i}`; }); // el número se conserva aunque las demás estén ocultas
  L.classList.add('toca'); ver(2); // empieza en Confirmación, donde más pedidos se pierden
})();
const ay = $('ayuda'), ab = $('ayuda-b'), cerrar = () => { ay.classList.remove('on'); ab.setAttribute('aria-expanded', 'false'); };
ab.onclick = () => { const p = document.querySelector('.cw-panel.open'); if (p) { p.classList.remove('open'); return; } ab.setAttribute('aria-expanded', ay.classList.toggle('on')); };
document.addEventListener('click', e => { if (!ay.contains(e.target)) cerrar(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') { cerrar(); cerrarMenu(); tt.classList.remove('on'); } });
ay.querySelectorAll('.ayuda-m a').forEach(a => a.addEventListener('click', cerrar));
// El widget del bot carga desde el VPS; si no responde, la opción abre WhatsApp
$('ay-bot').onclick = () => { cerrar(); asesor(); };
})();
