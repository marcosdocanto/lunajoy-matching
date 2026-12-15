import { readExplanation } from "../../../server/audit";
import { reply, unavailable } from "../../../server/match";

export function GET(request: Request) {
  const auth = request.headers.get("authorization") ?? "";
  const token = /^Bearer ([\w-]{43})$/i.exec(auth)?.[1];
  try {
    const explanation = token && readExplanation(token);
    if (explanation) return reply(explanation);
    return reply(
      { request_id: crypto.randomUUID(), code: "not_found", fields: [] },
      404,
    );
  } catch {
    return unavailable(crypto.randomUUID());
  }
}
