# Prueba técnica: Cozy Journal + GitHub privado

Biblioteca unificada de prueba: repo privado de Mati, bolsa JSON versionada, un solo Diario de Gippeta. Este directorio contiene código y tests sintéticos, no datos del diario.

- repo-sync.cjs: cliente para leer y escribir la biblioteca con una sesión de GitHub ya autorizada. Antes de escribir exige el ID exacto de repo, privado, rama main, permisos y un SHA obtenido en lectura. Si GitHub rechaza el guardado, el llamador conserva la copia local.
- diary-overlay.cjs: proyección no destructiva de entradas futuras en ese mismo cuaderno; no crea otro. Las páginas proyectadas deberán exponerse como solo lectura en la UI y no subirse como duplicados.
- Tests: node repo-sync.test.cjs && node diary-overlay.test.cjs

## Siguiente corte, no desplegado

Registrar una GitHub App limitada al repo privado, usar inicio de sesión autorizado y mantener el secreto de cliente fuera de Pages. El canje de código vive en un servicio de autenticación sin almacenamiento de diarios; los datos van directo a GitHub REST. No pedir tokens personales por chat, no pegarlos en HTML, ni publicar el repositorio.

Integrar el cliente con el ciclo de guardado y conflicto. Validación mínima en dos perfiles: abrir la misma biblioteca sin importar; hoja nueva en un perfil, visible en el otro; rechazo sin sesión; dos cambios simultáneos sin pérdida; entrada de Gippeta visible en el mismo cuaderno. Estado actual: la biblioteca unificada está en GitHub y estas pruebas son locales con respuestas simuladas; no hay aún sincronización activada en Pages.
