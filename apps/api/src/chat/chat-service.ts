import { and, asc, count, desc, eq, isNull, ne } from "drizzle-orm";
import type { Database } from "../db/client.js";
import { assignments, messages } from "../db/schema.js";
import { GroupAccess } from "../groups/group-access.js";
import { AppError } from "../http/app-error.js";
import type { Notifier } from "../notifications/notifier.js";

export type ChatWith = "santa" | "recipient";

type Side = (typeof messages.$inferSelect)["side"];

interface Thread {
  assignmentId: string;
  mySide: Side;
  otherUserId: string;
  groupName: string;
}

export interface MessageView {
  id: string;
  mine: boolean;
  body: string;
  createdAt: Date;
  read: boolean;
}

export interface ChatSummary {
  last: MessageView | null;
  unread: number;
}

export class ChatService {
  static readonly MAX_LENGTH = 2000;

  constructor(
    private readonly db: Database,
    private readonly access: GroupAccess,
    private readonly notifier: Notifier,
  ) {}

  async list(groupId: string, userId: string, chatWith: ChatWith): Promise<MessageView[]> {
    const thread = await this.thread(groupId, userId, chatWith);
    await this.db
      .update(messages)
      .set({ readAt: new Date() })
      .where(and(eq(messages.assignmentId, thread.assignmentId), ne(messages.side, thread.mySide), isNull(messages.readAt)));
    const rows = await this.db
      .select()
      .from(messages)
      .where(eq(messages.assignmentId, thread.assignmentId))
      .orderBy(asc(messages.createdAt));
    return rows.map((m) => ChatService.view(m, thread.mySide));
  }

  async overview(groupId: string, userId: string): Promise<Record<ChatWith, ChatSummary>> {
    const [santa, recipient] = await Promise.all([this.summary(groupId, userId, "santa"), this.summary(groupId, userId, "recipient")]);
    return { santa, recipient };
  }

  async send(groupId: string, userId: string, chatWith: ChatWith, body: string): Promise<{ message: MessageView; thread: Thread }> {
    const text = body.trim();
    if (text.length === 0 || text.length > ChatService.MAX_LENGTH) throw AppError.badRequest("MESSAGE_LENGTH");
    const thread = await this.thread(groupId, userId, chatWith);
    const [row] = await this.db
      .insert(messages)
      .values({ assignmentId: thread.assignmentId, side: thread.mySide, body: text })
      .returning();
    await this.notifier.notify([thread.otherUserId], { kind: "new_message", groupId, groupName: thread.groupName });
    return { message: ChatService.view(row!, thread.mySide), thread };
  }

  async thread(groupId: string, userId: string, chatWith: ChatWith): Promise<Thread> {
    const group = await this.access.member(groupId, userId);
    GroupAccess.expectStatus(group, "drawn", "revealed");
    const iAmGiver = chatWith === "recipient";
    const [row] = await this.db
      .select()
      .from(assignments)
      .where(and(eq(assignments.groupId, groupId), eq(iAmGiver ? assignments.giverId : assignments.receiverId, userId)));
    if (!row) throw AppError.notFound("NO_ASSIGNMENT");
    return {
      assignmentId: row.id,
      mySide: iAmGiver ? "giver" : "receiver",
      otherUserId: iAmGiver ? row.receiverId : row.giverId,
      groupName: group.name,
    };
  }

  private async summary(groupId: string, userId: string, chatWith: ChatWith): Promise<ChatSummary> {
    const thread = await this.thread(groupId, userId, chatWith);
    const [last] = await this.db
      .select()
      .from(messages)
      .where(eq(messages.assignmentId, thread.assignmentId))
      .orderBy(desc(messages.createdAt))
      .limit(1);
    const [unread] = await this.db
      .select({ value: count() })
      .from(messages)
      .where(and(eq(messages.assignmentId, thread.assignmentId), ne(messages.side, thread.mySide), isNull(messages.readAt)));
    return { last: last ? ChatService.view(last, thread.mySide) : null, unread: unread?.value ?? 0 };
  }

  static view(message: typeof messages.$inferSelect, mySide: Side): MessageView {
    return {
      id: message.id,
      mine: message.side === mySide,
      body: message.body,
      createdAt: message.createdAt,
      read: message.readAt !== null,
    };
  }
}
