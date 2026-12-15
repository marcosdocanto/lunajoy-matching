import { seed, changeSlots } from "../src/server/simulator";
import { services } from "../src/intake/catalog";
import { z } from "zod";
const [id, service, ...starts] = process.argv.slice(2);
if (id) {
  const slots = starts.map((s) => ({
    starts_at: z.iso.datetime().parse(s),
    open: true,
  }));
  changeSlots(id, z.enum(services).parse(service), slots);
  console.log("Updated schedule for", id, service);
} else seed().then(() => console.log("Seeded synthetic schedules"));
