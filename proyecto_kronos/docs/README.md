# KRONOS — Sistema de Gestión de Enfermedades Crónicas
**Subred Norte E.S.E. — Bogotá D.C.**  
*Autores: Yuliana Barcelo, Valentina Luna, Gabriela Julio*

---

## Descripción

KRONOS es un sistema de gestión de pacientes con enfermedades crónicas de la Subred Norte E.S.E. de Bogotá. Permite consultar datos desde la API pública de `datos.gov.co`, almacenarlos localmente y realizar operaciones CRUD (Crear, Leer, Actualizar, Eliminar) tanto desde una interfaz de línea de comandos (CLI) como desde una interfaz web.

---

## Estructura del Proyecto

```
proyecto_kronos/
│
├── main.py              ← Menú CLI (Módulos 1–4)
├── server.py            ← Servidor web Flask (Controlador Web)
│
├── api/
│   └── api_client.py    ← Módulo 3: Consumo de API Socrata
│
├── data/
│   ├── storage.py       ← Módulo 4: CRUD sobre datos_local.json
│   ├── processor.py     ← Módulo 6: Análisis y filtrado
│   └── datos_local.json ← Generado automáticamente al traer datos
│
├── models/
│   └── entidades.py     ← Módulo 2: Clases del dominio (MVC - Modelo)
│
├── utils/
│   └── visualizer.py    ← Módulo 7: Visualización (pendiente)
│
├── static/              ← Frontend web (MVC - Vista)
│   ├── index.html
│   ├── css/style.css
│   └── js/app.js
│
└── docs/
    └── README.md
```

---

## Patrón MVC

| Capa          | Archivo(s)                              | Responsabilidad                                      |
|---------------|-----------------------------------------|------------------------------------------------------|
| **Modelo**    | `models/entidades.py`                   | Clases del dominio: `RegistroPaciente`, `Paciente`, `EstadoClinico`, etc. Lógica de riesgo. |
| **Vista**     | `static/index.html`, `static/css/style.css`, `static/js/app.js` | Interfaz web en el navegador. |
| **Controlador** | `server.py` (web), `main.py` (CLI)    | Recibe peticiones, llama al Modelo y devuelve resultados a la Vista. |

La capa de acceso a datos (`api_client.py`, `storage.py`, `processor.py`) actúa como **capa de servicio** entre el Controlador y el Modelo.

---

## Requisitos

- **Python 3.10 o superior**
- **pip** (instalador de paquetes)

### Librerías necesarias

```
requests
flask
flask-cors
```

---

## Instalación

### 1. Clonar o descomprimir el proyecto

```bash
# Si tienes el ZIP, descomprime y entra a la carpeta:
cd proyecto_kronos
```

### 2. Instalar dependencias

```bash
pip install requests flask flask-cors
```

O si tienes el archivo `requerimientos.bat` (Windows), ejecutarlo directamente.

---

## Ejecución

### Opción A — Interfaz Web (recomendada)

```bash
# Desde la carpeta proyecto_kronos/
python server.py
```

Luego abre tu navegador en:  
**http://localhost:5000**

### Opción B — Interfaz CLI (terminal)

```bash
# Desde la carpeta proyecto_kronos/
python main.py
```

---

## Uso del Sistema Web

### 1. Traer datos de la API

En el sidebar izquierdo, ingresa el número de registros deseado (hasta 2,602) y haz clic en **⬇ Traer de la API**. Los datos se guardan automáticamente en `data/datos_local.json`.

### 2. Consulta y Filtros (pestaña Consulta)

Usa los filtros del sidebar para filtrar por:
- Plan de Beneficios (Contributivo / Subsidiado)
- Escala de Disnea
- Clasificación IMC
- Estado Clínico por sistema (Cardiovascular, Pulmonar, Neurológico, Mental, Osteomuscular)
- Solo Adultos Mayores (≥60 años)
- Puntaje de Riesgo mínimo (0–4)

Haz clic en **Aplicar filtros** para ver los resultados. También puedes buscar por texto libre (diagnóstico, sede) en la barra superior de la tabla.

Haz clic en los encabezados de columna para **ordenar** la tabla.

### 3. Agregar Registro (pestaña Agregar)

Llena el formulario con los datos del paciente y haz clic en **Guardar registro**. El sistema asigna automáticamente un ID y calcula el puntaje de riesgo.

### 4. Editar Registro

En la tabla, haz clic en **✏ Editar** en la fila correspondiente. Selecciona el campo a modificar, ingresa el nuevo valor y guarda.

### 5. Eliminar Registro

Haz clic en **🗑 Eliminar** y confirma en el modal. El registro se elimina permanentemente de `datos_local.json`.

### 6. Resumen Estadístico (pestaña Resumen)

Muestra estadísticas generales del almacenamiento local:
- Total de registros, adultos mayores, pacientes con obesidad, riesgo alto
- Distribución de puntaje de riesgo (barras)
- Pacientes por sede (barras)

---

## Puntaje de Riesgo (0–4)

Calculado por `RegistroPaciente.calcularPuntajeRiesgo()` en `models/entidades.py`:

| Criterio                              | Puntos |
|---------------------------------------|--------|
| Edad ≥ 60 años (adulto mayor)         | +1     |
| 2 o más sistemas clínicos anormales   | +1     |
| IMC en rango de obesidad (OMS)        | +1     |
| Escala de disnea GRAVE o MUY GRAVE    | +1     |

---

## Uso del CLI (main.py)

```
╔══════════════════════════════════════════════╗
║          KRONOS — Subred Norte E.S.E.        ║
╠══════════════════════════════════════════════╣
║  1. Consultar API y guardar localmente       ║
║  2. Ver todos los registros                  ║
║  3. Buscar registro por ID                   ║
║  4. Agregar registro manual                  ║
║  5. Editar un campo de un registro           ║
║  6. Eliminar un registro                     ║
║  7. Resumen estadístico                      ║
║  8. Filtrar por puntaje de riesgo            ║
║  0. Salir                                    ║
╚══════════════════════════════════════════════╝
```

---

## API REST (endpoints de server.py)

| Método   | Endpoint                   | Acción                          |
|----------|----------------------------|---------------------------------|
| `GET`    | `/`                        | Sirve el frontend web           |
| `POST`   | `/api/consultar`           | Traer datos de datos.gov.co     |
| `GET`    | `/api/registros`           | Listar todos los registros      |
| `GET`    | `/api/registros/<id>`      | Obtener un registro por ID      |
| `POST`   | `/api/registros`           | Crear un registro manual        |
| `PATCH`  | `/api/registros/<id>`      | Actualizar un campo             |
| `DELETE` | `/api/registros/<id>`      | Eliminar un registro            |
| `GET`    | `/api/resumen`             | Resumen estadístico             |

---

## Dataset

**Fuente:** [Datos Abiertos Colombia — Enfermedades Crónicas Subred Norte E.S.E.](https://www.datos.gov.co/resource/2uxx-gxp3.json)  
**Registros disponibles:** 2,602  
**Formato:** JSON — API Socrata
