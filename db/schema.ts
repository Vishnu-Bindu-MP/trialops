import { pgTable, serial, text, integer, timestamp } from "drizzle-orm/pg-core";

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