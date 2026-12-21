// Empty text boxes read like a prompt ("Enter your name"); once typed, the
// short label ("Name") floats on the border (see data-float in globals.css).
export function textPrompt(label: string) {
  if (/^name$/i.test(label)) return "Enter your name";
  if (/name$/i.test(label)) return `Enter ${label.charAt(0).toLowerCase()}${label.slice(1)}`;
  return label;
}
