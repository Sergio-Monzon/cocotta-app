# The entry in the feature document

Add it to the progress section of `odd/tasks/<feature>.md`, in neutral Spanish, the language of that document. Fill every line, or say why it does not apply.

```markdown
- AAAA-MM-DD · **`<MÉTODO> <ruta>`, con la skill `new-endpoint`.** Ruta: <inline o delegada>, <el disparador>.
  - **Lo que pide:** `<nivel de la matriz>` (`<decorador o ninguno>`), con su motivo.
  - **Contrato:** <esquemas de `packages/contracts`>. Códigos nuevos, con su estado: <código y estado, o ninguno>.
  - **Caso de uso, puerto y adaptador:** <archivos>. Transacción y `lock`: <sí o no, y por qué>.
  - **Rojo y verde:** <por capa, unitarias, HTTP y de integración: fallan N de M antes del código; luego, M de M>.
  - **Mutaciones:** <cada una, con las pruebas que fallan>.
  - **Comprobaciones observadas:** <cada comando, con su resultado>.
  - **Revisión:** <nivel y resultado de `gentle-ai review assess`; `security-review` o `judgment-day`, si tocan>.
  - **Preguntas para el PO:** <los textos de G2 de los códigos nuevos y lo que no decide ningún ADR>.
```
