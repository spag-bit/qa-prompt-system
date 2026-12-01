ALTER TABLE "automation_runs" ADD COLUMN "script_revision" integer NOT NULL;--> statement-breakpoint
ALTER TABLE "automation_scripts" ADD COLUMN "revision" integer DEFAULT 1 NOT NULL;