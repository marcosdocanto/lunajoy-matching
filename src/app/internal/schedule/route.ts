import { batch, token } from "../../../server/simulator";
import { services } from "../../../intake/catalog";
import { z } from "zod";
export async function POST(request: Request) {
  try {
    const auth = request.headers.get("authorization");
    if (!auth || auth !== "Bearer " + (token() || crypto.randomUUID()))
      return new Response(null, { status: 401 });
    const { ids, service, evaluated_at } = z
      .object({
        ids: z.array(z.string()).min(1),
        service: z.enum(services),
        evaluated_at: z.iso.datetime(),
      })
      .parse(await request.json());
    return Response.json(batch(ids, service, new Date(evaluated_at)), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return new Response(null, { status: 503 });
  }
}
