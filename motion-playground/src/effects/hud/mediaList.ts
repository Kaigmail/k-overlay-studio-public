/** Existing card format: one source | clip start | label per nonempty line. */
export function parseMediaList(raw: string, limit: number) {
  return (raw ?? "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, limit)
    .map((line) => {
      const [src = "", clip = "0", label = ""] = line.split("|").map((part) => part.trim());
      return { src, clip: parseFloat(clip) || 0, label };
    });
}
