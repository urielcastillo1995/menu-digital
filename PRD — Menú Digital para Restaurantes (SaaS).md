# PRD — Menú Digital para Restaurantes (SaaS)

Nov 25, 2026 · @Uriel

Plataforma SaaS multi-tenant donde un restaurante publica un menú digital mobile-first, y el comensal explora, filtra, pregunta a un asistente de IA, ordena y paga desde su teléfono. El restaurante gestiona menú, marca, pedidos y analítica desde un panel propio y paga una suscripción mensual o anual, con prueba gratuita de 10 días. La Fase 1 incluye pedido y pago (en mesa, para llevar y a domicilio); el mercado inicial es México.

## Objetivos y propuesta de valor

La plataforma crea valor en tres frentes a la vez.

**Para el comensal**

- Menú visual con foto y video real de cada platillo; cards que giran para ver ingredientes.
- Filtros por dieta (vegetariano, sin gluten, sin frutos secos) y matriz de alérgenos.
- Menú en su idioma y precios en su moneda.
- Asistente de IA que resuelve dudas y recomienda qué pedir.
- Ordena y paga desde la mesa, sin esperar al mesero.

**Para el restaurante**

- Actualiza menú, precios y disponibilidad en segundos, sin reimprimir.
- Vende más con recomendaciones, combos y upselling del asistente.
- Analítica de qué ve, filtra y pregunta el comensal.
- Recibe el dinero de sus pedidos directo en su propia cuenta.

**Para la plataforma (tu negocio)**

- Ingreso recurrente por suscripción mensual o anual.
- Bajo costo marginal por restaurante gracias a la arquitectura multi-tenant.
- Diferenciadores premium (IA, video, multi-idioma) que empujan a los planes altos.

## Alcance y fases

**Fase 1 — MVP comercial** (lo que se construye primero):

- Menú digital mobile-first con categorías, cards giratorias, foto y video.
- Etiquetas dietéticas, matriz de alérgenos y filtros.
- 5 idiomas con traducción automática por IA; convertidor de moneda con tasas en vivo.
- Asistente de IA (chatbot) sobre el menú.
- Pedido y pago: en mesa (QR), para llevar y a domicilio.
- Panel de administración del restaurante (menú, marca, media, horarios, disponibilidad).
- Suscripciones mensual/anual con prueba gratuita de 10 días.
- Analítica básica para el restaurante.

**Fase 2 — evolución:**

- Programa de lealtad y base de clientes (opt-in).
- Multi-sucursal avanzada; menús por horario y temporada automáticos.
- Reseñas y encuesta de satisfacción (NPS) por platillo.
- Comanda en cocina (KDS) e integración con POS.
- Procesadores adicionales (Clip, Conekta) y pagos MSI, OXXO y SPEI ampliados.
- Notificaciones push e instalación como app (PWA avanzada).

## Roles y permisos

La autorización se valida en el servidor y ningún restaurante puede acceder a datos de otro (aislamiento multi-tenant estricto).

| Rol | Quién es | Capacidades principales |
| --- | --- | --- |
| SUPER\_ADMIN | Tú, dueño de la plataforma | Gestiona restaurantes/tenants, planes y precios, suscripciones, soporte, métricas globales; activa o suspende cuentas |
| RESTAURANT\_ADMIN | Dueño del restaurante | Configura marca y menú, precios, media, horarios, promociones; conecta su procesador de pago; ve su analítica; gestiona a su staff |
| STAFF | Personal del restaurante | Permisos acotados: ver y gestionar pedidos entrantes, marcar agotados; sin acceso a facturación ni pagos |
| GUEST / COMENSAL | Cliente final | Sin cuenta; entra por QR o enlace; explora, filtra, pregunta al asistente, ordena y paga; cuenta opcional para historial y favoritos |

## Modelo de negocio y planes

Suscripción SaaS mensual o anual (la anual con descuento, equivalente a \~2 meses gratis), con prueba gratuita de 10 días. Cada restaurante conecta su propia cuenta de pago y recibe el dinero de sus pedidos; la plataforma solo cobra la suscripción. Los precios son tentativos y se definen más adelante.

| Característica | Básico | Pro | Premium |
| --- | --- | --- | --- |
| Precio/mes (tentativo) | $ | $$ | $$$ |
| Productos y categorías | Limitado | Ilimitado | Ilimitado |
| Foto por producto | Sí | Sí | Sí |
| Video por producto | — | Sí | Sí |
| Idiomas | 2 | 5 | 5 |
| Convertidor de moneda | — | Sí | Sí |
| Chatbot IA | — | Básico | Avanzado |
| Pedido y pago | Sí | Sí | Sí |
| Analítica | Básica | Completa | Completa + exportable |
| Sucursales | 1 | 1 | Varias |
| Dominio propio | — | — | Sí |
| Soporte | Email | Prioritario | Dedicado |

La prueba de 10 días da acceso al plan Pro; al terminar, el restaurante elige plan o baja a uno limitado.

## Experiencia del comensal (front-end)

**Acceso.** El comensal escanea un QR (en la mesa o general) o abre un enlace; no necesita cuenta. Puede elegir idioma y moneda desde el inicio.

**Home del restaurante.** Banner superior, logo, colores y tipografía de la marca; acceso rápido a categorías (bebidas, platos fuertes, postres, para compartir, etc.) y un buscador.

**Cards de producto.** Cada platillo es una tarjeta con foto o video. Al tocarla, la tarjeta gira y muestra en el reverso los ingredientes y lo que incluye (ej. carne, queso, lechuga, tomate, salsa de la casa). La imagen puede ser video para dar referencia real de lo que se va a comer.

**Etiquetas y filtros dietéticos.** Íconos visibles para vegetariano, sin gluten, contiene frutos secos, picante, etc., con una matriz de alérgenos. El comensal filtra el menú por estas condiciones (solo veggie, sin frutos secos, sin gluten).

**Badges.** Distintivos como “Más vendido”, “Recomendado del chef”, “Nuevo” y nivel de picante para guiar al indeciso.

**Extras de valor.** Favoritos (arma tu selección antes de pedir), estado “agotado” en tiempo real (platillo atenuado), y modo accesible (texto grande / alto contraste).

## Flujo de pedido y pago

**Tipos de pedido** (los tres soportados):

- **En mesa:** el QR identifica la mesa; el comensal pide y paga desde ahí, el pedido llega al staff con el número de mesa.
- **Para llevar (pickup):** elige hora de recogida; paga en línea y recoge en mostrador.
- **A domicilio (delivery):** captura dirección; requiere zonas de entrega, costo de envío y tiempo estimado.

**Flujo:**

1. El comensal agrega platillos al carrito, con notas por platillo (ej. sin cebolla).
2. Revisa el carrito, elige tipo de pedido y agrega propina (porcentajes sugeridos configurables).
3. Paga en línea; recibe confirmación y puede seguir el estado del pedido.
4. El pedido entra al tablero del restaurante y cambia de estado (recibido → en preparación → listo → entregado).

**Procesadores de pago.** Capa de pagos agnóstica con adaptadores; Fase 1 soporta **Stripe** y **Mercado Pago**, y cada restaurante conecta su propia cuenta y recibe el dinero directo (modelo Connect / split). La plataforma no retiene el dinero del pedido. Para México se contempla soportar meses sin intereses (MSI) y, más adelante, OXXO y SPEI. El manejo de datos de tarjeta queda del lado del procesador (sin almacenar tarjetas).

**Métodos de pago por tipo de pedido:**

- **En mesa (consumo en el restaurante):** tarjeta de crédito o débito, transferencia o efectivo. El efectivo y la transferencia manual se marcan en la app y el staff confirma el cobro en caja.
- **A domicilio:** pago contra entrega (efectivo o tarjeta al recibir) o pago dentro de la app con transferencia o tarjeta de crédito/débito.
- **Para llevar (pickup):** tarjeta de crédito o débito, transferencia o efectivo (mismo esquema que en mesa).

## Panel de administración del restaurante

Desde un solo panel, el RESTAURANT\_ADMIN controla todo su negocio:

- **Menú:** crear categorías y productos; precio, descripción, ingredientes, etiquetas y alérgenos; orden de aparición; marcar disponible/agotado.
- **Media:** subir foto y video por producto; recorte y optimización automática.
- **Marca:** logo, banner, colores, tipografía, información del negocio, horarios y redes sociales.
- **Idiomas:** revisar y editar las traducciones generadas por IA.
- **Pedidos:** tablero en vivo de pedidos entrantes, cambio de estado e historial.
- **Promociones:** combos, descuentos y happy hour programables.
- **Pagos:** conectar su procesador (Stripe / Mercado Pago) y ver sus liquidaciones.
- **Analítica:** productos más vistos y filtrados, preguntas al chatbot, horas pico, ticket promedio.
- **Staff:** invitar personal con permisos acotados.
- **Suscripción:** ver y cambiar su plan y facturación de la plataforma.

## Chatbot inteligente (IA)

Asistente que responde preguntas del comensal usando los datos reales del menú (técnica RAG: recupera la información del producto y genera la respuesta sobre ella).

**Qué puede responder:**

- Ingredientes de un platillo (“¿qué trae la hamburguesa de la casa?”).
- Filtros (“¿qué productos son veggie?”, “¿cuáles no tienen frutos secos?”).
- Recomendaciones (“¿qué me recomiendas para mi primera vez?”) y maridajes.
- Dudas de alérgenos y porciones.

**Límites y control:** responde solo sobre el restaurante y su menú, no inventa datos que no existan, y contesta en el idioma del comensal. Si no sabe algo, lo dice y ofrece alternativas.

**Costos:** cada consulta tiene un costo de IA; se controla con caché de respuestas frecuentes y límites por plan (por eso el chatbot avanzado vive en los planes altos). Entrada por texto en Fase 1; voz como mejora futura.

## Internacionalización: idiomas y monedas

**Idiomas (5 de inicio):** español, inglés, francés, alemán y portugués. El admin captura cada producto en su idioma base y la IA traduce automáticamente a los demás; puede editar cualquier traducción a mano (override) desde el panel. Así nadie tiene que llenar 5 idiomas manualmente.

**Moneda.** Cada restaurante tiene una moneda base. El convertidor usa tasas de cambio en vivo (vía API de FX) para mostrar los precios en la moneda que elija el comensal. Importante: la conversión se muestra como **referencia** y el cobro se realiza en la moneda local del restaurante, para no romper los precios psicológicos ni generar diferencias por el tipo de cambio. El redondeo es configurable.

## Modelo de datos (entidades principales)

- **Restaurante (tenant):** datos del negocio, marca (logo, colores), subdominio, moneda base, plan, procesador conectado.
- **Usuario:** admin o staff, con su rol y permisos.
- **Suscripción:** plan, periodicidad (mensual/anual), estado, inicio de prueba, próximo cobro.
- **Categoría:** nombre, orden, pertenece a un restaurante.
- **Producto:** nombre, descripción, precio, ingredientes, etiquetas, alérgenos, disponibilidad; pertenece a una categoría.
- **Traducción:** texto por producto e idioma (origen IA o editado).
- **Media:** foto o video ligado a un producto.
- **Mesa:** identifica el QR para pedidos en mesa.
- **Pedido:** tipo (mesa/pickup/delivery), estado, items, subtotal, propina, total, datos de entrega.
- **ItemPedido:** producto, cantidad, notas, precio al momento.
- **Pago:** procesador, estado, referencia, monto.
- **EventoAnalítica:** vistas, filtros y preguntas, para la analítica del restaurante.

Todas las entidades de negocio cuelgan de un restaurante (tenant) y se aíslan por él.

## Arquitectura y stack técnico recomendado

*Propuesta tentativa, abierta a tu preferencia técnica.*

- **Multi-tenant:** una base de datos con `tenant_id` y aislamiento por fila (RLS), de modo que ningún restaurante vea datos de otro.
- **Subdominio por restaurante** (ej. `restaurante.tudominio.com`) y opción de dominio propio en el plan Premium.
- **Front-end:** Next.js (React), mobile-first y PWA, para carga rápida en celular.
- **Back-end:** Node.js (NestJS o las API de Next) con PostgreSQL.
- **Media:** almacenamiento + CDN (ej. S3 o Cloudflare R2) con transcodificación y compresión de video.
- **Pagos:** capa agnóstica con adaptadores para Stripe y Mercado Pago; suscripciones con Stripe Billing.
- **IA:** API de un LLM con RAG (embeddings + base vectorial del menú) para el chatbot, y servicio de traducción automática para los idiomas.
- **Monedas:** API de tipos de cambio en vivo.
- **Auth:** autenticación y autorización validadas en el servidor.

## Requisitos no funcionales

- **Rendimiento:** carga rápida en móvil incluso con mala señal; imágenes optimizadas, video con carga diferida y autoplay silenciado; PWA con caché.
- **Seguridad:** aislamiento estricto entre tenants, autorización en servidor; el manejo de tarjetas queda del lado del procesador (sin almacenar datos de tarjeta).
- **Accesibilidad:** modo de texto grande y alto contraste, navegación por teclado, contraste AA.
- **SEO:** cada menú indexable para que el restaurante aparezca en Google.
- **Disponibilidad:** respaldos y límites por plan (media y consultas de IA).
- **Privacidad:** cumplimiento con la LFPDPPP (México) y consentimiento para datos de clientes.

## Métricas de éxito (KPIs)

**Para la plataforma (tu negocio):**

- Ingreso recurrente (MRR/ARR) y crecimiento mes a mes.
- Restaurantes activos y conversión de prueba a plan de pago.
- Churn (cancelaciones) y relación LTV/CAC.

**Para el restaurante:**

- Vistas del menú y platillos más vistos y filtrados.
- Número de pedidos y ticket promedio.
- Tasa de conversión de visita a pedido.
- Uso del chatbot y preguntas frecuentes.

## Roadmap por sprints

Orden tentativo; se puede reordenar (por ejemplo, adelantar pedido y pago si es la prioridad comercial).

| Sprint | Entregable | Incluye |
| --- | --- | --- |
| 0 | Fundaciones | Multi-tenant, auth y roles, subdominios, esqueleto de datos |
| 1 | Menú núcleo | Categorías, productos, foto, cards giratorias, panel admin básico |
| 2 | Front del comensal | Home con marca, filtros dietéticos, buscador, badges, favoritos |
| 3 | Idiomas y moneda | Traducción IA editable, convertidor con tasas en vivo |
| 4 | Video y media | Subida y transcodificación de video, CDN |
| 5 | Pedido y pago | Carrito, mesa/pickup/delivery, Stripe + Mercado Pago, propina |
| 6 | Chatbot IA | RAG sobre el menú, recomendaciones |
| 7 | Suscripciones | Planes, prueba de 10 días, cobro, límites por plan |
| 8 | Analítica | Tablero para el restaurante, eventos |
| 9 | Pulido y lanzamiento | QA, rendimiento, onboarding, SEO |

## Decisiones pendientes y preguntas abiertas

- **Procesador principal:** ¿Stripe y Mercado Pago ambos en Fase 1, o uno primero? (recomendado: ambos, con adaptador agnóstico).
- **Nombre y marca** del producto.
- **Precios** exactos de cada plan y si la prueba de 10 días pide tarjeta.
- **Delivery:** ¿reparto propio del restaurante o integración con repartidores? Definir zonas y costo de envío.
- **Facturación (CFDI):** ¿para el restaurante, para el comensal, o ninguno por ahora?
- **Impuestos (IVA):** ¿incluidos o desglosados en el menú?
- **Propina:** porcentajes sugeridos por defecto.
- **Chatbot:** alcance por plan y presupuesto de IA.
- **Stack técnico:** confirmar la propuesta o indicar preferencia.
- **Cuenta del comensal:** ¿opcional para historial y favoritos persistentes?
