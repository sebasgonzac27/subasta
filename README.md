# Gran Subasta de la Novena

Subasta familiar con billetes de juego: panel del organizador y pantalla de proyección, sin servidor de datos. Se puede usar en línea o instalar para trabajar sin internet.

## Usar en línea

Abre <https://sebasgonzac27.github.io/subasta/>. No hay que instalar nada, pero necesita internet para cargar. Si la conexión puede fallar esa noche, usa la instalación local.

Los datos no se comparten entre la versión en línea y la local: elige una y quédate en ella. Para pasar una subasta de una a otra, usa **Guardar respaldo** y **Restaurar respaldo**.

## Instalar y ejecutar

Requiere Node.js 22 o superior.

```bash
npm install      # solo la primera vez, con internet
npm start        # compila y abre http://localhost:4173
```

Después de instalar funciona sin conexión. Deja la terminal abierta durante la subasta.

## Proyectar en un televisor o video beam

1. Conecta la pantalla por HDMI (o AirPlay) y configúrala como **pantalla extendida**, no duplicada.
2. En el panel pulsa **Abrir proyección**. Si el navegador bloquea la ventana, permite las ventanas emergentes.
3. Arrastra la ventana nueva al televisor y pulsa **Pantalla completa** allí (Esc para salir).
4. Los sonidos salen por el computador del organizador: elige el televisor como salida de audio si quieres.

Las dos ventanas deben estar en el mismo navegador.

## La noche de la subasta

1. **Participantes**: agrégalos por nombre. **Premios**: regístralos. **Reglas**: revísalas; se bloquean al iniciar. Si alguien llega tarde, agrégalo en **Participantes** a mitad de la subasta.
2. **Subasta → Iniciar subasta**.
3. Por ronda: elige el premio, **Abrir subasta**, nombre del participante y toca el incremento (queda registrado de una vez); luego **Última oportunidad** y **Adjudicar premio**.
4. Al final: **Finalizar subasta** y, en **Resumen**, **Exportar CSV**.

Para ensayar usa **Cargar demostración** (con todo vacío) y **Borrar demostración** antes de la subasta real.

## Cuidado con los datos

Todo se guarda en el `localStorage` de este navegador, para esta dirección. No uses ventana de incógnito, no borres los datos del sitio y no cambies de navegador ni de puerto a mitad de la noche.

En **Reglas → Guardar respaldo** descargas la subasta completa; hazlo antes de iniciar y cada tanto. **Restaurar respaldo** la recupera en este o en otro computador, y reemplaza lo que haya allí.

## Desarrollo

```bash
npm run dev      # http://localhost:5173 (datos separados de los de npm start)
npm test
```

- `src/logic.ts`: reglas de la subasta, sin dependencias del navegador.
- `src/store.ts`: guardado y sincronización (`BroadcastChannel`).
- `src/views/`: panel y proyección.

Cada PR corre los tests y el build. Al llegar a `main`, si pasan, se publica en GitHub Pages; evita hacer merge durante la subasta.
