# WGShot Branding

- **Nombre app:** WGShot
- **Slogan:** Tu licorería, bajo control
- **Tagline:** Stock, ventas y ganancias en la palma de tu mano
- **Versión:** WGShot v1.0

## Logo

- **Logo oficial:** botella con fondo transparente. Origen: `assets/logo.png`.
- Derivados (mobile):
  - `mobile/assets/icon.png` (1024x1024) — app icon
  - `mobile/assets/adaptive-icon.png` (1024x1024, logo 720) — con margen para máscara Android
  - `mobile/assets/splash.png` — splash con `backgroundColor #ffffff`

## Tono de voz

- Cercano, de confianza, directo (español neutro).
- "Registrar entrada" = comprar/recibir mercancía.
- "Registrar salida" = vender/descontar mercancía.
- "Por agotarse" = stock bajo (≤ punto de reorden).
- "Rotación" = qué tan rápido se vende un licor.

## Moneda

- COP ($) — locale es-CO. Precios y ganancias siempre en pesos.

## Emojis del menú

| Sección | Emoji |
|---------|-------|
| Dashboard | 📊 |
| Inventario | 🍾 |
| Movimientos | 🔄 |
| Ventas | 🛒 |
| Categorías | 🏷️ |
| Reportes | 📈 |
| Ajustes | ⚙️ |

## Esquema de colores (Tailwind / NativeWind)

- **Primario:** amber-600 / amber-700 hover (`#d97706`) — botones, acentos (tono dorado/whisky)
- **Sidebar / paneles oscuros:** `#1c1917` (stone-900)
- **Superficie:** white — cards, diálogos
- **Fondo página:** `bg-[#fafaf9]` (stone-50)
- **Cards:** `rounded-xl border border-slate-100 shadow-sm`
- **Inputs:** bg-slate-50, focus:bg-white focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20
- **Entradas (compras/stock in):** emerald-600 / emerald-50 bg
- **Salidas (ventas/stock out):** rose-600 / rose-100 bg
- **Stock bajo / warning:** amber-500 (≤ reorder_point)
- **Stock crítico / peligro:** red-500
- **Ganancia / positivo:** emerald-600
- **Pérdida / negativo:** rose-600
- **Sin categoría:** orange-500 bg-orange-50

## Categorías por defecto de licores

Aguardiente, Ron, Whisky, Vodka, Tequila, Ginebra, Cerveza, Vino, Champán/Espumoso, Crema/Licor de crema, Aperitivo, Otro.
