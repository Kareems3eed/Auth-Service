# Auth Service — Specifications

## 1. Overview

The Auth Service is the entry point for all authentication operations. It is responsible for registering new users, authenticating existing ones, issuing JWTs, and managing refresh tokens. It does **not** own user profile data — it delegates all user storage and retrieval to the User Service via REST, and publishes lifecycle events to RabbitMQ for async consumers.

---

## 2. Responsibilities

- Accept registration and login requests from clients
- Delegate user creation and lookup to the User Service over REST
- Issue signed JWT access tokens (15 min) and refresh tokens (7 days)
- Store refresh tokens in its own MongoDB collection
- Expose a token refresh endpoint
- Expose a logout endpoint that invalidates the refresh token
- Publish async events to RabbitMQ on key lifecycle moments

---

## 3. Tech Stack

| Concern              | Choice                        |
|----------------------|-------------------------------|
| Runtime              | Node.js                       |
| Language             | TypeScript                    |
| Framework            | Express.js                    |
| Database             | MongoDB (own isolated DB)     |
| ODM                  | Mongoose                      |
| Authentication       | JWT (jsonwebtoken)            |
| Password Hashing     | bcrypt                        |
| Message Broker       | RabbitMQ (amqplib)            |
| API Documentation    | Swagger (swagger-ui-express)  |
| Testing              | Jest + Supertest               |
| Containerization     | Docker                        |

---

## 4. Environment Variables

```env
PORT=3001
MONGODB_URI=mongodb://localhost:27017/auth-service
JWT_ACCESS_SECRET=<secret>
JWT_REFRESH_SECRET=<secret>
ACCESS_TOKEN_EXPIRY=15m
REFRESH_TOKEN_EXPIRY=7d
USER_SERVICE_URL=http://localhost:3002
RABBITMQ_URL=amqp://localhost:5672
```

---

## 5. Database — MongoDB Collections

### `refreshtokens`

| Field       | Type     | Description                          |
|-------------|----------|--------------------------------------|
| `_id`       | ObjectId | Primary key                          |
| `userId`    | String   | Reference to user in User Service    |
| `token`     | String   | Hashed refresh token                 |
| `expiresAt` | Date     | Expiry timestamp (7 days from issue) |
| `createdAt` | Date     | Auto-managed                         |

> The Auth Service stores **only** refresh token records. No user profile data.

---

## 6. API Endpoints

### Base URL: `/api/auth`

---

### POST `/register`

**Description:** Registers a new user. Calls User Service (REST) to create the user profile, then publishes a `user.registered` event to RabbitMQ.

**Request Body:**
```json
{
  "email": "user@example.com",
  "password": "StrongPassword123!"
}
```

**Success Response — 201:**
```json
{
  "message": "User registered successfully",
  "accessToken": "<jwt>",
  "refreshToken": "<token>"
}
```

**Error Responses:**
- `400` — Validation error (missing fields, invalid email format, weak password)
- `409` — Email already exists (returned from User Service)
- `502` — User Service unreachable

---

### POST `/login`

**Description:** Authenticates a user. Calls User Service (REST) to fetch the user by email, verifies the hashed password, then issues tokens.

**Request Body:**
```json
{
  "email": "user@example.com",
  "password": "StrongPassword123!"
}
```

**Success Response — 200:**
```json
{
  "accessToken": "<jwt>",
  "refreshToken": "<token>"
}
```

**Error Responses:**
- `400` — Missing fields
- `401` — Invalid credentials
- `502` — User Service unreachable

---

### POST `/refresh`

**Description:** Issues a new access token (and optionally a new refresh token) given a valid, non-expired refresh token.

**Request Body:**
```json
{
  "refreshToken": "<token>"
}
```

**Success Response — 200:**
```json
{
  "accessToken": "<new_jwt>",
  "refreshToken": "<new_token>"
}
```

**Error Responses:**
- `400` — Missing token
- `401` — Invalid or expired refresh token

---

### POST `/logout`

**Description:** Invalidates the provided refresh token by deleting it from the database.

**Request Body:**
```json
{
  "refreshToken": "<token>"
}
```

**Success Response — 200:**
```json
{
  "message": "Logged out successfully"
}
```

**Error Responses:**
- `400` — Missing token
- `401` — Token not found or already invalidated

---

## 7. JWT Payload Structure

**Access Token** (signed with `JWT_ACCESS_SECRET`, expires in 15 min):
```json
{
  "sub": "<userId>",
  "email": "user@example.com",
  "role": "user",
  "iat": 1710000000,
  "exp": 1710000900
}
```

**Refresh Token** — a random opaque string (UUID or crypto random), hashed before storage in MongoDB.

---

## 8. Service-to-Service Communication

### Outgoing REST Calls (Auth → User Service)

| Action                    | Method | URL                              |
|---------------------------|--------|----------------------------------|
| Create user on register   | POST   | `USER_SERVICE_URL/api/users/internal` |
| Get user by email on login| GET    | `USER_SERVICE_URL/api/users/internal/by-email?email=` |

These are internal endpoints on the User Service protected by a shared internal secret header (`x-internal-secret`), not exposed to public clients.

### Outgoing RabbitMQ Events (Auth → Broker)

| Event              | Exchange        | Routing Key        | Payload                              |
|--------------------|-----------------|--------------------|--------------------------------------|
| `user.registered`  | `auth.events`   | `user.registered`  | `{ userId, email, role, timestamp }` |
| `user.logged_in`   | `auth.events`   | `user.logged_in`   | `{ userId, timestamp }`              |

---

## 9. Validation Rules

| Field      | Rule                                                                 |
|------------|----------------------------------------------------------------------|
| `email`    | Required, valid email format                                         |
| `password` | Required, minimum 8 characters, at least 1 uppercase, 1 number      |

---

## 10. Unit Tests

Tests are written with **Jest + Supertest** and cover:

- `POST /register` — success, duplicate email, validation failure, User Service down
- `POST /login` — success, wrong password, user not found
- `POST /refresh` — success, expired token, invalid token
- `POST /logout` — success, token not found
- JWT utility functions — sign, verify, expired token handling
- Password utility — hash and compare

---

## 11. Swagger Documentation

Swagger UI is served at: `GET /api/auth/docs`

All endpoints are fully documented with:
- Request body schemas
- Response schemas for all status codes
- Error response shapes

---

## 12. Docker

```dockerfile
# Exposed port
EXPOSE 3001
```

The service is fully containerized and included in the root `docker-compose.yml` with:
- Its own MongoDB container (or shared MongoDB with separate DB name)
- RabbitMQ dependency declared
- Environment variables injected via `.env` or compose `environment` block

---

## 13. Project Structure

```
auth-service/
├── src/
│   ├── config/          # DB connection, RabbitMQ setup, env validation
│   ├── controllers/     # Route handler functions
│   ├── middlewares/     # Error handler, request validation
│   ├── models/          # Mongoose schema — RefreshToken
│   ├── routes/          # Express router definitions
│   ├── services/        # Business logic — AuthService
│   ├── utils/           # JWT helpers, bcrypt helpers, HTTP client
│   └── app.ts           # Express app setup + Swagger
├── tests/               # Jest unit & integration tests
├── Dockerfile
├── .env.example
├── README.md
└── package.json
```
