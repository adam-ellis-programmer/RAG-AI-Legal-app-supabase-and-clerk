// we added

// lib/schema.ts: every table in TypeScript
import { sql } from 'drizzle-orm'
import {
  pgTable,
  uuid,
  text,
  integer,
  boolean,
  timestamp,
  vector,
  index,
  uniqueIndex,
  primaryKey,
  jsonb,
  date,
  doublePrecision,
} from 'drizzle-orm/pg-core'

// lib/schema.ts — defines the documents table in TypeScript:
// prettier-ignore
export const documents = pgTable(
  "documents",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: text("org_id").notNull(),          // Clerk organization id — the tenant wall
    // Which file this chunk came from (lets queries filter by ticked documents).
    fileId: uuid("file_id").references(() => documentFiles.id, { onDelete: "cascade" }), // The id of the document_files row this chunk came from
    // null = firm-wide law book; set = case document (team only).
    matterId: uuid("matter_id").references(() => matters.id, { onDelete: "cascade" }),
    source: text("source").notNull(),          // original filename
    chunkIndex: integer("chunk_index").notNull(),
    startChar: integer("start_char"),   // where this chunk begins in document_files.full_text
    content: text("content").notNull(),
    embedding: vector("embedding", { dimensions: 1024 }).notNull(), // Voyage voyage-4
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("documents_org_id_idx").on(t.orgId),
    index("documents_file_id_idx").on(t.fileId),
    index("documents_matter_id_idx").on(t.matterId),
    index("documents_embedding_idx").using("hnsw", t.embedding.op("vector_cosine_ops")),
  ]
);
// prettier-ignore
export const documentFiles = pgTable(
  'document_files',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: text('org_id').notNull(),
    // null = firm-wide law book; set = case document (team only).
    matterId: uuid('matter_id').references(() => matters.id, { onDelete: 'cascade' }),
    uploadedBy: text('uploaded_by'), // Clerk userId (null for older uploads)
    source: text('source').notNull(),
    fullText: text('full_text').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    index('document_files_org_id_idx').on(t.orgId),
    index('document_files_matter_id_idx').on(t.matterId),
  ],
)

// ===== added on 16th Sept 2026 ===========

// A client belongs to a firm (org). One firm has many clients.
export const clients = pgTable(
  'clients',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: text('org_id').notNull(), // which firm owns this client
    name: text('name').notNull(), // "Mr Johnson", "Acme Corp"

    // Personal details: visible only to people on one of this client's cases.
    dateOfBirth: date('date_of_birth'), // 'YYYY-MM-DD'
    addressLine1: text('address_line1'),
    addressLine2: text('address_line2'),
    town: text('town'),
    postcode: text('postcode'),
    phone: text('phone'),
    email: text('email'),
    // Map position, looked up from the postcode when the address is saved.
    latitude: doublePrecision('latitude'),
    longitude: doublePrecision('longitude'),
    createdBy: text('created_by').notNull(), // the userId who onboarded them
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [index('clients_org_id_idx').on(t.orgId)],
)

// A matter (case) belongs to a client. One client can have many matters.
// prettier-ignore
export const matters = pgTable(
  'matters',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: text('org_id').notNull(),
    clientId: uuid('client_id')
      .notNull()
      .references(() => clients.id, { onDelete: 'cascade' }), // links to a client
    reference: text('reference'),           // optional, e.g. "MAT-2026-001" (nullable)
    title: text('title').notNull(),         // "Johnson vs Smith – boundary dispute 2026"
    status: text('status').notNull().default('open'), // open | closed | archived
    createdBy: text('created_by').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index('matters_org_id_idx').on(t.orgId),
    index('matters_client_id_idx').on(t.clientId),
  ],
)

// The case team: who can access a matter, and their role on it.
// prettier-ignore
export const matterMembers = pgTable(
  'matter_members',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    matterId: uuid('matter_id')
      .notNull()
      .references(() => matters.id, { onDelete: 'cascade' }), // links to a matter
    userId: text('user_id').notNull(),      // the Clerk userId of the team member
    role: text('role').notNull().default('member'), // admin | member
    addedAt: timestamp('added_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index('matter_members_matter_id_idx').on(t.matterId),
    index('matter_members_user_id_idx').on(t.userId),
    uniqueIndex('matter_members_matter_user_uq').on(t.matterId, t.userId),
  ],
)

// Audit log: an immutable record of who did what, when — for compliance
// and so a case lead can see who accessed/queried a matter's documents.
// prettie-ignore
export const auditLogs = pgTable(
  'audit_logs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: text('org_id').notNull(), // which firm (layer-1 scope)
    matterId: uuid('matter_id'), // which case (nullable: some actions aren't matter-specific)
    userId: text('user_id').notNull(), // WHO did it (Clerk userId)
    userName: text('user_name'), // their name at the time (snapshot — see note)
    action: text('action').notNull(), // WHAT they did (e.g. 'document.view', 'query.ask')
    targetType: text('target_type'), // what kind of thing (e.g. 'document', 'matter', 'member')
    targetId: text('target_id'), // the id of the thing acted on
    detail: text('detail'), // extra context (e.g. the question asked, the doc name)
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    index('audit_logs_org_id_idx').on(t.orgId),
    index('audit_logs_matter_id_idx').on(t.matterId),
    index('audit_logs_user_id_idx').on(t.userId),
    index('audit_logs_created_at_idx').on(t.createdAt),
  ],
)

// ---------- Query Source ---------------

// One cited source, exactly as shown under an answer. Stored with the query so
// a saved answer renders the same links and highlights it had when it was asked.
export type QuerySource = {
  n: number
  fileId: string
  source: string
  kind: 'case' | 'law'
  chunkIndex: number
  page: number | null
  startChar: number | null
  similarity: number
}

// A question asked on a case, with its answer and what it was based on.
// prettier-ignore
export const queries = pgTable(
  'queries',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: text('org_id').notNull(),
    // Null is reserved for firm-library questions if we save those later.
    matterId: uuid('matter_id').references(() => matters.id, { onDelete: 'cascade' }),
    // Questions in one conversation share this. The first question's id is used.
    threadId: uuid('thread_id'),
    userId: text('user_id').notNull(),               // who asked
    question: text('question').notNull(),
    answer: text('answer').notNull().default(''),    // filled in when streaming finishes
    fileIds: jsonb('file_ids').$type<string[]>().notNull(),      // what was ticked
    sources: jsonb('sources').$type<QuerySource[]>().notNull(),  // what was cited
    status: text('status').notNull().default('streaming'),       // streaming | complete | error
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index('queries_org_id_idx').on(t.orgId),
    index('queries_matter_created_idx').on(t.matterId, t.createdAt),
    index('queries_thread_idx').on(t.threadId),
  ],
)

// ------------------- demo usage ---------------------------------------

// Demo question usage: one row per question asked in the demo firm, keyed by a
// salted hash of the visitor's IP. Used only for rate limiting, never shown.
export const demoUsage = pgTable(
  'demo_usage',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ipHash: text('ip_hash').notNull(),
    route: text('route').notNull(), // 'chat' | 'case-query'
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    index('demo_usage_ip_created_idx').on(t.ipHash, t.createdAt),
    index('demo_usage_created_idx').on(t.createdAt),
  ],
)

// One row per question asked by a (non-demo) firm, from either question route.
// Counted per firm per calendar month to enforce the free-tier allowance.
export const questionUsage = pgTable(
  'question_usage',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: text('org_id').notNull(),
    userId: text('user_id').notNull(),
    route: text('route').notNull(), // 'chat' | 'case-query'
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  // The index matches the one question we'll ask: "how many rows for this firm since the 1st of the month?"
  (t) => [index('question_usage_org_created_idx').on(t.orgId, t.createdAt)],
)

// Invoices raised on a case. Money is stored in pence as whole numbers:
// decimals can't represent amounts like 0.10 exactly, so they drift.
// "Owed" is never stored: it's always amount - paid, so it can't disagree.
// prettier-ignore
export const invoices = pgTable(
  'invoices',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: text('org_id').notNull(),
    matterId: uuid('matter_id')
      .notNull()
      .references(() => matters.id, { onDelete: 'cascade' }),
    number: text('number').notNull(), // e.g. "INV-2026-0042"
    issuedOn: date('issued_on').notNull(),
    amountPence: integer('amount_pence').notNull(),
    paidPence: integer('paid_pence').notNull().default(0),
    createdBy: text('created_by').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [index('invoices_matter_id_idx').on(t.matterId)],
)

// A firm's plan. No row means the free plan.
// `source` records *how* the firm got its plan, so Stripe webhooks only ever
// change rows that Stripe created, and never a firm you comped by hand.

/** ******
 *  orgId is the primary key, so a firm can only ever have one plan row. That makes a firm having two conflicting plans impossible at the database level, not just unlikely.
 *  No row means free. Every existing firm is automatically on the free plan, so there’s nothing to backfill.
 *  The Stripe columns are added now but stay empty until step 4. That’s one schema change rather than two, the same approach as the invoices table.
 * ******/

export const orgPlans = pgTable('org_plans', {
  orgId: text('org_id').primaryKey(),
  plan: text('plan').notNull(), // 'free' | 'pro'
  source: text('source').notNull(), // 'stripe' | 'comp'
  note: text('note'), // why it was comped, e.g. "Adam's test firm"
  stripeCustomerId: text('stripe_customer_id'),
  stripeSubscriptionId: text('stripe_subscription_id'),

  // When the current paid month ends (the next renewal date).
  currentPeriodEnd: timestamp('current_period_end', { withTimezone: true }),
  // Set when the firm has cancelled: they keep Pro until this date, then drop to Free.
  cancelAt: timestamp('cancel_at', { withTimezone: true }),

  seats: integer('seats'), // seats paid for in Stripe; null for comped/free firms
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .defaultNow()
    .notNull(),
})

// ---------------- Firm chat (people-to-people, not the AI assistant) ----------------

// One row per chat. A case chat belongs to a matter; a direct message doesn't.
export const chatConversations = pgTable(
  'chat_conversations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: text('org_id').notNull(),
    type: text('type', { enum: ['case', 'direct'] }).notNull(),
    // Case chats: which case. Members come from matterMembers, so the chat
    // always follows the case team (and the ethical wall) automatically.
    matterId: uuid('matter_id').references(() => matters.id, {
      onDelete: 'cascade',
    }),
    // Direct messages: both userIds sorted and joined ("user_a:user_b"),
    // so two people can only ever have one DM per firm.
    dmKey: text('dm_key'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    index('chat_conversations_org_id_idx').on(t.orgId),
    uniqueIndex('chat_conversations_matter_id_unique').on(t.matterId),
    uniqueIndex('chat_conversations_org_dm_key_unique').on(t.orgId, t.dmKey),
  ],
)

// Who's in a direct message. Case chats don't use this table.
export const chatMembers = pgTable(
  'chat_members',
  {
    conversationId: uuid('conversation_id')
      .notNull()
      .references(() => chatConversations.id, { onDelete: 'cascade' }),
    userId: text('user_id').notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.conversationId, t.userId] }),
    index('chat_members_user_id_idx').on(t.userId), // "my DMs" lookups
  ],
)

export const chatMessages = pgTable(
  'chat_messages',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: text('org_id').notNull(),
    conversationId: uuid('conversation_id')
      .notNull()
      .references(() => chatConversations.id, { onDelete: 'cascade' }),
    senderId: text('sender_id').notNull(),
    body: text('body').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    // Soft delete: shown as "Message removed", but kept, because messages are records.
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (t) => [
    // "Latest 50 in this conversation" and "unread since…" both use this
    index('chat_messages_conversation_created_idx').on(
      t.conversationId,
      t.createdAt,
    ),
  ],
)

// When each person last read each conversation: unread = messages after this.
export const chatReads = pgTable(
  'chat_reads',
  {
    conversationId: uuid('conversation_id')
      .notNull()
      .references(() => chatConversations.id, { onDelete: 'cascade' }),
    userId: text('user_id').notNull(),
    lastReadAt: timestamp('last_read_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [primaryKey({ columns: [t.conversationId, t.userId] })],
)

// A firm's display preferences. No row = the defaults (UK format, London time).
export const firmSettings = pgTable('firm_settings', {
  orgId: text('org_id').primaryKey(),
  locale: text('locale').notNull().default('en-GB'),
  timeZone: text('time_zone').notNull().default('Europe/London'),
  currency: text('currency').notNull().default('GBP'), // ← add: ISO code for the firm's own billing
  // Chat toasts: how many characters of a message to show. 0 = name only (the default, for confidentiality).
  chatPreviewLength: integer('chat_preview_length').notNull().default(0),

  // ----- Firm details, printed on invoices (all optional) -----
  // All the text columns allow null (empty), and paymentTermsDays defaults to 30, so existing firms' rows stay valid.
  invoiceName: text('invoice_name'), // null → use the Clerk organisation's name
  address: text('address'), // multi-line
  phone: text('phone'),
  email: text('email'),
  vatNumber: text('vat_number'),
  regulatorNumber: text('regulator_number'), // e.g. "SRA 612345"
  paymentDetails: text('payment_details'), // multi-line: bank, sort code, account…
  paymentTermsDays: integer('payment_terms_days').notNull().default(30),
  invoiceNote: text('invoice_note'),

  updatedAt: timestamp('updated_at', { withTimezone: true })
    .defaultNow()
    .notNull(),
})

// Every invoice email the app has sent (or tried to send). One row per send.
export const sentEmails = pgTable(
  'sent_emails',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: text('org_id').notNull(),
    matterId: uuid('matter_id')
      .notNull()
      .references(() => matters.id, { onDelete: 'cascade' }), // case deleted → its email log goes too
    sentBy: text('sent_by').notNull(), // Clerk user id of whoever pressed Send
    to: text('to').notNull(),
    subject: text('subject').notNull(),
    body: text('body'), // the full text sent: message + signature (null on rows from before this column)
    invoiceNumbers: text('invoice_numbers')
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    includedStatement: boolean('included_statement').notNull().default(false),
    status: text('status').notNull(), // 'sent' | 'failed'
    providerId: text('provider_id'), // Resend's email id: used later for delivered/bounced updates
    error: text('error'), // why it failed, if it did
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index('sent_emails_matter_idx').on(t.matterId, t.createdAt)],
)
