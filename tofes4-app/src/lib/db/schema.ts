import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import type { AuthorityProfile, ResearchResult } from "../research/schema";

const createdAt = () => timestamp("created_at", { withTimezone: true }).defaultNow().notNull();
const updatedAt = () => timestamp("updated_at", { withTimezone: true }).defaultNow().notNull();

export type SendMode = "auto" | "manual";
export type ConsultantStatus = "pending" | "sent" | "received" | "approved";
export type FileSource = "upload" | "whatsapp" | "email" | "manual";
export type FileMatch = "token" | "sender" | "ambiguous" | "none" | "manual";
export type FileStatus = "new" | "accepted" | "rejected";
export type ResearchStatus = "running" | "done" | "error" | "approved" | "discarded";

/** Single-row table with the app settings (id is always 1). */
export const settings = pgTable("settings", {
  id: integer("id").primaryKey().default(1),
  sendMode: text("send_mode").$type<SendMode>().notNull().default("auto"),
  reminderAfterDays: integer("reminder_after_days").notNull().default(3),
  senderName: text("sender_name").notNull().default("T4 פרויקטים"),
  ownerEmail: text("owner_email").notNull().default(""),
  dailyDigest: boolean("daily_digest").notNull().default(true),
  lastInboxSyncAt: timestamp("last_inbox_sync_at", { withTimezone: true }),
  lastInboxSyncError: text("last_inbox_sync_error"),
  updatedAt: updatedAt(),
});

export const authorities = pgTable("authorities", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  websiteUrl: text("website_url").notNull().default(""),
  extraDomains: text("extra_domains").notNull().default(""),
  profile: jsonb("profile").$type<AuthorityProfile>().notNull(),
  lastResearchAt: timestamp("last_research_at", { withTimezone: true }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const projects = pgTable("projects", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  address: text("address").notNull().default(""),
  city: text("city").notNull().default(""),
  authorityId: uuid("authority_id").references(() => authorities.id, { onDelete: "set null" }),
  permitNumber: text("permit_number").notNull().default(""),
  requestNumber: text("request_number").notNull().default(""),
  targetDate: date("target_date", { mode: "string" }),
  notes: text("notes").notNull().default(""),
  archived: boolean("archived").notNull().default(false),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const researchRuns = pgTable(
  "research_runs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    authorityId: uuid("authority_id")
      .notNull()
      .references(() => authorities.id, { onDelete: "cascade" }),
    projectId: uuid("project_id").references(() => projects.id, { onDelete: "set null" }),
    url: text("url").notNull(),
    /** Domains the web tools may use (the authority's site plus optional extra domains). */
    domains: jsonb("domains").$type<string[]>().notNull().default([]),
    status: text("status").$type<ResearchStatus>().notNull().default("running"),
    result: jsonb("result").$type<ResearchResult>(),
    error: text("error"),
    progress: jsonb("progress").$type<string[]>().notNull().default([]),
    usage: jsonb("usage").$type<Record<string, number>>(),
    /** Conversation with Claude so far; the research runs in several short steps. */
    conversation: jsonb("conversation").$type<unknown[]>().notNull().default([]),
    turns: integer("turns").notNull().default(0),
    failures: integer("failures").notNull().default(0),
    /** A step holds this lock while it talks to Claude, so steps never overlap. */
    lockedUntil: timestamp("locked_until", { withTimezone: true }),
    startedAt: timestamp("started_at", { withTimezone: true }).defaultNow().notNull(),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
  },
  (t) => [index("research_runs_authority_idx").on(t.authorityId)],
);

export const consultants = pgTable(
  "consultants",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    role: text("role").notNull(),
    name: text("name").notNull().default(""),
    company: text("company").notNull().default(""),
    email: text("email").notNull().default(""),
    phone: text("phone").notNull().default(""),
    formTitle: text("form_title").notNull().default(""),
    formUrl: text("form_url").notNull().default(""),
    formFileKey: text("form_file_key"),
    formFileName: text("form_file_name"),
    status: text("status").$type<ConsultantStatus>().notNull().default("pending"),
    /** Secret used in the consultant's upload link. */
    token: text("token").notNull().unique(),
    firstSentAt: timestamp("first_sent_at", { withTimezone: true }),
    lastSentAt: timestamp("last_sent_at", { withTimezone: true }),
    sendCount: integer("send_count").notNull().default(0),
    receivedAt: timestamp("received_at", { withTimezone: true }),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    notes: text("notes").notNull().default(""),
    position: integer("position").notNull().default(0),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("consultants_project_idx").on(t.projectId)],
);

export const checklistItems = pgTable(
  "checklist_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    consultantId: uuid("consultant_id")
      .notNull()
      .references(() => consultants.id, { onDelete: "cascade" }),
    text: text("text").notNull(),
    done: boolean("done").notNull().default(false),
    doneAt: timestamp("done_at", { withTimezone: true }),
    position: integer("position").notNull().default(0),
    createdAt: createdAt(),
  },
  (t) => [index("checklist_items_consultant_idx").on(t.consultantId)],
);

export const receivedFiles = pgTable(
  "received_files",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    consultantId: uuid("consultant_id").references(() => consultants.id, { onDelete: "set null" }),
    fileKey: text("file_key").notNull(),
    fileName: text("file_name").notNull(),
    contentType: text("content_type").notNull(),
    size: integer("size").notNull(),
    source: text("source").$type<FileSource>().notNull(),
    sender: text("sender").notNull().default(""),
    note: text("note").notNull().default(""),
    match: text("match").$type<FileMatch>().notNull(),
    status: text("status").$type<FileStatus>().notNull().default("new"),
    receivedAt: timestamp("received_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("received_files_consultant_idx").on(t.consultantId)],
);

export const events = pgTable(
  "events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id").references(() => projects.id, { onDelete: "cascade" }),
    consultantId: uuid("consultant_id").references(() => consultants.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    channel: text("channel"),
    ok: boolean("ok").notNull().default(true),
    message: text("message").notNull().default(""),
    /** Id of the message at the provider (e.g. WhatsApp wamid), for delivery updates. */
    externalId: text("external_id"),
    createdAt: createdAt(),
  },
  (t) => [
    index("events_project_idx").on(t.projectId),
    index("events_consultant_idx").on(t.consultantId),
    index("events_external_idx").on(t.externalId),
  ],
);

/** Ids of inbound messages (WhatsApp / email) already handled, so retries are ignored. */
export const processedMessages = pgTable("processed_messages", {
  id: text("id").primaryKey(),
  createdAt: createdAt(),
});

export type Settings = typeof settings.$inferSelect;
export type Authority = typeof authorities.$inferSelect;
export type Project = typeof projects.$inferSelect;
export type ResearchRun = typeof researchRuns.$inferSelect;
export type Consultant = typeof consultants.$inferSelect;
export type ChecklistItem = typeof checklistItems.$inferSelect;
export type ReceivedFile = typeof receivedFiles.$inferSelect;
export type AppEvent = typeof events.$inferSelect;
