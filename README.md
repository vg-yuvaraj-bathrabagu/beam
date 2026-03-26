# DexDOOH SSP

DOOH (Digital Out-of-Home) Supply-Side Platform connecting PickAdSpace's 200+ screens in Kerala to global programmatic demand via BidSwitch (220+ DSPs).

**Total supply chain cost: 18%** (DexDOOH 10% + BidSwitch 8%) vs industry average 30-40%.

## Architecture

```
PickAdSpace CMS → DexDOOH SSP (NestJS) → BidSwitch → 220+ DSPs (DV360, TTD, StackAdapt)
```

Single NestJS monolith with 4 core modules:

| Module | Responsibility |
|---|---|
| **Auction** | Receives OpenRTB 2.6 DOOH bid requests, calls BidSwitch, evaluates bids |
| **Playback** | Confirms ad playback, fires burl/nurl, handles retries |
| **Analytics** | Logs every event to PostgreSQL |
| **Settlement** | Monthly revenue aggregation, fee calculation, dual-currency (USD/INR) |

## Tech Stack

- **Runtime:** NestJS, TypeScript, Node.js 20
- **Database:** PostgreSQL 16 + Prisma ORM
- **Testing:** Jest (TDD), 45 unit tests, 9 integration tests
- **Logging:** Pino (structured JSON)
- **Deployment:** Docker Compose

## Quick Start

```bash
# Install dependencies
npm install

# Generate Prisma client
npx prisma generate

# Start development (app only, no DB)
npm run start:dev

# Start everything with Docker Compose
docker compose up
```

## API Endpoints

| Method | Path | Description |
|---|---|---|
| `POST` | `/openrtb2/auction` | Receive bid request from PickAdSpace CMS |
| `POST` | `/v1/playback-confirm` | Confirm ad playback, trigger billing |
| `GET` | `/health` | Health check (DB connectivity) |
| `GET` | `/sellers.json` | IAB supply chain transparency |

## Testing

```bash
# Unit tests
npm test

# Unit tests in watch mode
npm run test:watch

# Integration tests (requires Docker Compose)
docker compose up -d postgres mock-bidswitch
npm run test:integration

# All tests
npm run test:all

# Coverage
npm run test:cov
```

## Project Structure

```
src/
├── config/              # Environment-based configuration
├── openrtb/             # OpenRTB 2.6 types and validators
├── auction/             # Bid request → BidSwitch → bid evaluation
├── playback/            # Playback confirmation, burl firing, retry
├── analytics/           # Event logging to PostgreSQL
├── settlement/          # Monthly revenue calculation + fees
├── health/              # Health check endpoint
├── prisma/              # Database service (Prisma ORM)
└── static/              # sellers.json

test/
├── unit/                # Unit tests (mocked dependencies)
├── integration/         # Integration tests (real DB + mock BidSwitch)
├── fixtures/            # Test data factories
└── mock-bidswitch/      # Mock BidSwitch server (Express)
```

## Environment Variables

| Variable | Default | Description |
|---|---|---|
| `DATABASE_URL` | `postgresql://dexdooh:dexdooh@localhost:5432/dexdooh` | PostgreSQL connection |
| `BIDSWITCH_ENDPOINT` | `http://localhost:3001/openrtb2` | BidSwitch API endpoint |
| `BIDSWITCH_SEAT_ID` | `dexdooh` | BidSwitch seat identifier |
| `LOG_LEVEL` | `debug` | Pino log level |
| `NODE_ENV` | `development` | Environment |

## Deployment

```bash
# Development
docker compose up

# Production
docker compose -f docker-compose.yml -f docker-compose.prod.yml up
```

Production swaps `BIDSWITCH_ENDPOINT` to the real BidSwitch URL and excludes the mock server.

## Fee Structure

```
DSP wins auction at $2.50 CPM
  → BidSwitch fee: $0.20 (8%, separate invoice)
  → DexDOOH fee: $0.25 (10%)
  → PickAdSpace payout: $2.05
  → Screen owner keeps 82% of every rupee
```

## License

UNLICENSED - Proprietary software of Dexwox Innovations, Chennai.
