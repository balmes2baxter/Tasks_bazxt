# Vendix Focus (PWA)

Aplicación web progresiva (**PWA**) sencilla y rápida para el trabajo diario, orientada a la **autonomía de clientes de Vendix**, el control de **tareas, notas, objetivos y meta mensual**, y el seguimiento contractual de **QUICKSS S.A.S.**

## Módulos incluidos

1. **Hoy & Daily**
   - Resumen de la **Meta Objetivo Mensual** con avance directo (`+ / −`).
   - Indicador de balance **Sistemas Autónomos vs. Operación Manual** con alerta de saturación operativa.
   - Tareas diarias con checks por pilar (*Autoservicio, Implementadores/Referidos, Marketing/Redes, Cuentas Clave/Contratos, General*).
   - Generador de Daily (`Ayer / Hoy / Bloqueante`) listo para copiar en 1 clic + historial guardado.
2. **Metas & Videos**
   - **Meta Objetivo Mensual** editable con métrica principal e hitos con checks.
   - Objetivos activos con sub-checks y barra de progreso automática.
   - Fábrica de tutoriales (YouTube + Vendix) con cambio de estado en 1 clic (`Pendiente → Grabado → Editado → Publicado`) y enlaces rápidos.
3. **Clientes Vendix**
   - Embudo (*Prospecto → Demo/Autoservicio → Implementación → Activo/Pagado*) precargado con cuentas activas.
   - **Ruta de Onboarding Autónomo de 5 pasos** (*Cuenta → Productos → Caja → Despachos → Analíticas*) por comercio.
   - Botón **Guía WA** para copiar el mensaje de seguimiento con el siguiente paso pendiente y su video tutorial.
   - Registro de aliados/implementadores, Orden de Servicio (Anexo 1) y notas de escalamiento técnico.
4. **QUICKSS S.A.S. (Comisiones)**
   - Cálculo automático: **10 % neto** cierre/renovación, **25 % neto** implementación paga aparte, **\$0** implementación incluida en plan.
   - Medidor del **tope preventivo mensual (90 % de 1 SMMLV)** con alerta de excedente.
   - Separación por **cortes quincenales (Q1 / Q2)** y cálculo de causación a **5 días hábiles sin retracto**.
   - Control de **apoyo de transporte (hasta \$50.000/mes)** con soportes y checklist de Anexos 1, 2 y 3.
5. **Notas rápidas**
   - Bloc minimalista con fijado (`Pin`), buscador, etiquetas y copia en 1 clic.

## Uso y desarrollo local

```bash
npm install
npm run dev
```

Compilar versión de producción (incluye Service Worker y Manifest PWA):

```bash
npm run build
npm run preview
```

## Publicar en GitHub Pages

El repositorio incluye el workflow `.github/workflows/deploy.yml`. Solo activa **Settings → Pages → Source: GitHub Actions** en tu repositorio de GitHub para tener la PWA desplegada por HTTPS e instalable desde el celular o computador.

## Respaldo de datos

Todos los datos se guardan automáticamente en el navegador (`localStorage`, funciona 100 % offline). Puedes exportar o restaurar un respaldo en formato `.json` desde la barra lateral.
