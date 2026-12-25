/* DIZGO — agenda de asesorías.
   Va en su propio archivo: si otra parte de la página falla, la agenda sigue funcionando.
   La disponibilidad y las reservas viven en DIZGO App (Supabase, tabla asesorias); aquí solo se
   pintan los cupos y se envía la reserva, y el servidor vuelve a validar el horario.
   Si la API no responde, la solicitud sale por WhatsApp. */
(() => {
'use strict';
const API = /^(localhost|127\.0\.0\.1)$/.test(location.hostname)
  ? (new URLSearchParams(location.search).get('api') || 'http://localhost:3000')
  : 'https://app.dizgo.app';
const WA = '573244044773';
const TZ = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Bogota'; } catch (e) { return 'America/Bogota'; } })();
const $ = id => document.getElementById(id);
const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// "api" es la clave que conoce el servidor (src/lib/asesorias.ts en dizgo-app-v1). La llamada de
// orientación usa la franja de 30 minutos sin costo que ya existe allí.
const SERVICIOS = {
  orientacion: { api: 'empresarial', n: 'Llamada de orientación', d: 30, precio: 'Gratis', nota: 'Llamada de orientación gratuita' },
  diagnostico: { api: 'diagnostico', n: 'Diagnóstico Express', d: 60, precio: 'USD 75', usd: 'u75' },
  mentoria: { api: 'mentoria', n: 'Mentoría Premium, 4 semanas', d: 60, precio: 'USD 350', usd: 'u350' },
  empresarial: { api: 'empresarial', n: 'Consultoría para empresas', d: 30, precio: 'Se cotiza según el alcance', nota: 'Consultoría para empresas' },
};
const TEMAS = [
  ['rentabilidad', 'Saber si mi negocio es rentable'], ['costos', 'Costos ocultos y punto de equilibrio'],
  ['precio', 'Precio por producto'], ['fuga', 'Pedidos: de la pauta a la entrega'],
  ['caja', 'Caja, devoluciones y recaudo'], ['pauta', 'Crecer en pauta cuidando el margen'],
  ['equipo', 'Procesos, equipo e indicadores'], ['otro', 'Tienda física a digital u otro tema'],
];
// Los temas elegidos, en el orden en que se marcaron. El servidor guarda uno solo: va el primero y el resto llega en el reto.
const elegidos = () => E.temas.map(k => TEMAS.find(x => x[0] === k)[1]);
const E = { svc: 'orientacion', temas: [], dia: null, slot: null, cupos: {}, manual: false, ultima: null, n: 0 };

const hora = (iso, tz) => new Date(iso).toLocaleTimeString('es-CO', { timeZone: tz, hour: 'numeric', minute: '2-digit' });
const fecha = (iso, tz) => { const t = new Date(iso).toLocaleString('es-CO', { timeZone: tz, weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' }); return (t[0].toUpperCase() + t.slice(1)).replace(/\s([ap])\.\s?m\./, '\u00a0$1.\u00a0m.'); };
const igual = iso => hora(iso, TZ) === hora(iso, 'America/Bogota');
// En computador el botón y su aviso están también al final del formulario
const aviso = t => { for (const i of ['ag-aviso', 'ag-aviso2']) $(i).textContent = t || ''; };
const botones = (t, no) => { for (const i of ['ag-enviar', 'ag-enviar2']) { $(i).textContent = t; $(i).disabled = !!no; } };

// Lleva al formulario con el servicio ya marcado. Las secciones de arriba cambian de alto al dibujarse:
// se reajusta unas veces y se detiene si la persona se mueve
function aLaReserva() {
  const f = document.querySelector('.sv').closest('fieldset'), ver = () => f.scrollIntoView({ behavior: 'instant' });
  $('ag-form').hidden = false; $('ag-listo').hidden = true;
  let n = 0; const t = setInterval(() => { ver(); if (++n > 7) clearInterval(t); }, 200); ver();
  ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach(e => addEventListener(e, () => clearInterval(t), { once: true, passive: true }));
}

function elegir(k, bajar) {
  if (!SERVICIOS[k]) return;
  const antes = SERVICIOS[E.svc].api; E.svc = k;
  document.querySelectorAll('.sv button').forEach(b => { const on = b.dataset.svc === k; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  $('ag-pago').hidden = SERVICIOS[k].api === 'empresarial';
  if (antes !== SERVICIOS[k].api) { E.slot = null; cargar(); }
  resumen();
  if (bajar) aLaReserva();
}

async function cargar() {
  const pedido = ++E.n; // descarta respuestas viejas si se cambia rápido de servicio
  $('ag-dias').innerHTML = '<p class="tz">Consultando los horarios disponibles…</p>'; $('ag-horas').innerHTML = '';
  try {
    const r = await fetch(`${API}/api/public/asesorias/disponibilidad?servicio=${SERVICIOS[E.svc].api}`, { cache: 'no-store' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const d = await r.json(); if (pedido !== E.n) return;
    E.cupos = d.cupos || {}; E.manual = false;
    festivosEnAgenda().forEach(([k]) => { delete E.cupos[k]; });
    const dias = Object.keys(E.cupos);
    if (!E.dia || !E.cupos[E.dia]) E.dia = dias[0] || null;
    if (E.slot && !(E.cupos[E.dia] || []).includes(E.slot)) E.slot = null;
    pintarDias(); pintarHoras();
  } catch (e) { if (pedido !== E.n) return; E.manual = true; }
  $('ag-auto').hidden = E.manual; $('ag-manual').hidden = !E.manual;
  resumen();
}

// Festivos de Colombia de un año: fijos, los que pasan al lunes y los que dependen de la Pascua
function festivos(y) {
  const o = {}, iso = t => new Date(t).toISOString().slice(0, 10), DIA = 864e5;
  const fijo = (m, d, n) => { o[iso(Date.UTC(y, m - 1, d))] = n; };
  const lunes = (t, n) => { const w = new Date(t).getUTCDay(); o[iso(t + ((8 - w) % 7) * DIA)] = n; };
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), q = h + l - 7 * m + 114;
  const pascua = Date.UTC(y, Math.floor(q / 31) - 1, (q % 31) + 1);
  [[1, 1, 'Año Nuevo'], [5, 1, 'Día del Trabajo'], [7, 20, 'Independencia'], [8, 7, 'Batalla de Boyacá'], [12, 8, 'Inmaculada Concepción'], [12, 25, 'Navidad']].forEach(x => fijo(...x));
  [[1, 6, 'Reyes Magos'], [3, 19, 'San José'], [6, 29, 'San Pedro y San Pablo'], [8, 15, 'Asunción de la Virgen'], [10, 12, 'Día de la Raza'], [11, 1, 'Todos los Santos'], [11, 11, 'Independencia de Cartagena']].forEach(([k, d, n]) => lunes(Date.UTC(y, k - 1, d), n));
  [[-3, 'Jueves Santo'], [-2, 'Viernes Santo'], [43, 'Ascensión'], [64, 'Corpus Christi'], [71, 'Sagrado Corazón']].forEach(([d, n]) => { o[iso(pascua + d * DIA)] = n; });
  return o;
}
// Los festivos que caen entre hoy y el último día con cupo
function festivosEnAgenda() {
  const hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Bogota' }), dias = Object.keys(E.cupos).sort(), fin = dias[dias.length - 1] || hoy, y = +hoy.slice(0, 4);
  return Object.entries({ ...festivos(y), ...festivos(y + 1) }).filter(([d]) => d >= hoy && d <= fin).sort();
}

function pintarDias() {
  const fest = Object.fromEntries(festivosEnAgenda()), dias = Object.keys(E.cupos);
  const txt = (d, o) => new Date(d + 'T12:00:00Z').toLocaleDateString('es-CO', { ...o, timeZone: 'UTC' }).replace('.', '');
  $('ag-dias').innerHTML = dias.length ? [...dias, ...Object.keys(fest)].sort().map(d => {
    const n = fest[d], cl = n ? 'fest' : d === E.dia ? 'on' : '';
    return `<button type="button" data-d="${esc(d)}" class="${cl}" ${n ? `disabled aria-label="${txt(d, { weekday: 'long', day: 'numeric', month: 'long' })}, festivo: ${n}"` : `aria-pressed="${d === E.dia}"`}><small>${txt(d, { weekday: 'short' })}</small><b>${+d.slice(8)}</b><small>${n ? 'Festivo' : txt(d, { month: 'short' })}</small></button>`;
  }).join('') : `<p>La agenda de las próximas tres semanas está completa. Escríbale a Joan por <a href="https://wa.me/${WA}" target="_blank" rel="noopener">WhatsApp</a> y le abre un espacio.</p>`;
  $('ag-fest').innerHTML = dias.length && Object.keys(fest).length ? '<b>Festivos, sin atención:</b> ' + Object.entries(fest).map(([d, n]) => `${txt(d, { day: 'numeric', month: 'long' })} (${n})`).join(', ') + '.' : '';
}
function pintarHoras() {
  const l = E.cupos[E.dia] || [];
  $('ag-horas').innerHTML = l.map(i => `<button type="button" data-i="${esc(i)}" class="${i === E.slot ? 'on' : ''}" aria-pressed="${i === E.slot}">${hora(i, TZ)}${igual(i) ? '' : `<small>${hora(i, 'America/Bogota')} Colombia</small>`}</button>`).join('');
  $('ag-tz').innerHTML = `<b>Horario de atención, hora de Colombia</b><span>Lunes a jueves: 8 a. m. a 12 m. y 2 a 6 p. m.</span><span>Viernes: 8 a. m. a 12 m. y 2 a 5 p. m.</span><span>Sábados: 8 a. m. a 12 m.</span>${l.length && !igual(l[0]) ? `<em>Arriba ve las horas en su zona horaria (${esc(TZ.replace(/_/g, ' '))}) y, debajo de cada una, la de Colombia.</em>` : ''}`;
}

const ICONOS = {
  ses: 'M3 6h12v12H3zM15 10l6-3v10l-6-3', fec: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  tem: 'M4 5h16v11H11l-4 4v-4H4zM8 9h8M8 12h5', val: 'M12 3v18M16.5 7.5C15.5 6 14 5.5 12 5.5c-2.500 0-4.500 1.200-4.500 3.200 0 4.300 9.500 2.200 9.500 6.600 0 2-2 3.200-4.800 3.200-2.200 0-4-.8-5-2.500',
};
function resumen() {
  const s = SERVICIOS[E.svc], t = elegidos();
  const cuando = E.manual ? 'Se acuerda con Joan por WhatsApp' : E.slot ? fecha(E.slot, TZ) + (igual(E.slot) ? '' : ` (${hora(E.slot, 'America/Bogota')} en Colombia)`) : 'Elija día y hora';
  const k = $('ag-pais').value || 'COL', valor = s.usd && window.dzPrecio ? dzPrecio(s.usd, k) : s.precio, tasa = s.usd && window.dzTasa ? dzTasa(k) : '';
  $('ag-resumen').innerHTML = [['ses', 'Sesión', `${s.n}, ${s.d} min`], ['fec', 'Fecha', cuando], ['tem', t.length > 1 ? 'Temas' : 'Tema', t.join(', ') || 'Por definir'], ['val', 'Valor', valor, tasa]]
    .map(([c, a, b, n]) => `<div class="r-${c}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONOS[c]}"/></svg><dt>${a}</dt><dd>${esc(b)}${n ? `<small>${esc(n)}</small>` : ''}</dd></div>`).join('');
  botones(E.manual ? 'Solicitar por WhatsApp' : 'Reservar mi sesión');
  $('ag-duda').href = `https://wa.me/${WA}?text=${encodeURIComponent(`Hola, Joan. Tengo una duda antes de reservar: ${s.n}${t.length ? ` (${t.join('; ')})` : ''}.`)}`;
}

async function reservar(ev) {
  ev.preventDefault();
  const s = SERVICIOS[E.svc], p = $('ag-pais'), v = id => $(id).value.trim();
  const f = {
    nombre: v('ag-nombre'), whatsapp: dzTel('ag-wa'), email: v('ag-email'),
    pais: p.options[p.selectedIndex] ? p.options[p.selectedIndex].text : '', reto: v('ag-reto'),
    tiene_cuenta: $('ag-cuenta').checked, metodo_pago: s.api === 'empresarial' ? 'Por definir' : $('ag-metodo').value, website: $('ag-web').value,
  };
  const error = (t, id) => { aviso(t); if (id) $(id).focus(); };
  if (!/\S{2,}\s+\S{2,}/.test(f.nombre)) return error('Escriba sus nombres y apellidos para reservar.', 'ag-nombre');
  if (!f.whatsapp) return error('Revise su número de WhatsApp y el país de la bandera; por ahí le confirmamos.', 'ag-wa');
  f.whatsapp = '+' + f.whatsapp;
  if (f.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email)) return error('Revise su correo, o déjelo vacío.', 'ag-email');
  if (!E.manual && !E.slot) return error('Elija un día y una hora de la agenda.');
  // El servicio elegido y el resultado del diagnóstico o simulador le llegan a Joan como contexto
  const ctx = [E.temas.length > 1 && `[Temas: ${elegidos().join('; ')}]`, s.nota && `[${s.nota}]`, window.dzDiag && `[Diagnóstico web: ${window.dzDiag.pct} %, ${window.dzDiag.lv}]`, window.dzSim && `[Simulador: ${window.dzSim}]`].filter(Boolean).join('\n');
  if (ctx) f.reto = ctx + (f.reto ? '\n\n' + f.reto : ''); // primero el contexto: el servidor recorta a 1.500 caracteres
  const t = elegidos().join('; ');

  if (E.manual) {
    const txt = ['Hola, Joan. Quiero agendar: ' + s.n, 'Nombre: ' + f.nombre, 'País: ' + f.pais, 'WhatsApp: ' + f.whatsapp, f.email && 'Correo: ' + f.email, t && 'Temas: ' + t,
      `Preferencia: ${$('ag-fecha').value || 'cualquier día'}, ${$('ag-franja').value}`, f.reto && 'Mi situación: ' + f.reto].filter(Boolean).join('\n');
    window.open(`https://wa.me/${WA}?text=${encodeURIComponent(txt)}`, '_blank', 'noopener');
    return;
  }
  botones('Reservando…', true); aviso('');
  try {
    const r = await fetch(`${API}/api/public/asesorias/reservar`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...f, servicio: s.api, tema: E.temas[0] || null, inicio: E.slot, zona_horaria: TZ }) });
    const d = await r.json().catch(() => ({}));
    if (r.status === 409) { E.slot = null; await cargar(); return aviso('Ese horario acaba de ocuparse. Elija otro, por favor.'); }
    if (!r.ok) throw new Error(d.error || '');
    E.ultima = { ...d, servicio: s.n }; confirmada(E.ultima, f, t);
  } catch (e) {
    aviso('La reserva no quedó guardada. ' + (e && e.message && !/fetch/i.test(e.message) ? e.message + ' ' : '') + 'Intente de nuevo o escríbale a Joan por WhatsApp.');
  } finally { resumen(); }
}

function confirmada(d, f, t) {
  $('ag-form').hidden = true; $('ag-listo').hidden = false;
  $('ok-cuando').textContent = `${d.servicio}: ${fecha(d.inicio, TZ)}${igual(d.inicio) ? '' : ` (${hora(d.inicio, 'America/Bogota')} en Colombia)`}, ${d.duracionMin} minutos.`;
  $('ok-cod').textContent = d.codigo;
  $('ok-wa').href = `https://wa.me/${WA}?text=${encodeURIComponent(`Hola, Joan. Reservé en www.dizgo.app.\nCódigo: ${d.codigo}\nSesión: ${d.servicio}\nFecha: ${fecha(d.inicio, 'America/Bogota')} (hora Colombia)\nNombre: ${f.nombre}${t ? '\nTemas: ' + t : ''}`)}`;
  if (/^https:\/\/([a-z]+\.)?google\.com\//.test(d.google_calendar || '')) $('ok-gcal').href = d.google_calendar; else $('ok-gcal').hidden = true;
  $('agendar').scrollIntoView();
}

// Archivo .ics para Outlook y Apple Calendar
function ics() {
  const d = E.ultima; if (!d) return;
  const f = i => new Date(i).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, ''), e = t => String(t).replace(/([,;\\])/g, '\\$1');
  const t = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//DIZGO//Asesorias//ES', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'BEGIN:VEVENT',
    `UID:${d.codigo}@dizgo.app`, `DTSTAMP:${f(new Date())}`, `DTSTART:${f(d.inicio)}`, `DTEND:${f(d.fin)}`, `SUMMARY:${e('DIZGO: ' + d.servicio)}`,
    `DESCRIPTION:${e('Sesión con Joan Torres. Código ' + d.codigo + '. El enlace de Microsoft Teams llega por WhatsApp al confirmar.')}`,
    'LOCATION:Microsoft Teams', 'BEGIN:VALARM', 'TRIGGER:-PT30M', 'ACTION:DISPLAY', 'DESCRIPTION:Sesión DIZGO en 30 minutos', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type: 'text/calendar;charset=utf-8' })); a.download = `dizgo-${d.codigo}.ics`; document.body.append(a); a.click(); a.remove();
}

$('ag-temas').innerHTML = TEMAS.map(([k, l]) => `<button type="button" data-k="${k}" aria-pressed="false">${l}</button>`).join('');
$('ag-temas').onclick = e => { const b = e.target.closest('button'); if (!b) return; const k = b.dataset.k, on = !E.temas.includes(k); E.temas = on ? [...E.temas, k] : E.temas.filter(x => x !== k); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); resumen(); };
$('ag-dias').onclick = e => { const b = e.target.closest('button'); if (!b) return; E.dia = b.dataset.d; E.slot = null; $('ag-dias').querySelectorAll('button').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); pintarHoras(); resumen(); };
$('ag-horas').onclick = e => { const b = e.target.closest('button'); if (!b) return; E.slot = b.dataset.i; pintarHoras(); aviso(''); resumen(); };
document.querySelectorAll('.sv button').forEach(b => { b.onclick = () => elegir(b.dataset.svc); });
document.querySelectorAll('a[data-servicio]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); history.replaceState(null, '', '#agendar'); elegir(a.dataset.servicio, true); const t = a.dataset.tema; if (t && !E.temas.includes(t)) document.querySelector(`#ag-temas [data-k="${t}"]`).click(); }));
window.dzResumen = resumen;
$('ag-form').addEventListener('submit', reservar);
$('ok-ics').onclick = ics;
$('ok-otra').onclick = () => { $('ag-listo').hidden = true; $('ag-form').hidden = false; E.slot = null; cargar(); };
$('ag-fecha').min = new Date().toISOString().slice(0, 10);
elegir('orientacion'); cargar();
// Llegada desde /servicios/ con un servicio elegido
elegir(new URLSearchParams(location.search).get('servicio'), true);
})();
