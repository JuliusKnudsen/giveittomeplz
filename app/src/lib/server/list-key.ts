import "server-only";
import { randomBytes } from "node:crypto";
import type { z } from "zod";
import { hashSecret } from "@/lib/ids";
import { ApiProblem } from "@/lib/list-api";
import { getRepository } from "@/lib/repository";
import type { ListKey } from "@/lib/shopping";
import { featureOn } from "./admin";
import { clientKey, hit } from "./rate-limit";

/** /api/v1 is for programs: one key opens one shopping list, and messages are always in English. */
const SECRET_PATTERN = /^plz_[A-Za-z0-9_-]{43}$/;
export const newKeySecret = () => `plz_${randomBytes(32).toString("base64url")}`;

const MINUTE = 60_000;
const PER_KEY = 120;
/** Also stops guessing. Higher than for one key, as a home can have several. */
const PER_ADDRESS = 600;
/** "Last used" does not have to be exact, and every update costs a write. */
const USED_EVERY_MS = 5 * MINUTE;
const MAX_BODY_BYTES = 64 * 1024;

export function apiJson(data: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return Response.json(data, { status, headers: { "cache-control": "no-store", ...headers } });
}

const problemResponse = ({ status, code, message, field }: ApiProblem, headers?: Record<string, string>) => apiJson({ error: { code, message, field } }, status, headers);

function tooMany(name: string, limit: number): Response | null {
  const { ok, retryAfterSeconds } = hit(name, limit, MINUTE);
  return ok ? null : problemResponse(new ApiProblem(429, "rate_limited", "too many requests; try again later"), { "retry-after": String(retryAfterSeconds) });
}

export const listNotFound = () => new ApiProblem(404, "list_not_found", "there is no such list for this token");

/** Checks the key, that it belongs to the list, and the limits; then answers, also when something goes wrong on the way. */
export async function withListKey(request: Request, listId: string, answer: (key: ListKey) => Promise<Response>): Promise<Response> {
  try {
    const blocked = tooMany(`v1-address:${clientKey(request)}`, PER_ADDRESS);
    if (blocked) return blocked;
    const secret = /^Bearer +(\S+) *$/i.exec(request.headers.get("authorization") ?? "")?.[1] ?? "";
    const hash = hashSecret(secret);
    const repo = getRepository();
    const key = SECRET_PATTERN.test(secret) ? await repo.findListKey(hash) : null;
    if (!key) return problemResponse(new ApiProblem(401, "unauthorized", "missing or wrong token"), { "www-authenticate": "Bearer" });
    const slowDown = tooMany(`v1-key:${hash}`, PER_KEY);
    if (slowDown) return slowDown;
    if (key.listId !== listId || !(await featureOn("shopping"))) throw listNotFound();
    if (!key.lastUsedAt || Date.now() - Date.parse(key.lastUsedAt) > USED_EVERY_MS) {
      await repo.setListKeyUsed(hash, new Date().toISOString()).catch(() => undefined);
    }
    return await answer(key);
  } catch (error) {
    if (error instanceof ApiProblem) return problemResponse(error);
    console.error("The list API failed", error);
    return problemResponse(new ApiProblem(500, "server_error", "something went wrong; try again"));
  }
}

const fieldPath = (path: PropertyKey[]) => path.reduce<string>((text, part) => (typeof part === "number" ? `${text}[${part}]` : `${text}${text && "."}${String(part)}`), "");

/** The body when it is valid. Otherwise throws the first problem, naming the field. */
export async function readBody<T extends z.ZodType>(request: Request, schema: T): Promise<z.output<T>> {
  const bytes = await request.arrayBuffer();
  if (bytes.byteLength > MAX_BODY_BYTES) throw new ApiProblem(413, "too_large", `the request can be at most ${MAX_BODY_BYTES / 1024} KB`);
  let raw: unknown;
  try {
    raw = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch {
    throw new ApiProblem(400, "invalid_json", "the body must be JSON in UTF-8");
  }
  const parsed = schema.safeParse(raw);
  if (parsed.success) return parsed.data;
  const [issue] = parsed.error.issues;
  if (issue.code === "unrecognized_keys") {
    const field = fieldPath([...issue.path, issue.keys[0]]);
    throw new ApiProblem(400, "unknown_field", `${issue.keys[0]} is not a known field`, field);
  }
  const last = issue.path.findLast((part) => typeof part === "string");
  throw new ApiProblem(400, last ? `invalid_${String(last)}` : "invalid_body", issue.message, fieldPath(issue.path) || null);
}
