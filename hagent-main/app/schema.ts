import { InferSelectModel, sql } from "drizzle-orm";
import {
    integer,
    pgPolicy,
    pgTable,
    text,
    timestamp,
    json,
    check
} from "drizzle-orm/pg-core";

export const users = pgTable(
    "users",
    {
        id: integer("id")
            .primaryKey()
            .generatedByDefaultAsIdentity(),
        userId: text("user_id")
            .notNull()
            .unique()
            .default(sql`(auth.user_id())`),
        name: text("name").notNull(),
        email: text("email"),
        role: text({ enum: ["doctor", "receptionist", "patient"] }),
        age: integer("age"),
        gender: text({ enum: ["male", "female"] }),
        phone: text("phone"),
        chronicDiseases: text("chronic_diseases"),
        created_at: timestamp("created_at", { withTimezone: true })
            .defaultNow()
            .notNull(),
        updated_at: timestamp("updated_at", { withTimezone: true })
            .defaultNow()
            .$onUpdate(() => new Date()),
    },
    (t) => [check("age_check1", sql`${t.age} > 10`), check("age_check2", sql`${t.age} < 100`)],
);

export const appointments = pgTable(
    "appointments",
    {
        id: integer("id")
            .primaryKey()
            .generatedByDefaultAsIdentity(),
        patientId: text("patient_id")
            .notNull()
            .references(() => users.userId),
        doctorId: text("doctor_id")
            .notNull()
            .references(() => users.userId),
        receptionistId: text("receptionist_id")
            .notNull()
            .references(() => users.userId),
        created_at: timestamp("created_at", { withTimezone: true })
            .defaultNow()
            .notNull(),
        updated_at: timestamp("updated_at", { withTimezone: true })
            .defaultNow()
            .$onUpdate(() => new Date()),
        reason: text("reason").notNull(),
        status: text({ enum: ["pending", "completed", "postponed", "cancelled"] })
            .default("pending")
            .notNull(),
        aiResponse: json("ai_response"),
        initialAIQuestionResponse: json("initial_ai_question_response"),
    },
    (t) => [
        pgPolicy("create appointments", {
            for: "insert",
            to: "authenticated",
            withCheck: sql`(select auth.user_id() = receptionist_id)`,
        }),
        pgPolicy("view appointments", {
            for: "select",
            to: "authenticated",
            using: sql`(select auth.user_id() in (doctor_id, receptionist_id))`,
        }),
        pgPolicy("update appointments", {
            for: "update",
            to: "authenticated",
            using: sql`(select auth.user_id() in (doctor_id, receptionist_id))`,
        }),
        pgPolicy("delete appointments", {
            for: "delete",
            to: "authenticated",
            using: sql`(select auth.user_id() in (doctor_id, receptionist_id))`,
        }),
    ]
);

export type User = InferSelectModel<typeof users>;
export type Appointment = InferSelectModel<typeof appointments>;
