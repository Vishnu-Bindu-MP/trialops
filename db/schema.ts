import { pgTable, serial, text, integer, timestamp, boolean } from "drizzle-orm/pg-core";

// 1. Trials: the medicine tests
export const trials = pgTable("trials", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  drugName: text("drug_name").notNull(),
  targetPatients: integer("target_patients").notNull(),
  status: text("status").notNull().default("active"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// 2. Sites: the hospitals in each trial
export const sites = pgTable("sites", {
  id: serial("id").primaryKey(),
  trialId: integer("trial_id").notNull().references(() => trials.id),
  hospitalName: text("hospital_name").notNull(),
  city: text("city").notNull(),
  enrollmentTarget: integer("enrollment_target").notNull(),
});

// 3. Subjects: the patients
export const subjects = pgTable("subjects", {
  id: serial("id").primaryKey(),
  siteId: integer("site_id").notNull().references(() => sites.id),
  subjectCode: text("subject_code").notNull().unique(),
  age: integer("age").notNull(),
  gender: text("gender").notNull(),
  status: text("status").notNull().default("screening"),
  enrolledAt: timestamp("enrolled_at").defaultNow().notNull(),
});

// 4. Visits: each patient's check-up appointments
export const visits = pgTable("visits", {
  id: serial("id").primaryKey(),
  subjectId: integer("subject_id").notNull().references(() => subjects.id),
  visitDate: timestamp("visit_date").notNull(),
  visitType: text("visit_type").notNull(),
  status: text("status").notNull().default("scheduled"),
});

// 5. Adverse events: side effects reported by patients
export const adverseEvents = pgTable("adverse_events", {
  id: serial("id").primaryKey(),
  subjectId: integer("subject_id").notNull().references(() => subjects.id),
  description: text("description").notNull(),
  severity: text("severity").notNull(),
  reportedOn: timestamp("reported_on").defaultNow().notNull(),
});

// 6. Users: people who log in (admin, coordinator, viewer)
export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  role: text("role").notNull(),
  siteId: integer("site_id").references(() => sites.id),
  // Security: only a bcrypt HASH is stored, never the password itself
  passwordHash: text("password_hash"),
  // Lockout: counts wrong passwords, and blocks login until this time
  failedLogins: integer("failed_logins").notNull().default(0),
  lockedUntil: timestamp("locked_until"),
  // Staff management: deactivated users can't log in (their history stays)
  active: boolean("active").notNull().default(true),
  // New users (and password resets) must choose their own password first
  mustChangePassword: boolean("must_change_password").notNull().default(false),
  // "Log out everywhere": bumped on every password change/reset
  sessionVersion: integer("session_version").notNull().default(0),
});

// 7. Tickets: support requests from users
export const tickets = pgTable("tickets", {
  id: serial("id").primaryKey(),
  raisedBy: integer("raised_by").notNull().references(() => users.id),
  assignedTo: integer("assigned_to").references(() => users.id),
  title: text("title").notNull(),
  description: text("description").notNull(),
  priority: text("priority").notNull().default("P3"),
  status: text("status").notNull().default("open"),
  slaDue: timestamp("sla_due"),
  aiSuggestion: text("ai_suggestion"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// 8. Audit log: history of every change (who, what, when)
export const auditLog = pgTable("audit_log", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id),
  tableName: text("table_name").notNull(),
  recordId: integer("record_id").notNull(),
  action: text("action").notNull(),
  oldValue: text("old_value"),
  newValue: text("new_value"),
  changedAt: timestamp("changed_at").defaultNow().notNull(),
});

// 9. Agent logs: every question the AI agents get and what they did
export const agentLogs = pgTable("agent_logs", {
  id: serial("id").primaryKey(),
  agent: text("agent").notNull(),
  userMessage: text("user_message").notNull(),
  toolCalled: text("tool_called"),
  result: text("result"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});