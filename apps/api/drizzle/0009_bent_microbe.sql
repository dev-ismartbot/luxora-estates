CREATE TABLE "chat_filter_state" (
	"conversation_id" uuid PRIMARY KEY NOT NULL,
	"user_id" uuid,
	"visitor_session_hash" text,
	"filters" jsonb NOT NULL,
	"messages" jsonb NOT NULL,
	"result_history" jsonb NOT NULL,
	"focus_ids" jsonb NOT NULL,
	"locality" jsonb NOT NULL,
	"context_expires_at" timestamp with time zone NOT NULL,
	"turn_lock_token" uuid,
	"turn_lock_expires_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "chat_filter_state_one_owner" CHECK (("chat_filter_state"."user_id" is null) <> ("chat_filter_state"."visitor_session_hash" is null)),
	CONSTRAINT "chat_filter_state_lock_pair" CHECK (("chat_filter_state"."turn_lock_token" is null) = ("chat_filter_state"."turn_lock_expires_at" is null)),
	CONSTRAINT "chat_filter_state_messages_cap" CHECK (jsonb_typeof("chat_filter_state"."messages") = 'array' and jsonb_array_length("chat_filter_state"."messages") <= 12),
	CONSTRAINT "chat_filter_state_result_history_cap" CHECK (jsonb_typeof("chat_filter_state"."result_history") = 'array' and jsonb_array_length("chat_filter_state"."result_history") <= 4),
	CONSTRAINT "chat_filter_state_result_ids_cap" CHECK (not jsonb_path_exists("chat_filter_state"."result_history", '$[*].propertyIds ? (@.size() > 8)')),
	CONSTRAINT "chat_filter_state_focus_ids_cap" CHECK (jsonb_typeof("chat_filter_state"."focus_ids") = 'array' and jsonb_array_length("chat_filter_state"."focus_ids") <= 2)
);
--> statement-breakpoint
ALTER TABLE "chat_filter_state" ADD CONSTRAINT "chat_filter_state_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "chat_filter_state_user_id_idx" ON "chat_filter_state" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "chat_filter_state_visitor_session_hash_idx" ON "chat_filter_state" USING btree ("visitor_session_hash");--> statement-breakpoint
CREATE INDEX "chat_filter_state_context_expires_at_idx" ON "chat_filter_state" USING btree ("context_expires_at");