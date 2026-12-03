import { z } from "zod";

export function json(data: unknown, status = 200): Response {
  return Response.json(data, { status });
}

export function problem(status: number, code: string, message: string): Response {
  return Response.json({ error: { code, message } }, { status });
}

export const unauthorized = () => problem(401, "unauthorized", "Sign in required");
export const notFound = () => problem(404, "not_found", "Not found");

const MAX_BODY_BYTES = 16 * 1024;

/** Reads and validates a JSON body. Returns a Response on failure so callers can return it directly. */
export async function parseBody<T extends z.ZodType>(
  request: Request,
  schema: T,
  { optional = false }: { optional?: boolean } = {},
): Promise<{ data: z.output<T> } | { response: Response }> {
  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) {
    return { response: problem(413, "too_large", "Request body too large") };
  }

  let raw: unknown = {};
  if (text.trim() !== "") {
    try {
      raw = JSON.parse(text);
    } catch {
      return { response: problem(400, "invalid_json", "Body must be valid JSON") };
    }
  } else if (!optional) {
    return { response: problem(400, "invalid_json", "Body is required") };
  }

  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    return {
      response: Response.json(
        {
          error: {
            code: "invalid_input",
            message: "Invalid input",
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
