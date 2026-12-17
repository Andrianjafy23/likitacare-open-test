# Architecture

```mermaid
flowchart LR
  Simulator[Monitor simulator] -->|MQTT QoS 1| API[NestJS ingestion]
  API -->|validate and deduplicate| DB[(PostgreSQL / Drizzle)]
  API -->|after persistence| SSE[Server-Sent Events]
  DB --> REST[REST API]
  REST --> Web[Angular dashboard]
  SSE --> Web
  Web -->|REST command| API
  API -->|MQTT QoS 1| Simulator
```

## Persistence and delivery guarantees

- Every accepted vital measurement is inserted before it is published to SSE. PostgreSQL is the source of truth; SSE is a live notification channel and can be rehydrated from REST history.
- The API serializes incoming MQTT handling so sequence comparisons stay ordered. A forward jump is logged and stored in `sequence_gaps`; a decrease is treated as the simulator restarting its counter.
- MQTT subscriptions request QoS 1 and use a stable client ID with a persistent MQTT session. Measurement inserts are idempotent on `(device_id, sequence, measured_at)`: the timestamp is part of the key because the simulator resets sequence numbers after a restart. Alarm state is keyed by `alert_id`; its event rows have deterministic IDs so retransmitted events do not create duplicate history.
- The simulator publishes non-retained messages. Therefore a subscriber outage can leave an unrecoverable gap if the broker does not queue messages for the persistent session. Sequence numbers reveal gaps within a simulator run, but do not reconstruct missing data. We cannot honestly claim zero loss across a simultaneous API and broker outage without durable broker storage or a replay protocol from the device.
- PostgreSQL write failures are logged, left unacknowledged, and followed by a client reconnect so QoS 1 can redeliver through the persistent session. Idempotent writes handle duplicates. This protects delivery only while the broker retains the session queue.
- Alarm raises/clears are stored as current state plus an append-only event table. Acknowledgement records caregiver, time and required reason.

## Deliberate scope

SSE is one-way and fits server-to-browser updates; commands use REST and MQTT in the opposite direction. The interface provides an overview, a patient detail view with historical/live charts and threshold commands, and an alarm history with acknowledgement and CSV export. Threshold values are sent to the simulator; this exercise API does not yet expose a read-back endpoint for the simulator's actual configuration. Follow-up work should add read-back, page-level accessibility review, and end-to-end outage/restart tests against the simulator.
