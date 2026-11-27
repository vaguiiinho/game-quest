-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('ORGANIZER', 'PARTICIPANT');

-- CreateEnum
CREATE TYPE "SeasonRole" AS ENUM ('ORGANIZER', 'PARTICIPANT');

-- CreateEnum
CREATE TYPE "SeasonStatus" AS ENUM ('DRAFT', 'ACTIVE', 'CLOSED');

-- CreateEnum
CREATE TYPE "QuestScope" AS ENUM ('INDIVIDUAL_GLOBAL', 'CLAN_COLLECTIVE');

-- CreateEnum
CREATE TYPE "QuestStatus" AS ENUM ('DRAFT', 'PUBLISHED');

-- CreateEnum
CREATE TYPE "SubmissionStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'VOIDED_BY_CARD');

-- CreateEnum
CREATE TYPE "CardType" AS ENUM ('YELLOW', 'RED');

-- CreateEnum
CREATE TYPE "CardStatus" AS ENUM ('ACTIVE', 'CONSUMED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "XpEntryType" AS ENUM ('SUBMISSION_APPROVED', 'SUBMISSION_EXCELLENCE_BONUS', 'CLAN_FULL_ENGAGEMENT_BONUS', 'CARD_VOID', 'RECOGNITION_TOKEN', 'MANUAL_ADJUSTMENT');

-- CreateEnum
CREATE TYPE "XpBucket" AS ENUM ('SEASON', 'WEEKLY', 'CLAN', 'HISTORICAL');

-- CreateEnum
CREATE TYPE "LedgerReferenceType" AS ENUM ('SUBMISSION', 'QUEST', 'WEEKLY_LEADER_LOG', 'MANUAL_ADJUSTMENT');

-- CreateEnum
CREATE TYPE "PlayerRank" AS ENUM ('NOVICE', 'EXPLORER', 'STRATEGIST', 'CHAMPION', 'LEGEND');

-- CreateEnum
CREATE TYPE "LeaderSource" AS ENUM ('AUTO', 'MANUAL');

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "email" VARCHAR(254) NOT NULL,
    "password_hash" TEXT NOT NULL,
    "role" "UserRole" NOT NULL,
    "historical_xp" INTEGER NOT NULL DEFAULT 0,
    "rank" "PlayerRank" NOT NULL DEFAULT 'NOVICE',
    "avatar_config" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "seasons" (
    "id" UUID NOT NULL,
    "organizer_id" UUID NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "starts_at" TIMESTAMPTZ(3) NOT NULL,
    "ends_at" TIMESTAMPTZ(3) NOT NULL,
    "status" "SeasonStatus" NOT NULL DEFAULT 'DRAFT',
    "late_penalty_percent" INTEGER NOT NULL DEFAULT 20,
    "max_bonus_percent" INTEGER NOT NULL DEFAULT 50,
    "max_bonus_xp" INTEGER,
    "clan_full_bonus_xp" INTEGER NOT NULL DEFAULT 100,
    "recognition_token_xp" INTEGER NOT NULL DEFAULT 25,
    "timezone" VARCHAR(64) NOT NULL DEFAULT 'America/Sao_Paulo',
    "activated_at" TIMESTAMPTZ(3),
    "closed_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "seasons_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "clans" (
    "id" UUID NOT NULL,
    "season_id" UUID NOT NULL,
    "name" VARCHAR(40) NOT NULL,
    "color_hex" CHAR(7) NOT NULL,
    "crest_key" TEXT,
    "total_xp" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "clans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "season_members" (
    "id" UUID NOT NULL,
    "season_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "clan_id" UUID NOT NULL,
    "season_xp" INTEGER NOT NULL DEFAULT 0,
    "weekly_xp" INTEGER NOT NULL DEFAULT 0,
    "is_weekly_leader" BOOLEAN NOT NULL DEFAULT false,
    "yellow_card_pending" BOOLEAN NOT NULL DEFAULT false,
    "red_card_until" TIMESTAMPTZ(3),
    "joined_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "season_members_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "season_results" (
    "season_id" UUID NOT NULL,
    "podium" JSONB NOT NULL,
    "highlights" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "season_results_pkey" PRIMARY KEY ("season_id")
);

-- CreateTable
CREATE TABLE "quests" (
    "id" UUID NOT NULL,
    "season_id" UUID NOT NULL,
    "scope" "QuestScope" NOT NULL,
    "title" VARCHAR(120) NOT NULL,
    "description" VARCHAR(5000) NOT NULL,
    "base_xp" INTEGER NOT NULL,
    "deadline" TIMESTAMPTZ(3) NOT NULL,
    "allow_late" BOOLEAN NOT NULL DEFAULT false,
    "requires_evidence" BOOLEAN NOT NULL DEFAULT false,
    "max_bonus_percent" INTEGER,
    "max_bonus_xp" INTEGER,
    "status" "QuestStatus" NOT NULL DEFAULT 'DRAFT',
    "published_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "quests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "submissions" (
    "id" UUID NOT NULL,
    "quest_id" UUID NOT NULL,
    "season_id" UUID NOT NULL,
    "scope" "QuestScope" NOT NULL,
    "member_id" UUID,
    "clan_id" UUID NOT NULL,
    "submitted_by_user_id" UUID NOT NULL,
    "text" VARCHAR(5000),
    "evidence_keys" TEXT[],
    "is_late" BOOLEAN NOT NULL DEFAULT false,
    "status" "SubmissionStatus" NOT NULL DEFAULT 'PENDING',
    "base_xp_awarded" INTEGER NOT NULL DEFAULT 0,
    "bonus_xp_awarded" INTEGER NOT NULL DEFAULT 0,
    "bonus_justification" VARCHAR(1000),
    "feedback" VARCHAR(2000),
    "evaluated_by_id" UUID,
    "evaluated_at" TIMESTAMPTZ(3),
    "submitted_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "active_key" TEXT,

    CONSTRAINT "submissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cards" (
    "id" UUID NOT NULL,
    "season_id" UUID NOT NULL,
    "member_id" UUID NOT NULL,
    "type" "CardType" NOT NULL,
    "reason" VARCHAR(500) NOT NULL,
    "suspended_until" TIMESTAMPTZ(3),
    "status" "CardStatus" NOT NULL DEFAULT 'ACTIVE',
    "issued_by_id" UUID NOT NULL,
    "issued_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "consumed_at" TIMESTAMPTZ(3),
    "consumed_by_submission_id" UUID,
    "expired_at" TIMESTAMPTZ(3),

    CONSTRAINT "cards_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "xp_ledger_entries" (
    "id" UUID NOT NULL,
    "season_id" UUID NOT NULL,
    "type" "XpEntryType" NOT NULL,
    "amount" INTEGER NOT NULL,
    "buckets" "XpBucket"[],
    "applied_season" INTEGER NOT NULL DEFAULT 0,
    "applied_weekly" INTEGER NOT NULL DEFAULT 0,
    "applied_clan" INTEGER NOT NULL DEFAULT 0,
    "applied_historical" INTEGER NOT NULL DEFAULT 0,
    "user_id" UUID,
    "member_id" UUID,
    "clan_id" UUID,
    "actor_id" UUID NOT NULL,
    "reason" VARCHAR(1000) NOT NULL,
    "reference_type" "LedgerReferenceType" NOT NULL,
    "reference_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "xp_ledger_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "weekly_leader_logs" (
    "id" UUID NOT NULL,
    "season_id" UUID NOT NULL,
    "clan_id" UUID NOT NULL,
    "member_id" UUID,
    "user_id" UUID,
    "week_start" TIMESTAMPTZ(3) NOT NULL,
    "weekly_xp_at_election" INTEGER NOT NULL DEFAULT 0,
    "source" "LeaderSource" NOT NULL,
    "rollover_key" TEXT,
    "assigned_by_id" UUID,
    "token_used_at" TIMESTAMPTZ(3),
    "token_ledger_entry_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "weekly_leader_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "clan_quest_bonuses" (
    "id" UUID NOT NULL,
    "quest_id" UUID NOT NULL,
    "clan_id" UUID NOT NULL,
    "ledger_entry_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "clan_quest_bonuses_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "seasons_organizer_id_idx" ON "seasons"("organizer_id");

-- CreateIndex
CREATE INDEX "seasons_status_idx" ON "seasons"("status");

-- CreateIndex
CREATE UNIQUE INDEX "clans_season_id_name_key" ON "clans"("season_id", "name");

-- CreateIndex
CREATE UNIQUE INDEX "clans_id_season_id_key" ON "clans"("id", "season_id");

-- CreateIndex
CREATE INDEX "season_members_clan_id_idx" ON "season_members"("clan_id");

-- CreateIndex
CREATE UNIQUE INDEX "season_members_season_id_user_id_key" ON "season_members"("season_id", "user_id");

-- CreateIndex
CREATE INDEX "quests_season_id_status_deadline_idx" ON "quests"("season_id", "status", "deadline");

-- CreateIndex
CREATE UNIQUE INDEX "submissions_active_key_key" ON "submissions"("active_key");

-- CreateIndex
CREATE INDEX "submissions_season_id_status_submitted_at_idx" ON "submissions"("season_id", "status", "submitted_at");

-- CreateIndex
CREATE INDEX "submissions_quest_id_member_id_idx" ON "submissions"("quest_id", "member_id");

-- CreateIndex
CREATE INDEX "submissions_quest_id_clan_id_idx" ON "submissions"("quest_id", "clan_id");

-- CreateIndex
CREATE UNIQUE INDEX "cards_consumed_by_submission_id_key" ON "cards"("consumed_by_submission_id");

-- CreateIndex
CREATE INDEX "cards_member_id_type_status_idx" ON "cards"("member_id", "type", "status");

-- CreateIndex
CREATE INDEX "cards_season_id_issued_at_idx" ON "cards"("season_id", "issued_at");

-- CreateIndex
CREATE INDEX "xp_ledger_entries_season_id_created_at_idx" ON "xp_ledger_entries"("season_id", "created_at");

-- CreateIndex
CREATE INDEX "xp_ledger_entries_member_id_created_at_idx" ON "xp_ledger_entries"("member_id", "created_at");

-- CreateIndex
CREATE INDEX "xp_ledger_entries_clan_id_created_at_idx" ON "xp_ledger_entries"("clan_id", "created_at");

-- CreateIndex
CREATE INDEX "xp_ledger_entries_user_id_idx" ON "xp_ledger_entries"("user_id");

-- CreateIndex
CREATE INDEX "xp_ledger_entries_reference_type_reference_id_idx" ON "xp_ledger_entries"("reference_type", "reference_id");

-- CreateIndex
CREATE UNIQUE INDEX "weekly_leader_logs_rollover_key_key" ON "weekly_leader_logs"("rollover_key");

-- CreateIndex
CREATE UNIQUE INDEX "weekly_leader_logs_token_ledger_entry_id_key" ON "weekly_leader_logs"("token_ledger_entry_id");

-- CreateIndex
CREATE INDEX "weekly_leader_logs_clan_id_created_at_idx" ON "weekly_leader_logs"("clan_id", "created_at");

-- CreateIndex
CREATE INDEX "weekly_leader_logs_season_id_week_start_idx" ON "weekly_leader_logs"("season_id", "week_start");

-- CreateIndex
CREATE UNIQUE INDEX "clan_quest_bonuses_ledger_entry_id_key" ON "clan_quest_bonuses"("ledger_entry_id");

-- CreateIndex
CREATE UNIQUE INDEX "clan_quest_bonuses_quest_id_clan_id_key" ON "clan_quest_bonuses"("quest_id", "clan_id");

-- AddForeignKey
ALTER TABLE "seasons" ADD CONSTRAINT "seasons_organizer_id_fkey" FOREIGN KEY ("organizer_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clans" ADD CONSTRAINT "clans_season_id_fkey" FOREIGN KEY ("season_id") REFERENCES "seasons"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "season_members" ADD CONSTRAINT "season_members_season_id_fkey" FOREIGN KEY ("season_id") REFERENCES "seasons"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "season_members" ADD CONSTRAINT "season_members_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "season_members" ADD CONSTRAINT "season_members_clan_id_season_id_fkey" FOREIGN KEY ("clan_id", "season_id") REFERENCES "clans"("id", "season_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "season_results" ADD CONSTRAINT "season_results_season_id_fkey" FOREIGN KEY ("season_id") REFERENCES "seasons"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quests" ADD CONSTRAINT "quests_season_id_fkey" FOREIGN KEY ("season_id") REFERENCES "seasons"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "submissions" ADD CONSTRAINT "submissions_quest_id_fkey" FOREIGN KEY ("quest_id") REFERENCES "quests"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "submissions" ADD CONSTRAINT "submissions_season_id_fkey" FOREIGN KEY ("season_id") REFERENCES "seasons"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "submissions" ADD CONSTRAINT "submissions_member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "season_members"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "submissions" ADD CONSTRAINT "submissions_clan_id_fkey" FOREIGN KEY ("clan_id") REFERENCES "clans"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "submissions" ADD CONSTRAINT "submissions_submitted_by_user_id_fkey" FOREIGN KEY ("submitted_by_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "submissions" ADD CONSTRAINT "submissions_evaluated_by_id_fkey" FOREIGN KEY ("evaluated_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cards" ADD CONSTRAINT "cards_season_id_fkey" FOREIGN KEY ("season_id") REFERENCES "seasons"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cards" ADD CONSTRAINT "cards_member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "season_members"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cards" ADD CONSTRAINT "cards_issued_by_id_fkey" FOREIGN KEY ("issued_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cards" ADD CONSTRAINT "cards_consumed_by_submission_id_fkey" FOREIGN KEY ("consumed_by_submission_id") REFERENCES "submissions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "xp_ledger_entries" ADD CONSTRAINT "xp_ledger_entries_season_id_fkey" FOREIGN KEY ("season_id") REFERENCES "seasons"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "xp_ledger_entries" ADD CONSTRAINT "xp_ledger_entries_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "xp_ledger_entries" ADD CONSTRAINT "xp_ledger_entries_member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "season_members"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "xp_ledger_entries" ADD CONSTRAINT "xp_ledger_entries_clan_id_fkey" FOREIGN KEY ("clan_id") REFERENCES "clans"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "xp_ledger_entries" ADD CONSTRAINT "xp_ledger_entries_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "weekly_leader_logs" ADD CONSTRAINT "weekly_leader_logs_season_id_fkey" FOREIGN KEY ("season_id") REFERENCES "seasons"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "weekly_leader_logs" ADD CONSTRAINT "weekly_leader_logs_clan_id_fkey" FOREIGN KEY ("clan_id") REFERENCES "clans"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "weekly_leader_logs" ADD CONSTRAINT "weekly_leader_logs_member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "season_members"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "weekly_leader_logs" ADD CONSTRAINT "weekly_leader_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "weekly_leader_logs" ADD CONSTRAINT "weekly_leader_logs_assigned_by_id_fkey" FOREIGN KEY ("assigned_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "weekly_leader_logs" ADD CONSTRAINT "weekly_leader_logs_token_ledger_entry_id_fkey" FOREIGN KEY ("token_ledger_entry_id") REFERENCES "xp_ledger_entries"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clan_quest_bonuses" ADD CONSTRAINT "clan_quest_bonuses_quest_id_fkey" FOREIGN KEY ("quest_id") REFERENCES "quests"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clan_quest_bonuses" ADD CONSTRAINT "clan_quest_bonuses_clan_id_fkey" FOREIGN KEY ("clan_id") REFERENCES "clans"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clan_quest_bonuses" ADD CONSTRAINT "clan_quest_bonuses_ledger_entry_id_fkey" FOREIGN KEY ("ledger_entry_id") REFERENCES "xp_ledger_entries"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ---------------------------------------------------------------------------
-- Manual (nao expressavel no schema Prisma) - ADR 0004
-- ---------------------------------------------------------------------------

-- R7: piso zero dos contadores; historicalXp nunca negativo.
ALTER TABLE "users" ADD CONSTRAINT "users_historical_xp_non_negative" CHECK ("historical_xp" >= 0);
ALTER TABLE "clans" ADD CONSTRAINT "clans_total_xp_non_negative" CHECK ("total_xp" >= 0);
ALTER TABLE "season_members" ADD CONSTRAINT "season_members_season_xp_non_negative" CHECK ("season_xp" >= 0);
ALTER TABLE "season_members" ADD CONSTRAINT "season_members_weekly_xp_non_negative" CHECK ("weekly_xp" >= 0);

-- Regras de temporada/missao.
ALTER TABLE "seasons" ADD CONSTRAINT "seasons_period_valid" CHECK ("starts_at" < "ends_at");
ALTER TABLE "seasons" ADD CONSTRAINT "seasons_percentages_valid" CHECK ("late_penalty_percent" BETWEEN 0 AND 100 AND "max_bonus_percent" BETWEEN 0 AND 100);
ALTER TABLE "quests" ADD CONSTRAINT "quests_base_xp_positive" CHECK ("base_xp" > 0);
ALTER TABLE "submissions" ADD CONSTRAINT "submissions_xp_non_negative" CHECK ("base_xp_awarded" >= 0 AND "bonus_xp_awarded" >= 0);

-- Cartoes: RED exige suspended_until; YELLOW nao tem.
ALTER TABLE "cards" ADD CONSTRAINT "cards_suspension_by_type" CHECK (("type" = 'RED' AND "suspended_until" IS NOT NULL) OR ("type" = 'YELLOW' AND "suspended_until" IS NULL));

-- Ledger: pelo menos 1 bucket.
ALTER TABLE "xp_ledger_entries" ADD CONSTRAINT "xp_ledger_entries_buckets_not_empty" CHECK (cardinality("buckets") > 0);

-- R16: ledger append-only (bloqueia UPDATE/DELETE por linha; TRUNCATE em testes continua permitido).
CREATE FUNCTION "xp_ledger_entries_immutable"() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'xp_ledger_entries is append-only (R16)';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "xp_ledger_entries_no_update_delete"
  BEFORE UPDATE OR DELETE ON "xp_ledger_entries"
  FOR EACH ROW EXECUTE FUNCTION "xp_ledger_entries_immutable"();
