# Auth Service — TODO

## 🗂️ Project Setup
- [x] Initialize Node.js project with `npm init`
- [x] Configure TypeScript (`tsconfig.json`)
- [x] Install dependencies: `express`, `mongoose`, `jsonwebtoken`, `bcrypt`, `amqplib`, `axios`, `dotenv`, `zod`
- [x] Install dev dependencies: `typescript`, `ts-node`, `nodemon`, `@types/*`, `jest`, `supertest`, `ts-jest`
- [x] Set up `src/` folder structure (`config`, `controllers`, `middlewares`, `models`, `routes`, `services`, `utils`)
- [x] Create `.env.example` with all required variables
- [x] Configure `nodemon.json` for dev hot-reload
- [x] Configure `jest.config.ts` for unit tests

---

## ⚙️ Config Layer
- [x] `src/config/env.ts` — Load and validate all env vars (PORT, MONGODB_URI, JWT secrets, USER_SERVICE_URL, RABBITMQ_URL)
- [x] `src/config/database.ts` — Mongoose connect function with error handling
- [x] `src/config/rabbitmq.ts` — RabbitMQ connection + channel setup, reconnect logic, `publishEvent(exchange, routingKey, payload)` helper

---

## 🗃️ Models
- [x] `src/models/RefreshToken.ts` — Mongoose schema: `userId`, `token` (hashed), `expiresAt`, `createdAt`
- [x] Add TTL index on `expiresAt` for automatic MongoDB expiry

---

## 🔧 Utilities
- [x] `src/utils/jwt.ts` — `signAccessToken(payload)`, `signRefreshToken()`, `verifyAccessToken(token)`, `verifyRefreshToken(token)`
- [x] `src/utils/hash.ts` — `hashPassword(plain)`, `comparePassword(plain, hash)`, `hashToken(token)`, `compareToken(plain, hash)`
- [x] `src/utils/httpClient.ts` — Axios instance pointed at `USER_SERVICE_URL` with `x-internal-secret` header injected

---

## 🛡️ Middlewares
- [x] `src/middlewares/validate.ts` — Generic Zod schema validation middleware for request body
- [x] `src/middlewares/errorHandler.ts` — Global Express error handler (catches thrown errors, returns consistent JSON shape)

---

## 📋 Validation Schemas
- [x] `src/schemas/auth.schemas.ts` — `registerSchema` (email, password rules), `loginSchema`, `refreshSchema`, `logoutSchema`

---

## 🧠 Services
- [x] `src/services/auth.service.ts`
  - [x] `register(email, password)` — Hash password → call User Service (create user) → save refresh token → publish `user.registered` event → return tokens
  - [x] `login(email, password)` — Call User Service (get by email) → compare password → issue tokens → save refresh token → publish `user.logged_in` event → return tokens
  - [x] `refresh(token)` — Find hashed token in DB → verify not expired → issue new access + refresh tokens → rotate refresh token in DB → return new tokens
  - [x] `logout(token)` — Find hashed token in DB → delete it → return success

---

## 🎮 Controllers
- [x] `src/controllers/auth.controller.ts`
  - [x] `register` handler — call `authService.register`, return 201
  - [x] `login` handler — call `authService.login`, return 200
  - [x] `refresh` handler — call `authService.refresh`, return 200
  - [x] `logout` handler — call `authService.logout`, return 200

---

## 🛣️ Routes
- [x] `src/routes/auth.routes.ts` — Wire up `POST /register`, `POST /login`, `POST /refresh`, `POST /logout` with validation middleware

---

## 📡 RabbitMQ Events
- [x] Assert `auth.events` exchange (type: `topic`) on startup
- [x] Publish `user.registered` event after successful registration: `{ userId, email, role, timestamp }`
- [x] Publish `user.logged_in` event after successful login: `{ userId, timestamp }`

---

## 📘 Swagger Documentation
- [x] Install `swagger-ui-express`, `swagger-jsdoc`
- [x] `src/config/swagger.ts` — Swagger definition config (info, servers, components/securitySchemes)
- [x] Annotate `POST /register` — request body schema, 201/400/409/502 responses
- [x] Annotate `POST /login` — request body schema, 200/400/401/502 responses
- [x] Annotate `POST /refresh` — request body schema, 200/400/401 responses
- [x] Annotate `POST /logout` — request body schema, 200/400/401 responses
- [x] Mount Swagger UI at `GET /api/auth/docs`

---

## 🧪 Unit Tests
- [x] `tests/auth.service.test.ts`
  - [x] `register` — success case
  - [x] `register` — duplicate email (User Service returns 409)
  - [x] `register` — User Service unreachable (502)
  - [x] `register` — invalid input (validation error)
  - [x] `login` — success case
  - [x] `login` — user not found (404 from User Service)
  - [x] `login` — wrong password
  - [x] `refresh` — success case (token rotated)
  - [x] `refresh` — expired token
  - [x] `refresh` — invalid/tampered token
  - [x] `logout` — success case
  - [x] `logout` — token not found
- [x] `tests/utils/jwt.test.ts` — sign, verify, expired token, invalid signature
- [x] `tests/utils/hash.test.ts` — hash password, compare correct, compare incorrect, hash token

---

## 🌐 App Entry Point
- [x] `src/app.ts` — Create Express app, register middlewares (JSON parser, CORS), mount routes, mount Swagger, mount error handler
- [x] `src/server.ts` — Connect DB → connect RabbitMQ → start Express server

---

## 🐳 Docker
- [x] Write `Dockerfile` (multi-stage: build + production)
- [x] Add `.dockerignore`
- [ ] Verify service starts correctly inside container
- [x] Add service definition to root `docker-compose.yml` (ports, env, depends_on mongo + rabbitmq)

---

## 📄 README
- [x] Service description
- [x] Environment variables table
- [x] How to run locally (with and without Docker)
- [x] API endpoints summary
- [x] How to run tests
- [x] Design decisions section
