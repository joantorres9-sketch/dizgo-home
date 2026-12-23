// Genera los carruseles con la identidad de Dizgo (dizgo.app) en PNG 1080x1350
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const DIR = __dirname;
const F = (p) => 'data:font/woff2;base64,' + fs.readFileSync(path.join(DIR, 'fonts', p)).toString('base64');
const OUT = process.argv[2] || path.join(DIR, 'out');

const fontCss = `
@font-face{font-family:'Manrope';font-weight:500;src:url(${F('fontsource-manrope-5.3.2/files/manrope-latin-500-normal.woff2')})}
@font-face{font-family:'Manrope';font-weight:700;src:url(${F('fontsource-manrope-5.3.2/files/manrope-latin-700-normal.woff2')})}
@font-face{font-family:'Manrope';font-weight:800;src:url(${F('fontsource-manrope-5.3.2/files/manrope-latin-800-normal.woff2')})}
@font-face{font-family:'DM Sans';font-weight:400;src:url(${F('fontsource-dm-sans-5.3.1/files/dm-sans-latin-400-normal.woff2')})}
@font-face{font-family:'DM Sans';font-weight:500;src:url(${F('fontsource-dm-sans-5.3.1/files/dm-sans-latin-500-normal.woff2')})}
@font-face{font-family:'DM Sans';font-weight:700;src:url(${F('fontsource-dm-sans-5.3.1/files/dm-sans-latin-700-normal.woff2')})}
@font-face{font-family:'JetBrains Mono';font-weight:400;src:url(${F('fontsource-jetbrains-mono-5.3.1/files/jetbrains-mono-latin-400-normal.woff2')})}
@font-face{font-family:'JetBrains Mono';font-weight:700;src:url(${F('fontsource-jetbrains-mono-5.3.1/files/jetbrains-mono-latin-700-normal.woff2')})}
`;

const css = `
${fontCss}
:root{--bg:#05080F;--s1:#0C1120;--s2:#121929;--s3:#1A2235;--b1:rgba(255,255,255,.06);--b2:rgba(255,255,255,.11);
--gold:#E8A020;--gold2:#FFB93E;--red:#D94040;--red2:#F05C5C;--blue2:#4A9EF5;--grn:#1E9E6B;--grn2:#2DD4A0;--t1:#EDF0F7;--t2:#8B96A8;--t3:#4A5568}
*{margin:0;padding:0;box-sizing:border-box}
body{width:1080px;height:1350px;background:var(--bg);color:var(--t1);font-family:'DM Sans',sans-serif;overflow:hidden;position:relative}
.glow{position:absolute;inset:0;background:
 radial-gradient(700px 500px at 100% 0%,rgba(232,160,32,.13),transparent 70%),
 radial-gradient(600px 500px at 0% 100%,rgba(74,158,245,.07),transparent 70%)}
.grid{position:absolute;inset:0;background-image:linear-gradient(var(--b1) 1px,transparent 1px),linear-gradient(90deg,var(--b1) 1px,transparent 1px);background-size:90px 90px;mask-image:linear-gradient(180deg,rgba(0,0,0,.55),transparent 75%)}
.wrap{position:absolute;inset:0;padding:72px 80px;display:flex;flex-direction:column}
.top{display:flex;justify-content:space-between;align-items:center}
.logo{display:flex;align-items:center;gap:16px;font-family:'Manrope';font-weight:800;font-size:36px;letter-spacing:.5px}
.logo-i{width:62px;height:62px;background:var(--gold);border-radius:16px;display:flex;align-items:center;justify-content:center;font-size:24px;font-weight:800;color:#0A0D14}
.logo span{color:var(--gold)}
.count{font-family:'JetBrains Mono';font-size:26px;color:var(--t3)}
.main{flex:1;display:flex;flex-direction:column;justify-content:center}
.bot{display:flex;justify-content:space-between;align-items:center;font-size:28px;color:var(--t2);font-weight:500}
.bot .sw{color:var(--gold);font-family:'Manrope';font-weight:700}
.tag{display:inline-block;font-family:'JetBrains Mono';font-size:26px;letter-spacing:2px;text-transform:uppercase;color:var(--gold);background:rgba(232,160,32,.08);border:1px solid rgba(232,160,32,.25);padding:10px 20px;border-radius:999px;margin-bottom:36px;align-self:flex-start}
h1{font-family:'Manrope';font-weight:800;font-size:104px;line-height:1.02;letter-spacing:-2.5px}
h2{font-family:'Manrope';font-weight:800;font-size:76px;line-height:1.06;letter-spacing:-1.5px}
.g{color:var(--gold)} .r{color:var(--red2)} .gr{color:var(--grn2)}
.sub{font-size:42px;line-height:1.35;color:var(--t2);margin-top:36px;max-width:880px}
.card{background:var(--s1);border:1px solid var(--b2);border-radius:28px;padding:44px 48px}
.body{font-size:44px;line-height:1.4;color:var(--t1)}
.body b{color:var(--gold);font-weight:700}
.num{font-family:'JetBrains Mono';font-weight:700;font-size:150px;line-height:1;margin-bottom:20px}
.ico{width:96px;height:96px;border-radius:24px;display:flex;align-items:center;justify-content:center;margin-bottom:36px}
.chip{display:flex;align-items:center;gap:22px;margin-top:30px;background:var(--s2);border:1px solid var(--b1);border-radius:22px;padding:28px 34px}
.chip .k{font-family:'JetBrains Mono';font-weight:700;font-size:44px;white-space:nowrap}
.chip .v{font-size:32px;color:var(--t2);line-height:1.3}
.list{display:flex;flex-direction:column;gap:24px;margin-top:44px}
.li{display:flex;align-items:center;gap:28px;background:var(--s1);border:1px solid var(--b2);border-radius:24px;padding:30px 36px;font-size:42px;font-weight:500}
.mk{width:64px;height:64px;border-radius:50%;flex-shrink:0;display:flex;align-items:center;justify-content:center}
.btn{display:inline-flex;align-items:center;justify-content:center;background:var(--gold);color:#0A0D14;font-family:'Manrope';font-weight:800;font-size:42px;border-radius:22px;padding:32px 52px}
.row{display:flex;justify-content:space-between;align-items:center;padding:22px 0;border-bottom:1px solid var(--b1);font-size:36px}
.row:last-child{border-bottom:none}
.mono{font-family:'JetBrains Mono';font-weight:700}
.note{font-size:24px;color:var(--t3);margin-top:18px;font-family:'JetBrains Mono'}
.chat{background:#0B141A;border:1px solid var(--b2);border-radius:28px;overflow:hidden}
.chat .hd{display:flex;align-items:center;gap:20px;background:#121B22;padding:24px 32px;border-bottom:1px solid var(--b1)}
.av{width:60px;height:60px;border-radius:50%;background:var(--gold);color:#0A0D14;font-family:'Manrope';font-weight:800;font-size:24px;display:flex;align-items:center;justify-content:center}
.chat .bd{padding:32px;display:flex;flex-direction:column;gap:18px}
.bub{background:#1F2C34;border-radius:8px 24px 24px 24px;padding:26px 30px;font-size:33px;line-height:1.4;max-width:92%}
.bub small{display:block;text-align:right;font-size:22px;color:var(--t2);margin-top:8px}
.qb{background:#1F2C34;border-radius:18px;padding:22px;text-align:center;font-size:32px;font-weight:700;color:#53BDEB}
`;

// Iconos SVG lineales
const svg = (d, c, s = 52) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const I = {
  back: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/>',
  box: '<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="m3 8 9 5 9-5"/><path d="M12 13v8"/>',
  truck: '<path d="M3 6h11v10H3z"/><path d="M14 10h4l3 3v3h-7"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>',
  pin: '<path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  ok: '<path d="M20 6 9 17l-5-5"/>',
  bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  chart: '<path d="M3 3v18h18"/><path d="m7 14 4-4 3 3 5-6"/>',
};
const icoBox = (k, c, bg) => `<div class="ico" style="background:${bg}">${svg(I[k], c)}</div>`;

const frame = (inner, i, n, last = false) => `<!doctype html><html><head><meta charset="utf-8"><style>${css}</style></head><body>
<div class="glow"></div><div class="grid"></div>
<div class="wrap">
 <div class="top"><div class="logo"><div class="logo-i">DZ</div><div>DI<span>Z</span>GO</div></div><div class="count">${String(i).padStart(2,'0')} / ${String(n).padStart(2,'0')}</div></div>
 <div class="main">${inner}</div>
 <div class="bot"><div>@joan.torres.m</div>${last ? '<div class="sw">dizgo.app</div>' : '<div class="sw">Desliza &rarr;</div>'}</div>
</div></body></html>`;

const RED = 'var(--red2)', GOLD = 'var(--gold)', GRN = 'var(--grn2)';
const rbg = 'rgba(240,92,92,.10)', gbg = 'rgba(232,160,32,.10)', grbg = 'rgba(45,212,160,.10)';

const item = (n, color, bg, icon, title, body, chipK, chipV) => `
 <div class="num" style="color:${color}">${n}</div>
 <h2>${title}</h2>
 <div class="card" style="margin-top:44px"><div class="body">${body}</div></div>
 <div class="chip"><div class="k" style="color:${color}">${chipK}</div><div class="v">${chipV}</div></div>`;

const C1 = [
  `<div class="tag">Contraentrega</div>
   <h1>Tu e-commerce vende&hellip;<br><span class="g">pero &iquest;gana?</span></h1>
   <div class="sub">5 costos ocultos del contraentrega que se comen tu rentabilidad.</div>
   <div class="card" style="margin-top:56px">
     <div class="row"><span style="color:var(--t2)">Ventas del mes</span><span class="mono gr">$ 24.800.000</span></div>
     <div class="row"><span style="color:var(--t2)">Costos que no ves</span><span class="mono r">&minus; $ ???</span></div>
     <div class="row"><span>Ganancia real</span><span class="mono g">&iquest;?</span></div>
   </div>`,
  item('01', RED, rbg, 'back', 'Pedidos rechazados', 'Pagas el flete de ida&hellip; <b>y el de vuelta.</b> Un solo rechazo puede borrar la ganancia de varias ventas.', '2&times; flete', 'ida + devoluci&oacute;n, y la venta no se cobra'),
  item('02', GOLD, gbg, 'clock', 'Confirmaci&oacute;n tard&iacute;a', 'Si confirmas el pedido horas despu&eacute;s, <b>el cliente ya compr&oacute; en otro lado.</b>', 'min &gt; horas', 'confirma en minutos, no al d&iacute;a siguiente'),
  item('03', RED, rbg, 'box', 'Devoluciones por mala descripci&oacute;n', 'Fotos y textos poco claros = expectativas falsas = <b>devoluciones.</b>', 'foto + medidas', 'muestra el producto real, tama&ntilde;o y uso'),
  item('04', GOLD, gbg, 'truck', 'Novedades de transportadora', 'Horas de tu equipo persiguiendo gu&iacute;as, <b>direcciones erradas</b> y clientes que no contestan.', 'horas/semana', 'tiempo del equipo que tambi&eacute;n es costo'),
  `<div class="num" style="color:var(--red2)">05</div>
   <h2>Zonas &ldquo;rentables&rdquo; que dan p&eacute;rdida</h2>
   <div class="card" style="margin-top:44px"><div class="body">Mide la <b>efectividad de entrega por ciudad.</b> Algunas zonas venden mucho y entregan poco.</div></div>
   <div class="card" style="margin-top:30px;padding:26px 44px">
     <div class="row"><span style="color:var(--t2)">Ciudad</span><span style="color:var(--t2)">Entregados</span></div>
     <div class="row"><span>Zona A</span><span class="mono gr">88 %</span></div>
     <div class="row"><span>Zona B</span><span class="mono r">52 %</span></div>
   </div>
   <div class="note">* Ejemplo ilustrativo</div>`,
  `<h1 style="font-size:92px">&iquest;Sabes cu&aacute;nto te cuesta un pedido que <span class="g">NO</span> se entrega?</h1>
   <div class="sub">Haz el c&aacute;lculo antes de subir la pauta.</div>
   <div style="margin-top:64px;display:flex;flex-direction:column;gap:28px;align-items:flex-start">
     <div class="btn">Guarda este post</div>
     <div style="font-size:40px;color:var(--t1);font-weight:500">S&iacute;gueme para m&aacute;s <span class="g">e-commerce rentable</span></div>
   </div>`,
];

const mk = (ok) => `<div class="mk" style="background:${ok ? grbg : rbg}">${svg(ok ? I.ok : I.x, ok ? '#2DD4A0' : '#F05C5C', 36)}</div>`;

const C2 = [
  `<div class="tag">Automatizaci&oacute;n</div>
   <h1 style="font-size:96px">La decisi&oacute;n <span class="g">m&aacute;s rentable</span> de mi <span style="white-space:nowrap">e-commerce</span> no fue publicidad</h1>
   <div class="sub">Fue automatizar la confirmaci&oacute;n de pedidos por <span class="gr" style="font-weight:700">WhatsApp.</span></div>`,
  `<div class="tag" style="color:var(--red2);background:${rbg};border-color:rgba(240,92,92,.3)">Antes</div>
   <h2>Confirmar pedidos <span class="r">a mano</span></h2>
   <div class="list">
     <div class="li">${mk(false)}Confirmaci&oacute;n manual</div>
     <div class="li">${mk(false)}Horas de retraso</div>
     <div class="li">${mk(false)}Clientes que se enfr&iacute;an</div>
     <div class="li">${mk(false)}Pedidos rechazados</div>
   </div>`,
  `<div class="tag" style="color:var(--grn2);background:${grbg};border-color:rgba(45,212,160,.3)">Despu&eacute;s</div>
   <h2>Confirmaci&oacute;n <span class="gr">autom&aacute;tica</span></h2>
   <div class="list">
     <div class="li">${mk(true)}Mensaje al minuto</div>
     <div class="li">${mk(true)}Respuesta con botones</div>
     <div class="li">${mk(true)}Novedades filtradas antes de despachar</div>
   </div>`,
  `<div class="tag">Paso 1</div>
   <h2>Mensaje <span class="g">inmediato</span></h2>
   <div class="sub" style="margin-top:24px;font-size:38px">Apenas entra el pedido, el cliente recibe un WhatsApp con el resumen y su direcci&oacute;n.</div>
   <div class="chat" style="margin-top:44px">
     <div class="hd"><div class="av">TU</div><div><div style="font-size:32px;font-weight:700">Tu tienda</div><div style="font-size:24px;color:var(--grn2)">en l&iacute;nea</div></div></div>
     <div class="bd"><div class="bub">Hola Ana, recibimos tu pedido <b>#1024</b><br>Total: <b>$ 89.900</b> contraentrega<br>Direcci&oacute;n: Cra 45 #10-20, Medell&iacute;n<br>&iquest;Confirmas tu pedido?<small>10:24</small></div></div>
   </div>`,
  `<div class="tag">Paso 2</div>
   <h2>Botones de <span class="g">respuesta</span></h2>
   <div class="chat" style="margin-top:48px"><div class="bd">
     <div class="bub" style="max-width:100%">&iquest;Confirmas tu pedido <b>#1024</b>?<small>10:24</small></div>
     <div class="qb" style="color:var(--grn2)">Confirmar</div>
     <div class="qb">Corregir direcci&oacute;n</div>
     <div class="qb" style="color:var(--red2)">Cancelar</div>
   </div></div>
   <div class="sub" style="font-size:40px;color:var(--t1)">Sin llamadas. <span class="g">Sin perseguir.</span></div>`,
  `<div class="tag">El indicador</div>
   <h2>El n&uacute;mero que debes medir</h2>
   <div class="card" style="margin-top:48px;text-align:center;padding:56px 40px">
     <div class="mono g" style="font-size:96px;line-height:1">% &lt; 2 h</div>
     <div style="font-size:38px;color:var(--t2);margin-top:24px">pedidos confirmados antes de 2 horas</div>
     <div style="height:22px;background:var(--s3);border-radius:999px;margin-top:44px;overflow:hidden"><div style="width:78%;height:100%;background:linear-gradient(90deg,var(--gold),var(--grn2))"></div></div>
   </div>
   <div class="sub" style="color:var(--t1)">Lo que no se mide, <span class="g">no se mejora.</span></div>`,
  `<h1 style="font-size:92px">&iquest;Qu&eacute; proceso de tu tienda sigues haciendo <span class="g">a mano?</span></h1>
   <div style="margin-top:64px;display:flex;flex-direction:column;gap:28px;align-items:flex-start">
     <div class="btn">Cu&eacute;ntame en los comentarios</div>
     <div style="font-size:40px;color:var(--t1);font-weight:500">S&iacute;gueme para m&aacute;s <span class="g">automatizaci&oacute;n de <span style="white-space:nowrap">e-commerce</span></span></div>
   </div>`,
];

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 1 });
  for (const [name, slides] of [['dizgo-costos-ocultos', C1], ['dizgo-whatsapp', C2]]) {
    const d = path.join(OUT, name); fs.mkdirSync(d, { recursive: true });
    for (let i = 0; i < slides.length; i++) {
      await page.setContent(frame(slides[i], i + 1, slides.length, i === slides.length - 1), { waitUntil: 'load' });
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({ path: path.join(d, `${String(i + 1).padStart(2, '0')}.png`) });
    }
  }
  await browser.close();
})();
