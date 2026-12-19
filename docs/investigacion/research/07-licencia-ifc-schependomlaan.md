# 07 · Licencia del IFC «Schependomlaan» para el Hack CChC 2026

> **Aviso:** Análisis informativo preparado con asistencia de IA. No es asesoría legal ni reemplaza a
> un abogado habilitado. Revisar con abogado antes de firmar o publicar.

Fecha: 27-nov-2026 · Pedido por: Alertín (hack-prep) · Jurisdicción: Chile (Ley 17.336) para el uso; licencia CC BY 4.0
(internacional) y material de origen neerlandés. Confianza media: no hay texto de los permisos que dieron los dueños.

## Veredicto

| Uso | Semáforo | Condición |
|---|---|---|
| Demo en vivo del Hack CChC (18-20 dic) | 🟡 Amarillo | Usable con atribución completa y con el correo de abajo enviado antes del 10-dic. Si responden «solo académico», cambiar a Simple-Scene. |
| Material público (pitch, video, redes, deck) | 🟡 Amarillo, tirando a rojo | Solo capturas breves con atribución en pantalla; nada de publicar el archivo ni hacerlo la imagen principal de la campaña hasta tener confirmación escrita. Preferir Simple-Scene en todo lo que quede publicado. |
| Producto comercial (la plataforma BIM de la obra: modelo de muestra, demo de venta, onboarding, entrenamiento o ajuste de modelos) | 🔴 Rojo | No sin permiso escrito de los dueños (Hendriks Bouw en Ontwikkeling y ROOT bv) o de quien pueda licenciar por ellos. |
| bSI Simple-Scene IFC4 (respaldo) | 🟢 Verde | CC BY 4.0 otorgada por buildingSMART International, que es el dueño. Sirve para hack, material público y producto, con atribución. |

Requiere abogado: no para el hack si se usa Simple-Scene o si llega la confirmación; sí si el equipo quiere el
Schependomlaan dentro del producto sin permiso expreso de los dueños (licencia de PI).

## Hechos verificados (27-nov-2026, GitHub API y raw)

1. **LICENSE.MD** del repo `openBIMstandards/Archive-DataSetSchependomlaan`, único commit `af51ad5`, 8-abr-2016, autor
   `SvSchaijk` (Stijn van Schaijk, el tesista). Texto: «(C) original owners. This work is licensed under the Creative
   Commons Attribution 4.0 International License.» La copia local `hack-prep/ifc/schependomlaan-ifc2x3/LICENSE.txt`
   es idéntica. **Verificado.**
2. **README** con «All data owners have given permission to use the data for scientific and academic purposes»:
   aparece desde el commit `fc7f7e6` (25-abr-2016, Stijn van Schaijk), sigue en `5e6265e` (9-oct-2018, Léon van Berlo,
   agrega DOI 10.17605/OSF.IO/NE2YU) y el 8-jun-2020 se renombra a `README-old.md` (`d057360`, Léon van Berlo) cuando
   el repo se archiva y se mueve. **Verificado.**
3. **El README «antiguo» no está superado.** El dataset vive hoy en
   `buildingsmart-community/Community-Sample-Test-Files/IFC 2.3.0.1 (IFC 2x3)/Schependomlaan/` y su `README.md`
   vigente repite la misma frase de uso científico y académico. Ese repo comunitario no tiene LICENSE propio; su
   README raíz dice que quien sube archivos publica bajo CC BY 4.0. **Verificado.**
4. Partes nombradas: tesis de máster de Stijn van Schaijk (ISBE, TU Eindhoven), con Hendriks Bouw en Ontwikkeling
   (mandante), ROOT bv (autor del modelo de diseño en Archicad), TNO y RAAMAC. Es un edificio real en Nijmegen.
   El sitio original `schependomlaan.nl` no se revisó (sin verificar si sigue en línea).
5. El repo `buildingSMART/Sample-Test-Files` hoy solo trae `Simple-Scene` en IFC 2x3; su LICENSE: «(C) buildingSMART
   International Ltd.» CC BY 4.0. Igual al `LICENSE.txt` local de `bsi-simple-scene-ifc4/`. **Verificado.**

## Por qué amarillo y no verde

- **Cadena de títulos dudosa.** La CC BY 4.0 la puso el tesista con la leyenda «(C) original owners», pero los
  dueños, según el mismo repo, solo autorizaron «scientific and academic purposes». Una licencia CC solo vale si
  quien la otorga tiene el derecho. Si el tesista no podía conceder uso comercial, la CC BY no cubre al equipo, aunque
  la hayamos aceptado de buena fe (*inferido* de los dos textos; no hay documento de los dueños).
- **Las dos leyendas conviven desde abril de 2016 y la académica sigue publicada hoy.** No hay una versión posterior
  que la retire: no se puede leer como derogada.
- **El hack no es claramente académico.** Es una competencia con premios, el equipo participa con un proyecto propio y la PI queda
  del equipo; la demo es una vitrina comercial de Alertín. Una lectura estricta lo deja fuera de «scientific and
  academic»; una lectura amplia (evento de innovación de un gremio, sin venta) lo deja dentro. Por eso amarillo.
- **Riesgo práctico bajo en el hack:** dataset público desde 2016, archivado, usado en investigación y benchmarks,
  y la demo no vende el modelo. El riesgo sube cuando el archivo o su imagen quedan publicados y asociados a la marca.
- **Bases del Hack CChC:** sin verificar. Revisar si exigen declarar datasets de terceros o si otorgan al
  organizador licencia sobre lo presentado (si la otorgan, el Schependomlaan no puede ir en el entregable, porque
  el equipo no puede sublicenciar lo que no tiene claro).

## Cómo usarlo si se usa (demo y capturas)

- Usar solo el IFC (`design-model.ifc`, `week28-as-planned.ifc`). No usar event logs «with actors», fotos ni
  videos de dron (pueden traer datos personales de trabajadores; Ley 21.719 y RGPD).
- Antes de mostrarlo, revisar `IfcPerson` / `IfcOrganization` del `IfcOwnerHistory` y no exhibir nombres en pantalla.
- No subir el IFC a un repo, bucket o visor público del equipo. Si el visor del hack es público, servirlo con acceso
  restringido o usar Simple-Scene.
- Indicar que se modificó si se recorta, convierte o anota (CC BY 4.0 §3(a)(1)(B)).

### Atribución exacta (lámina final, pie de video y README del repo del hack)

> Modelo «Schependomlaan» (IFC 2x3), © sus dueños originales (Hendriks Bouw en Ontwikkeling y ROOT bv), recopilado
> por Stijn van Schaijk (TU Eindhoven, ISBE) con TNO y RAAMAC. Fuente: github.com/buildingsmart-community/Community-Sample-Test-Files
> (antes openBIMstandards/DataSetSchependomlaan, DOI 10.17605/OSF.IO/NE2YU). Licencia CC BY 4.0
> (creativecommons.org/licenses/by/4.0/). Modificado por el equipo Alertín para esta demo. Sin garantías; los dueños no
> respaldan al equipo Alertín ni a este proyecto.

Versión corta para pie de captura: «Modelo Schependomlaan © dueños originales · S. van Schaijk/TU/e · CC BY 4.0 · modificado».

### Atribución para el respaldo Simple-Scene

> «Simple-Scene» (IFC4), © buildingSMART International Ltd. Fuente: github.com/buildingSMART/Sample-Test-Files.
> Licencia CC BY 4.0 (creativecommons.org/licenses/by/4.0/). Modificado por el equipo Alertín.

## Alternativa recomendada

1. **Demo:** preparar las dos rutas. Simple-Scene como modelo de base (verde para todo) y Schependomlaan como
   «escala real» solo en la demo en vivo, si llega confirmación o si Rodrigo acepta el amarillo.
2. **Material público:** grabar pitch y video con Simple-Scene. Si se quiere un edificio de escala real, buscar
   uno con licencia del propio dueño (por ejemplo, un modelo propio del equipo o de un cliente con autorización escrita).
3. **Producto:** solo Simple-Scene o modelos propios / con contrato.

## Borrador de correo (lo envía Rodrigo, desde `<correo del equipo>`)

Destinatario: `technical@buildingsmart.org` (dirección publicada en el README del repo comunitario). Si se conoce
un correo público vigente de Stijn van Schaijk o de Léon van Berlo, en copia; no inventar direcciones.

**Subject:** Permission check: use of the Schependomlaan IFC dataset in a hackathon demo

> Dear buildingSMART technical team,
>
> I am Rodrigo Requena, a member of team Alertín. Our team is
> taking part in a hackathon organised by the Chilean Chamber of Construction (CChC) on 18-20 December 2026. It is a
> competition with prizes, and the intellectual property of each entry stays with the team.
>
> We would like to use the Schependomlaan IFC 2x3 design model (from the Community-Sample-Test-Files repository,
> formerly openBIMstandards/DataSetSchependomlaan) in our live demo and in short screenshots in the pitch and in a
> demo video, with full attribution under CC BY 4.0.
>
> We noticed two texts that point in different directions: LICENSE.MD grants CC BY 4.0, while the README states
> that the data owners gave permission "for scientific and academic purposes". Could you please confirm which
> applies, and specifically:
>
> 1. Is our use in a hackathon demo, pitch and demo video acceptable?
> 2. Is commercial use (for example, as a sample model inside a commercial BIM product) allowed, or would we need
>    permission from Hendriks Bouw en Ontwikkeling and ROOT bv? If so, could you point us to the right contact?
>
> We will not redistribute the files, and we will credit the original owners, Stijn van Schaijk and TU Eindhoven.
> If the answer is "academic use only", we will switch to the buildingSMART Simple-Scene model.
>
> Thank you for maintaining these datasets.
>
> Kind regards,
> Rodrigo Requena
> Team Alertín · Hack CChC 2026
> <correo del equipo>

## Pendiente (descompuesto)

1. Aceptar o no el amarillo para la demo en vivo con Schependomlaan (reversible: se cambia de modelo).
2. Enviar el correo de arriba antes del 10-dic (irreversible solo en cuanto a lo que se pregunta; no compromete nada).
3. Confirmar que pitch y video se graban con Simple-Scene (recomendado).
4. Revisar las bases del Hack CChC por cláusulas de licencia al organizador sobre lo presentado.

## Cierre

- **Fuentes consultadas:** GitHub API y raw de `openBIMstandards/Archive-DataSetSchependomlaan` (LICENSE.MD,
  README.md, README-old.md, historial de commits); `buildingsmart-community/Community-Sample-Test-Files` (README raíz
  y README de Schependomlaan); `buildingSMART/Sample-Test-Files` (LICENSE, README); `LICENSE.txt` locales de
  `hack-prep/ifc/`; texto CC BY 4.0 (creativecommons.org/licenses/by/4.0/legalcode).
- **Sin verificar:** el permiso real que dieron los dueños (no publicado); si `schependomlaan.nl` sigue en línea;
  bases del Hack CChC; si el IFC trae nombres de personas en `IfcOwnerHistory`.
- **Espera aprobación:** pasos 1 a 3 de «Pendiente».
- **Siguiente paso:** Alertín arma la demo sobre Simple-Scene como base y deja Schependomlaan detrás de un interruptor
  hasta que llegue la respuesta.
