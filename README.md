# Demo · Citas, facturación y caja

Demo funcional para negocios de servicios pequeños de Ecuador que agendan citas y cobran: **veterinarias, consultorios odontológicos y peluquerías/spa**. Una sola aplicación con selector de giro que cambia textos, campos, servicios y datos de ejemplo.

> Datos 100 % ficticios. Todo se guarda solo en el navegador (`localStorage`). Las facturas son **simuladas y no tienen validez ante el SRI**.

## Cómo probar

1. Sirve la carpeta con cualquier servidor estático (los módulos ES no funcionan con `file://`):
   ```bash
   npx serve .   # o: python -m http.server
   ```
   En el portafolio (Next.js) basta con dejarla en `public/demos/citas-facturacion/` y abrir `/demos/citas-facturacion/index.html`.
2. Ingresa con una de estas cuentas (también aparecen en la pantalla de login):

   | Usuario | Clave | Rol | Acceso |
   |---|---|---|---|
   | `admin` | `admin123` | Administrador | Todo |
   | `recepcion` | `recep123` | Recepción | Inicio, agenda, clientes, facturación, caja, cuentas por cobrar |
   | `pro1`, `pro2`, `pro3` | `pro123` | Profesional | Su propia agenda, estado de sus citas y notas de atención |

### Recorrido sugerido (5 minutos)

1. **Agenda → Nueva cita.** Intenta agendar sobre una cita existente: el cruce de horario se bloquea. Arrastra una cita a otro espacio libre para moverla.
2. Abre una cita agendada: **Recordatorio por WhatsApp** abre `wa.me` con el mensaje listo.
3. Marca la cita como **Atendida** → **Facturar** → emite en efectivo. Verás el **RIDE** con número `001-001-000000xxx`, clave de acceso de 49 dígitos, código de barras y marca de agua. Pulsa **Imprimir RIDE** (A4).
4. Vuelve a intentar facturar la misma cita: el sistema lo impide.
5. **Facturación → Venta directa** a crédito → **Cuentas por cobrar → Abonar** un monto parcial.
6. **Caja → Registrar egreso** y luego **Cerrar caja (arqueo)**: cuenta billetes y monedas; si falta dinero se muestra el faltante y se exige una observación. La caja no se puede cerrar dos veces.
7. **Facturación → Anular con nota de crédito**: la factura no se borra; se emite la NC y se registra la devolución en caja.
8. **Reportes**: ingresos por servicio, profesional y forma de pago, inasistencias y exportación CSV.
9. Cambia el **giro** en la barra superior (Veterinaria / Odontología / Peluquería). **Configuración → Restablecer demo** vuelve a los datos de ejemplo.

## Funcionalidades

- Login demo con 3 roles y menú según permisos.
- Dashboard: citas de hoy por estado, ingresos del día y del mes, tasa de inasistencia, servicios más vendidos, efectivo en caja y saldo por cobrar.
- Agenda por día (columnas por profesional) y por semana; estados agendada → confirmada → atendida / no asistió / cancelada; duración según el servicio; horario configurable; **bloqueo de cruces**; mover con arrastrar y soltar.
- Recordatorio por WhatsApp (`https://wa.me/593…?text=…`), sin API ni envío automático.
- Clientes/pacientes: CRUD con **validación de cédula (módulo 10) y RUC** (persona natural, sociedad privada y pública), historial, citas y facturas.
  - Veterinaria: mascotas (especie, raza, edad, peso) y vacunas con próxima dosis (alerta de vencidas).
  - Odontología: historial de tratamientos con pieza dental (FDI).
  - Peluquería/Spa: preferencias del cliente y profesional asignado.
- Servicios con precio, duración y tarifa de IVA por servicio (general configurable o 0 %).
- Facturación simulada: desde cita atendida o venta directa; secuencial `001-001-000000123`; clave de acceso de 49 dígitos con la estructura del SRI y dígito verificador módulo 11; subtotales por tarifa, descuento, IVA y total; formas de pago SRI (01, 16, 19, 20) o crédito con plazo; límite de USD 50 para consumidor final; RIDE A4 imprimible con marca de agua; anulación con nota de crédito.
- Caja: apertura con fondo, ingresos automáticos por cobros y abonos, egresos manuales por categoría, cierre con arqueo por denominación y diferencia, historial de cierres imprimible.
- Cuentas por cobrar: abonos parciales, saldo por cliente, antigüedad (por vencer, 1–30, 31–60, 61–90, +90).
- Reportes con rango de fechas y exportación CSV (separador `;`, UTF-8 con BOM para Excel, protección contra inyección de fórmulas).
- Configuración: giro, datos del emisor (RUC validado, establecimiento, punto de emisión), IVA, horarios, días de atención, restablecer demo.

## Estructura

```
public/demos/citas-facturacion/
  index.html, styles.css, README.md
  js/app.js            sesión, layout, rutas por hash
  js/store.js          localStorage con versión de esquema, semilla y reset
  js/seed.js           datos de ejemplo deterministas por giro
  js/config-giros.js   textos, servicios, profesionales y reglas por giro
  js/sri.js            cédula/RUC, clave de acceso, totales e IVA
  js/dominio.js        reglas de negocio (cruces, estados, saldos, caja)
  js/fechas.js, js/ui.js
  js/modules/          dashboard, agenda, clientes, servicios, facturas, ride,
                       caja, cxc, reportes, config, graficos
```

Stack: HTML + CSS + JavaScript vanilla (módulos ES), sin compilación. Chart.js 4.4.6 por CDN con versión fija y SRI.

## Seguridad aplicada en la demo

- Ningún dato del usuario se inserta con `innerHTML`: todo pasa por `textContent` y nodos DOM.
- Content-Security-Policy restrictiva por meta tag (`default-src 'self'`, sin `unsafe-inline`, scripts solo propios y jsDelivr).
- Script de CDN con `integrity` (SRI) y `crossorigin`.
- Sin APIs externas ni claves; `referrer` desactivado.
- Validaciones: cédula/RUC, celular, correo, montos, fechas, horarios, cruces, duplicados de identificación, doble facturación de una cita, doble cierre de caja, abonos mayores al saldo, egresos mayores al efectivo disponible.
- Cambios atómicos: si una operación falla, no se guarda nada a medias.

## Diferencias con una versión de producción

| Tema | Demo | Producción |
|---|---|---|
| Datos | `localStorage` del navegador | PostgreSQL (Neon) con ORM o Payload CMS; respaldos automáticos |
| Datos de salud | Ficticios | **Datos sensibles según la LOPDP de Ecuador**: consentimiento explícito, cifrado en reposo, acceso mínimo, registro de accesos y política de privacidad |
| Autenticación | Claves visibles en el cliente | Next.js con auth real, contraseñas con argon2/bcrypt, sesiones en cookies `httpOnly`/`Secure`, rate limiting |
| Autorización | Menú por rol en el navegador | RBAC verificado en el servidor en cada operación |
| Validación | En el navegador | Esquemas zod en el servidor |
| Facturación | Simulada, sin validez | Facturación electrónica real mediante proveedor autorizado o web services del SRI, con firma electrónica (.p12) guardada como secreto en el servidor (nunca en el frontend) |
| Recordatorios | Enlace `wa.me` manual | WhatsApp Business API con opt-in del cliente |
| Auditoría | — | Registro de anulaciones, cambios de precio y cierres de caja (quién, cuándo, qué) |

> Las tarifas de IVA de la demo son referenciales (servicios de salud humana suelen gravar 0 %). Verificar con un contador antes de usar en producción.
