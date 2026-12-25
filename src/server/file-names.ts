const MAX_NAME_LENGTH = 120;

/** "scan.pdf" becomes "scan (2).pdf" when the event already has a "scan.pdf". */
export function uniqueFileName(requestedName: string, existingNames: string[]): string {
  const name = shorten(requestedName.trim()) || "file";
  if (!existingNames.includes(name)) return name;

  const { base, extension } = splitName(name);
  let number = 2;
  while (existingNames.includes(`${base} (${number})${extension}`)) number += 1;
  return `${base} (${number})${extension}`;
}

export function contentDisposition(name: string): string {
  const asciiName = name.replace(/[^\w. ()-]/g, "_");
  return `attachment; filename="${asciiName}"; filename*=UTF-8''${encodeRfc5987(name)}`;
}

function encodeRfc5987(value: string): string {
  return encodeURIComponent(value.toWellFormed()).replace(
    /['()*]/g,
    (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

function shorten(name: string): string {
  if (name.length <= MAX_NAME_LENGTH) return name;
  const { base, extension } = splitName(name);
  const keptExtension = extension.slice(0, 10);
  return base.slice(0, MAX_NAME_LENGTH - keptExtension.length) + keptExtension;
}

function splitName(name: string): { base: string; extension: string } {
  const dot = name.lastIndexOf(".");
  return dot > 0 ? { base: name.slice(0, dot), extension: name.slice(dot) } : { base: name, extension: "" };
}
