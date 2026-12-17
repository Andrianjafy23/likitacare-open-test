CREATE TABLE "sequence_gaps" (
	"id" text PRIMARY KEY NOT NULL,
	"device_id" text NOT NULL,
	"previous_sequence" integer NOT NULL,
	"received_sequence" integer NOT NULL,
	"missing_count" integer NOT NULL,
	"detected_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "sequence_gaps" ADD CONSTRAINT "sequence_gaps_device_id_monitors_device_id_fk" FOREIGN KEY ("device_id") REFERENCES "public"."monitors"("device_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "sequence_gaps_device_range_uq" ON "sequence_gaps" USING btree ("device_id","previous_sequence","received_sequence");