# Action Tracker · Alicorp (Vercel + GitHub + Supabase)

Archivos: `index.html` (el app), `shim.js` (conexión a Supabase), `export.js` y `plantilla.xlsx` (descarga del Excel con TU diseño), `config.js` (tus claves), `schema.sql` (base de datos).
No necesita instalar nada ni compilar.

## 1. Supabase (base de datos y usuarios)
1. Crea un proyecto en supabase.com.
2. SQL Editor > New query > pega todo `schema.sql` > Run.
3. Project Settings > API: copia **Project URL** y la clave **anon public**. Pégalas en `config.js`.
   - La clave `service_role` es secreta: NO va en `config.js` ni en GitHub.
4. Authentication > Sign In / Providers > Email: **apaga "Allow new users to sign up"**. Así nadie puede registrarse solo.

### Administradora y usuarios
- **La primera cuenta que se crea es la administradora.** Borra los usuarios de prueba (Authentication > Users) y crea primero la tuya.
  Solo ella ve los botones "Importar Excel", "Descargar Excel" y "Equipo".
- Para crear cada cuenta: Authentication > Users > Add user > Create new user, con el correo, la contraseña y "Auto Confirm User".
- Los nombres completos los corriges dentro del app: botón **Equipo** (solo administradora). Ahí también puedes nombrar a otra administradora.
- Si tu cuenta ya existe y no es administradora, pega en el SQL Editor: `update profiles set role='admin' where lower(email)=lower('TU_CORREO');`
- Para cambiar o resetear una contraseña: Authentication > Users > los tres puntos del usuario > Update user.

## 2. GitHub
1. Crea un repositorio privado.
2. Sube los archivos de esta carpeta (Add file > Upload files), incluido `plantilla.xlsx`. Si un archivo ya existe, se reemplaza. **Si ya pegaste tus claves en `config.js`, NO subas ese archivo otra vez** (borraría tus claves).

## 3. Vercel
1. vercel.com > Add New > Project > importa el repositorio.
2. Framework Preset: **Other**. No pongas comando de build. Deploy.
3. Copia la URL que te da Vercel y pégala en Supabase > Authentication > URL Configuration > Site URL.

## 4. Primer uso
1. Entra a la URL de Vercel con la cuenta de administradora.
2. Pulsa "Importar Excel" y selecciona tu archivo (hojas PLAN y PDCA).
3. Crea los usuarios del equipo (ver arriba, cualquier correo sirve) y compárteles la URL, su correo y su contraseña.

## 5. Alimentar el Excel de SharePoint automáticamente
La base ya tiene la vista `v_excel` con las mismas columnas de tu Excel. Para empujarla a SharePoint:

**Power Automate (necesita permiso de tu área de TI para Power Automate y Office Scripts):**
1. Crea un flujo "Programado" (por ejemplo cada 15 minutos).
2. Acción **HTTP** (GET):
   `https://TU-PROYECTO.supabase.co/rest/v1/v_excel?tipo=eq.PLAN&order=ITEM&select=*`
   Headers: `apikey` y `Authorization: Bearer ` con la clave **service_role** (guárdala como variable segura del flujo).
3. **Parse JSON** con la respuesta.
4. **Select**: arma una lista de filas con las columnas en este orden: ITEM, Proceso, ACCIÓN, RESPONSABLE, F. ORIGEN, F.FIN, F.REPROGRAMADO, F.REPROGRAMAR, STATUS, % PROG., COMENTARIOS, REPROGRAMACIÓN 1, REPROGRAMACIÓN 2, REPROGRAMACIÓN 3.
5. **Excel Online (Business) > Run script** sobre tu archivo, con el script de abajo. Repite pasos 2 a 5 con `tipo=eq.PDCA` y la hoja `PDCA`.

Script de Office (Automatizar > Nuevo script):

```ts
function main(workbook: ExcelScript.Workbook, hoja: string, filas: (string | number | null)[][]) {
  const ws = workbook.getWorksheet(hoja);
  const fecha = (v: any) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v))
    ? Math.round(Date.parse(v + "T00:00:00Z") / 86400000 + 25569) : v;
  const datos = filas.map(f => f.map((v, i) => [4,5,6,7,11,12,13].includes(i) ? fecha(v) : (v === null ? "" : v)));
  ws.getRange("A8:N400").clear(ExcelScript.ClearApplyTo.contents);
  if (datos.length) ws.getRangeByIndexes(7, 0, datos.length, 14).setValues(datos);
}
```
Importante: este flujo reescribe las filas desde la fila 8 (A a N). Si alguien edita esas celdas en el Excel, se pierde en la siguiente sincronización: la base de datos manda. Las fórmulas del resumen (ESTATUS) y los colores de status se conservan.

Si TI no permite Power Automate, el botón **Descargar Excel** genera tu archivo a partir de `plantilla.xlsx`: mismo diseño, colores, barras de progreso, listas desplegables y tabla dinámica ESTATUS (se actualiza al abrir). Para cambiar el diseño, reemplaza `plantilla.xlsx` en GitHub por tu versión nueva.

## Seguridad (resumen)
- Todo requiere cuenta. Solo quien asignó (o filas importadas sin dueño) puede eliminar una acción.
- Las reglas "solo quien asignó mueve la fecha fin" y "solo quien asignó da apoyo" las aplica la pantalla, no la base de datos. Para un equipo de confianza basta.
- Las fotos están en un bucket público con nombres aleatorios: no se pueden listar, pero quien tenga el enlace exacto puede abrir la foto.
