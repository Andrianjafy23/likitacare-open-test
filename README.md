# Patient Vital Signs Monitoring

NestJS and Angular starter for a real-time patient monitoring exercise. The monitor simulator publishes synthetic SpO2, temperature and alert messages over MQTT; PostgreSQL stores received records, REST serves history and commands, and SSE streams persisted updates to the web client.

## Run with Docker Compose

Requirements: Docker Engine or Docker Desktop with Compose.

```bash
docker compose up --build
```

Open <http://localhost:4201>. Compose starts PostgreSQL, the MQTT simulator, the API and the Angular development server. The API applies Drizzle migrations before it starts. PostgreSQL stays on the Compose network, so this stack does not need to reserve a host port for it. The API is published on host port `3001`; both host ports can be changed with `WEB_HOST_PORT` and `API_HOST_PORT`.

## Run locally

Requirements: Node.js 24+, npm 11+, Docker Compose.

```bash
cp .env.example .env
npm ci
docker compose -f docker-compose.yml -f docker-compose.local.yml up -d db simulator
npm run check-env
npm run db:migrate -w @starter/api
npm run dev
```

Open <http://localhost:4200>. The local web proxy targets the API at `localhost:3000`.

## Architecture and decisions

See [`docs/architecture.md`](docs/architecture.md) for the flow diagram and delivery limitations. PostgreSQL is the source of truth. The API validates MQTT payloads, writes measurements and alert events idempotently, then emits SSE events. Commands use REST to reach MQTT. Drizzle ORM and SQL migrations make keys and indexes explicit.

The simulator sends non-retained MQTT messages. Persistent MQTT sessions and QoS 1 support redelivery, but cannot recover messages the broker did not queue while the API was unavailable. See the architecture note for the exact guarantee and sequence reset behavior.

## API

- `GET /api/health` — API health.
- `GET /api/monitors` — known monitors and latest values.
- `GET /api/monitors/:id/measurements?from=<ISO>&to=<ISO>&limit=500&before=<cursor>` — time-bounded history, chronological pages with an opaque cursor returned as `nextCursor`.
- `GET /api/alarms` — alarm state and acknowledgement details.
- `POST /api/alarms/:id/acknowledge` — JSON `{ "by": "Caregiver", "reason": "..." }`.
- `POST /api/monitors/:id/commands` — validated simulator command.
- `GET /api/stream` — SSE stream of persisted measurements and alarms.

## Useful commands

| Command | Purpose |
|---|---|
| `npm run check-env` | Check local tools, PostgreSQL, MQTT and simulator traffic |
| `npm run db:generate -w @starter/api` | Generate a migration after schema changes |
| `npm run db:migrate -w @starter/api` | Apply database migrations |
| `npm run build -w @starter/api` | Build the NestJS API |
| `npm test` | Run the starter's API and web tests |

## Next steps

Add focused tests for sequence-gap reporting, alarm transitions and acknowledgement. Add API integration tests for acknowledgement and simulator commands, then exercise API, database and broker restarts against the actual simulator before claiming stronger delivery guarantees.

## AI use

See [`AI_USAGE.md`](AI_USAGE.md). Generated code must be reviewed and understood before submission.
