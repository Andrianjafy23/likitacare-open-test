CREATE TABLE "alarm_events" (
	"id" text PRIMARY KEY NOT NULL,
	"alert_id" text NOT NULL,
	"state" text NOT NULL,
	"occurred_at" timestamp with time zone NOT NULL,
	"payload" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "alarms" (
	"alert_id" text PRIMARY KEY NOT NULL,
	"device_id" text NOT NULL,
	"patient_id" text NOT NULL,
	"type" text NOT NULL,
	"severity" text NOT NULL,
	"parameter" text NOT NULL,
	"state" text NOT NULL,
	"message" text NOT NULL,
	"payload" jsonb NOT NULL,
	"raised_at" timestamp with time zone NOT NULL,
	"cleared_at" timestamp with time zone,
	"acknowledged_at" timestamp with time zone,
	"acknowledged_by" text,
	"acknowledgement_reason" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "measurements" (
	"id" text PRIMARY KEY NOT NULL,
	"device_id" text NOT NULL,
	"patient_id" text NOT NULL,
	"sequence" integer NOT NULL,
	"measured_at" timestamp with time zone NOT NULL,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL,
	"spo2" real,
	"temperature" real,
	"scenario" text NOT NULL,
	"payload" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "monitors" (
	"device_id" text PRIMARY KEY NOT NULL,
	"patient_id" text NOT NULL,
	"last_sequence" integer,
	"last_seen_at" timestamp with time zone,
	"online" boolean DEFAULT false NOT NULL,
	"latest" jsonb,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "alarm_events" ADD CONSTRAINT "alarm_events_alert_id_alarms_alert_id_fk" FOREIGN KEY ("alert_id") REFERENCES "public"."alarms"("alert_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "alarms" ADD CONSTRAINT "alarms_device_id_monitors_device_id_fk" FOREIGN KEY ("device_id") REFERENCES "public"."monitors"("device_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "measurements" ADD CONSTRAINT "measurements_device_id_monitors_device_id_fk" FOREIGN KEY ("device_id") REFERENCES "public"."monitors"("device_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "alarms_state_raised_idx" ON "alarms" USING btree ("state","raised_at");--> statement-breakpoint
CREATE UNIQUE INDEX "measurements_device_sequence_time_uq" ON "measurements" USING btree ("device_id","sequence","measured_at");--> statement-breakpoint
CREATE INDEX "measurements_device_measured_idx" ON "measurements" USING btree ("device_id","measured_at");