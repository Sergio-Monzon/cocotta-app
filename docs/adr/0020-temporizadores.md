# ADR-0020 · Los temporizadores: el tiempo se lee del texto del paso

**Estado:** aceptada el 2026-12-29 · **Fecha:** 2026-12-29 · **Decide:** Product Owner · **Registro:** M5 (T5 y T6), con los bocetos `M5_temporizadores` y `M5_temporizadores_hueco`, aprobados por el PO el 29/12/2026; las elecciones técnicas de § 2 y § 4 son de Claude, y el PO las aceptó ese mismo día · **Completa:** [ADR-0015](0015-recetas-ingredientes-y-alergenos.md)

## Contexto

- «Cocinar ahora» lleva un temporizador en los pasos que tienen un tiempo (ACC-4), y la receta guarda cada paso como un texto, sin minutos aparte.
- Hay que molestar lo mínimo a quien escribe la receta y dar el mejor resultado a quien la cocina.
- Un navegador no puede asegurar que suene un temporizador con la pantalla bloqueada o en otra aplicación.

## Decisión

### 1. Se lee del texto, y quien escribe ve lo leído

- **La receta no guarda ningún dato nuevo.** El tiempo se lee del texto cada vez, así que nunca puede contradecirlo.
- **Bajo cada paso con tiempo, el formulario dice qué ha leído:** «Temporizador: 40 min». No es un botón ni se edita. Si está mal, se cambia el texto.
- **En la ficha,** el tiempo leído va en negrita dentro del paso.

### 2. Qué se lee

- **Si no se entiende la expresión entera, no se ofrece nada.** Un temporizador que falta se pone a mano; uno equivocado quema la comida.
- **De un rango se prepara el menor,** porque la comida se puede dejar más tiempo, pero no menos.
- **No se ofrecen** «cada 5 minutos», «los últimos 5 minutos», «30 minutos antes de empezar», «toda la noche», los grados ni más de 4 horas.
- **Tampoco un tiempo que ya ha contado otro:** «pasados los 20 minutos» repite el de antes, y «pasados 20 minutos» es uno nuevo.
- **«Antes de servir» depende de lo que se pide:** «deja reposar 5 minutos antes de servir» es una espera, y «saca el queso 1 hora antes de servir» no.
- **Lo hace el dominio** (`packages/domain/src/timers/`), una función pura que devuelve cada tiempo con su sitio en el texto. La usan el formulario, la ficha y «Cocinar ahora», y las tres leen lo mismo.
- **Mientras se escribe,** la última palabra no cuenta hasta que está acabada. Sin eso, «4 huevos» enseñaría 4 horas al llegar a «4 h».

### 3. El temporizador

- **Sale preparado y nunca arranca solo.** Puede haber varios a la vez, uno por paso, y cambiar de paso no para ninguno.
- **Suena uno cada vez,** hasta que la persona lo para.
- **«Otro tiempo»** pone de 1 minuto a 4 horas y no cambia la receta.
- **La interfaz solo promete que suena con la pantalla abierta.** Al volver tarde, dice cuánto hace que terminó.

### 4. Qué se guarda, y dónde

- **Solo en el dispositivo:** la hora de fin de cada temporizador y una copia de los pasos, tomada al empezar a cocinar. Se borran al salir y al cerrar la sesión.
- **Se guarda la hora de fin, no una cuenta atrás.** Un navegador en segundo plano deja de contar, y con la hora de fin el tiempo es correcto al volver.
- **La copia de los pasos** hace que un cambio del autor no mueva los pasos de quien ya está cocinando.
  - **Mientras se cocina, manda la copia:** al recargar no se vuelve a pedir la receta, así que también se sigue sin red. Es la excepción a «nunca una respuesta antigua» de [ADR-0002](0002-frontend-react-vite-pwa.md), y solo vale para seguir cocinando: al empezar otra vez se piden los pasos de ahora.
  - **Dónde:** en `sessionStorage`, con el título y quién cocina, porque puede ser una receta privada. Es de esa pestaña y se va con ella, así que no queda en un ordenador compartido. Elección técnica de Claude (M5, L15).

## Alternativas

| Alternativa | Nota | Por qué no |
| --- | --- | --- |
| Leer el tiempo sin enseñarlo | 7,8 | Quien escribe no se entera de que se ha leído mal |
| Pedir el tiempo en el formulario | 4,4 | Hay que escribirlo dos veces, y las dos pueden contradecirse |
| Que el autor pueda quitar un tiempo mal leído | Sin nota | Añade un botón a cada tiempo y un dato a la receta, para un error que molesta poco: el temporizador nunca arranca solo. Queda como mejora, según lo que pase al probarlo con personas |
| Reservar siempre el hueco de la línea | 7,4 | 30 píxeles vacíos en cada paso sin tiempo, y 80 con letra grande |

La elegida tiene un 8,9, y sacar la línea solo al leer un tiempo, un 8,8. Las notas son la media de ocho agentes: cinco de diseño y tres de accesibilidad.

## Consecuencias

- **Se pierde el aviso propio** («saca la tarta del horno»). Al terminar se muestra la frase del paso.
- **Un tiempo que no se entiende puede pasar desapercibido** a quien escribe, porque solo falta la línea.
- **El lector solo sabe español.** Otro idioma necesita sus reglas.
- **No es infalible.** El 29/12/2026 se probó con 2.000 recetas públicas escritas por personas (`somosnlp/recetas-cocina`). De una muestra de 179 tiempos leídos, revisada por Claude, 166 eran correctos y 13 sobraban; ninguno tenía otra duración que la escrita. Las dos reglas anteriores salen de esos fallos.
- **Queda por probar** en teléfonos reales, con lectores de pantalla y con las recetas de quien use Cocotta. Si al salir la línea se pierden toques, se vuelve al hueco fijo.
