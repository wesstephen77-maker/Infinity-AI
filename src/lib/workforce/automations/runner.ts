import type { AppointmentLite } from "./types";

export type RunAutomationsArgs =
  | string
  | {
      userId: string;
      appointments?: AppointmentLite[];
      live?: boolean;
    };

export async function runAutomationsForUser(args: RunAutomationsArgs) {
  const userId = typeof args === "string" ? args : args.userId;
  const appointments = typeof args === "string" ? [] : (args.appointments ?? []);
  const live = typeof args === "string" ? false : Boolean(args.live);

  // shim: return ok (keep behavior simple/deterministic)
  return { ok: true, userId, appointments, live };
}
