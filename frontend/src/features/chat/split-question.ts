export function splitQuestion(text: string): {
  body: string;
  question: string | null;
} {
  const trimmed = text.trimEnd();
  const lines = trimmed.split("\n");
  const last = lines[lines.length - 1].trim();

  const endsWithQuestion = /[?？][*_"”)]*$/.test(last);
  const looksStructural = /^(```|[-*+] |\d+[.)] |>|\|)/.test(last);
  if (!endsWithQuestion || looksStructural)
    return { body: text, question: null };

  const body = lines.slice(0, -1).join("\n").trimEnd();
  const fences = (body.match(/^\s*```/gm) ?? []).length;
  if (fences % 2 !== 0) return { body: text, question: null }; // la línea estaría dentro de un bloque de código

  return { body, question: last };
}
