# 0008 · Cuenta con contraseña

- **Estado:** Implementada (2026-12-20). Falta la prueba manual del autor: los cinco
  primeros criterios de aceptación (ver "Pendiente" en el bloque 3).
- **Fecha:** 2026-12-20
- **Depende de:** 0003 (sesión, nombre público, menú de usuario). Adelanta el `@usuario`
  de 0006.

## Problema

Hoy solo se entra con un código por correo (spec 0003) y la cuenta se crea sola la primera
vez. El autor quiere un acceso habitual: un registro con `@usuario`, correo, nombre,
contraseña y teléfono, entrar con `@usuario` o correo y contraseña, y recuperar la
contraseña. El código de 6 dígitos sigue sirviendo para confirmar la cuenta, para
recuperar la contraseña y como forma de entrar sin contraseña.

## Alcance

**Incluye:**

- Registro (`/registro`): `@usuario`, correo, nombre público, contraseña y teléfono
  opcional. La cuenta se confirma con el código de 6 dígitos que llega al correo.
- Entrar (`/entrar`) con `@usuario` o correo y contraseña. "Entrar con un código" se
  conserva, pero ya no crea cuentas.
- Recuperar la contraseña (`/recuperar`): correo, código de 6 dígitos y contraseña nueva.
- Completar la cuenta (`/cuenta/completar`) para las cuentas creadas antes de esta spec,
  que no tienen `@usuario`.
- Cambiar la contraseña (`/cuenta/contrasena`) y el teléfono (`/cuenta/telefono`) desde el
  menú de usuario.

**No incluye:**

- Cambiar el `@usuario` (lo trae 0006, con su límite de una vez cada 30 días).
- Cambiar el correo.
- Verificar el teléfono por SMS (decisión del autor: el teléfono es opcional y no se
  verifica).
- Proveedores sociales, verificación en dos pasos, captcha.
- Mostrar el `@usuario` en los comentarios o en un perfil (0006).

## Decisiones

| Pregunta                          | Decisión                                                                                                                                                                                                                                                                                                                                                        |
| --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ¿Qué pide el registro?            | `@usuario`, correo, nombre público, contraseña y teléfono (opcional). El nombre ya no se pide después del primer ingreso: llega elegido desde el registro.                                                                                                                                                                                                      |
| ¿Cómo se confirma la cuenta?      | Con "Confirmar correo" activado en Supabase, `signUp` envía un código de 6 dígitos (plantilla "Confirm signup" con `{{ .Token }}`). Se escribe en la misma pestaña y `verifyOtp` (`type: "signup"`) abre la sesión. Sin confirmar no se puede entrar.                                                                                                           |
| ¿Cómo se entra con `@usuario`?    | Supabase Auth solo entra con correo. El servidor busca el correo del `@usuario` con una función que solo puede ejecutar la clave secreta (`SUPABASE_SECRET_KEY`, solo en el servidor) y llama a `signInWithPassword`. El correo nunca llega al cliente. Si el `@usuario` no existe o la contraseña falla, el mensaje es el mismo.                               |
| ¿Se conserva entrar con código?   | Sí, como alternativa ("Entrar con un código"), pero ya no crea cuentas (`shouldCreateUser: false`): toda cuenta nueva pasa por el registro. Un correo sin cuenta recibe el mismo "Te enviamos un código" (no se revela si existe) y el correo no llega.                                                                                                         |
| ¿Cómo se recupera la contraseña?  | `resetPasswordForEmail` envía un código (plantilla "Reset Password" con `{{ .Token }}`); `verifyOtp` (`type: "recovery"`) abre la sesión y lleva a "Contraseña nueva". Sin enlaces, por lo mismo que en 0003: los antivirus gastan su único uso.                                                                                                                |
| ¿Qué reglas tiene la contraseña?  | De 8 a 72 caracteres (72 bytes es el límite de bcrypt), con al menos una letra y un número. Se configuran iguales en Supabase (longitud mínima 8, "letras y dígitos") y la app las comprueba antes de enviar. La protección contra contraseñas filtradas necesita el plan Pro: sigue pendiente (es el aviso del asesor que ya está anotado).                    |
| ¿Qué reglas tiene el `@usuario`?  | Las de 0006: `^[a-z0-9_]{3,30}$`, guardado en minúsculas, único. Se escribe con o sin `@`. Los `@usuario` son públicos (0006 los muestra), así que avisar "Ese @usuario ya existe" no revela nada privado.                                                                                                                                                      |
| ¿Dónde vive el teléfono?          | En una tabla aparte, `profile_contacts`, que solo lee y escribe su dueño (`profiles` es público). Opcional y sin verificar. Se guarda normalizado en formato internacional (E.164); 9 dígitos sin prefijo se entienden como un número de Perú (+51).                                                                                                            |
| ¿Cómo llegan el usuario y nombre? | En los metadatos de `signUp`. El trigger de registro los valida con las mismas reglas que la app (cualquiera puede llamar a la API con metadatos arbitrarios: la base es la que decide). El teléfono no va en los metadatos (viajaría en el JWT de cada petición): se guarda al confirmar el código, desde el estado del formulario, y se puede añadir después. |
| ¿Y las cuentas que ya existen?    | Al entrar, una cuenta sin `@usuario` va a "Completa tu cuenta" antes de seguir (como hoy va a "Elige tu nombre"). Una cuenta sin contraseña la crea con "¿Olvidaste tu contraseña?" o desde el menú.                                                                                                                                                            |

## Comportamiento

Todas las pantallas conservan `siguiente` (spec 0003) y vuelven a esa página al terminar.
Una persona con sesión que abre `/entrar`, `/registro` o `/recuperar` va directo a
`siguiente`. Cada campo tiene su etiqueta visible; los errores van junto al campo con
`aria-invalid`, `aria-describedby` y `role="alert"`, y el foco va al primer campo con error.

### Entrar (`/entrar`)

- Campos "@usuario o correo" (`autoComplete="username"`) y "Contraseña"
  (`autoComplete="current-password"`, con botón "Mostrar" que alterna `aria-pressed`).
  Botón "Entrar".
- Enlaces: "¿Olvidaste tu contraseña?" (`/recuperar`), "Entrar con un código" (el flujo de
  0003 sin crear cuentas) y "Crear cuenta" (`/registro`).
- Si va bien: a "Completa tu cuenta" si no tiene `@usuario`; si no, a `siguiente`.
- Si la cuenta no está confirmada, pasa al paso del código de confirmación (con el correo
  de la cuenta) y reenvía el código.

### Registro (`/registro`)

1. **Datos.** "@usuario", "Correo", "Nombre público" ("Así aparecerás en los
   comentarios"), "Contraseña" (`autoComplete="new-password"`, con las reglas visibles
   debajo) y "Teléfono (opcional)" (`type="tel"`, `autoComplete="tel"`). Botón "Crear
   cuenta". La Server Action valida todo, comprueba que el `@usuario` esté libre y llama a
   `signUp`.
2. **Código.** "Te enviamos un código a ana@…". Campo "Código de 6 dígitos" y botón
   "Confirmar cuenta"; "Reenviar código" con la cuenta atrás de 60 s de 0003. Si va bien,
   se guarda el teléfono (si lo hay) y se va a `siguiente`.

Si el correo ya tiene cuenta, Supabase responde igual que a uno nuevo y no envía nada (no
revela qué correos están registrados); el paso 2 incluye "¿Ya tienes cuenta? Entra".

### Recuperar la contraseña (`/recuperar`)

1. "Correo" y botón "Enviarme un código" (siempre responde "Si el correo tiene cuenta, te
   enviamos un código").
2. "Código de 6 dígitos" y botón "Continuar": abre la sesión y lleva a "Contraseña nueva".
3. "Contraseña nueva" (con las reglas) y "Guardar contraseña": va a `siguiente` con el aviso
   "Contraseña actualizada".

### Completar la cuenta (`/cuenta/completar`)

Solo para cuentas sin `@usuario`. Pide "@usuario" (y "Nombre público" si aún no lo eligió).
Guardar lleva a `siguiente`. Mientras no lo complete, las páginas que exigen el nombre
(escribir en la comunidad) siguen comportándose como hoy.

### Menú de usuario

Muestra el nombre y el `@usuario`. Añade "Contraseña" (`/cuenta/contrasena`: crear o
cambiar, con la sesión actual) y "Teléfono" (`/cuenta/telefono`: ver, cambiar o quitar).

### Mensajes de error

| Causa                                     | Mensaje                                                          |
| ----------------------------------------- | ---------------------------------------------------------------- |
| `@usuario` mal escrito                    | "Usa de 3 a 30 letras minúsculas, números o _."                  |
| `@usuario` ocupado                        | "Ese @usuario ya existe. Prueba con otro."                       |
| Contraseña que no cumple las reglas       | "Usa al menos 8 caracteres, con una letra y un número."          |
| Contraseña igual a la anterior            | "La contraseña nueva debe ser distinta de la actual."            |
| Teléfono mal escrito                      | "Revisa el número: 9 dígitos o con el código de país (+51…)."    |
| Usuario, correo o contraseña incorrectos  | "El @usuario, el correo o la contraseña no coinciden."           |
| Correo no autorizado (sin dominio propio) | "Por ahora el acceso está limitado. Vuelve pronto." (el de 0003) |
| Código, demasiados envíos, otros          | Los de 0003                                                      |

## Datos

### Migración `cuenta_con_contrasena`

- `profiles.username text unique`, con `check (username ~ '^[a-z0-9_]{3,30}$')`. Nullable
  solo por las cuentas anteriores; la app las manda a completarlo. Lectura pública como el
  resto del perfil; se escribe una sola vez (si es `null`) desde la app; cambiarlo es 0006.
- `profile_contacts`: `user_id` (clave primaria, referencia a `profiles`, se borra en
  cascada), `phone` (`check` E.164: `^\+[1-9][0-9]{7,14}$`) y `updated_at`. RLS: leer,
  crear, cambiar y borrar solo el dueño (`user_id = (select auth.uid())`).
- `private.handle_new_user` lee `username` y `display_name` de los metadatos. Si los dos
  cumplen las reglas, crea el perfil con ellos y `name_chosen = true`; si el `@usuario` está
  ocupado, falla con `jf_username_taken` (y Supabase no crea la cuenta). Sin metadatos (las
  cuentas creadas por el panel) crea el perfil "Lector" de 0003.
- Para saber si un `@usuario` está libre basta leer `profiles.username`, que es público
  (sin función aparte; ver "Decisiones y desviaciones").
- `public.login_email(p_username text) returns text`: el correo de ese `@usuario`, o `null`.
  `security definer`, ejecutable **solo** por `service_role`; ni `anon` ni `authenticated`.
- Completar la cuenta es un `update` de `profiles.username` (RLS: solo el propio perfil).
  El trigger `profiles_before_update` lo normaliza y lo rechaza con `jf_invalid_username`
  si no cumple la regla o con `jf_username_locked` si ya tenía uno.

### Código

- `src/lib/auth/auth-model.ts`: `validateUsername`, `validatePassword`, `validatePhone`,
  `parseLoginIdentifier` (`@usuario` o correo) y los mensajes nuevos.
- `src/lib/auth/secret-client.ts` (`import "server-only"`): cliente con
  `SUPABASE_SECRET_KEY` y sin sesión, que solo llama a `login_email`.
- Server Actions nuevas en `src/features/auth/`: `signInWithPassword`, `register`,
  `confirmSignup`, `resendSignupCode`, `requestPasswordReset`, `verifyResetCode`,
  `updatePassword`, `completeAccount`, `savePhone`.
- `Viewer` gana `username: string | null`.

## Seguridad

- `SUPABASE_SECRET_KEY` vive solo en `.env.local` y en las variables del servidor de
  producción, nunca en `NEXT_PUBLIC_*`. Se documenta en `.env.example` sin valor. Solo la
  usa `secret-client.ts` y solo para `login_email`.
- Ninguna respuesta revela si un correo tiene cuenta (registro, código, recuperación).
- El teléfono no sale de `profile_contacts` ni del menú de su dueño; los registros del
  servidor no lo incluyen (como el correo).
- Todas las acciones validan en el servidor; la base vuelve a validar `@usuario`, nombre y
  teléfono.
- Los límites de Supabase Auth cuentan por IP y todas las peticiones salen del servidor de
  la app: con poco tráfico basta; antes de abrir el registro a mucha gente se revisa
  (captcha o pasar la IP de origen).
- Sin dominio verificado en Resend, los correos solo llegan al autor: el registro de otras
  personas falla al enviar el código ("Por ahora el acceso está limitado") y la cuenta queda
  sin confirmar, ocupando su `@usuario`. Se limpia en el SQL Editor hasta verificar el
  dominio.

## Accesibilidad

- Una sola columna, etiquetas visibles, `autoComplete` correcto en cada campo (los gestores
  de contraseñas funcionan) y reglas de la contraseña asociadas con `aria-describedby`.
- "Mostrar" la contraseña es un `<button>` con `aria-pressed`; no mueve el foco.
- Al pasar al paso del código, el foco va al campo del código; la cuenta atrás se anuncia
  sin interrumpir (como en 0003).
- Áreas táctiles de 44 px y contraste AA.

## Criterios de aceptación

- [ ] Registrarse con `@usuario`, correo, nombre, contraseña y teléfono pide el código y, al
      confirmarlo, deja la sesión abierta con el nombre ya elegido.
- [ ] No se puede entrar con una cuenta sin confirmar.
- [ ] Se entra con `@usuario` y con correo; un `@usuario` inexistente y una contraseña
      incorrecta dan el mismo mensaje.
- [ ] "Entrar con un código" funciona para una cuenta existente y no crea cuentas.
- [ ] Recuperar la contraseña con el código permite entrar con la contraseña nueva.
- [x] Dos cuentas no pueden tener el mismo `@usuario`, aunque se escriba con mayúsculas
      (`0008_cuenta.sql`).
- [x] Nadie lee el teléfono de otra persona, ni como anónimo ni con sesión
      (`0008_cuenta.sql` y `pnpm test:db`).
- [x] Ni `anon` ni `authenticated` pueden ejecutar `login_email` (`0008_cuenta.sql` y
      `pnpm test:db`).
- [x] Una cuenta anterior sin `@usuario` va a "Completa tu cuenta" al entrar (probado por
      el autor con su cuenta en el bloque 2).

## Pruebas

- **Unitarias:** `validateUsername`, `validatePassword` (bordes de 8 y 72 bytes, letras y
  números, emojis), `validatePhone` (+51, 9 dígitos, espacios y guiones, prefijos
  inválidos), `parseLoginIdentifier` y la traducción de los errores nuevos de Auth
  (`invalid_credentials`, `email_not_confirmed`, `weak_password`, `same_password`,
  `user_already_exists`).
- **Componentes:** los formularios de entrar, registro (dos pasos), recuperar (tres pasos),
  completar la cuenta, contraseña y teléfono: foco, errores, mostrar la contraseña y la
  cuenta atrás.
- **SQL** (`0008_cuenta.sql`): el trigger con metadatos válidos, inválidos, sin metadatos y
  con `@usuario` ocupado; `username` único sin importar mayúsculas; elegirlo solo una vez y
  solo el propio; `profile_contacts` solo para su dueño; `login_email` rechazado a
  `anon` y `authenticated`.
- **`pnpm test:db`:** el anónimo no lee `profile_contacts` ni ejecuta `login_email`.
- **Manual (autor):** registro y confirmación con su correo (es el único que recibe correos
  sin dominio), entrar con `@usuario` y con correo, recuperar la contraseña.

## Configuración en Supabase (la hace el autor en el panel)

1. Authentication → Sign In / Providers → Email: "Confirm email" activado.
2. En la misma sección, contraseñas: longitud mínima 8 y requisitos "Letters and digits".
3. Plantillas "Confirm signup" y "Reset Password" con el código (`{{ .Token }}`) en vez del
   enlace, como la de "Magic Link".
4. Project Settings → API Keys: crear una clave secreta y copiarla a `.env.local` como
   `SUPABASE_SECRET_KEY` (y a las variables del servidor de producción).

## Orden de implementación

1. **Base:** migración con sus pruebas SQL, tipos, `Viewer.username`, reglas de validación
   y el cliente con la clave secreta.
2. **Registro y confirmación:** `/registro`, código de confirmación, reenviar, entrar con
   código sin crear cuentas y "Completa tu cuenta".
3. **Contraseña:** entrar con `@usuario` o correo, recuperar, cambiar la contraseña,
   teléfono y menú.

### Resultado del bloque 1

- **Migración `cuenta_con_contrasena`** (`20261220192238`), como en "Datos": `username`
  (único, con su `check`, lectura pública y `update` solo si era `null`),
  `private.normalize_username` y `private.normalize_display_name` (las mismas reglas que
  la app; el trigger de `profiles` las usa con el rol de quien edita, por eso
  `authenticated` puede ejecutarlas), el trigger de registro con los metadatos,
  `profile_contacts` con sus cuatro políticas y `login_email` solo para `service_role`
  (se retira de `anon` y `authenticated` de forma explícita: Supabase concede las
  funciones nuevas de `public` por defecto). Se ensayó en una transacción revertida con su
  prueba SQL antes de aplicarla con el MCP.
- **Tipos:** `profiles.username`, `profile_contacts` y `login_email` en
  `database.types.ts`. Los tipos generados dicen que `login_email` devuelve `string`;
  `queryLoginEmail` (`src/lib/data/account-queries.ts`) acepta también `null` y rechaza
  cualquier otra cosa.
- **Código:** `Viewer.username`; `validateUsername`, `validatePassword` (bytes para el
  límite de 72, letra de la `a` a la `z` y dígito como Supabase), `validatePhone` (vacío =
  sin teléfono; 9 dígitos que empiezan por 9 = celular de Perú) y `parseLoginIdentifier`
  con sus mensajes; `readSupabaseSecretKey` (acepta `sb_secret_…` o la antigua con rol
  `service_role`); `secret-client.ts` (`server-only`) solo exporta `findLoginEmail`.
  `SUPABASE_SECRET_KEY` documentada en `.env.example`. Las reglas y `findLoginEmail` aún no
  las usa ninguna pantalla: las usan los bloques 2 y 3.
- **Pruebas:** `0008_cuenta.sql` (23 casos) y las demás pruebas SQL en verde; `pnpm check`
  804; `pnpm test:db` 58 (el anónimo lee el `@usuario`, pero no los teléfonos ni
  `login_email`); `pnpm build` sin errores. Asesores: solo los avisos de antes (contraseñas
  filtradas e índices sin usar).

### Resultado del bloque 2

- **Migración extra `telefono_con_upsert`** (`20261220193342`): el `upsert` de PostgREST
  actualiza en el conflicto todas las columnas que envía (`user_id` y `phone`), y con solo
  `update (phone)` fallaba siempre, también la primera vez. Se concede `update (user_id)`;
  la política de `update` sigue exigiendo que sea el propio. La prueba SQL que lo reproduce
  (`upsert` como lo envía PostgREST) falló antes de la migración y pasa después.
- **Registro (`/registro`, `RegisterForm`):** campos controlados (lo escrito, también la
  contraseña, sigue ahí al volver o tras un error; la contraseña nunca vuelve del
  servidor), cada error junto a su campo y el foco en el primero, "Mostrar" con
  `aria-pressed` (nombre accesible "Mostrar contraseña"). `register` valida todo
  (`readRegistration`), comprueba que el `@usuario` esté libre (`queryUsernameTaken`) y
  llama a `signUp` con el `@usuario` y el nombre en los metadatos. Si Auth responde 500
  (el trigger rechazó el perfil) vuelve a mirar el `@usuario`: si ya está ocupado, lo dice
  junto al campo. Si Supabase devolviera la sesión ("Confirm email" desactivado), lo
  registra como error de configuración y sigue como una cuenta confirmada.
- **Código de confirmación:** el paso del código es ahora `CodeStep`, compartido con entrar
  con código. `confirmSignup` usa `verifyOtp` (`type: "signup"`) y guarda el teléfono con
  la sesión ya abierta. Si el teléfono falla, la cuenta queda abierta y se dice ("Tu
  cuenta está lista, pero no pudimos guardar el teléfono…") con "Continuar".
  `resendSignupCode` usa `resend` (`type: "signup"`) con la misma cuenta atrás.
- **Entrar con código:** `shouldCreateUser: false`. Para un correo sin cuenta Supabase
  responde `otp_disabled` y la app contesta "Te enviamos un código" igual
  (`isUnknownOtpAccount`). `/entrar` ya no dice que crea la cuenta y enlaza a "Crear
  cuenta"; `/registro` enlaza a "Entrar" (siempre visible, no solo en el paso del código).
- **Completa tu cuenta (`/cuenta/completar`):** pide el `@usuario` (y el nombre si falta).
  Entrar con código, `/entrar` y `/registro` deciden adónde ir con
  `afterSignInPath`. El menú de usuario muestra "Completa tu cuenta" mientras falte el
  `@usuario` (así se ve también sin volver a entrar).
- **Pruebas:** unitarias de `readRegistration`, `isUnknownOtpAccount` y `afterSignInPath`;
  componentes del registro (10), completar la cuenta (5) y el menú; las de entrar con
  código siguen igual tras pasar a `CodeStep`. `0008_cuenta.sql` 24; `pnpm test:db` 61 (el
  anónimo no guarda teléfonos ni completa cuentas; un `@usuario` de nadie está libre);
  `pnpm check` 829; `pnpm build` sin errores.
- **Pendiente:** la prueba manual, que necesita la configuración de Supabase (sobre todo
  "Confirm email" y la plantilla "Confirm signup" con `{{ .Token }}`). Sin dominio en
  Resend solo se puede registrar el correo del autor, que ya tiene cuenta: para probar el
  registro completo hay que usar otra dirección que Resend acepte o verificar el dominio.

### Resultado del bloque 3

- **Entrar (`/entrar`, `PasswordSignInForm`):** "@usuario o correo" y "Contraseña" (con
  "Mostrar"), y los enlaces "¿Olvidaste tu contraseña?", "Entrar con un código" y "Crear
  cuenta". `signInWithPassword` reconoce el identificador (`parseLoginIdentifier`); con un
  `@usuario` busca el correo con la clave secreta (`findLoginEmail`). Un `@usuario` que no
  existe y una contraseña incorrecta dan el mismo mensaje. Sin `SUPABASE_SECRET_KEY`,
  entrar con `@usuario` responde el error genérico y lo registra (con correo sigue
  funcionando). Una cuenta sin confirmar (Supabase solo lo dice tras una contraseña
  correcta) reenvía el código y pasa a "Confirmar y entrar" sin salir de la página.
- **Entrar con código** pasa a `/entrar/codigo`, con el formulario de 0003, ahora
  `EmailCodeForm` (el mismo de la recuperación, con otro texto en el botón).
- **Recuperar (`/recuperar`):** correo → código (`verifyOtp`, `type: "recovery"`) →
  `/cuenta/contrasena` con la sesión de recuperación. Con sesión, `/recuperar` lleva
  directo a cambiar la contraseña.
- **Contraseña (`/cuenta/contrasena`):** crear o cambiar con `updateUser`. Al guardar dice
  "Contraseña actualizada." con el foco y "Continuar" hacia `siguiente`.
- **Teléfono (`/cuenta/telefono`):** muestra el guardado (`getOwnPhone`, una petición por
  la clave primaria); guardar lo normaliza y vacío lo quita (`deleteOwnPhone`).
- **Menú:** nombre y `@usuario`, "Cambiar nombre", "Contraseña", "Teléfono", "Estudio"
  (autor) y "Salir"; "Completa tu cuenta" mientras falte el `@usuario`.
- **Código compartido:** `SignupCodeStep` (confirmar la cuenta tras el registro o al
  entrar sin confirmar) y `PhoneFailedNotice` salen del registro; `PasswordField` y
  `TextField` sirven a todos los formularios.
- **Pruebas:** componentes de entrar con contraseña (6), contraseña nueva (2), teléfono
  (3) y el menú (`@usuario`, enlaces y el recorrido con Tab, que ahora tiene dos
  elementos más); el mensaje de `reauthentication_needed`. `pnpm test:db` 63 (el
  anónimo no lee ni borra teléfonos); `pnpm check` 841; `pnpm build` sin errores.
- **Pendiente:** la prueba manual. Entrar con `@usuario` necesita `SUPABASE_SECRET_KEY` en
  `.env.local` (aún no está); recuperar la contraseña necesita la plantilla "Reset
  Password" con `{{ .Token }}`. La revisión a 1440 px y 390 px sigue pendiente (el MCP de
  Playwright no conecta).

## Decisiones y desviaciones

- 2026-12-20: acceso con contraseña y registro con `@usuario`; teléfono opcional y sin
  verificar; esta spec va antes que la cola de moderación (decisiones del autor).
- 2026-12-20 (bloque 1): sin `username_available` ni `set_username`. El `@usuario` ya es
  público en `profiles`, así que comprobar si está libre es una lectura normal; y elegirlo
  es un `update` que el trigger valida y bloquea después de la primera vez. Dos funciones
  menos expuestas en la API, con las mismas garantías.
- 2026-12-20 (bloque 3): entrar con código vive en `/entrar/codigo` para que `/entrar` sea
  el acceso con contraseña. "Contraseña actualizada" se muestra en la misma página con
  "Continuar", en vez de llevar el aviso a `siguiente` (no hay avisos entre páginas).
