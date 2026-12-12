/**
 * Where the widget's server lives. Empty on the clinic site (same origin);
 * the embed script sets it to the assistant's own address.
 */
let base = "";

export function setApiBase(url: string) {
  base = url.replace(/\/+$/, "");
}

export function apiUrl(path: string): string {
  return base + path;
}
