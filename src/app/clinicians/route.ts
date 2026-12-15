import { visible, loadDirectory } from "../../matching/directory";
import { policy } from "../../matching/policy";
import { reply, unavailable } from "../../server/match";
export async function GET() {
  try {
    return reply(
      visible(await loadDirectory(), policy).map((c) => {
        const {
          clinician_id,
          full_name,
          gender,
          languages,
          specialties,
          services,
          licensed_states,
          plans,
        } = c;
        return {
          clinician_id,
          full_name,
          gender,
          languages,
          specialties,
          services,
          licensed_states,
          plans,
        };
      }),
    );
  } catch {
    return unavailable(crypto.randomUUID());
  }
}
