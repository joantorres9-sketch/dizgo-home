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
const aviso = t => { $('ag-aviso').textContent = t || ''; };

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
    const dias = Object.keys(E.cupos);
    if (!E.dia || !E.cupos[E.dia]) E.dia = dias[0] || null;
    if (E.slot && !(E.cupos[E.dia] || []).includes(E.slot)) E.slot = null;
    pintarDias(); pintarHoras();
  } catch (e) { if (pedido !== E.n) return; E.manual = true; }
  $('ag-auto').hidden = E.manual; $('ag-manual').hidden = !E.manual;
  resumen();
}

function pintarDias() {
  const dias = Object.keys(E.cupos);
  $('ag-dias').innerHTML = dias.length ? dias.map(d => {
    const t = new Date(d + 'T12:00:00Z'), f = o => t.toLocaleDateString('es-CO', { ...o, timeZone: 'UTC' }).replace('.', '');
    return `<button type="button" data-d="${esc(d)}" class="${d === E.dia ? 'on' : ''}" aria-pressed="${d === E.dia}"><small>${f({ weekday: 'short' })}</small><b>${t.getUTCDate()}</b><small>${f({ month: 'short' })}</small></button>`;
  }).join('') : `<p>La agenda de las próximas tres semanas está completa. Escríbale a Joan por <a href="https://wa.me/${WA}" target="_blank" rel="noopener">WhatsApp</a> y le abre un espacio.</p>`;
}
function pintarHoras() {
  const l = E.cupos[E.dia] || [];
  $('ag-horas').innerHTML = l.map(i => `<button type="button" data-i="${esc(i)}" class="${i === E.slot ? 'on' : ''}" aria-pressed="${i === E.slot}">${hora(i, TZ)}${igual(i) ? '' : `<small>${hora(i, 'America/Bogota')} Colombia</small>`}</button>`).join('');
  $('ag-tz').textContent = l.length && !igual(l[0])
    ? `Las horas están en su zona horaria (${TZ.replace(/_/g, ' ')}). Debajo, la hora de Colombia.`
    : 'Hora de Colombia. Lunes a viernes de 8 a 12 y de 2 a 6; sábados de 8 a 12.';
}

function resumen() {
  const s = SERVICIOS[E.svc], t = elegidos();
  const cuando = E.manual ? 'Se acuerda con Joan por WhatsApp' : E.slot ? fecha(E.slot, TZ) + (igual(E.slot) ? '' : ` (${hora(E.slot, 'America/Bogota')} en Colombia)`) : 'Elija día y hora';
  $('ag-resumen').innerHTML = [['Sesión', `${s.n}, ${s.d} min`], ['Fecha', cuando], [t.length > 1 ? 'Temas' : 'Tema', t.join(', ') || 'Por definir'], ['Valor', s.usd && window.dzPrecio ? dzPrecio(s.usd) : s.precio]]
    .map(([a, b]) => `<div><dt>${a}</dt><dd>${esc(b)}</dd></div>`).join('');
  $('ag-enviar').textContent = E.manual ? 'Solicitar por WhatsApp' : 'Reservar mi sesión';
}

async function reservar(ev) {
  ev.preventDefault();
  const s = SERVICIOS[E.svc], p = $('ag-pais'), v = id => $(id).value.trim();
  const f = {
    nombre: v('ag-nombre'), whatsapp: v('ag-wa'), email: v('ag-email'),
    pais: p.options[p.selectedIndex] ? p.options[p.selectedIndex].text : '', reto: v('ag-reto'),
    tiene_cuenta: $('ag-cuenta').checked, metodo_pago: s.api === 'empresarial' ? 'Por definir' : $('ag-metodo').value, website: $('ag-web').value,
  };
  const error = (t, id) => { aviso(t); if (id) $(id).focus(); };
  if (f.nombre.length < 2) return error('Escriba su nombre para reservar.', 'ag-nombre');
  if (f.whatsapp.replace(/\D/g, '').length < 7) return error('Escriba su WhatsApp con el indicativo del país; por ahí le confirmamos.', 'ag-wa');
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
  const b = $('ag-enviar'); b.disabled = true; b.textContent = 'Reservando…'; aviso('');
  try {
    const r = await fetch(`${API}/api/public/asesorias/reservar`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...f, servicio: s.api, tema: E.temas[0] || null, inicio: E.slot, zona_horaria: TZ }) });
    const d = await r.json().catch(() => ({}));
    if (r.status === 409) { E.slot = null; await cargar(); return aviso('Ese horario acaba de ocuparse. Elija otro, por favor.'); }
    if (!r.ok) throw new Error(d.error || '');
    E.ultima = { ...d, servicio: s.n }; confirmada(E.ultima, f, t);
  } catch (e) {
    aviso('La reserva no quedó guardada. ' + (e && e.message && !/fetch/i.test(e.message) ? e.message + ' ' : '') + 'Intente de nuevo o escríbale a Joan por WhatsApp.');
  } finally { b.disabled = false; resumen(); }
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
