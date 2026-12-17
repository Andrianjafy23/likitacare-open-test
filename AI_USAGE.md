# AI usage

AI assistance was used to compare the exercise requirements with the starter and to draft the initial NestJS module boundaries, Drizzle schema, MQTT ingestion flow, REST endpoints, and architecture documentation.

The generated proposal assumed a unique `(device_id, sequence)` key. I changed it to include the measurement timestamp because the simulator documentation says sequence numbers restart at 1 after a simulator restart; a sequence-only key would reject valid post-restart data. I also documented that non-retained simulator messages make an unconditional zero-loss guarantee impossible during a broker/API outage without durable broker queueing or a device replay protocol.

The developer reviewed generated code and remains responsible for understanding and validating it before delivery.
