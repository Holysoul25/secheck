# secheck

Herramienta de línea de comandos para revisar rápidamente la seguridad de un proyecto web: audita la configuración de un sitio y busca dependencias npm con vulnerabilidades conocidas. Opcionalmente, explica y prioriza los hallazgos con IA.

Hecha con Node.js, pensada para desarrolladores y pymes que quieren un primer diagnóstico sin montar herramientas complejas.

## Qué hace

- **`secheck web`**: revisa HTTPS y las cabeceras de seguridad de una URL (HSTS, CSP, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Permissions-Policy) y detecta si el servidor expone versiones. Entrega un puntaje de 0 a 100 con la corrección sugerida para cada problema.
- **`secheck deps`**: lee el `package-lock.json` de un proyecto y consulta la base pública [OSV.dev](https://osv.dev) para encontrar vulnerabilidades conocidas, con su severidad y la versión que las corrige.
- **`--explain`**: un resumen en español, priorizado y con el arreglo concreto de cada hallazgo, generado con la API de Anthropic.
- **`--html`**: un reporte HTML autocontenido, con modo claro y oscuro, que se puede compartir.

## Demo

[Pega aquí un GIF o una captura de la terminal]

**Ejemplo real: antes y después**

| | Puntaje |
|---|---|
| Antes de aplicar las correcciones | [30/100] |
| Después de agregar las cabeceras | [XX/100] |

[Captura del reporte HTML]

## Instalación

Requiere **Node.js 18 o superior**.

```bash
git clone https://github.com/[tu-usuario]/secheck.git
cd secheck
npm install
npm link
```

Con `npm link` el comando queda disponible globalmente como `secheck`. Si prefieres no instalarlo, usa `node bin/secheck.js` en su lugar.

## Uso

### Auditar un sitio web

```bash
secheck web https://ejemplo.cl
```

### Auditar las dependencias de un proyecto

```bash
secheck deps ./mi-proyecto
```

El proyecto debe tener un `package-lock.json` (se genera con `npm install`).

### Opciones

| Opción | Descripción |
|---|---|
| `--json` | Imprime el resultado en JSON, útil para integrarlo con otras herramientas |
| `--html [archivo]` | Guarda un reporte HTML (por defecto `secheck-report.html`) |
| `--explain` | Agrega un análisis priorizado con IA |

Ejemplos:

```bash
secheck web https://ejemplo.cl --html
secheck deps ./mi-proyecto --explain --html reporte-deps.html
```

### Código de salida

`secheck deps` termina con código `1` si encuentra vulnerabilidades de severidad **HIGH** o **CRITICAL**, lo que permite usarlo en pipelines de CI para bloquear un despliegue.

## Análisis con IA

La opción `--explain` usa la API de Anthropic y requiere una API key:

```bash
# Windows (PowerShell)
$env:ANTHROPIC_API_KEY="tu-key"

# macOS / Linux
export ANTHROPIC_API_KEY="tu-key"
```

El modelo se puede cambiar con la variable `SECHECK_MODEL`.

**Privacidad:** a la IA solo se envían nombres de controles, nombres de paquetes, versiones e identificadores de vulnerabilidades. Nunca se envía tu código ni el contenido de tus archivos. Sin `--explain`, la herramienta no usa IA.

**Seguridad:** los textos externos (descripciones de OSV y respuestas de la IA) se tratan como datos, y se escapan antes de incluirse en el reporte HTML.

## Estructura del proyecto

```
secheck/
├── bin/secheck.js     # CLI y comandos
└── src/
    ├── headers.js     # Auditoría web
    ├── deps.js        # Auditoría de dependencias (OSV)
    ├── ai.js          # Explicaciones con IA
    └── report.js      # Generador del reporte HTML
```

## Uso responsable

`secheck web` solo hace una petición normal y lee cabeceras públicas, pero úsalo únicamente en sitios propios o con autorización de su dueño.

## Limitaciones

- `secheck deps` solo soporta proyectos npm (lockfile v2/v3).
- La auditoría web revisa configuración, no busca fallas en la lógica de la aplicación. Es un primer diagnóstico, no un reemplazo de una auditoría de seguridad completa.
- Los puntajes son una guía, no una certificación.

## Roadmap

- [ ] Tests automatizados
- [ ] GitHub Action para correrlo en cada push
- [ ] Soporte para `pubspec.yaml` (Flutter) y otros ecosistemas
- [ ] Revisión de certificados TLS y cookies
- [ ] Publicación en npm

## Licencia

MIT. Ver [LICENSE](LICENSE).

## Autor

**[Tu nombre]**: [LinkedIn] · [Sitio web]