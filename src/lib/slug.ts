/** URL-friendly anchor for a career stage, e.g. "Tennessee Soccer Club" → "tennessee-soccer-club". */
export function careerSlug(organization: string): string {
  return organization
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
