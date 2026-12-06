# Action Tracker · Alicorp (Vercel + GitHub + Supabase)

Archivos: `index.html` (el app), `shim.js` (conexión a Supabase), `config.js` (tus claves), `schema.sql` (base de datos).
No necesita instalar nada ni compilar.

## 1. Supabase (base de datos y usuarios)
1. Crea un proyecto en supabase.com.
2. SQL Editor > New query > pega todo `schema.sql` > Run.
   - Solo permite crear cuenta con correo `@cevalogistics.com`. Cambia el dominio en el paso 2 del archivo si hace falta.
3. Project Settings > API: copia **Project URL** y la clave **anon public**. Pégalas en `config.js`.
   - La clave `service_role` es secreta: NO va en `config.js` ni en GitHub.
4. Authentication > Providers > Email: deja activada la confirmación de correo.

## 2. GitHub
1. Crea un repositorio privado.
2. Sube los archivos de esta carpeta (Add file > Upload files).

## 3. Vercel
1. vercel.com > Add New > Project > importa el repositorio.
2. Framework Preset: **Other**. No pongas comando de build. Deploy.
3. Copia la URL que te da Vercel y pégala en Supabase > Authentication > URL Configuration > Site URL.

## 4. Primer uso
1. Entra a la URL de Vercel, pulsa "Crear cuenta" y confirma el correo.
2. Pulsa "Importar Excel" y selecciona tu archivo (hojas PLAN y PDCA).
3. Cada persona del equipo crea su cuenta con su correo y contraseña.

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

Si TI no permite Power Automate, el botón **Descargar Excel** del app sigue generando el archivo con el mismo formato.

## Seguridad (resumen)
- Todo requiere cuenta. Solo quien asignó (o filas importadas sin dueño) puede eliminar una acción.
- Las reglas "solo quien asignó mueve la fecha fin" y "solo quien asignó da apoyo" las aplica la pantalla, no la base de datos. Para un equipo de confianza basta.
- Las fotos están en un bucket público con nombres aleatorios: no se pueden listar, pero quien tenga el enlace exacto puede abrir la foto.
