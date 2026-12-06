# Trabajo de Grado: Tutor Socrático de Programación Funcional

Aplicación web desarrollada como trabajo de grado para apoyar el aprendizaje de Programación Funcional mediante un tutor conversacional basado en inteligencia artificial generativa.

El tutor utiliza un enfoque socrático: orienta al estudiante mediante explicaciones conceptuales, pistas graduales y ejemplos de código, evitando entregar soluciones completas de inmediato. Además, utiliza el material académico proporcionado por el docente mediante una arquitectura de Recuperación Aumentada por Generación (RAG).

El sistema también incorpora un módulo de quizzes que permite a los estudiantes practicar los conceptos del curso mediante cuestionarios de opción múltiple y consultar su progreso.

Este repositorio contiene el código del proyecto:

- **Frontend:** aplicación web desarrollada con React y TypeScript.
- **Backend:** API desarrollada con FastAPI y Python.
- **Infraestructura:** recursos de AWS definidos mediante AWS CDK con Python.

## Contenido

1. [Funcionalidades](#1-funcionalidades)
2. [Capturas de pantalla](#2-capturas-de-pantalla)
3. [Arquitectura](#3-arquitectura)
4. [Funcionamiento del tutor](#4-funcionamiento-del-tutor)
5. [Modelo de datos](#5-modelo-de-datos)
6. [Tecnologías](#6-tecnologías)
7. [Configuración y ejecución local](#7-configuración-y-ejecución-local)
8. [Despliegue en AWS](#8-despliegue-en-aws)

---

## 1. Funcionalidades

### Estudiante

- **Tutor conversacional:** permite realizar consultas sobre los conceptos de Programación Funcional.
- **Orientación socrática:** proporciona explicaciones, pistas y orientación gradual en lugar de entregar directamente soluciones completas.
- **Ejemplos de código:** utiliza ejemplos para facilitar la comprensión de los conceptos y resolver dudas.
- **Fuentes académicas:** muestra los documentos utilizados para construir las respuestas.
- **Historial de conversaciones:** permite consultar, buscar, renombrar, fijar y eliminar conversaciones.
- **Quizzes de práctica:** genera cuestionarios de opción múltiple basados en el material académico del curso. Los estudiantes pueden responder las preguntas y recibir retroalimentación.
- **Estadísticas personales:** permite consultar la actividad y el progreso obtenido en los quizzes.
- **Perfil:** permite gestionar la información personal y las credenciales de acceso.

### Docente / Administrador

- **Gestión de documentos:** cargar, editar y eliminar documentos académicos en formatos PDF, Markdown y TXT.
- **Gestión de temas:** organizar el material del curso mediante temas.
- **Gestión de usuarios:** crear, consultar, modificar roles, activar, desactivar y eliminar usuarios.
- **Estadísticas del curso:** consultar información agregada sobre la actividad y el uso del sistema.

---

## 2. Capturas de pantalla

A continuación, se presentan algunas de las interfaces principales de Tutor FP, organizadas según los roles y funcionalidades disponibles en la plataforma.

### Interfaz del estudiante

La interfaz del estudiante permite interactuar con el tutor de inteligencia artificial, realizar quizzes de práctica y consultar el progreso personal.

| Asistente de inteligencia artificial | Módulo de quizzes |
|:---:|:---:|
| ![Asistente de IA](docs/screenshots/conversacion_ejemplo.png) | ![Quizzes](docs/screenshots/quizzes.png) |

| Resultados de quizzes | Estadísticas personales |
|:---:|:---:|
| ![Resultados](docs/screenshots/resultado_quiz.png) | ![Estadísticas personales](docs/screenshots/estadisticas_personales.png) |

### Panel de administración

El panel de administración permite gestionar los documentos y temas del curso, administrar los usuarios y consultar estadísticas generales de la plataforma.

| Gestión de documentos | Gestión de temas |
|:---:|:---:|
| ![Gestión de documentos](docs/screenshots/gestion_documentos.png) | ![Gestión de temas](docs/screenshots/gestion_temas.png) |

| Gestión de usuarios | Estadísticas del curso |
|:---:|:---:|
| ![Gestión de usuarios](docs/screenshots/gestion_usuarios.png) | ![Estadísticas del curso](docs/screenshots/estadisticas_curso.png) |

---

## 3. Arquitectura

El sistema utiliza una arquitectura serverless desplegada en AWS. Amazon CloudFront funciona como punto de entrada para distribuir el frontend y dirigir las solicitudes de la API hacia el backend.

```mermaid
flowchart LR
    U["Estudiante / Docente<br/>Navegador web"] --> CF["Amazon CloudFront"]

    CF --> S3["Amazon S3<br/>Frontend React"]
    CF --> API["Amazon API Gateway<br/>HTTP API"]

    API --> L["AWS Lambda<br/>FastAPI + Mangum"]

    L --> DB[("Neon PostgreSQL<br/>pgvector")]
    L --> BR["Amazon Bedrock<br/>Nova Lite + Titan Embeddings V2"]
    L --> DOCS["Amazon S3<br/>Documentos académicos"]
```

### Componentes principales

| Componente | Tecnología | Responsabilidad |
|---|---|---|
| Frontend | React, TypeScript y Vite | Interfaz web para estudiantes y docentes. |
| Backend | FastAPI y Python | API, autenticación y lógica de negocio. |
| Base de datos | Neon PostgreSQL y pgvector | Almacenamiento de usuarios, conversaciones, quizzes y embeddings. |
| Modelo generativo | Amazon Bedrock - Nova Lite | Generación de respuestas del tutor y contenido de los quizzes. |
| Embeddings | Amazon Titan Text Embeddings V2 | Representación vectorial de documentos y consultas. |
| Almacenamiento | Amazon S3 | Archivos del frontend y documentos académicos originales. |
| API | Amazon API Gateway | Exposición de los servicios del backend. |
| Ejecución | AWS Lambda | Ejecución serverless del backend. |
| CDN | Amazon CloudFront | Distribución del frontend y acceso a la API. |
| Infraestructura | AWS CDK con Python | Definición y despliegue de los recursos de AWS. |

### Recursos de AWS

La infraestructura definida mediante AWS CDK incluye:

- **Amazon S3:** almacenamiento del frontend y de los documentos académicos.
- **Amazon CloudFront:** distribución del frontend y enrutamiento de las solicitudes hacia la API.
- **Amazon API Gateway:** integración con el backend.
- **AWS Lambda:** ejecución de la aplicación FastAPI mediante Mangum.
- **AWS IAM:** permisos necesarios para acceder a los servicios y modelos de AWS.
- **Amazon Bedrock:** acceso a los modelos de inteligencia artificial.

La base de datos PostgreSQL se encuentra alojada en Neon y se conecta al backend mediante su cadena de conexión.

---

## 4. Funcionamiento del tutor

El tutor utiliza una arquitectura RAG para consultar el material académico antes de generar una respuesta.

### 4.1. Ingesta del material académico

Cuando el docente carga un documento:

1. El archivo original se almacena en Amazon S3.
2. Se extrae el contenido textual del documento.
3. El texto se divide en fragmentos más pequeños.
4. Cada fragmento se transforma en un embedding mediante Amazon Titan Text Embeddings V2.
5. Los fragmentos y sus representaciones vectoriales se almacenan en PostgreSQL mediante pgvector.

### 4.2. Recuperación y generación de respuestas

Cuando el estudiante realiza una consulta:

1. El backend recibe el mensaje del estudiante.
2. Se genera un embedding de la consulta.
3. Se buscan los fragmentos del material académico más relevantes utilizando pgvector.
4. El contexto recuperado se combina con el historial reciente de la conversación y las instrucciones del tutor.
5. Amazon Bedrock genera una respuesta siguiendo el enfoque socrático.
6. El mensaje, la respuesta y las fuentes utilizadas se almacenan en la base de datos.

```mermaid
sequenceDiagram
    participant E as Estudiante
    participant API as FastAPI (Lambda)
    participant DB as PostgreSQL + pgvector
    participant BR as Amazon Bedrock

    E->>API: Envía una consulta
    API->>BR: Genera embedding de la consulta
    BR-->>API: Embedding
    API->>DB: Recupera fragmentos relevantes
    DB-->>API: Contexto académico
    API->>BR: Prompt socrático + contexto + historial
    BR-->>API: Respuesta del tutor
    API->>DB: Guarda mensajes y fuentes
    API-->>E: Respuesta y fuentes
```

### 4.3. Enfoque socrático

El tutor está diseñado para orientar el razonamiento del estudiante mediante las siguientes reglas:

- No entregar soluciones completas de inmediato.
- Proporcionar pistas y explicaciones graduales.
- Explicar los conceptos mediante ejemplos de código.
- Respetar los principios de la programación funcional, como funciones puras, recursión e inmutabilidad.
- Evitar proponer soluciones imperativas basadas en ciclos o variables mutables cuando no corresponden al enfoque del curso.
- Utilizar el material académico recuperado como contexto para sus respuestas.
- Finalizar las respuestas con una pregunta que permita verificar la comprensión del estudiante.

### 4.4. Módulo de quizzes

El sistema incorpora un módulo independiente del tutor conversacional para reforzar el aprendizaje.

Su funcionamiento general es el siguiente:

1. El estudiante selecciona un tema o el material disponible del curso.
2. El backend recupera fragmentos relacionados con el contenido seleccionado.
3. Amazon Bedrock genera preguntas de opción múltiple.
4. El backend valida las preguntas y sus opciones.
5. El estudiante responde el cuestionario.
6. El sistema evalúa las respuestas y proporciona retroalimentación.
7. Los resultados se almacenan para consultar el historial y las estadísticas de progreso.

---

## 5. Modelo de datos

El sistema utiliza PostgreSQL como base de datos y la extensión pgvector para almacenar y consultar los embeddings del material académico.

El modelo de datos está compuesto por las siguientes entidades:

```mermaid
erDiagram
    users ||--o{ documents : uploads
    users ||--o{ chat_sessions : owns
    users ||--o{ quizzes : completes

    topics ||--o{ documents : contains
    topics ||--o{ document_chunks : categorizes
    topics o|--o{ quizzes : associated_with

    documents ||--o{ document_chunks : generates

    chat_sessions ||--o{ chat_messages : contains

    users {
        int id PK
        text name
        text email UK
        text password_hash
        text role
        boolean active
        timestamptz created_at
    }

    topics {
        int id PK
        text name UK
        text description
    }

    documents {
        int id PK
        text title
        text s3_key
        int topic_id FK
        int uploaded_by FK
    }

    document_chunks {
        bigint id PK
        int document_id FK
        int topic_id FK
        text content
        vector embedding
    }

    chat_sessions {
        int id PK
        int user_id FK
        text title
        boolean pinned
        timestamptz created_at
        timestamptz updated_at
    }

    chat_messages {
        bigint id PK
        int session_id FK
        text sender
        text content
        jsonb sources
        timestamptz created_at
    }

    quizzes {
        int id PK
        int user_id FK
        int topic_id FK
        text topic_name
        text difficulty
        jsonb questions
        jsonb answers
        int score
        timestamptz created_at
        timestamptz completed_at
    }
```

### Descripción de las entidades

| Entidad | Descripción |
|---|---|
| `users` | Almacena los usuarios del sistema, sus credenciales y roles. |
| `chat_sessions` | Representa las conversaciones creadas por los usuarios. |
| `chat_messages` | Almacena los mensajes enviados por los estudiantes y las respuestas del tutor. |
| `topics` | Organiza el material académico por temas del curso. |
| `documents` | Registra los documentos cargados por el docente. |
| `document_chunks` | Almacena los fragmentos de texto y sus embeddings para la recuperación semántica. |
| `quizzes` | Almacena los cuestionarios generados para los estudiantes y la información de sus preguntas. |

### Consideraciones

- Los embeddings se almacenan utilizando el tipo `vector` de pgvector.
- Las fuentes de las respuestas del tutor se almacenan en formato JSONB.
- Las preguntas de los quizzes se almacenan en formato JSONB.
- Las conversaciones y los quizzes están asociados a los usuarios que los realizan.
- Los documentos se relacionan con los temas del curso.

---

## 6. Tecnologías

### Backend

- Python 3.12.
- FastAPI.
- Pydantic.
- PostgreSQL.
- pgvector.
- psycopg 3.
- PyJWT.
- bcrypt.
- boto3.
- Mangum.
- pypdf.

### Frontend

- React 19.
- TypeScript.
- Vite.
- Tailwind CSS.
- shadcn/ui.
- React Router.
- TanStack Query.
- Sonner.
- Recharts.

### Inteligencia artificial

- Amazon Bedrock.
- Amazon Nova Lite.
- Amazon Titan Text Embeddings V2.
- Arquitectura RAG.
- Búsqueda semántica mediante pgvector.

### Infraestructura

- AWS CDK con Python.
- Amazon S3.
- Amazon CloudFront.
- Amazon API Gateway.
- AWS Lambda.
- AWS IAM.
- Neon PostgreSQL.

---

## 7. Configuración y ejecución local

### Requisitos previos

- Python 3.12 o superior.
- Node.js.
- pnpm.
- Una base de datos PostgreSQL en Neon con pgvector.
- Una cuenta de AWS con permisos para acceder a S3 y Amazon Bedrock.

### 7.1. Configuración de la base de datos

Configurar la variable `DATABASE_URL` con la cadena de conexión de Neon.

Desde el directorio del backend:

```bash
cd backend

python -m venv .venv
source .venv/bin/activate

pip install -r requirements.txt
```

Inicializar el esquema de la base de datos:

```bash
python scripts/init_db.py
```

El script aplica el esquema de la base de datos y permite crear el usuario administrador inicial.

### 7.2. Configuración del backend

Configurar las variables de entorno necesarias:

```bash
export DATABASE_URL="postgresql://usuario:clave@host/base"
export JWT_SECRET="un-secreto-largo"
export DOCS_BUCKET="nombre-del-bucket"
```

Iniciar el servidor:

```bash
uvicorn app.main:app --reload --port 8000
```

El backend estará disponible en:

`http://localhost:8000`

Documentación interactiva de la API:

`http://localhost:8000/api/docs`

El backend necesita credenciales de AWS con permisos para acceder a los recursos de S3 y Amazon Bedrock. Los modelos deben estar habilitados en la región configurada.

### 7.3. Configuración del frontend

Desde el directorio del frontend:

```bash
cd frontend

pnpm install
pnpm dev
```

El frontend estará disponible en:

`http://localhost:5173`

Para generar la versión de producción:

```bash
pnpm build
```

---

## 8. Despliegue en AWS

La infraestructura se define mediante AWS CDK utilizando Python.

El proyecto incluye el script `deploy.sh`, que automatiza las tareas necesarias para preparar y desplegar la aplicación.

Desde la raíz del proyecto:

```bash
./deploy.sh
```

Antes de ejecutar el despliegue, se deben configurar las credenciales de AWS y las variables de entorno requeridas, incluyendo:

- `DATABASE_URL`
- `JWT_SECRET`

El script prepara el frontend, configura las dependencias de infraestructura y ejecuta el despliegue mediante AWS CDK.

La infraestructura desplegada incluye los recursos necesarios para publicar el frontend, exponer la API y ejecutar el backend.
