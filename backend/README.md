# Backend Architecture & Documentation


## 1. Technology Stack


The backend is built using a modern Node.js ecosystem designed to support real-time multiplayer functionality, secure authentication, persistent data storage, and scalable API communication.


### Core Technologies


| Technology | Purpose |
|---|---|
| **Node.js** | JavaScript runtime for server-side execution. |
| **Express.js** | HTTP server framework for REST API development. |
| **Socket.io** | Real-time, bidirectional communication between clients and the server. |
| **MongoDB** | Database for persistent application data. |
| **Mongoose** | MongoDB object modeling, schema definitions, and database interactions. |
| **Zod** | Request validation and schema-based data verification. |
| **bcrypt** | Secure password hashing and verification. |
| **JWT** | Token-based authentication and session management. |
| **Helmet** | HTTP security headers and protection against common web vulnerabilities. |
| **CORS** | Cross-Origin Resource Sharing configuration. |
| **Rate Limiting** | Protection against excessive requests and potential API abuse. |



---

## 2. Backend Architecture


The backend operates as an independent application, separate from the frontend source code.


It exposes two primary communication interfaces:


- **REST API:** Available under the `/api/v1` namespace for authentication, user management, settings, statistics, leaderboards, and administrative operations.


- **Socket.io:** Provides real-time communication for multiplayer rooms, race synchronization, player progress, and race results.


Both interfaces operate through a shared HTTP server, allowing HTTP requests and WebSocket-based communication to use the same server infrastructure.


### Architecture Overview


```text
                  FRONTEND APPLICATION
                           |
             +-------------+-------------+
             |                           |
          REST API                   Socket.io
        /api/v1/*                 Real-time Events
             |                           |
             +-------------+-------------+
                           |
                    HTTP SERVER
                           |
                  EXPRESS + SOCKET.IO
                           |
             +-------------+-------------+
             |             |             |
          Routes        Realtime       Middleware
             |           Engine           |
             |             |             |
             +-------------+-------------+
                           |
                     SERVICE LAYER
                           |
                  MONGOOSE / MODELS
                           |
                       MONGODB
```



---

## 3. Installation & Environment Configuration


All dependencies are installed from the project root to maintain consistent dependency management across workspaces.


### Step 1: Install Dependencies


Run the following command from the root directory:


```bash
npm ci
```


This installs the exact dependency versions specified in the project's lockfile.


### Step 2: Configure Environment Variables


For running the backend as a standalone process, create a local environment configuration file using the provided example:


```bash
cp backend/.env.example backend/.env
```


Configure the required environment variables:


- `MONGO_URI`: Connection string for the MongoDB database.


- `JWT_SECRET`: A strong, unique secret used for signing and verifying JWT tokens.


Use a real MongoDB connection string and a sufficiently strong JWT secret. Do not commit production credentials or secrets to version control.


### Step 3: Start the Backend


From the project root, execute:


```bash
npm run dev --workspace backend
```


This starts the backend workspace independently.


### Alternative: Root Development Command


The project also supports starting the development environment through the root command:


```bash
npm run dev
```


Unlike standalone backend execution, the root development command can automatically manage a local MongoDB instance.


### Step 4: Seed Demo Data (Optional)


Demo records are not automatically required for normal backend startup.


To populate the database with demonstration data, explicitly execute:


```bash
npm run seed
```


Run this command only when demo records are needed.



---

## 4. Backend Directory Structure


The backend source code is organized into dedicated modules, with each module responsible for a specific part of the application.


### `backend/src/index.js` — Application Entry Point


The main entry point responsible for initializing and managing the backend application.


**Primary responsibilities:**


- Validating required environment configuration.


- Establishing the MongoDB database connection.


- Initializing the HTTP server.


- Attaching Socket.io to the HTTP server.


- Configuring Express middleware and security.


- Setting up static frontend hosting.


- Managing application startup and shutdown.


- Handling graceful server termination.



### `backend/src/routes/` — REST API Routes


Contains the HTTP API endpoints grouped by application functionality.


**The route modules handle:**


- **Authentication:** User registration, login, and authentication-related operations.


- **Sessions:** Session-related operations and user access.


- **Settings:** User configuration and application preferences.


- **Rooms:** Multiplayer room management and related HTTP operations.


- **Texts:** Typing content and text-related functionality.


- **Statistics:** User performance records and race statistics.


- **Replays:** Race replay-related operations.


- **Leaderboards:** Rankings and competitive performance data.


- **Administration:** Administrative workflows and privileged operations.



### `backend/src/realtime/rooms.js` — Multiplayer Engine


Implements the real-time multiplayer room system and race lifecycle.


**Its responsibilities include:**


- Managing room states and transitions.


- Handling matchmaking and player assignment.


- Coordinating multiplayer room participation.


- Synchronizing race start times across connected clients.


- Broadcasting player progress through Socket.io.


- Batching progress updates to reduce unnecessary communication overhead.


- Supporting connection recovery and reconnection handling.


- Managing race completion and finalization.


- Coordinating the delivery of race results.


The room system acts as the central coordination layer for multiplayer racing.



### `backend/src/services/scoring.js` — Scoring & Anti-Cheat Engine


Contains the core scoring and race-validation logic.


**1. Error-Stop Reconstruction**


- Reconstructs typing activity using recorded input events.


- Applies error-stop rules during score calculation.


- Produces scoring data independently of the networking layer.


**2. Weighted Anti-Cheat Analysis**


- Performs weighted analysis of race activity.


- Evaluates scoring-related signals for suspicious behavior.


- Supports server-side race result verification.


The scoring module contains pure logic, making it suitable for isolated testing without requiring the complete application infrastructure.



### `backend/src/models.js` — Database Models


Defines the canonical Mongoose schemas used for persistent application data.


**Responsibilities include:**


- Defining document structures.


- Enforcing database-level schema expectations.


- Establishing relationships between application records.


- Defining database indexes.


- Providing consistent data models for backend services and routes.



### `backend/src/middleware.js` — Request Middleware


Provides reusable middleware for API security, validation, and response handling.


**Key responsibilities include:**


- Authentication and session verification.


- Role-based access control.


- Request validation using schemas.


- Pagination handling.


- Standardized API response structures.


- Consistent error handling.


This layer helps maintain predictable API behavior and centralized request-processing rules.



---

## 5. Real-Time Communication & Race Processing


Socket.io is responsible for maintaining communication between connected players and the backend during multiplayer sessions.


The real-time system manages the race lifecycle, including:


**1. Room Management**

Players join and participate in multiplayer rooms.


**2. Matchmaking**

Players are assigned to suitable race sessions.


**3. Race Synchronization**

The server coordinates synchronized race start times.


**4. Progress Updates**

Player progress is communicated through Socket.io events.


**5. Update Batching**

Progress events are batched to reduce communication overhead.


**6. Connection Recovery**

The system supports recovery from temporary disconnections.


**7. Race Finalization**

Completed race activity is processed and finalized by the server.


**8. Result Delivery**

Final race results are distributed to participating clients.



### Database Write Optimization


A key performance consideration is minimizing unnecessary database operations during active races.


The backend does not perform a MongoDB write for every individual player progress tick.


Instead:


- Progress updates are handled through the real-time communication layer.


- Active race progress is managed without continuously persisting every update.


- Completed race data is persisted once during race finalization.


This approach reduces database write overhead during active multiplayer sessions while retaining completed race records.



---

## 6. Security & Data Validation


The backend uses multiple security and validation mechanisms to protect application endpoints and user data.


### Security Components


| Component | Security Responsibility |
|---|---|
| JWT | Token-based authentication. |
| bcrypt | Password hashing and verification. |
| Zod | Input and request schema validation. |
| Helmet | HTTP security headers. |
| CORS | Cross-origin request configuration. |
| Rate Limiting | Restricting excessive requests. |
| Session Middleware | Authentication and session checks. |
| Role Middleware | Restricting privileged operations. |


These mechanisms work together to provide consistent request validation, authentication, and access control throughout the application.



---

## 7. Testing & Quality Assurance


The backend includes multiple testing commands for validating core business logic and application behavior.


### Unit / Pure Logic Tests


```bash
npm test
```


Runs the pure scoring tests, focusing on scoring reconstruction and related validation logic.


### Integration Tests


```bash
npm run test:integration
```


Runs integration tests using independently launched database and server instances.


These tests are intended to validate interactions across backend components and application infrastructure.


### Load Tests


```bash
npm run test:load
```


Launches an independent database and server environment for load testing.


This allows the backend to be evaluated under simulated application workloads without relying on the regular development server.


### Testing Summary


| Command | Purpose |
|---|---|
| `npm test` | Pure scoring logic tests. |
| `npm run test:integration` | Backend integration testing. |
| `npm run test:load` | Backend load testing. |


The integration and load testing workflows use independent databases and servers rather than depending on the regular development environment.



---

## 8. API Documentation & System Design


Additional technical documentation is maintained in the project root under the `docs/` directory.


### `docs/API.md`


Documents the backend API contracts, including endpoint definitions and expected request and response behavior.


Refer to this document when integrating frontend functionality with backend REST endpoints.


### `docs/SYSTEM_DESIGN.md`


Explains the architectural decisions and overall system design.


It provides additional context about the backend structure, system responsibilities, and implementation rationale.



---

## 9. Development Workflow


A typical backend development workflow is:


### Step 1: Install Dependencies


```bash
npm ci
```


### Step 2: Configure Backend Environment


```bash
cp backend/.env.example backend/.env
```


### Step 3: Start the Development Environment


```bash
npm run dev
```


### Step 4: Run Unit Tests


```bash
npm test
```


### Step 5: Run Integration Tests


```bash
npm run test:integration
```


### Step 6: Run Load Tests


```bash
npm run test:load
```


### Step 7: Seed Demo Records (Optional)


```bash
npm run seed
```


For standalone backend execution, use:


```bash
npm run dev --workspace backend
```


Ensure that the required MongoDB connection and JWT configuration are available before starting the standalone backend process.



---

## 10. Backend Design Highlights


The backend architecture focuses on separation of responsibilities, real-time communication, data consistency, and testability.


### Key Architectural Characteristics


**Modular Architecture**

Routes, middleware, services, models, and real-time functionality are separated into dedicated modules.


**Real-Time Multiplayer Support**

Socket.io enables synchronized multiplayer racing and live player progress updates.


**Centralized Scoring**

Race scoring and anti-cheat analysis are implemented in a dedicated service.


**Server-Side Verification**

Race results are processed and verified by the backend.


**Optimized Persistence**

Completed race data is persisted once rather than writing to MongoDB on every progress tick.


**Structured Validation**

Zod schemas and middleware provide consistent request validation.


**Independent Testing**

Unit, integration, and load testing workflows are provided.


**Flexible Development Environment**

Developers can run the backend independently or use the root development command to manage local MongoDB automatically.



---

## Conclusion


The backend provides a modular and structured foundation for the application, combining secure authentication, REST API functionality, real-time multiplayer communication, centralized scoring, and persistent data management.


Its separation of responsibilities, optimized database operations, server-side race verification, and independent testing infrastructure make it suitable for supporting the application's multiplayer racing functionality and future development.