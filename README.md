# Mercado y Comuna
Estrategia en tiempo real para celular. Corre entera en el teléfono: sin servidores, cuentas ni internet.

- Plan vigente: `PLAN.md`. Estado: `PROGRESO.md`.
- **Android:** `mercado-y-comuna.apk`, en *Releases*.
- **iPhone, sin firmar nada:** abrir la versión web en Safari → Compartir → Agregar a inicio. Después anda sin conexión.
- **iPhone, como app:** `mercado-y-comuna.ipa`, en *Releases*. Va sin firma: se instala con Sideloadly, AltStore o SideStore.

```
npm ci && npm test && npm run build
npm run muestra                      # gestos y costo por cuadro
node tools/arte.mjs                  # vuelve a generar los dibujos a partir de los modelos
node tools/sim.mjs dificultad 200
node tools/sim.mjs civs 200
```
