# Create Chart Skill

Para gráficos en WGShot (React Native):

- Usar un componente chart propio en mobile/components/charts/Chart.tsx (barras con Views de NativeWind; sin librerías pesadas salvo necesidad real)
- **Barras mensuales (meses buenos/malos):** View con altura proporcional al valor, color verde si ≥ promedio, rojo si < promedio
- **Ranking rotación:** barras horizontales con progreso relativo al máximo
- Etiquetas de eje cortas (Ene, Feb, Mar...)
- Valores formateados con fmtCOP / fmtQty
- Sin animaciones pesadas (Rápido > Bonito); transiciones suaves si son baratas
- Referencia: ai/ui-rules.md, ai/branding.md
