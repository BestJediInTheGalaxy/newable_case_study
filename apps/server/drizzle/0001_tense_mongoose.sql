-- Message ids are only unique within a chat: the primary key becomes (chat_id, id).
ALTER TABLE "messages" DROP CONSTRAINT "messages_pkey";--> statement-breakpoint
ALTER TABLE "messages" ADD CONSTRAINT "messages_chat_id_id_pk" PRIMARY KEY("chat_id","id");
