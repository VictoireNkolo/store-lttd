import { ambassadors, disconnect, media } from "@/composition-root";

// One-off, idempotent: moves the consent documents already attached to ambassadors, the ones in the trash included, into the
// private media folder (decision of 16 Dec 2026). A document that is not a PDF is never deleted: it is listed so that the
// team replaces it. A copy that could not be removed from the public directory is reported as an error.
async function main(): Promise<void> {
  const documents = await ambassadors.queries.consentDocuments();
  const owners = new Map(documents.map((entry) => [entry.documentId, `${entry.name}${entry.inTrash ? " (in the trash)" : ""}`] as const));
  const report = await media.privateDocuments.privatize([...owners.keys()], { module: "ambassadors", field: "consentDocument" });

  for (const { id, outcome } of report) console.log(`${outcome.padEnd(14)} ${owners.get(id) ?? ""} (${id})`);
  const toRegularize = report.filter(({ outcome }) => outcome !== "moved" && outcome !== "alreadyPrivate");
  console.log(`privatize-consents: ${report.length} document(s), ${report.length - toRegularize.length} private, ${toRegularize.length} to regularize (see the admin dashboard).`);
  if (report.some(({ outcome }) => outcome === "cleanupFailed")) {
    console.error("privatize-consents: a public copy could not be removed: delete it by hand, then purge the proxy / CDN cache of its old /medias address.");
    process.exitCode = 1;
  }
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(disconnect);
