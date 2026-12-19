# ADR-0013 · El alias: el esqueleto de UTS #39, sus claves y el cambio cada 30 días

**Estado:** aceptada el 2026-11-25; actualizada el 2026-11-26 con los datos reales de la 18.0.0 y con D-ALIASBRAND (M2, T4), y el 2026-12-02 con el cambio del alias por HTTP (M2, T7, tramo 7) · **Fecha:** 2026-11-25 · **Decide:** Product Owner · **Registro:** M2 (T2), con las decisiones del PO del 25/11/2026 D-ALIASUTS39, D-ALIASLEN, D-ALIASCHANGE, D-ALIASFREQ y D-ALIASFIRST, que cierran P-39 (TFM-17 del registro de decisiones), y D-ALIASBRAND, del 26/11/2026; PO-15 y PO-21.2 · **Completa:** [ADR-0004](0004-capas-y-datos.md): la regla vive en `packages/domain`, y las tablas, en las migraciones

## Contexto

- **Las reglas del alias de COM-1** (PO-15 y PO-21.2), tal como las escribe T0-29:
  - como mucho 24 caracteres, sin contar la «@»;
  - en minúsculas, y solo a-z, ñ, 0-9, «_» y «.»;
  - se guarda en minúsculas con una conversión sin configuración regional, para que «I» dé «i», y solo se convierten las mayúsculas: un carácter fuera de los permitidos se rechaza tal como se escribió, también una «ｍ» de ancho completo;
  - la clave de unicidad es el esqueleto de UTS #39 de la forma guardada, con su tabla de confusables, en la que «rn» equivale a «m». Si la tabla no trae alguna equivalencia, se añade como confusable propio;
  - los alias reservados se comparan con la misma clave, así que también se rechazan sus variantes: anonimo, anónimo, usuario_eliminado, eliminado, cocotta, moderacion, soporte, ayuda, admin, oficial y equipo;
  - el alias de una cuenta borrada no se libera nunca.
- **Las decisiones de M2:**
  - el cuadro completo de confusables de Unicode, incorporado al repositorio, con este ADR y su licencia revisada (D-ALIASUTS39);
  - al menos 3 caracteres, y un punto no puede ir al principio ni al final, ni dos seguidos (D-ALIASLEN);
  - el alias se elige al darse de alta y se cambia en Ajustes, y cada alias anterior queda retirado para siempre (D-ALIASCHANGE);
  - una vez cada 30 días: Ajustes dice desde qué fecha, y lo comprueba la API (D-ALIASFREQ);
  - ningún alias puede llevar la marca: se rechaza todo alias cuya clave contenga la de «cocotta», lleve lo que lleve además (D-ALIASBRAND, 26/11/2026).
- **Unicode:** UTS #39 va por su versión 18.0.0 (revisión 34, del 27/8/2026). Sus datos están en `https://www.unicode.org/Public/18.0.0/security/`, y `Public/security/latest/` apunta a esa misma versión (listado del 1/9/2026).

Vocabulario:

- **Confusables:** dos textos que se pueden tomar uno por otro al leerlos, como «rnarta» y «marta».
- **Prototipo:** el carácter, o los caracteres, por los que el cuadro de confusables sustituye a otro.
- **Esqueleto** (_skeleton_): el texto que queda al sustituir cada carácter por su prototipo. Dos textos son confusables si y solo si tienen el mismo esqueleto.
- **NFC y NFD:** las dos formas normales de Unicode. NFC junta una letra y su tilde en un solo carácter («ñ»), y NFD los separa («n» y la tilde que se combina con ella).

## Decisión

### 1. La forma guardada

1. **NFC primero.** Una «ñ» puede llegar como un solo carácter o como «n» más la tilde que se combina, según el sistema que la escribe, y las dos se ven igual. NFC las deja en una. No toca la «ｍ» de ancho completo, que NFKC sí convertiría y T0-29 pide rechazar. Sí convierte el signo de kelvin (U+212A) en «K», porque para Unicode son el mismo carácter, así que «Karta» escrito con él se guarda como «karta» (comprobado en T4). Antes, una letra conserva 30 marcas como mucho, el límite del formato _Stream-Safe_ de Unicode (UAX #15), porque ordenarlas tarda el cuadrado de cuántas hay. Un alias así sigue siendo inválido.
2. **Solo se convierten las mayúsculas** «A» a «Z» y «Ñ», a su minúscula, sin configuración regional.
3. **Cada carácter tiene que ser uno de los 39 permitidos:** a-z, ñ, 0-9, «_» y «.». Si no, el alias se rechaza tal como se escribió, también una «@».

La forma guardada es la que se enseña, con su «@» delante.

### 2. Las reglas, en este orden

Cada una tiene su error, que dice su regla (T0-30 y G2 § 15). La primera que falla es la que se enseña:

1. **Los caracteres** (PO-21.2).
2. **La longitud,** de 3 a 24 (D-ALIASLEN y PO-15). Todos los permitidos son un solo carácter, así que contar es fácil.
3. **Los puntos:** ni al principio, ni al final, ni dos seguidos (D-ALIASLEN).
4. **Reservado,** si su clave es la de un alias reservado, o si contiene en cualquier parte la de «cocotta» (D-ALIASBRAND). Así se rechazan «cocotta_oficial», «soporte_cocotta», «admin.cocotta» y «c0cotta_x», con el mismo error, `alias.error.reservado`. Los demás reservados solo se rechazan si la clave entera es la suya: «soporte_tecnico» vale.
5. **No disponible,** si su clave ya existe: un alias activo, uno retirado o uno confusable con cualquiera de los dos. El error nunca dice cuál.

### 3. La clave: el esqueleto de UTS #39

**El algoritmo, tal como lo da UTS #39 en su versión 18.0.0,** sobre la forma guardada:

1. pasar a NFD;
2. quitar los caracteres con la propiedad `Default_Ignorable_Code_Point`;
3. sustituir cada carácter por su prototipo, según `confusables.txt`;
4. volver a pasar a NFD.

UTS #39 define el esqueleto con un paso previo para los textos de derecha a izquierda (`bidiSkeleton`). Los caracteres permitidos son todos de izquierda a derecha, así que el resultado es el mismo.

- **Los confusables propios** se aplican después, carácter a carácter, cuando la tabla no trae una equivalencia que COM-1 pide. T4 los decide con pruebas de propiedades y fast-check, a la vista de la tabla. Un ejemplo que hay que mirar: el esqueleto distingue mayúsculas y minúsculas, y la documentación no lo convierte. Si la tabla da a «0» un prototipo en mayúscula, «c0cotta» y «cocotta» no chocarían.
- **Lo que trae la tabla de la 18.0.0** (T4, 26/11/2026). De los caracteres de una forma guardada, solo tres tienen entrada: «0» da «O», en mayúscula; «1» da «l»; y «m» da «rn». Los demás, también la tilde de la «ñ», son su propio prototipo, así que «peña» y «pena» no chocan.
- **Un solo confusable propio:** «O» pasa a «o» en el esqueleto. Así «0» y «o» tienen la misma clave, y «c0cotta» choca con «cocotta». Una «O» solo llega al esqueleto desde un «0», porque una forma guardada no tiene mayúsculas. Ninguno más: la tabla tampoco junta «vv» con «w», ni «cl» con «d», ni «i» con «l», y COM-1 no lo pide.
- **El paso 2** usa la propiedad `Default_Ignorable_Code_Point` que JavaScript ya trae (`\p{…}`), sin otro archivo de Unicode. Con los caracteres permitidos no quita nada.
- **Un carácter sin prototipo en el dominio hace fallar la clave,** en lugar de quedarse como su propio prototipo cuando la tabla podría decir otra cosa. Nunca llega uno, porque la clave se calcula sobre la forma guardada y sobre la lista de reservados.
- **La clave nunca se enseña.** UTS #39 avisa de que el esqueleto no sirve para mostrarlo y solo se usa para comparar.
- **La clave no cambia mientras no cambie la tabla,** porque los esqueletos son idempotentes desde la versión 7.0 de Unicode. Al cambiar de versión, sí puede cambiar: «Consecuencias» dice qué se hace entonces.

### 4. El cuadro de confusables en el repositorio

- **El dominio no lee archivos.** `packages/domain` no tiene tipos de Node (ADR-0004). Por eso se guardan dos cosas:
  - **El archivo de Unicode, sin tocar,** en `packages/domain/vendor/unicode-18.0.0/confusables.txt`, con la licencia de Unicode al lado (`LICENSE.txt`) y un `README.md` que dice de dónde viene, su versión, la fecha de la descarga y su SHA-256.
  - **Un módulo generado,** `packages/domain/src/alias/confusables.generated.ts`, con los prototipos que el dominio necesita: los de los caracteres que puede tener una forma guardada, después de NFD, y los de los alias reservados. Lo escribe un script desde el archivo, y lleva arriba el aviso de copyright y de permiso de Unicode. Son 40 caracteres: los 39 permitidos, con la «ñ» como «n» y su tilde, y el acento agudo de «anónimo». El script es `packages/domain/scripts/generate-confusables.mjs` (`pnpm --filter @cocotta/domain run confusables:generate`), y lee los caracteres y los reservados del mismo archivo que el dominio, `src/alias/alias-lists.ts`.
- **Lo que de verdad usa la clave.** Con el alfabeto de PO-21.2, solo cuentan los prototipos de esos caracteres: el resto del cuadro nunca llega a usarse, porque un carácter fuera de ellos se rechaza antes de calcular la clave. El cuadro completo se guarda porque así lo decidió el PO (D-ALIASUTS39), para poder revisar de dónde sale cada prototipo y por si el alfabeto se amplía.
- **Tres pruebas en el dominio,** que T4 escribe primero:
  - **el SHA-256 del archivo** es el de su `README.md`, así que no cambia sin querer;
  - **el módulo generado** es exactamente lo que el script genera desde el archivo;
  - **el prototipo de cada uno de los caracteres de una forma guardada** está fijado en la prueba. Es la que avisa de que una versión nueva cambia alguna clave.
- **Se descarga en T4,** con el permiso del PO, desde `https://www.unicode.org/Public/18.0.0/security/confusables.txt`.
- **Actualizarlo** es un cambio deliberado: descargar la versión nueva con permiso, cambiar el SHA-256, regenerar el módulo y pasar las pruebas. Si cambia algún prototipo fijado, la actualización necesita una decisión («Consecuencias»).

### 5. La licencia

- **Los archivos de datos de Unicode están bajo la Unicode License v3,** salvo que se indique otra en el momento de publicarlos (condiciones de uso de Unicode, § 3.3).
- **Permite usarlos, copiarlos, modificarlos, publicarlos y distribuirlos** sin restricción, **con una condición:** el aviso de copyright y de permiso tiene que acompañar a todas las copias, o estar en su documentación.
- **Por eso el aviso va** con el archivo (`LICENSE.txt`), en la cabecera del módulo generado, que es una copia modificada, y en las licencias de terceros del repositorio. **Si la web llega a usar la regla del alias** del dominio para validar antes de enviar (T11), el módulo viaja en su JavaScript, y el aviso va también a `licenses/` de la compilación, como la OFL de las fuentes (ADR-0002).
- **Es compatible con la MIT del repositorio,** que también es permisiva.

### 6. Lo que se guarda

| Tabla | Columnas | Para qué |
| --- | --- | --- |
| `accounts` | `alias`: la forma guardada · `alias_key`: su clave, única, que apunta a `alias_keys` · `alias_changed_at`: el instante del último cambio | La cuenta y su alias activo |
| `alias_keys` | `key`: la clave, como clave primaria. Nada más | **Todas las claves usadas alguna vez,** activas o retiradas. Nunca se borra ninguna |

- **Una clave retirada es la que ya no usa ninguna cuenta.** Al cambiar el alias, la clave nueva entra en `alias_keys` y la cuenta pasa a usarla; la anterior se queda en la tabla. Al borrar la cuenta, su clave también se queda. Así, el alias de una cuenta borrada y cada alias anterior no se liberan nunca (PO-21.2 y D-ALIASCHANGE).
- **Sin vínculo con la cuenta:** una clave retirada no dice de quién fue, ni cuándo, ni cuál era el alias. Es lo mínimo para cumplir la regla (PO-21.2).
- **Por qué una sola tabla y no una de retirados aparte.** Con dos tablas, la comprobación de que una clave está libre mira las dos, y dos transacciones pueden cruzarse. Mientras una cambia el alias de X a Y y apunta X en la de retirados, otra que quiere X comprueba los retirados antes de que la primera confirme, espera a que libere X en las cuentas y se lo queda. Con una sola clave primaria, la segunda inserción espera a la primera y falla. La prueba de concurrencia de COM-1 lo comprueba.
- **Los reservados no se guardan en la base de datos:** son una lista del dominio, que compara su clave antes de insertar nada.
- **El texto de una clave se puede leer.** El esqueleto de «marta_cocina» se parece mucho al alias, con «m» o con «rn» según la tabla: es un alias antiguo, escrito de otra forma, que se guarda para siempre. Legal lo revisa (P-49 de los pendientes).

### 7. El cambio, una vez cada 30 días (D-ALIASFREQ)

- **Desde cuándo se puede:** desde las 00:00 del día que cae 30 días después del día del último cambio, contados en la zona horaria de la cuenta, como el «hoy» de las marcas (`.claude/rules/api.md`). Así coincide con la fecha que enseña Ajustes (G2 § 15, `ajustes.alias.proximo`). El instante sale del puerto `Clock`.
- **El alta cuenta como cambio:** `alias_changed_at` se escribe al darse de alta, así que quien acaba de darse de alta espera 30 días para cambiarlo. **Lo decide el PO** (D-ALIASFIRST, 25/11/2026).
- **El cambio va en una transacción:** bloquea la fila de la cuenta (`SELECT … FOR UPDATE`), comprueba la fecha, inserta la clave nueva en `alias_keys`, que falla si ya existe, y actualiza `alias`, `alias_key` y `alias_changed_at`. Con la fila bloqueada, dos cambios a la vez de la misma cuenta no pasan los dos la comprobación de la fecha.
- **Pide una sesión sin revocar** (`checkRevoked`, ADR-0011), porque retira el alias anterior para siempre.
- **Cómo se construye** (M2, T7, tramo 7, 2/12/2026): `PATCH /me/alias`, con `@RequireFreshSession()` (D-FRESHSESSION), y el caso de uso `ChangeAlias`, con el orden y las respuestas de ADR-0011, «`PATCH /me/alias`». Dos casos que este apartado no decía, elecciones técnicas de Claude:
  - **El alias que la cuenta ya tiene no es un cambio:** responde la cuenta tal como está, sin tocar la tabla de claves ni `alias_changed_at`, también dentro de los 30 días. Así, repetir la petición tras perder la respuesta no falla.
  - **Una forma confundible con el alias propio, como «rnarta» para «marta», no está disponible:** su clave ya existe, la de la propia cuenta, y la regla 5 no hace excepciones. Para este ADR son el mismo alias, y aceptarla cambiaría lo que ven los demás sin retirar nada.
- **Demasiado pronto responde 409 `ALIAS_CHANGE_TOO_SOON`,** sin la fecha en el cuerpo: `GET /me` la da en `aliasChange.firstAllowedOn`, contada igual (ADR-0011).
- **Comprobado con Postgres** (pruebas de integración de `/me`): con la fila bloqueada, de dos cambios a la vez de la misma cuenta solo gana uno, y el otro responde `ALIAS_CHANGE_TOO_SOON`; sin el bloqueo, ganaban los dos. De dos cuentas que piden a la vez el mismo alias, solo una se lo queda. Y el alias anterior no vuelve, ni para otra cuenta ni para la suya.

### 8. P-39, cerrado

P-39 preguntaba qué significa «simplificadas» en el Plan del TFM, si hay longitud mínima y si vale un alias como «marta...». Lo cierran D-ALIASUTS39 (el UTS #39 completo, sin simplificar), D-ALIASLEN (al menos 3 caracteres y las reglas del punto, así que «marta...» no vale) y este ADR.

## Alternativas

| Alternativa | Por qué no |
| --- | --- |
| **Una lista propia de confusables para el alfabeto de PO-21.2** | Era la opción recomendada, y el PO eligió el cuadro de Unicode (D-ALIASUTS39) |
| **Leer `confusables.txt` en ejecución** | El dominio no puede leer archivos (ADR-0004) |
| **Generar el módulo con el cuadro entero** | 6.712 prototipos en la 18.0.0, de los que la clave solo usa los de 40 caracteres. Si la web llega a usarlo, irían en su JavaScript |
| **Una tabla de retirados aparte de las claves activas** | Dos transacciones pueden cruzarse y reutilizar una clave (apartado 6) |
| **Guardar el alias retirado en lugar de su clave** | Permitiría recalcular las claves al cambiar de versión, pero guardaría para siempre el alias tal como era. Son más datos de los que la regla necesita |
| **Guardar un _hash_ de la clave retirada** | Sin una clave secreta, se descubre probando: el alfabeto es pequeño. Con una, como HMAC, hay un secreto más que custodiar, y perderlo liberaría todos los retirados |
| **NFKC en lugar de NFC** | Convertiría la «ｍ» de ancho completo en «m», y T0-29 pide rechazarla |
| **No normalizar** | Una «ñ» escrita como «n» más la tilde se rechazaría, aunque se vea igual |
| **30 días como 720 horas desde el cambio** | La fecha que enseña Ajustes no coincidiría con el momento en que de verdad se puede |

## Consecuencias

- **Una versión nueva de Unicode no se adopta sola.** Si cambia el prototipo de un carácter permitido, las claves retiradas no se pueden recalcular, porque solo se guarda la clave. Un retirado podría quedar libre con la clave nueva, o dos alias activos podrían chocar. La prueba de los prototipos fijados lo detecta, y entonces decide el PO: quedarse en la versión anterior, o migrar sabiendo lo que se pierde.
- **Ninguna clave se borra nunca.** La tabla solo crece, con una fila por alias elegido.
- **El cuadro de Unicode y su licencia van en el repositorio,** con su aviso en cada copia.
- **Las variantes de los reservados** solo se rechazan si son confusables por su clave. Para la marca, el PO decide en T4 rechazar también todo alias que la contenga (D-ALIASBRAND, 26/11/2026), así que «cocotta_oficial» ya no vale. La comparación es sobre la clave, con sus «_» y sus «.»: «coco_tta» no contiene «cocotta» y vale.

## Supuestos

**Comprobados,** el 25/11/2026:

- UTS #39 va por su versión 18.0.0 (revisión 34, del 27/8/2026), y su algoritmo del esqueleto es el del apartado 3: NFD, quitar `Default_Ignorable_Code_Point`, sustituir por los prototipos y NFD otra vez. Dos textos son confusables si y solo si tienen el mismo esqueleto. No sirve para mostrarlo, es idempotente desde Unicode 7.0, y puede cambiar entre versiones.
- Los datos de la 18.0.0 están en `Public/18.0.0/security/`, y `Public/security/latest/` lista `confusables.txt` y `uts39-data-18.0.0.zip`, del 1/9/2026.
- Los archivos de datos de Unicode están bajo la Unicode License v3, que permite usarlos, modificarlos y distribuirlos si el aviso acompaña a cada copia.

**Comprobados con el archivo, en T4,** el 26/11/2026 (`confusables.txt` de la 18.0.0, con fecha del 2026-08-06, SHA-256 en `packages/domain/vendor/unicode-18.0.0/README.md`):

- De los caracteres permitidos, solo «0» (da «O»), «1» (da «l») y «m» (da «rn», como dice COM-1) tienen entrada. La tilde de la «ñ» y el acento de «anónimo» no tienen, así que «peña» y «pena» no chocan.
- El prototipo de «0» es una mayúscula, y por eso hace falta el confusable propio «O» → «o» (apartado 3).
- El cuadro tiene 6.712 entradas, todas de tipo `MA`, y cada una sale de un solo carácter.

## Fuentes

- [UTS #39, Unicode Security Mechanisms](https://www.unicode.org/reports/tr39/), versión 18.0.0: el esqueleto, la definición de confusables y dónde están sus datos.
- [El listado de `Public/security/latest/`](https://www.unicode.org/Public/security/latest/), leído sin descargar ningún archivo.
- [La Unicode License v3](https://www.unicode.org/license.txt) y [las condiciones de uso de Unicode](https://www.unicode.org/copyright.html) (§ 3.3, los archivos de datos).
- Las historias COM-1, T0-29 y T0-30 del backlog, PO-15 y PO-21.2, y G2 § 15, en la bóveda.
