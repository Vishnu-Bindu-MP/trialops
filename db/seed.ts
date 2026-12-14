import { config } from "dotenv";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import {
  trials, sites, subjects, visits, adverseEvents,
  users, tickets, auditLog, agentLogs,
} from "./schema";

config({ path: ".env.local" });

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const db = drizzle(pool);

async function main() {
  // 1. Clear old data (children first, parents last)
  console.log("🧹 Clearing old data...");
  await db.delete(agentLogs);
  await db.delete(auditLog);
  await db.delete(tickets);
  await db.delete(users);
  await db.delete(adverseEvents);
  await db.delete(visits);
  await db.delete(subjects);
  await db.delete(sites);
  await db.delete(trials);

  // 2. Trials
  console.log("🧪 Adding trials...");
  const [diabetes, asthma] = await db.insert(trials).values([
    { name: "Diabetes Study 2026", drugName: "GlucoNew", targetPatients: 120 },
    { name: "Asthma Study 2026", drugName: "BreathEasy", targetPatients: 60 },
  ]).returning();

  // 3. Sites (fictional hospitals)
  console.log("🏥 Adding sites...");
  const insertedSites = await db.insert(sites).values([
    { trialId: diabetes.id, hospitalName: "Sunrise Hospital", city: "Chennai", enrollmentTarget: 40 },
    { trialId: diabetes.id, hospitalName: "Lotus Medical Centre", city: "Delhi", enrollmentTarget: 40 },
    { trialId: diabetes.id, hospitalName: "Green Valley Hospital", city: "Bengaluru", enrollmentTarget: 40 },
    { trialId: asthma.id, hospitalName: "Deccan Care Hospital", city: "Hyderabad", enrollmentTarget: 30 },
    { trialId: asthma.id, hospitalName: "Harbour Hospital", city: "Kochi", enrollmentTarget: 30 },
  ]).returning();

  // 4. Subjects: made with loops
  console.log("🧑 Adding subjects...");
  const patientsPerSite = [30, 12, 25, 20, 8];
  const genders = ["M", "F"];
  const statuses = ["enrolled", "enrolled", "enrolled", "screening", "withdrawn"];
  const subjectRows = [];
  let counter = 1;

  for (let i = 0; i < insertedSites.length; i++) {
    for (let j = 0; j < patientsPerSite[i]; j++) {
      subjectRows.push({
        siteId: insertedSites[i].id,
        subjectCode: "S-" + String(counter).padStart(3, "0"),
        age: 25 + ((counter * 7) % 45),
        gender: genders[counter % 2],
        status: statuses[counter % statuses.length],
      });
      counter++;
    }
  }
  const insertedSubjects = await db.insert(subjects).values(subjectRows).returning();

  // 5. Visits: 2 per patient
  console.log("📅 Adding visits...");
  const visitRows = [];
  for (const s of insertedSubjects) {
    visitRows.push({ subjectId: s.id, visitDate: new Date("2026-11-01"), visitType: "Screening", status: "done" });
    visitRows.push({
      subjectId: s.id,
      visitDate: new Date("2026-12-15"),
      visitType: "Week 4",
      status: s.id % 6 === 0 ? "missed" : "scheduled",
    });
  }
  await db.insert(visits).values(visitRows);

  // 6. Adverse events (side effects)
  console.log("⚠️ Adding adverse events...");
  await db.insert(adverseEvents).values([
    { subjectId: insertedSubjects[0].id, description: "Mild headache", severity: "mild" },
    { subjectId: insertedSubjects[4].id, description: "Nausea after dose", severity: "moderate" },
    { subjectId: insertedSubjects[10].id, description: "Skin rash", severity: "mild" },
    { subjectId: insertedSubjects[33].id, description: "Low blood sugar", severity: "serious" },
    { subjectId: insertedSubjects[60].id, description: "Shortness of breath", severity: "serious" },
  ]);

  // 7. Users: one coordinator per hospital.
  //    Passwords are NOT set here (they never go in code):
  //    - Asha, Ravi, Meera, Vikram: run `npm run db:passwords`
  //    - Lara, Binza, Faris: Asha uses Users → Reset password to give them temporary passwords
  //    Sites order above: 0 Sunrise, 1 Lotus, 2 Green Valley, 3 Deccan Care, 4 Harbour
  console.log("👤 Adding users...");
  const [admin, ravi, meera, viewer] = await db.insert(users).values([
    { name: "Asha (Admin)", email: "asha123@trialops.demo", role: "admin" },
    { name: "Ravi (Coordinator)", email: "ravi123@trialops.demo", role: "coordinator", siteId: insertedSites[0].id },
    { name: "Meera (Coordinator)", email: "meera123@trialops.demo", role: "coordinator", siteId: insertedSites[4].id },
    { name: "Vikram (Viewer)", email: "vikram123@trialops.demo", role: "viewer" },
    { name: "Lara (Coordinator)", email: "lara123@trialops.demo", role: "coordinator", siteId: insertedSites[1].id },
    { name: "Binza (Coordinator)", email: "binza123@trialops.demo", role: "coordinator", siteId: insertedSites[2].id },
    { name: "Faris (Coordinator)", email: "faris123@trialops.demo", role: "coordinator", siteId: insertedSites[3].id },
  ]).returning();

  // 8. Tickets
  console.log("🎫 Adding tickets...");
  const hours = (h: number) => new Date(Date.now() + h * 60 * 60 * 1000);
  await db.insert(tickets).values([
    { raisedBy: meera.id, title: "Can't see my patients", description: "My subject list is empty since this morning.", priority: "P2", slaDue: hours(8) },
    { raisedBy: ravi.id, assignedTo: admin.id, title: "Wrong age for S-002", description: "Age shows 52 but should be 25.", priority: "P3", status: "in_progress", slaDue: hours(24) },
    { raisedBy: viewer.id, title: "Dashboard loads slowly", description: "Takes 10 seconds to open.", priority: "P4", status: "resolved" },
  ]);

  console.log(`✅ Done! ${insertedSubjects.length} patients added.`);
  console.log("🔑 Next: run `npm run db:passwords`, then give Lara, Binza and Faris passwords via Users → Reset password.");
  await pool.end();
}

main().catch((err) => {
  console.error("❌ Seed failed:", err);
  process.exit(1);
});