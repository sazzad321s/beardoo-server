# Beardoo — Server

Beardoo is a full-stack barbershop/salon appointment booking platform. This repository is the REST API server: an Express + MongoDB backend that handles services, appointments, users, Stripe payment verification, and JWT-protected access for the [Beardoo client](https://github.com/sazzad321s/beardoo).

- **Live website:** https://beardoo.vercel.app
- **Client repository:** https://github.com/sazzad321s/beardoo
- **Server repository:** https://github.com/sazzad321s/beardoo-server

## Important Features

- REST API built with Express 5
- JWT authentication (`Bearer` tokens signed with HS256) verified on every protected route
- Role-based authorization with `verifyToken`, `verifyCustomer`, and `verifyAdmin` middleware
- User APIs: list users, count users, update profile, block/unblock accounts
- Service APIs: list with search, category filter and price sorting, get details, create, update, delete
- Appointment APIs: booking with duplicate-slot prevention, booked-slot lookup, per-customer and overall stats, status updates, cancel, and delete
- Stripe Checkout verification: validates the session, appointment owner, amount and currency before recording a transaction
- Transaction APIs: transaction history and total collected amount
- MongoDB collections: `user`, `session`, `services`, `appointments`, `transactions`
- CORS enabled for client access

## Technology Stack

- **Runtime:** Node.js (ES modules)
- **Framework:** Express 5
- **Database:** MongoDB (official MongoDB Node.js driver)
- **Payments:** Stripe Node.js SDK
- **JWT:** `jose` (HS256)
- **Other:** `dotenv`, `cors`

## Installation Instructions

1. Clone the repository:

   ```bash
   git clone https://github.com/sazzad321s/beardoo-server.git
   cd beardoo-server
   ```

2. Install the dependencies:

   ```bash
   npm install
   ```

3. Create a `.env` file in the project root and fill in the required environment variables (see below).

4. Make sure the [Beardoo client](https://github.com/sazzad321s/beardoo) is configured to call this API.

## How to Run the Project Locally

```bash
cd beardoo-server
npm install
node index.js
```

The API starts on http://localhost:8000 by default and prints `Beardoo Boss is running on port <port>`.

- Set the client's `NEXT_PUBLIC_API_BASE_URL` to `http://localhost:8000` for local development.
- Both the server and the client must use the **same** `JWT_SECRET`.
- The admin role is assigned in the database (`user.role = "admin"`).

## Required Environment Variables

Add these names to `.env` — never commit actual secret values.

| Variable            | Purpose                                                   |
| ------------------- | --------------------------------------------------------- |
| `DB_USERNAME`       | MongoDB database username                                 |
| `DB_PASSWORD`       | MongoDB database password                                 |
| `STRIPE_SECRET_KEY` | Stripe secret key (used to verify Checkout sessions)      |
| `JWT_SECRET`        | Secret used to verify JWTs (must match the client)        |
| `PORT`              | Optional — port the API listens on (defaults to `8000`)   |

## Live Website Link

https://beardoo.vercel.app

## Client and Server Repository Links

- **Client:** https://github.com/sazzad321s/beardoo
- **Server:** https://github.com/sazzad321s/beardoo-server
