# Authentication Service (OIDC MVP)

A fast, modular authentication and OpenID Connect service built with Node.js, TypeScript, Express, Drizzle ORM, PostgreSQL, Redis, and JWT RS256.

## Features

- OIDC endpoints: `/.well-known/openid-configuration`, `/authorize`, `/token`, `/userinfo`, `/jwks.json`
- Email/password signup and login
- Authorization Code Flow with PKCE support
- Access tokens, refresh tokens, ID tokens
- Email verification and password reset flows
- Session management across devices
- Roles (`user`, `admin`)
- CSRF protection, rate limiting, secure cookies

## Architecture

- `src/config` - environment validation and app settings
- `src/db` - Drizzle ORM schema and PostgreSQL client
- `src/modules/auth` - authentication service, controllers, routes
- `src/modules/oidc` - OpenID Connect endpoint implementation
- `src/modules/user` - user profile and admin management
- `src/middlewares` - request validation, rate limiting, CSRF, error handling
- `src/utils` - JWT helpers, crypto utilities, PKCE validation

## Setup

1. Copy `.env.example` to `.env` and fill in all values.
2. Install dependencies:

```bash
npm install
```

3. Create your PostgreSQL database and Redis instance.
4. Run migrations:

```bash
npm run migrate
```

5. Seed the database with initial client and admin user:

```bash
npm run seed
```

6. Start the service:

```bash
npm run dev
```

## Example flow

### 1. Register user

```bash
curl -X POST http://localhost:4000/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"alice@example.com","password":"P@ssw0rd!","name":"Alice"}'
```

### 2. Login

```bash
curl -X POST http://localhost:4000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"alice@example.com","password":"P@ssw0rd!"}'
```

### 3. Authorize client

```bash
curl -G "http://localhost:4000/oidc/authorize" \
  --data-urlencode "client_id=client.mvp" \
  --data-urlencode "redirect_uri=http://localhost:3000/callback" \
  --data-urlencode "response_type=code" \
  --data-urlencode "scope=openid email profile" \
  --data-urlencode "state=state123" \
  --data-urlencode "code_challenge=abc123" \
  --data-urlencode "code_challenge_method=S256"
```

### 4. Exchange code for token

```bash
curl -X POST http://localhost:4000/oidc/token \
  -H "Content-Type: application/x-www-form-urlencoded" \
  -d 'grant_type=authorization_code&code=<AUTH_CODE>&redirect_uri=http://localhost:3000/callback&client_id=client.mvp&code_verifier=<CODE_VERIFIER>'
```

### 5. Fetch user info

```bash
curl http://localhost:4000/oidc/userinfo \
  -H "Authorization: Bearer <ACCESS_TOKEN>"
```

## Notes

- Use `JWT_PRIVATE_KEY`/`JWT_PUBLIC_KEY` PEM values in `.env`.
- `drizzle.config.ts` is configured for PostgreSQL migrations.
- `seed` creates an admin user and a sample OIDC client.
