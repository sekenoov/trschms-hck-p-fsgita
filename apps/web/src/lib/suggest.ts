export function splitList(text: string): string[] {
  return text
    .split(/[,;]/)
    .map((part) => part.trim())
    .filter(Boolean);
}

export function toggleInList(text: string, item: string): string {
  const parts = splitList(text);
  const index = parts.findIndex((part) => part.toLowerCase() === item.toLowerCase());
  if (index >= 0) parts.splice(index, 1);
  else parts.push(item);
  return parts.join(", ");
}

export function hasInList(text: string, item: string): boolean {
  return splitList(text).some((part) => part.toLowerCase() === item.toLowerCase());
}
