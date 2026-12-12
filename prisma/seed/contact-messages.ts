import { readFileSync } from "node:fs";
import type { PrismaClient } from "@prisma/client";

// Fictitious messages of maquette/data/demo-admin.json: DEVELOPMENT ONLY, never seeded in production (commun/07 §3).

type Source = { messages: { slug: string; nom: string; objet: string; message: string; date: string; statut: string; origine: string }[] };

const STATUS = { transmis: "submitted", traite: "handled", archive: "archived" } as const;

function originOf(page: string): string {
  const name = page.replace(".html", "");
  return name === "contact" ? "contact" : name;
}

export async function seedContactMessages(prisma: PrismaClient): Promise<void> {
  if (process.env.NODE_ENV === "production") {
    console.log("contact messages: fictitious demo messages are never seeded in production.");
    return;
  }
  const source = JSON.parse(readFileSync("maquette/data/demo-admin.json", "utf8")) as Source;
  let created = 0;
  for (const [index, message] of source.messages.entries()) {
    const idempotencyKey = `seed-${message.slug}`;
    if (await prisma.contactMessage.findUnique({ where: { idempotencyKey }, select: { id: true } })) continue;
    const createdAt = new Date(`${message.date.replace(" ", "T")}:00+01:00`);
    const day = message.date.slice(2, 10).replaceAll("-", "");
    await prisma.contactMessage.create({
      data: {
        reference: `MSG-${day}-9${String(index + 1).padStart(3, "0")}`,
        idempotencyKey,
        name: message.nom,
        subject: message.objet,
        message: message.message,
        source: originOf(message.origine),
        status: STATUS[message.statut as keyof typeof STATUS] ?? "submitted",
        createdAt,
      },
    });
    created += 1;
  }
  console.log(`contact messages: ${created} demo messages created (development only).`);
}
