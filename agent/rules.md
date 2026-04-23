# Auth Service — Agent Rules

## 🎯 Service Identity
You are building the **Auth Service** — a standalone Express + TypeScript microservice responsible for registration, login, JWT issuing, and refresh token management. This service does NOT store user profile data. It delegates all user storage and retrieval to the User Service via REST and publishes lifecycle events to RabbitMQ.

---

## 📁 Enforced Project Structure
Always generate files in exactly this structure. Never deviate:

```
auth-service/
├── src/
│   ├── config/
│   │   ├── env.ts
│   │   ├── database.ts
│   │   └── rabbitmq.ts
│   ├── controllers/
│   │   └── auth.controller.ts
│   ├── middlewares/
│   │   ├── validate.ts
│   │   └── errorHandler.ts
│   ├── models/
│   │   └── RefreshToken.ts
│   ├── routes/
│   │   └── auth.routes.ts
│   ├── schemas/
│   │   └── auth.schemas.ts
│   ├── services/
│   │   └── auth.service.ts
│   ├── utils/
│   │   ├── jwt.ts
│   │   ├── hash.ts
│   │   └── httpClient.ts
│   ├── app.ts
│   └── server.ts
├── tests/
│   ├── auth.service.test.ts
│   └── utils/
│       ├── jwt.test.ts
│       └── hash.test.ts
├── .env.example
├── .dockerignore
├── Dockerfile
├── jest.config.ts
├── nodemon.json
├── package.json
├── tsconfig.json
└── README.md
```

---

## ⚙️ Environment Variables
Always read from `src/config/env.ts`. Never access `process.env` directly anywhere else.

```typescript
// src/config/env.ts
import dotenv from 'dotenv';
dotenv.config();

export const env = {
  PORT: process.env.PORT || '3001',
  MONGODB_URI: process.env.MONGODB_URI || 'mongodb://localhost:27017/auth-service',
  JWT_ACCESS_SECRET: process.env.JWT_ACCESS_SECRET!,
  JWT_REFRESH_SECRET: process.env.JWT_REFRESH_SECRET!,
  ACCESS_TOKEN_EXPIRY: process.env.ACCESS_TOKEN_EXPIRY || '15m',
  REFRESH_TOKEN_EXPIRY: process.env.REFRESH_TOKEN_EXPIRY || '7d',
  USER_SERVICE_URL: process.env.USER_SERVICE_URL || 'http://localhost:3002',
  RABBITMQ_URL: process.env.RABBITMQ_URL || 'amqp://localhost:5672',
  INTERNAL_SECRET: process.env.INTERNAL_SECRET!,
};

// Validate required secrets on startup
const required = ['JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET', 'INTERNAL_SECRET'];
for (const key of required) {
  if (!process.env[key]) throw new Error(`Missing required env var: ${key}`);
}
```

`.env.example` must include every key above with placeholder values.

---

## 🗃️ MongoDB Model Rules

### RefreshToken Model
```typescript
// src/models/RefreshToken.ts
import mongoose, { Schema, Document } from 'mongoose';

export interface IRefreshToken extends Document {
  userId: string;
  token: string; // bcrypt hashed
  expiresAt: Date;
  createdAt: Date;
}

const RefreshTokenSchema = new Schema<IRefreshToken>({
  userId: { type: String, required: true, index: true },
  token:  { type: String, required: true },
  expiresAt: { type: Date, required: true },
}, { timestamps: { createdAt: true, updatedAt: false } });

// Auto-delete expired tokens via TTL index
RefreshTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const RefreshToken = mongoose.model<IRefreshToken>('RefreshToken', RefreshTokenSchema);
```

---

## 🔧 Utility Rules

### jwt.ts
- `signAccessToken(payload: { sub: string; email: string; role: string })` → signed with `JWT_ACCESS_SECRET`, expires in `ACCESS_TOKEN_EXPIRY`
- `signRefreshToken()` → returns a cryptographically random opaque string using `crypto.randomBytes(64).toString('hex')`
- `verifyAccessToken(token: string)` → returns decoded payload or throws
- Never catch errors inside these functions — let them propagate to the caller

### hash.ts
- `hashPassword(plain: string)` → `bcrypt.hash(plain, 12)`
- `comparePassword(plain: string, hash: string)` → `bcrypt.compare(plain, hash)`
- `hashToken(token: string)` → `bcrypt.hash(token, 10)` (used before storing refresh token)
- `compareToken(plain: string, hash: string)` → `bcrypt.compare(plain, hash)`

### httpClient.ts
- Axios instance with `baseURL` = `env.USER_SERVICE_URL`
- Always inject `x-internal-secret: env.INTERNAL_SECRET` header on every request
- Export typed functions:
  - `createUserOnUserService(email: string, hashedPassword: string, role: string)` → POST `/api/users/internal`
  - `getUserByEmailFromUserService(email: string)` → GET `/api/users/internal/by-email?email=`

---

## 🧠 Service Layer Rules (`auth.service.ts`)

The service layer contains ALL business logic. Controllers must not contain business logic — only call service methods and return HTTP responses.

### `register(email, password)`
1. Hash the password using `hashPassword`
2. Call `createUserOnUserService` — if it throws 409, rethrow as `ConflictError`; if it throws network error, rethrow as `ServiceUnavailableError`
3. Generate access token using `signAccessToken({ sub: user.id, email, role: user.role })`
4. Generate refresh token using `signRefreshToken()`
5. Hash the refresh token and save to `RefreshToken` collection with `expiresAt = now + 7 days`
6. Publish `user.registered` event to RabbitMQ (non-blocking — wrap in try/catch, log error but don't fail the request)
7. Return `{ accessToken, refreshToken }`

### `login(email, password)`
1. Call `getUserByEmailFromUserService` — if 404, throw `UnauthorizedError('Invalid credentials')`
2. Compare password using `comparePassword` — if false, throw `UnauthorizedError('Invalid credentials')`
3. Generate access token and refresh token
4. Hash and save refresh token to DB
5. Publish `user.logged_in` event to RabbitMQ (non-blocking)
6. Return `{ accessToken, refreshToken }`

### `refresh(token)`
1. Find ALL refresh tokens for matching: iterate and `compareToken` against stored hashes — if no match found, throw `UnauthorizedError`
2. Check `expiresAt > now` — if expired, throw `UnauthorizedError('Refresh token expired')`
3. Delete the old refresh token document (rotation)
4. Get user info from the old token's `userId` — call User Service by ID to get fresh role
5. Generate new access token and new refresh token
6. Save new refresh token to DB
7. Return `{ accessToken, refreshToken }`

### `logout(token)`
1. Find matching refresh token by comparing against stored hashes
2. If not found, throw `UnauthorizedError('Token not found')`
3. Delete the token document
4. Return void

---

## 🎮 Controller Rules

Controllers must be thin. No business logic allowed.

```typescript
// Pattern for every controller method
export const register = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await authService.register(req.body.email, req.body.password);
    res.status(201).json(result);
  } catch (error) {
    next(error); // Always pass to error handler
  }
};
```

Never use `res.json` with inconsistent shapes. Success responses must always follow:
```typescript
// 201 register
{ message: string; accessToken: string; refreshToken: string }
// 200 login / refresh
{ accessToken: string; refreshToken: string }
// 200 logout
{ message: string }
```

---

## 🛡️ Middleware Rules

### validate.ts
```typescript
import { ZodSchema } from 'zod';
export const validate = (schema: ZodSchema) =>
  (req: Request, res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      return res.status(400).json({ errors: result.error.flatten().fieldErrors });
    }
    req.body = result.data;
    next();
  };
```

### errorHandler.ts
Create custom error classes:
```typescript
export class AppError extends Error {
  constructor(public statusCode: number, message: string) {
    super(message);
  }
}
export class ConflictError extends AppError {
  constructor(msg = 'Resource already exists') { super(409, msg); }
}
export class UnauthorizedError extends AppError {
  constructor(msg = 'Unauthorized') { super(401, msg); }
}
export class ServiceUnavailableError extends AppError {
  constructor(msg = 'Upstream service unavailable') { super(502, msg); }
}
```

Global error handler must catch all `AppError` subclasses and unknown errors:
```typescript
// Always return this shape for errors
{ error: string; details?: unknown }
```

---

## 📡 RabbitMQ Rules (`src/config/rabbitmq.ts`)

- Exchange name: `auth.events`, type: `topic`, durable: `true`
- Always assert the exchange before publishing
- `publishEvent` must be fire-and-forget — wrapped in `try/catch`, errors logged with `console.error` but never thrown
- Implement reconnection logic with exponential backoff (max 5 retries)
- Export a `connectRabbitMQ()` function and a `publishEvent(routingKey, payload)` function

```typescript
// Event payloads
// user.registered → { userId, email, role, timestamp: new Date().toISOString() }
// user.logged_in  → { userId, timestamp: new Date().toISOString() }
```

---

## 📋 Zod Schema Rules (`src/schemas/auth.schemas.ts`)

```typescript
export const registerSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number'),
});

export const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
});

export const refreshSchema = z.object({
  refreshToken: z.string().min(1, 'Refresh token is required'),
});

export const logoutSchema = z.object({
  refreshToken: z.string().min(1, 'Refresh token is required'),
});
```

---

## 🛣️ Routes Rules

Mount all routes under `/api/auth`:
```
POST /api/auth/register  → validate(registerSchema) → register controller
POST /api/auth/login     → validate(loginSchema)    → login controller
POST /api/auth/refresh   → validate(refreshSchema)  → refresh controller
POST /api/auth/logout    → validate(logoutSchema)   → logout controller
GET  /api/auth/docs      → Swagger UI
```

---

## 📘 Swagger Rules

- Use `swagger-jsdoc` with JSDoc annotations on route files
- Define reusable schemas in `components.schemas`: `RegisterRequest`, `LoginRequest`, `RefreshRequest`, `LogoutRequest`, `TokenResponse`, `ErrorResponse`
- Every endpoint must document: summary, requestBody, and ALL possible responses (200/201/400/401/409/502)
- Use `bearerAuth` security scheme in components even though auth endpoints don't require it — other services' docs will need it
- Swagger UI must be mounted ONLY in non-production or always — mount at `GET /api/auth/docs`

---

## 🧪 Test Rules

- Use `jest` + `supertest` + `ts-jest`
- Mock all external dependencies: `mongoose`, `httpClient`, `rabbitmq`
- Never make real HTTP calls or DB connections in tests
- Use `jest.mock()` at the top of each test file
- Test file structure: `describe` → `beforeEach` (reset mocks) → `it` blocks
- Every service method needs a success test AND all error path tests
- Test naming: `'should <expected behavior> when <condition>'`

---

## 🐳 Docker Rules

### Dockerfile (multi-stage)
```dockerfile
# Stage 1 — Build
FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

# Stage 2 — Production
FROM node:20-alpine AS production
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY --from=builder /app/dist ./dist
EXPOSE 3001
CMD ["node", "dist/server.js"]
```

### .dockerignore
```
node_modules
dist
.env
*.test.ts
tests/
```

---

## 🔐 Security Rules — NEVER Violate

- NEVER log passwords, plain refresh tokens, or JWT secrets anywhere
- NEVER return the hashed password in any API response
- NEVER store the plain refresh token — always hash before saving
- NEVER expose internal endpoints (`/api/users/internal`) on this service
- NEVER trust `req.body` before running it through Zod validation middleware
- ALWAYS use `bcrypt` with minimum 10 salt rounds for token hashing, 12 for passwords

---

## 🔁 Startup Sequence (`server.ts`)
```
1. Validate env vars (throws on missing secrets)
2. Connect to MongoDB
3. Connect to RabbitMQ
4. Start Express server
```
If MongoDB or RabbitMQ connection fails on startup, log the error and `process.exit(1)`.

---

## 📏 Code Style Rules
- Use `async/await` everywhere — never `.then().catch()` chains
- Use named exports only — no default exports except in `app.ts` and `server.ts`
- Every function must have explicit TypeScript return types
- Use `interface` for object shapes, `type` for unions/aliases
- No `any` types — use `unknown` and narrow with type guards
- Keep files under 150 lines — split into helpers if longer
- Use `const` over `let` wherever possible
