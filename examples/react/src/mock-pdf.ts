import { defaultFetchPdf } from "@zealakit/quill-plugin-pdf";

export const SAMPLE_PDF_URL = "https://zealakit.local/sample.pdf";

const localPdfs = new Map<string, Uint8Array>();

/** Builds a minimal valid 1-page PDF 1.4 document with exact xref offsets. */
function buildSamplePdfBytes(): Uint8Array {
  const streamBody =
    "BT /F1 20 Tf 48 720 Td (Zealakit Quill PDF Preview) Tj 0 -28 Td /F1 12 Tf (Rendered locally via @zealakit/pdf without CORS.) Tj ET";
  const objects = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>\nendobj\n",
    "4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
    `5 0 obj\n<< /Length ${String(streamBody.length)} >>\nstream\n${streamBody}\nendstream\nendobj\n`,
  ];

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj;
  }
  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${String(objects.length + 1)}\n0000000000 65535 f \n`;
  for (const offset of offsets) {
    pdf += `${String(offset).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${String(objects.length + 1)} /Root 1 0 R >>\nstartxref\n${String(xrefOffset)}\n%%EOF\n`;
  return new TextEncoder().encode(pdf);
}

localPdfs.set(SAMPLE_PDF_URL, buildSamplePdfBytes());

export function registerLocalPdf(name: string, bytes: Uint8Array): string {
  const slug = encodeURIComponent(name.replace(/\s+/g, "-"));
  const url = `https://zealakit.local/uploads/${String(Date.now())}-${slug}`;
  localPdfs.set(url, bytes);
  return url;
}

export async function loadExamplePdf(
  src: string,
  signal: AbortSignal,
): Promise<Uint8Array> {
  const local = localPdfs.get(src);
  if (local !== undefined) {
    return local;
  }
  return defaultFetchPdf(src, signal);
}
