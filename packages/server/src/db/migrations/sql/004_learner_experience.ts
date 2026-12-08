import type { Knex } from "knex";

export async function up(db: Knex): Promise<void> {
  await db.schema.alterTable("enrollments", (t) => {
    t.string("last_lesson_id", 36).nullable();
  });
  await db.schema.alterTable("lesson_progress", (t) => {
    t.decimal("position_seconds", 12, 2).notNullable().defaultTo(0);
    t.decimal("duration_seconds", 12, 2).notNullable().defaultTo(0);
    t.decimal("watched_seconds", 12, 2).notNullable().defaultTo(0);
    t.boolean("review_acknowledged").notNullable().defaultTo(false);
  });
  await db.schema.alterTable("lessons", (t) => {
    t.text("captions_url").nullable();
    t.string("captions_language", 35).notNullable().defaultTo("en");
    t.specificType("transcript_text", "longtext").nullable();
  });
}

export async function down(db: Knex): Promise<void> {
  await db.schema.alterTable("lessons", (t) => {
    t.dropColumns("captions_url", "captions_language", "transcript_text");
  });
  await db.schema.alterTable("lesson_progress", (t) => {
    t.dropColumns(
      "position_seconds",
      "duration_seconds",
      "watched_seconds",
      "review_acknowledged",
    );
  });
  await db.schema.alterTable("enrollments", (t) => {
    t.dropColumn("last_lesson_id");
  });
}
