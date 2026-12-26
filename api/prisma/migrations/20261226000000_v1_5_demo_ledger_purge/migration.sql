-- V1.5 (ADR 0010, R39): o ledger segue append-only para todo dado real. DELETE so e aceito para
-- lancamentos do sandbox demo (organizador da temporada, ator e usuario DEMO); UPDATE nunca.
-- O papel e comparado como texto para nao depender do valor do enum na mesma transacao.
CREATE OR REPLACE FUNCTION "xp_ledger_entries_immutable"() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'DELETE'
    AND EXISTS (
      SELECT 1 FROM "seasons" s
      JOIN "users" o ON o."id" = s."organizer_id"
      WHERE s."id" = OLD."season_id" AND o."role"::text = 'DEMO'
    )
    AND EXISTS (
      SELECT 1 FROM "users" a WHERE a."id" = OLD."actor_id" AND a."role"::text = 'DEMO'
    )
    AND (
      OLD."user_id" IS NULL
      OR EXISTS (
        SELECT 1 FROM "users" u WHERE u."id" = OLD."user_id" AND u."role"::text = 'DEMO'
      )
    )
  THEN
    RETURN OLD;
  END IF;
  RAISE EXCEPTION 'xp_ledger_entries is append-only (R16)';
END;
$$ LANGUAGE plpgsql;
