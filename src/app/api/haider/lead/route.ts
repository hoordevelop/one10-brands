import { randomUUID } from "node:crypto";
import { isServiceSlug, catalog } from "@/content/catalog";
import { sql } from "@/lib/db";
import { sendInquiryEmail } from "@/lib/email";
import { clientIp, hashIp, jsonError, jsonOk, readJson, sameOrigin } from "@/lib/http";
import { logError } from "@/lib/log";
import { rateLimited } from "@/lib/rate";
import { getHaiderSettings } from "@/lib/haider/settings";
import { z } from "zod";

export const dynamic = "force-dynamic";

const clean = (value: string) => !/[<>]/.test(value) && !/[\u0000-\u001F]/.test(value);

const leadSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Enter your name.")
    .max(80, "Name is too long.")
    .refine(clean, "Name contains characters we cannot accept."),
  email: z.string().trim().max(160, "Email is too long.").pipe(z.email("Enter a valid email address.")),
  whatsapp: z
    .string()
    .trim()
    .max(24, "WhatsApp number is too long.")
    .transform((value) => value.replace(/[^\d]/g, ""))
    .pipe(z.string().regex(/^\d{8,15}$/, "Enter a WhatsApp number with country code.")),
  service: z.string().refine(isServiceSlug, "Choose a service."),
  message: z
    .string()
    .trim()
    .min(8, "Add a short message.")
    .max(4000, "Message is too long.")
    .refine(clean, "Message contains characters we cannot accept."),
  website: z.string().max(200).optional().or(z.literal("")),
});

export async function POST(req: Request) {
  if (!sameOrigin(req)) return jsonError("Open the site to send this.", 403);
  const body = await readJson(req, 12_000);
  if (!body.ok) return jsonError(body.error, 400);
  const input = body.value && typeof body.value === "object" ? (body.value as Record<string, unknown>) : {};
  if (input.consent !== true) return jsonError("Permission is required before a lead is saved.", 400);

  const parsed = leadSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form");
      if (!fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return jsonError("Check the fields and try again.", 400, { fieldErrors });
  }
  if ((parsed.data.website ?? "").trim() !== "") return jsonError("We couldn't accept that submission.", 400);

  try {
    const settings = await getHaiderSettings();
    if (!settings.enabled) return jsonError("HAIDER is turned off.", 403);
    const ipHash = hashIp(clientIp(req));
    if (await rateLimited(ipHash, "haider_lead")) {
      return jsonError("Too many inquiries from this network. Try again later.", 429, { code: "rate_limited" });
    }

    const serviceName = catalog.find((item) => item.slug === parsed.data.service)?.name ?? parsed.data.service;
    const id = randomUUID();
    await sql(
      `insert into inquiries
        (id, full_name, business_name, email, whatsapp, service, budget, description, email_status, ip_hash)
       values ($1, $2, 'Via HAIDER', $3, $4, $5, '', $6, 'pending', $7)`,
      [id, parsed.data.fullName, parsed.data.email, parsed.data.whatsapp, serviceName, parsed.data.message, ipHash],
    );
    const emailStatus = await sendInquiryEmail({
      fullName: parsed.data.fullName,
      businessName: "Via HAIDER",
      email: parsed.data.email,
      whatsapp: parsed.data.whatsapp,
      service: serviceName,
      budget: "",
      description: parsed.data.message,
    });
    await sql("update inquiries set email_status = $1 where id = $2", [emailStatus, id]);
    return jsonOk({ id, email: emailStatus });
  } catch (error) {
    logError("haider-lead", error);
    return jsonError("We couldn't save your inquiry. Please try again.", 500);
  }
}
