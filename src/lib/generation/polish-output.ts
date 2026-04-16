export function polishOutput(input: string): string {
  return input
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]+$/gm, '')
    .trimEnd()
    .concat('\n');
}
