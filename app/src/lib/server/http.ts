import { z } from "zod";
import { translatorFor } from "@/lib/i18n/server";

export function json(data: unknown, status = 200): Response {
  return Response.json(data, { status });
}

/** `message` is human-readable and should already be in the caller's language; `code` is stable. */
export function problem(status: number, code: string, message: string): Response {
  return Response.json({ error: { code, message } }, { status });
}

export const unauthorized = (request: Request) => problem(401, "unauthorized", translatorFor(request).t("api.unauthorized"));
export const notFound = (request: Request) => problem(404, "not_found", translatorFor(request).t("api.notFound"));

const MAX_BODY_BYTES = 16 * 1024;

/** Reads and validates a JSON body. Returns a Response on failure so callers can return it directly. */
export async function parseBody<T extends z.ZodType>(
  request: Request,
  schema: T,
  { optional = false }: { optional?: boolean } = {},
): Promise<{ data: z.output<T> } | { response: Response }> {
  const { t } = translatorFor(request);
  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) {
    return { response: problem(413, "too_large", t("api.tooLarge")) };
  }

  let raw: unknown = {};
  if (text.trim() !== "") {
    try {
      raw = JSON.parse(text);
    } catch {
      return { response: problem(400, "invalid_json", t("api.invalidJson")) };
    }
  } else if (!optional) {
    return { response: problem(400, "invalid_json", t("api.bodyRequired")) };
  }

  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    return {
      response: Response.json(
        {
          error: {
            code: "invalid_input",
            message: t("api.invalidInput"),
            issues: parsed.error.issues.map((issue) => ({
              path: issue.path.join("."),
              message: issue.message,
            })),
          },
        },
        { status: 400 },
      ),
    };
  }
  return { data: parsed.data };
}
