INSERT INTO "discord_state" ("key", "channel_id", "updated_at") SELECT 'cfg:casting1', "channel_id", now() FROM "discord_state" WHERE "key" = 'cfg:casting' ON CONFLICT ("key") DO NOTHING;--> statement-breakpoint
DELETE FROM "discord_state" WHERE "key" = 'cfg:casting';
