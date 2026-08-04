# Create Page Skill

Para crear una pantalla nueva en WGShot:

1. Decide la ruta en mobile/app/ (grupo (tabs) si es tab, ruta raíz para detalle/stack)
2. Agrega a la navegación en (tabs)/_layout.tsx si corresponde
3. Patrón: estado con hooks (useState/useEffect/useCallback) + handlers + return JSX
4. Usa componentes de mobile/components/ui/
5. Estados: loading (ActivityIndicator), empty (EmptyState), error (friendlyError)
6. Submit buttons con disabled={busy}
7. Sin comentarios en código
8. Referencia: ai/context.md, ai/ui-rules.md
