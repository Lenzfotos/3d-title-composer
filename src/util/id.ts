let counter = 0;

/** Short, process-unique id for store entities (elements, keyframes). */
export function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${counter++}`;
}
