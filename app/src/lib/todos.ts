/** A todo from before todo lists could be shared. They are moved into a list the next time their owner opens the page. */
export interface Todo {
  id: string;
  text: string;
  createdAt: string;
  /** When it was checked off; null while it is still to be done. */
  doneAt: string | null;
}

/**
 * One todo per line, so a whole list can be pasted. Bullets are removed, and so is numbering when every line is numbered
 * 1, 2, 3 …: "2 tablet mount" loses its number in a numbered list, while "7 æbler" on its own keeps it.
 */
export function parseTodos(input: string): string[] {
  const lines = input
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*[-*•]\s+/, "").replace(/\s+/g, " ").trim())
    .filter(Boolean);
  const numbered = lines.map((line) => /^(\d{1,3})(?:[.)]\s*|\s+)(\S.*)$/.exec(line));
  const isList = lines.length > 1 && numbered.every((match, index) => match !== null && Number(match[1]) === index + 1);
  return isList ? numbered.map((match) => match![2]) : lines;
}
