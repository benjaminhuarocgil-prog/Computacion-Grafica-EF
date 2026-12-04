# Recursos y licencias (para la sección 05 del documento)

Anotar cada archivo externo **en el momento de descargarlo**.

| Archivo en el proyecto | Qué es | Autor | Enlace | Licencia | Cambios hechos |
|---|---|---|---|---|---|
| (CDN) three.min.js, GLTFLoader, SkeletonUtils r128 | Librería 3D | Three.js authors | https://threejs.org | MIT | ninguno |
| models/mario.glb | Personaje 3D (Mario), rig propio (no Mixamo) | **pendiente** | **pendiente (Sketchfab)** | **pendiente** | animado con retarget + mapa `bones` |
| models/link.glb | Personaje 3D (Link), rig propio (no Mixamo) | **pendiente** | **pendiente (Sketchfab)** | **pendiente** | animado con retarget + mapa `bones` |
| models/ganondorf.glb | Personaje 3D (Ganondorf), rig propio (no Mixamo) | **pendiente** | **pendiente (Sketchfab)** | **pendiente** | animado con retarget + mapa `bones` |
| models/browser.glb | Personaje 3D (Bowser), rig propio (no Mixamo) | **pendiente** | **pendiente (Sketchfab)** | **pendiente** | animado con retarget + mapa `bones` |
| models/cj.glb | Personaje 3D (CJ), rig propio (no Mixamo) | **pendiente** | **pendiente (Sketchfab)** | **pendiente** | animado con retarget + mapa `bones` |
| models/DrDoom.glb | Personaje 3D (Dr. Doom), rig propio (no Mixamo) | **pendiente** | **pendiente (Sketchfab)** | **pendiente** | animado con retarget + mapa `bones` |
| animations/idle.glb | Animación "Breathing Idle" (personaje X Bot) | Adobe Mixamo | https://www.mixamo.com | Mixamo: uso libre en proyectos (cuenta Adobe) | FBX → GLB en Blender 5.3 (`fbx2glb`), retarget en runtime |
| animations/floss.glb | "Hip Hop Dancing" (Side To Side) → emote Floss | Adobe Mixamo | https://www.mixamo.com | Mixamo | igual que arriba |
| animations/robot.glb | "Robot Hip Hop Dance" → emote Robot | Adobe Mixamo | https://www.mixamo.com | Mixamo | igual que arriba |
| animations/moonwalk.glb | "Moonwalk" → emote Paso viral | Adobe Mixamo | https://www.mixamo.com | Mixamo | igual; se quita el avance (in place) |
| animations/respirar.glb | "Happy Idle" → emote Respirar | Adobe Mixamo | https://www.mixamo.com | Mixamo | igual que arriba |
| animations/ulti.glb | "Flair" (breakdance) → ulti genérica | Adobe Mixamo | https://www.mixamo.com | Mixamo | igual que arriba |
| animations/fall.glb | "Falling Forward Death" → caída del cringe | Adobe Mixamo | https://www.mixamo.com | Mixamo | igual que arriba |
| animations/laugh.glb | "Laughing" → el rival se ríe | Adobe Mixamo | https://www.mixamo.com | Mixamo | igual que arriba |
| animations/victory.glb | "Celebrating After A Win" → victoria | Adobe Mixamo | https://www.mixamo.com | Mixamo | igual que arriba |
| animations/defeat.glb | "Defeated" → derrota | Adobe Mixamo | https://www.mixamo.com | Mixamo | igual que arriba |
| animations/twist.glb, cabbage_patch.glb, flexing.glb | "Silly Dancing" (Twist, Cabbage Patch) y "Flexing Muscles": alternativas sin usar | Adobe Mixamo | https://www.mixamo.com | Mixamo | igual que arriba |
| animations/dab.glb, six_seven.glb, mewing.glb | Emotes creados por código (poses clave sobre el esqueleto X Bot) | propio (script `animations/crear_emotes.py`, hecho con ayuda de IA) | — | propio | generados con Blender en modo consola |
| models/hellokitty.glb | Personaje 3D "Hello Kitty" (malla generada con Tripo; original estática en models/rig/hellokitty_estatica_original.glb) | ArKeny (https://sketchfab.com/ArKeny777) | https://sketchfab.com/3d-models/hello-kitty-ad3b4739c9d14229a6793c6fd4c6e587 | CC BY 4.0 | reducida a 60k triángulos y con esqueleto Mixamo añadido en Blender por script (models/rig/rig_hellokitty.py: huesos a mano + pesos por difusión de calor) |
| audio/maintheme.mp3 | Tema principal (menú de inicio y partida, en bucle) | **pendiente** | **pendiente** | **pendiente** | ninguno |
