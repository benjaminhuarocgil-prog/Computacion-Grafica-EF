# El Verdadero GOTY

Juego de combate por turnos de emotes virales hecho con **HTML, CSS, JavaScript y Three.js r128**.
En tu turno eliges un emote, sigues la secuencia de flechas a tiempo y ganas aura. Quien tenga más aura al final gana.

## Requisitos

- **Python 3** (cualquier versión reciente). Descarga: https://www.python.org/downloads/
  En Windows, al instalarlo marca la casilla **"Add Python to PATH"**.
- Un navegador de escritorio actualizado (**Chrome** o **Edge** recomendados).
- **Conexión a internet**: Three.js se carga desde un CDN.

No hace falta instalar nada más (no usa npm ni librerías extra).

## Cómo ejecutar

1. Abre una terminal **dentro de la carpeta del juego** (`batalla-de-aura`).
   En Windows: abre la carpeta en el Explorador, escribe `cmd` en la barra de direcciones y pulsa Enter.
2. Inicia el servidor local:

   ```
   python servidor.py
   ```

   Si `python` no se reconoce, prueba con `py servidor.py`.
3. Abre en el navegador: https://vercel.com/prueba-29ec/computacion-grafica-ef-batalla-de-aura 
4. Para cerrar el servidor, vuelve a la terminal y pulsa **Ctrl + C**.

> **Importante:** no abras `index.html` con doble clic. Los modelos 3D (.glb) solo cargan a través
> del servidor; sin él, el juego solo mostraría el personaje procedural (Kevin Aura).

### Si el puerto 8000 está ocupado

Puedes usar otro puerto, por ejemplo el 8080:

```
python servidor.py 8080
```

y abrir **http://localhost:8080**.

## Cómo se juega

1. En el menú elige la **dificultad** (Fácil, Normal o Legendario) y el **modo**:
   - **2 Jugadores**: mismo teclado, por turnos.
   - **Contra CPU**: juegas contra la máquina.
   - **Práctica**: sin energía ni rondas, para probar todos los emotes y ultis.
2. Elige tu personaje (clic en una carta o teclas **1–8**).
3. En tu turno:
   - Elige un emote (clic o teclas **1–8**).
   - Pulsa cada flecha cuando el anillo toque el círculo: cuanto más preciso, más aura.
   - Si fallas todas las teclas... **CRINGE**: pierdes aura.

### Controles

| Acción | Tecla |
|---|---|
| Elegir personaje / emote | Clic o **1–8** |
| Secuencia de flechas | **← → ↑ ↓** o **W A S D** |
| Teclas extra (solo Legendario) | **Espacio**, **J**, **K** |
| Silenciar sonido | **M** |
| Volver al menú | **Esc** |

## Problemas comunes

| Problema | Solución |
|---|---|
| `python` no se reconoce como comando | Reinstala Python marcando "Add Python to PATH", o usa `py servidor.py`. |
| La pantalla queda en negro o sin personajes 3D | Revisa que tengas internet y que abriste `http://localhost:8000` (no el archivo con doble clic). |
| No suena la música | Haz clic o pulsa una tecla en la página: los navegadores bloquean el audio hasta que interactúas. |
| "Address already in use" al iniciar | El puerto está ocupado: usa `python servidor.py 8080`. |

## Estructura del proyecto

```
batalla-de-aura/
├── index.html        página principal
├── servidor.py       servidor local (sin caché)
├── css/              estilos
├── js/               código del juego (config, escena, personajes, QTE, interfaz, audio)
├── models/           personajes 3D (.glb)
├── animations/       animaciones compartidas (.glb)
├── audio/            música y sonidos
├── img/              imágenes
└── docs/             informe del proyecto
```

Créditos y licencias de los recursos: ver [RECURSOS.md](RECURSOS.md).
