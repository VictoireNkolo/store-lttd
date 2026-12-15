// Secret that signs the preview links of unpublished items (BO-03.5): derived from the application key, which is
// already a secret of the environment. Null when it is not configured: the preview is then refused.
export function previewSecret(): string | null {
  const key = process.env.ENCRYPTION_KEY;
  return key && key.length >= 16 ? key : null;
}
