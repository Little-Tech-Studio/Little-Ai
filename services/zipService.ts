import JSZip from 'jszip';

export interface ZipEntrySummary {
  path: string;
  sizeBytes: number;
  isText: boolean;
  preview?: string;
}

export interface ZipInspectionResult {
  archiveName: string;
  totalFiles: number;
  totalBytes: number;
  entries: ZipEntrySummary[];
  combinedContextText: string;
}

const TEXT_EXTENSIONS = new Set([
  'ts', 'tsx', 'js', 'jsx', 'mjs', 'cjs', 'json', 'html', 'htm', 'css', 'scss',
  'md', 'txt', 'py', 'rb', 'go', 'rs', 'java', 'kt', 'swift', 'c', 'cpp', 'h',
  'yml', 'yaml', 'toml', 'xml', 'csv', 'sql', 'sh', 'env', 'rules', 'svg'
]);

function isTextFilename(filename: string): boolean {
  const lower = filename.toLowerCase();
  if (lower.endsWith('dockerfile') || lower.endsWith('makefile') || lower.endsWith('.gitignore')) {
    return true;
  }
  const ext = lower.includes('.') ? lower.split('.').pop() || '' : '';
  return TEXT_EXTENSIONS.has(ext);
}

export async function inspectZipFile(
  fileOrBuffer: File | Blob | ArrayBuffer,
  archiveName = 'archive.zip'
): Promise<ZipInspectionResult> {
  const zip = await JSZip.loadAsync(fileOrBuffer);
  const name = fileOrBuffer instanceof File ? fileOrBuffer.name : archiveName;

  const entries: ZipEntrySummary[] = [];
  let totalBytes = 0;
  let combinedContextText = `ZIP Archive: ${name}\n`;
  let contextBudget = 16000;

  const sortedPaths = Object.keys(zip.files).sort();

  for (const filePath of sortedPaths) {
    const zipObj = zip.files[filePath];
    if (zipObj.dir) continue;
    if (filePath.includes('node_modules/') || filePath.includes('.git/')) continue;

    const textFlag = isTextFilename(filePath);
    let preview: string | undefined;
    let sizeBytes = 0;

    try {
      const uint8 = await zipObj.async('uint8array');
      sizeBytes = uint8.byteLength;
      totalBytes += sizeBytes;

      if (textFlag && sizeBytes <= 250_000) {
        const text = await zipObj.async('string');
        preview = text.slice(0, 3500);
        if (contextBudget > 0) {
          const snippet = text.slice(0, Math.min(2400, contextBudget));
          combinedContextText += `\n--- File: ${filePath} (${sizeBytes} bytes) ---\n${snippet}\n`;
          contextBudget -= snippet.length;
        }
      }
    } catch {
      // Skip unreadable entry cleanly
    }

    entries.push({
      path: filePath,
      sizeBytes,
      isText: textFlag,
      preview,
    });

    if (entries.length >= 250) break;
  }

  return {
    archiveName: name,
    totalFiles: entries.length,
    totalBytes,
    entries,
    combinedContextText: combinedContextText.trim(),
  };
}

export async function createZipBundle(
  files: Array<{ path: string; content: string }>
): Promise<Blob> {
  const zip = new JSZip();
  for (const item of files) {
    const cleanPath = String(item.path || 'file.txt').replace(/^\/+/, '');
    zip.file(cleanPath, item.content ?? '');
  }
  return zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
}

export async function downloadZipBundle(
  archiveName: string,
  files: Array<{ path: string; content: string }>
): Promise<void> {
  const blob = await createZipBundle(files);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = archiveName.endsWith('.zip') ? archiveName : `${archiveName}.zip`;
  a.click();
  URL.revokeObjectURL(url);
}
