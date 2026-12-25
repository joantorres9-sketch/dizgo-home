// Página /servicios/: muestra el precio en la moneda del visitante, igual que la página principal
(() => {
  const M = { COP: ['es-CO', 0], MXN: ['es-MX', 0], PEN: ['es-PE', 0], CLP: ['es-CL', 0], ARS: ['es-AR', 0], CRC: ['es-CR', 0], GTQ: ['es-GT', 0], PYG: ['es-PY', 0], EUR: ['es-ES', 0] };
  const P = { COL: 'COP', MEX: 'MXN', PER: 'PEN', CHL: 'CLP', ARG: 'ARS', CRI: 'CRC', GTM: 'GTQ', PRY: 'PYG', ESP: 'EUR', EUR: 'EUR' };
  const Z = { Bogota: 'COP', Lima: 'PEN', Santiago: 'CLP', Punta_Arenas: 'CLP', Costa_Rica: 'CRC', Guatemala: 'GTQ', Asuncion: 'PYG', Mexico_City: 'MXN', Monterrey: 'MXN', Cancun: 'MXN', Merida: 'MXN', Tijuana: 'MXN', Hermosillo: 'MXN', Chihuahua: 'MXN', Mazatlan: 'MXN', Buenos_Aires: 'ARS' };
  let mo = 'USD';
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '', g = localStorage.getItem('dz_pais');
    mo = g ? P[g] || 'USD' : tz.startsWith('America/Argentina/') ? 'ARS' : tz.startsWith('Europe/') || tz === 'Atlantic/Canary' ? 'EUR' : Z[tz.split('/').pop()] || 'USD';
  } catch (e) { /* queda en dólares */ }
  const nota = document.querySelector('[data-tasa]'); nota.textContent = 'Precios fijos en dólares.';
  if (mo === 'USD') return;
  fetch('https://app.dizgo.app/api/tasas').then(r => r.json()).then(d => {
    const t = d.rates && d.rates[mo]; if (!t) return;
    document.querySelectorAll('[data-loc]').forEach(e => {
      const cop = Math.round(+e.dataset.loc.slice(1) * d.rates.COP / 100) * 100, x = cop / d.rates.COP * t, v = mo === 'COP' ? cop : x < 1000 ? Math.round(x) : Math.round(x / 10) * 10;
      e.textContent = new Intl.NumberFormat(M[mo][0], { style: 'currency', currency: mo, currencyDisplay: 'narrowSymbol', maximumFractionDigits: 0, minimumFractionDigits: 0 }).format(v).replace(/^\$\s/, '$') + ' ' + mo;
    });
    const f = new Date(d.actualizado);
    const uno = new Intl.NumberFormat(M[mo][0], { style: 'currency', currency: mo, currencyDisplay: 'narrowSymbol', maximumFractionDigits: t < 100 ? 2 : 0, minimumFractionDigits: 0 }).format(t).replace(/^\$\s/, '$');
    nota.textContent += ` Tasa del ${f.toLocaleDateString('es-CO', { day: 'numeric', month: 'long', timeZone: 'UTC' })}: 1 dólar = ${uno} ${mo}. La conversión se actualiza cada día.`;
  }).catch(() => { /* quedan los dólares */ });
})();
