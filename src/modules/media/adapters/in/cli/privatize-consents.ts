import { ambassadors, disconnect, media } from "@/composition-root";

// One-off, idempotent: moves the consent documents already attached to ambassadors into the private media folder
// (decision of 16 Dec 2026). A document that is not a PDF is never deleted: it is listed so that the team replaces it.
async function main(): Promise<void> {
  const all = await ambassadors.queries.list({});
  const owners = new Map(all.flatMap((ambassador) => (ambassador.consentDocumentId ? [[ambassador.consentDocumentId, ambassador.name] as const] : [])));
  const report = await media.privateDocuments.privatize([...owners.keys()], { module: "ambassadors", field: "consentDocument" });

  for (const { id, outcome } of report) console.log(`${outcome.padEnd(14)} ${owners.get(id) ?? ""} (${id})`);
  const toRegularize = report.filter(({ outcome }) => outcome !== "moved" && outcome !== "alreadyPrivate");
  console.log(`privatize-consents: ${report.length} document(s), ${report.length - toRegularize.length} private, ${toRegularize.length} to regularize (see the admin dashboard).`);
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(disconnect);
