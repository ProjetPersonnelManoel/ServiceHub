import { MessageRepository } from "../repositories/messages.repositories";
import { ProposalRepository } from "../repositories/proposals.repositories";
import { RequestRepository } from "../repositories/requests.repositories";
import { AppError } from "../utils/AppError";
import { NotificationService, excerpt, links, shortName } from "./notifications.services";
import type { JwtPayload } from "../types/auth.types";
import type { Proposal } from "../types/proposals.types";
import type { ServiceRequest } from "../types/requests.types";
import type {
  ConversationSummary,
  Message,
  MessageCreateRequest,
  MessageThread,
} from "../types/messages.types";

const repo = new MessageRepository();
const proposalRepo = new ProposalRepository();
const requestRepo = new RequestRepository();
const notifications = new NotificationService();

const NOT_FOUND_MESSAGE = "Conversation introuvable";

// Règles :
//   - une conversation relie l'auteur d'une demande et un prestataire qui y a fait une proposition ;
//     personne d'autre ne la voit (404, même pour l'admin : ce sont des échanges privés)
//   - on peut écrire tant que la proposition est en jeu : en attente sur une demande ouverte,
//     ou acceptée (demande non annulée). Sinon le fil reste lisible, en lecture seule
export class MessageService {
  static canWrite(proposal: Proposal, request: ServiceRequest): boolean {
    if (request.status === "ANNULEE") return false;
    if (proposal.status === "EN_ATTENTE") return request.status === "OUVERTE";
    return proposal.status === "ACCEPTEE";
  }

  async getThread(user: JwtPayload, proposalId: number): Promise<MessageThread> {
    const { proposal, request } = await this.findForParticipant(user, proposalId);
    const canWrite = MessageService.canWrite(proposal, request);

    const conversation = await repo.findConversation(request.id, proposal.providerId);
    if (!conversation) return { messages: [], canWrite };

    // Ouvrir le fil = lire les messages reçus (et la notification qui les annonçait).
    // On marque AVANT de lire pour renvoyer l'état à jour
    await repo.markRead(conversation.id, user.id);
    await notifications.markReadByLink(user.id, links.discussion(request.id, proposal.id));
    return { messages: await repo.findMessages(conversation.id), canWrite };
  }

  async send(user: JwtPayload, proposalId: number, data: MessageCreateRequest): Promise<Message> {
    const { proposal, request } = await this.findForParticipant(user, proposalId);
    if (!MessageService.canWrite(proposal, request)) {
      throw new AppError(409, "Cette conversation est fermée : la proposition n'est plus en cours");
    }

    const conversation = await repo.findOrCreateConversation(request.id, request.clientId, proposal.providerId);
    const message = await repo.createMessage(conversation.id, user.id, data.content);

    // Une seule notification non lue par conversation : mise à jour à chaque nouveau message
    const recipient = user.id === request.clientId ? proposal.providerId : request.clientId;
    await notifications.notifyMessage({
      userId: recipient,
      type: "NEW_MESSAGE",
      title: `Message de ${await shortName(user.id).catch(() => "l'autre participant")}`,
      content: `« ${request.title} » : ${excerpt(data.content)}`,
      link: links.discussion(request.id, proposal.id),
    });
    return message;
  }

  // Boîte de réception + total des non lus (badge du menu)
  async listConversations(user: JwtPayload): Promise<{ conversations: ConversationSummary[]; unreadTotal: number }> {
    const rows = await repo.findForUser(user.id);
    const conversations = rows.map(({ clientId, client, provider, ...row }) => {
      const other = clientId === user.id ? provider : client;
      return { ...row, other: { firstName: other.firstName, lastName: `${other.lastName.charAt(0)}.` } };
    });
    return { conversations, unreadTotal: conversations.reduce((sum, c) => sum + c.unread, 0) };
  }

  // La proposition et sa demande, si l'utilisateur est l'un des deux participants
  private async findForParticipant(user: JwtPayload, proposalId: number) {
    const proposal = await proposalRepo.findProposalById(proposalId);
    if (!proposal) throw new AppError(404, NOT_FOUND_MESSAGE);
    const request = await requestRepo.findRequestById(proposal.requestId);
    if (!request) throw new AppError(404, NOT_FOUND_MESSAGE);

    if (proposal.providerId !== user.id && request.clientId !== user.id) {
      throw new AppError(404, NOT_FOUND_MESSAGE);
    }
    return { proposal, request };
  }
}
