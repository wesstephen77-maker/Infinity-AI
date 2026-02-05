import type { NextApiRequest, NextApiResponse } from "next";
import { prisma } from "@/lib/prisma";

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse,
) {
  try {
    if (req.method === "POST") {
      const body = req.body || {};

      let name: string = body.name ?? "Unknown";
      let email: string | undefined = body.email;
      const phone: string | undefined = body.phone ?? undefined;
      const message: string | undefined = body.message ?? undefined;
      const source: string = body.source ?? "unknown";

      // Safety: prefer a real email, but generate a synthetic one if missing
      if (!email || typeof email !== "string" || email.trim() === "") {
        const synthetic = `no-email-${Date.now()}-${Math.random()
          .toString(36)
          .slice(2)}@invalid.local`;
        console.warn("[api/leads] Missing email; using synthetic placeholder.", {
          providedEmail: email,
          synthetic,
        });
        email = synthetic;
      }

      email = email.trim();

      if (!name || typeof name !== "string") {
        name = "Unknown";
      } else {
        name = name.trim();
      }

      // Upsert by email so multiple submissions from same person don't crash
      const lead = await prisma.lead.upsert({
        where: { email },
        update: {
          name,
          phone,
          message,
          source,
        },
        create: {
          name,
          email,
          phone,
          message,
          source,
        },
      });

      console.log("[api/leads] Lead saved/updated successfully:", {
        id: lead.id,
        email: lead.email,
        source: lead.source,
      });

      return res.status(200).json({ ok: true, leadId: lead.id });
    }

    if (req.method === "GET") {
      const leads = await prisma.lead.findMany({
        orderBy: { createdAt: "desc" },
        take: 100,
      });

      return res.status(200).json({ ok: true, leads });
    }

    res.setHeader("Allow", ["GET", "POST"]);
    return res.status(405).end(`Method ${req.method} Not Allowed`);
  } catch (err) {
    console.error("[api/leads] Error creating/updating/fetching lead:", err);
    return res
      .status(500)
      .json({ ok: false, error: "Internal leads error" });
  }
}
