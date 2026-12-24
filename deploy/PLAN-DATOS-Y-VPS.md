# Dónde vive cada cosa y qué hace el VPS

## Regla principal
Hay un solo lugar para los datos de clientes: **Supabase**. El VPS ejecuta tareas; si se reinicia o se cambia, no se pierde ningún contacto.

| Pieza | Dónde vive | Qué guarda |
|---|---|---|
| Página `www.dizgo.app` | VPS (contenedor `dizgo-web`) | Archivos del sitio, copia de GitHub |
| App `app.dizgo.app` y sus API | Vercel | Nada: lee y escribe en Supabase |
| Contactos de simuladores y diagnóstico | Supabase, tabla `crm_leads` | Nombre, WhatsApp, país, resultado, red de origen, autorización |
| Reservas | Supabase, tabla `asesorias` | Fecha, servicio, tema, código |
| Asesor virtual (chatbot) | VPS | Hoy guarda sus contactos en un archivo local. Pendiente llevarlos a Supabase |
| Automatizaciones | VPS (n8n) | Flujos: pagos, recordatorios, seguimiento |
| Fotos, videos y piezas originales | Google Drive y Canva | En el sitio solo va la versión liviana |

## Recorrido de un contacto
1. Llega desde una red con un enlace marcado: `https://www.dizgo.app/?utm_source=instagram`.
2. Usa un simulador, ve su resultado y deja nombre y WhatsApp con autorización.
3. `POST /api/public/leads` lo guarda en `crm_leads` con etapa `nuevo`.
4. Aparece en el CRM del Centro DIZGO, con el resultado del simulador en las notas.
5. n8n puede avisar a Joan y programar el seguimiento.

Si la API no responde, la página ofrece enviar el resultado por WhatsApp y no afirma que quedó guardado.

## Enlaces para las redes
- Instagram: `https://www.dizgo.app/?utm_source=instagram`
- TikTok: `https://www.dizgo.app/?utm_source=tiktok`
- LinkedIn: `https://www.dizgo.app/?utm_source=linkedin`
- Un simulador directo: `https://www.dizgo.app/?utm_source=instagram#sim-precio` (`sim-ganancia`, `sim-equilibrio`, `sim-omnicanal`, `diagnostico`)

## Qué conviene poner en el VPS, en orden
1. **Contactos del chatbot a Supabase**: `LEADS_WEBHOOK_URL` del bot hacia un flujo de n8n que inserte en `crm_leads`.
2. **Aviso de contacto nuevo**: flujo de n8n que revise `crm_leads` y le escriba a Joan.
3. **Recordatorio de sesión**: 24 horas y 1 hora antes, leyendo `asesorias`.
4. **Confirmación de pagos**: webhook de Wompi que marque la reserva como pagada.
5. **Copia diaria** de los flujos de n8n y los datos del bot en un almacenamiento externo.

## Lo que no debe ir en el VPS
Bases de datos de clientes, claves dentro del repositorio ni archivos originales pesados.
