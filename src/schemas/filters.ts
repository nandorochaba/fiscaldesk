import { z } from "zod";
import { competenciaRegex } from "@/schemas/obligation";

const uuidSchema = z.string().uuid();

export function parseOptionalUuid(raw: string | undefined): string {
  if (!raw) return "";
  const parsed = uuidSchema.safeParse(raw.trim());
  return parsed.success ? parsed.data : "";
}

export function parseOptionalEnum<T extends string>(
  raw: string | undefined,
  allowed: readonly T[]
): T | "" {
  if (!raw) return "";
  return (allowed as readonly string[]).includes(raw) ? (raw as T) : "";
}

export function parseOptionalCompetencia(raw: string | undefined): string {
  if (!raw) return "";
  const trimmed = raw.trim();
  return competenciaRegex.test(trimmed) ? trimmed : "";
}

export function parsePageNumber(raw: string | undefined): number {
  const num = Number(raw ?? "1");
  if (!Number.isFinite(num) || num < 1) return 1;
  return Math.min(1000, Math.floor(num));
}

export function parseSearchQuery(raw: string | undefined): string {
  if (!raw) return "";
  return raw.trim().slice(0, 100);
}
