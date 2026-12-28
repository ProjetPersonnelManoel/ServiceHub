import { db } from "../db/connection";
import { conversations, messages, proposals, requests, users } from "../db/schema";
import { and, asc, desc, eq, ne, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/mysql-core";
import type { Conversation, Message } from "../types/messages.types";
import type { ProposalStatus } from "../types/proposals.types";
import type { RequestStatus } from "../types/requests.types";

// Ligne brute de la boîte de réception : le service choisit ensuite "l'autre" participant
export type ConversationRow = {
  id: number;
  clientId: number;
  providerId: number;
  proposalId: number;
  proposalStatus: ProposalStatus;
  request: { id: number; title: string; status: RequestStatus };
  client: { firstName: string; lastName: string };
  provider: { firstName: string; lastName: string };
  lastMessage: { content: string; senderId: number; createdAt: Date };
  unread: number;
};

// Accès à la base uniquement : qui peut lire ou écrire est décidé dans le service
export class MessageRepository {
  async findConversation(requestId: number, providerId: number): Promise<Conversation | null> {
    const [conversation] = await db
      .select()
      .from(conversations)
      .where(and(eq(conversations.requestId, requestId), eq(conversations.providerId, providerId)))
      .limit(1);
    return conversation ?? null;
  }

  // Créée au premier message. La contrainte UNIQUE (request_id, provider_id) évite un doublon
  // si les deux participants écrivent en même temps : la 2e insertion ne fait rien
  async findOrCreateConversation(requestId: number, clientId: number, providerId: number): Promise<Conversation> {
    // Cas courant : elle existe déjà (évite de consommer un id AUTO_INCREMENT à chaque message)
    const existing = await this.findConversation(requestId, providerId);
    if (existing) return existing;
    await db
      .insert(conversations)
      .values({ requestId, clientId, providerId })
      .onDuplicateKeyUpdate({ set: { requestId: sql`request_id` } });
    return (await this.findConversation(requestId, providerId))!;
  }

  // Du plus ancien au plus récent, comme un fil de discussion
  async findMessages(conversationId: number): Promise<Message[]> {
    return db
      .select()
      .from(messages)
      .where(eq(messages.conversationId, conversationId))
      .orderBy(asc(messages.createdAt), asc(messages.id));
  }

  async createMessage(conversationId: number, senderId: number, content: string): Promise<Message> {
    const [{ id }] = await db.insert(messages).values({ conversationId, senderId, content }).$returningId();
    const [message] = await db.select().from(messages).where(eq(messages.id, id)).limit(1);
    return message;
  }

  // Le lecteur ouvre le fil : les messages de l'AUTRE participant deviennent lus
  async markRead(conversationId: number, readerId: number): Promise<void> {
    await db
      .update(messages)
      .set({ isRead: true })
      .where(
        and(
          eq(messages.conversationId, conversationId),
          ne(messages.senderId, readerId),
          eq(messages.isRead, false),
        ),
      );
  }

  // Conversations d'un utilisateur (client ou prestataire), la plus récemment active en premier.
  // Dernier message et nombre de non lus calculés par des sous-requêtes : une seule requête au total
  async findForUser(userId: number): Promise<ConversationRow[]> {
    const client = alias(users, "client_user");
    const provider = alias(users, "provider_user");
    const last = alias(messages, "last_message");

    const lastMessageId = sql`(select max(m.id) from messages m where m.conversation_id = ${conversations.id})`;
    const unread = sql<number>`(select count(*) from messages m
      where m.conversation_id = ${conversations.id} and m.sender_id <> ${userId} and m.is_read = false)`.mapWith(Number);

    return db
      .select({
        id: conversations.id,
        clientId: conversations.clientId,
        providerId: conversations.providerId,
        proposalId: proposals.id,
        proposalStatus: proposals.status,
        request: { id: requests.id, title: requests.title, status: requests.status },
        client: { firstName: client.firstName, lastName: client.lastName },
        provider: { firstName: provider.firstName, lastName: provider.lastName },
        lastMessage: { content: last.content, senderId: last.senderId, createdAt: last.createdAt },
        unread,
      })
      .from(conversations)
      .innerJoin(last, eq(last.id, lastMessageId))
      .innerJoin(
        proposals,
        and(eq(proposals.requestId, conversations.requestId), eq(proposals.providerId, conversations.providerId)),
      )
      .innerJoin(requests, eq(requests.id, conversations.requestId))
      .innerJoin(client, eq(client.id, conversations.clientId))
      .innerJoin(provider, eq(provider.id, conversations.providerId))
      .where(or(eq(conversations.clientId, userId), eq(conversations.providerId, userId)))
      .orderBy(desc(last.id));
  }
}
