# Vendix Focus (PWA)

Aplicación web progresiva (**PWA**) minimalista para anotar y tachar tareas/metas, marcar tu **Target mensual cumplido** y calcular al instante tu porcentaje según el contrato con **QUICKSS S.A.S.** cuando alguien hace un pago.

## 3 vistas simples

1. **Hoy**
   - **Target del mes** editable con progreso (`− / +`) y botón directo **Marcar cumplido**.
   - Resumen rápido de **tus comisiones acumuladas del mes** vs. tope QUICKSS (90 % de 1 SMMLV).
   - **Checklist rápido** para anotar y tachar tareas/metas en 1 clic + **Notas rápidas** al lado.
2. **Pagos (%)**
   - Registro instantáneo: escribes quién pagó, cuánto pagó (con opción **Incluye IVA 19 %** para sacar la base neta automáticamente) y eliges en 1 clic:
     - **Plan nuevo / Renovación (10 % neto)**
     - **Implementación aparte (25 % neto)**
     - **Incluida en plan (0 %)**
   - Te muestra **tu ganancia al instante**, fecha de causación (**5 días hábiles sin retracto**), corte quincenal (**Q1** días 1–15 / **Q2** días 16–fin), medidor del **tope mensual (90 % SMMLV)**, **apoyo de transporte (\$50.000/mes)** y checks de **Anexos 1, 2 y 3**.
   - Tacha cada pago cuando ya te lo hayan liquidado.
3. **Clientes**
   - Lista liviana de tus comercios para tachar los activos/cerrados y botón directo **`$ Pago`** que precarga ese cliente en la calculadora de comisiones.

## Desarrollo y publicación

```bash
npm install
npm run dev
npm run build
```

Incluye workflow automático de GitHub Pages (`.github/workflows/deploy.yml`). En GitHub → **Settings → Pages → Source: GitHub Actions** queda publicada por HTTPS lista para instalar como PWA.
