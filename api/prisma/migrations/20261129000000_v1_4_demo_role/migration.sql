-- V1.4 (ADR 0009): papel DEMO. Aditiva e forward-only; nenhuma linha usa o valor antes do primeiro reset.
ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'DEMO' AFTER 'PARTICIPANT';
