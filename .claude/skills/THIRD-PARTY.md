# Skills de terceros

Estas skills no las escribe el proyecto. Están copiadas sin cambiar ni un byte, para poder compararlas con su origen. Cómo se aplican en Cocotta lo dicen las [reglas de la web](../rules/web.md), no estos archivos: dan criterio, y los valores salen de G1 y G2.

## Emil Kowalski

| Dato     | Valor                                                                        |
| -------- | ---------------------------------------------------------------------------- |
| Origen   | [`emilkowalski/skills`](https://github.com/emilkowalski/skills)              |
| Commit   | `c8a79627b59d72d764d6ab6f2c87c09a48169833`, del 4/11/2026                    |
| Licencia | MIT, copiada en [`LICENSE-emilkowalski-skills`](LICENSE-emilkowalski-skills) |
| Copiadas | 6/11/2026                                                                    |

### Incluidas

| Skill | Para qué sirve |
| --- | --- |
| `emil-design-eng` | Criterio general de pulido de interfaz, componentes y movimiento |
| `animate` | Construir una animación desde cero, empezando por si debe existir |
| `animation-performance` | Encontrar por qué una animación pierde fotogramas |
| `animation-vocabulary` | Poner nombre exacto a un efecto de movimiento |
| `choreograph` | Coordinar varios elementos que se mueven por el mismo motivo |
| `find-animation-opportunities` | Buscar dónde conviene animar y dónde no, sin tocar código |
| `review-animations` | Revisar el movimiento de un cambio. Solo se ejecuta si se pide |
| `break-ui` | Probar un componente con los peores datos realistas |

### Excluidas

| Skill | Motivo |
| --- | --- |
| `write-swift`, `animate-expo` y `mobile-native` | Swift, Expo y móvil nativo quedan fuera por decisión del PO |
| `improve-animations` | Ordena ejecutar comandos y lanzar agentes en otro _worktree_, y guarda sus planes en `plans/`, fuera de `odd/tasks/` |
| `remove-animations` | Ordena ejecutar las pruebas, y su limpieza borra los tokens sin uso, que son copia de G1 |
| `prototype` | Ordena arrancar el prototipo, y exige un selector con colores y fuente propios, sin tokens |
| `pick-ui-library` | Elige e instala bibliotecas que el proyecto no ha decidido, como base-ui, zustand o next-themes |
| `ask-sonner` | Es la guía de Sonner, una biblioteca de avisos que el proyecto no usa |
| `apple-design` | Recomienda la fuente del sistema y superficies translúcidas, que decide G1. Lo que aporta sobre movimiento ya está en `emil-design-eng` y `animate` |

## Cómo se actualizan

1. Elegir el commit nuevo de `emilkowalski/skills` y leer enteros los archivos que cambian y los de cada skill nueva.
2. Copiar cada carpeta incluida, de `skills/<nombre>/` a `.claude/skills/<nombre>/`, sin cambios.
3. Actualizar el commit, las fechas y las tablas de este archivo, y `.prettierignore` si entra o sale una skill.
4. Comprobar que cada archivo coincide byte a byte con `pnpm check:vendored-skills`. Lee de este archivo el origen, el commit, la licencia y la tabla de incluidas, y compara cada archivo con el identificador de Git de la misma ruta en el commit de origen, que lista la API de GitHub. Falla también si sobra o falta un archivo. La CI lo ejecuta en cada push.

Lo que haya que adaptar a Cocotta va en las reglas del proyecto, nunca en estos archivos.
