// Cut the perspective after its opening clause so that clause can be set in
// the stronger colour. No cut when the clause would be too short or too long.
export function perspectiveLead(text: string): [string, string] {
  const cut = text.search(/\b(put|puts|means|shows|signals|is|are)\b/);
  if (cut < 20 || cut > 140) return ["", text];
  return [text.slice(0, cut).trim(), text.slice(cut)];
}
