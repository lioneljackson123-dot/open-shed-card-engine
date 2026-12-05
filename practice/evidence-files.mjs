const maxBytes = 2_000_000;
const formats = {
  pdf: { mime: 'application/pdf', header: [37, 80, 68, 70, 45] },
  png: { mime: 'image/png', header: [137, 80, 78, 71, 13, 10, 26, 10] },
};

export async function requireEvidenceFile(file, extension) {
  const { mime, header } = formats[extension];
  const message = 'Only PDF guide notes and PNG screenshots are accepted. Choose a ' + extension.toUpperCase() + ' file.';
  if (!file?.name.toLowerCase().endsWith('.' + extension) || (file.type && file.type !== mime)) {
    throw new Error(message);
  }
  if (file.size > maxBytes) throw new Error('This file is over 2 MB. Choose a smaller original.');
  const bytes = new Uint8Array(await file.slice(0, header.length).arrayBuffer());
  if (!header.every((value, index) => bytes[index] === value)) throw new Error(message);
}
