import { stdin, stdout } from "node:process";
import { createInterface } from "node:readline/promises";
import { disconnect, identity } from "@/composition-root";
import { getMessages } from "@/shared/i18n/messages";
import { DomainError } from "@/shared/kernel/errors";
import { WeakPassword } from "../../../application/password-policy";
import { createSuperAdminSchema } from "../create-super-admin-schema";

const weakPasswordText = (error: WeakPassword) => {
  const text = getMessages().admin.auth;
  return error.violations.includes("tooCommon") ? text.commonPassword : text.weakPassword;
};

async function askHidden(question: string): Promise<string> {
  stdout.write(question);
  stdin.setRawMode?.(true);
  stdin.resume();
  stdin.setEncoding("utf8");

  return new Promise((resolve) => {
    let value = "";
    const onData = (char: string) => {
      if (char === "\r" || char === "\n" || char === "\u0004") {
        stdin.setRawMode?.(false);
        stdin.pause();
        stdin.off("data", onData);
        stdout.write("\n");
        resolve(value);
      } else if (char === "\u0003") {
        process.exit(130);
      } else if (char === "\u0008" || char === "\u007f") {
        value = value.slice(0, -1);
      } else {
        value += char;
      }
    };
    stdin.on("data", onData);
  });
}

async function readAnswersFromPipe(): Promise<string[]> {
  let raw = "";
  for await (const chunk of stdin) raw += chunk;
  return raw.split(/\r?\n/);
}

async function askAnswers(): Promise<[string, string, string, string]> {
  if (!stdin.isTTY) {
    const [name = "", email = "", password = "", confirmation = ""] = await readAnswersFromPipe();
    return [name, email, password, confirmation];
  }

  const prompt = createInterface({ input: stdin, output: stdout });
  const name = await prompt.question("Nom : ");
  const email = await prompt.question("E-mail : ");
  prompt.close();

  const password = await askHidden("Mot de passe (10 caractères minimum, lettres et chiffres, hors liste des mots de passe courants) :");
  const confirmation = await askHidden("Confirmez le mot de passe : ");
  return [name, email, password, confirmation];
}

async function main(): Promise<void> {
  console.log("Création du premier Super administrateur LTDD\n");

  const [name, email, password, confirmation] = await askAnswers();
  if (password !== confirmation) throw new Error("Les mots de passe ne correspondent pas.");

  const input = createSuperAdminSchema.parse({ name, email, password });
  const { userId } = await identity.createSuperAdmin.execute(input);

  console.log(`\nSuper administrateur créé (${userId}).`);
}

main()
  .catch((error: unknown) => {
    const message = error instanceof WeakPassword ? weakPasswordText(error) : error instanceof DomainError || error instanceof Error ? error.message : String(error);
    console.error(`\nÉchec : ${message}`);
    process.exitCode = 1;
  })
  .finally(disconnect);
