# MediClinic — Expediente Clínico Digital

Prototipo web desarrollado para el Proyecto Integrador de la materia *Ingeniería de Software*. Permite gestionar pacientes, agenda de citas, consultas médicas con receta y reportes mensuales básicos.

## Tecnologías usadas
* **Backend:** Node.js con Express
* **Frontend:** HTML5 y JavaScript
* **Almacenamiento:** Archivo local `data.json` (se crea automáticamente al iniciar)

## Cómo ejecutarlo
1. Clonar o descargar este repositorio.
2. Abrir una terminal en la carpeta del proyecto e instalar las dependencias:
   ```bash
   npm install
Iniciar el servidor:Bashnpm start
Abrir en el navegador: http://localhost:3000 (en GitHub Codespaces, abrir el puerto 3000 desde la pestaña Puertos).

## Usuarios de prueba

| Rol | Usuario | Contraseña |
| :--- | :--- | :--- |
| Administrador | `admin` | `admin123` |
| Médico | `medico` | `med123` |
| Recepcionista | `recepcion` | `rec123` |

## Reglas principales implementadas

- **RN-01:** Evita agendar dos citas al mismo médico en la misma fecha y hora.
- **RN-02:** Bloquea la edición de un expediente una vez que ha sido cerrado.
- **RN-03:** Obliga a capturar un contacto de emergencia al registrar un paciente.

## Observación conocida (pruebas)

- Al intentar agendar una cita empalmada (RN-01), el sistema bloquea correctamente el registro y muestra el mensaje de error en el banner superior, pero si el usuario está desplazado en la sección de *Agenda*, el aviso puede quedar fuera de la vista.

## Autor

- **Marco Antonio Quintero Zazueta** — Ingeniería de Software, UAS.
