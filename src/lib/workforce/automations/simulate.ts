import type { AppointmentLite } from "./types";

export type SimulateAutomationArgs =
  | string
  | {
      userId: string;
      appointment?: AppointmentLite | null;
    };

export async function simulateAutomationForUser(
  args: SimulateAutomationArgs,
  apptMaybe?: AppointmentLite
) {
  const userId = typeof args === "string" ? args : args.userId;
  const appointment =
    typeof args === "string"
      ? (apptMaybe ?? null)
      : (args.appointment ?? null);

  // shim: return deterministic preview
  return {
    ok: true,
    userId,
    appointment,
    preview: {
      sms: "SIMULATED SMS",
      email: "SIMULATED EMAIL",
      callout: "SIMULATED CALLOUT",
    },
  };
}
