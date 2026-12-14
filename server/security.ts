export const ALLOWED_CV_MIME_TYPES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
]);

export const MAX_CV_SIZE_BYTES = 5 * 1024 * 1024; // 5 Mo

export interface DocumentValidationInput {
  uid: string;
  fileName: unknown;
  mimeType: unknown;
  sizeBytes: unknown;
  magicBase64: unknown;
  scope?: unknown;
  recruiterId?: unknown;
}

export interface DocumentValidationResult {
  valid: boolean;
  error?: string;
  sanitizedName?: string;
  storagePath?: string;
}

export function sanitizeStorageFileName(rawName: string): string {
  const base = rawName.split(/[/\\]/).pop() || 'document';
  const cleaned = base
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/^\.+/, '')
    .slice(0, 120);
  return cleaned || 'cv.pdf';
}

export function isValidFirestoreId(id: string): boolean {
  return typeof id === 'string' && id.length >= 1 && id.length <= 128 && /^[a-zA-Z0-9_-]+$/.test(id);
}

export function verifyMagicBytes(mimeType: string, ext: string, buffer: Buffer): boolean {
  if (buffer.length === 0) return false;

  if (mimeType === 'application/pdf' || ext === '.pdf') {
    // %PDF-
    return (
      buffer.length >= 4 &&
      buffer[0] === 0x25 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x44 &&
      buffer[3] === 0x46
    );
  }

  if (
    mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    ext === '.docx'
  ) {
    // PK\x03\x04 (ZIP container)
    return (
      buffer.length >= 4 &&
      buffer[0] === 0x50 &&
      buffer[1] === 0x4b &&
      buffer[2] === 0x03 &&
      buffer[3] === 0x04
    );
  }

  if (mimeType === 'application/msword' || ext === '.doc') {
    // OLE2 Compound Document D0 CF 11 E0
    return (
      buffer.length >= 4 &&
      buffer[0] === 0xd0 &&
      buffer[1] === 0xcf &&
      buffer[2] === 0x11 &&
      buffer[3] === 0xe0
    );
  }

  if (mimeType === 'text/plain' || ext === '.txt') {
    // Rejeter les octets nuls ou binaires de contrôle
    for (let i = 0; i < buffer.length; i++) {
      const b = buffer[i];
      if (b === 0x00 || (b < 0x09 && b !== 0x07)) return false;
    }
    return true;
  }

  return false;
}

export function validateUploadedDocumentPayload(
  input: DocumentValidationInput
): DocumentValidationResult {
  if (!isValidFirestoreId(input.uid)) {
    return { valid: false, error: 'Identifiant utilisateur invalide.' };
  }

  if (typeof input.fileName !== 'string' || !input.fileName.trim()) {
    return { valid: false, error: 'Nom de fichier manquant.' };
  }

  if (typeof input.mimeType !== 'string' || !ALLOWED_CV_MIME_TYPES.has(input.mimeType)) {
    return {
      valid: false,
      error: 'Format de fichier non autorisé. Utilisez PDF, DOC, DOCX ou TXT uniquement.',
    };
  }

  const size = Number(input.sizeBytes);
  if (!Number.isFinite(size) || size <= 0 || size > MAX_CV_SIZE_BYTES) {
    return {
      valid: false,
      error: 'La taille du document doit être comprise entre 1 octet et 5 Mo.',
    };
  }

  const sanitizedName = sanitizeStorageFileName(input.fileName);
  const lower = sanitizedName.toLowerCase();
  const dotIdx = lower.lastIndexOf('.');
  const ext = dotIdx >= 0 ? lower.slice(dotIdx) : '';
  if (!['.pdf', '.doc', '.docx', '.txt'].includes(ext)) {
    return {
      valid: false,
      error: 'Extension de fichier non autorisée (.pdf, .doc, .docx, .txt uniquement).',
    };
  }

  if (
    (ext === '.pdf' && input.mimeType !== 'application/pdf') ||
    (ext === '.docx' &&
      input.mimeType !== 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') ||
    (ext === '.doc' && input.mimeType !== 'application/msword') ||
    (ext === '.txt' && input.mimeType !== 'text/plain')
  ) {
    return {
      valid: false,
      error: 'Incohérence détectée entre l’extension et le type MIME du fichier.',
    };
  }

  if (typeof input.magicBase64 !== 'string' || !input.magicBase64.trim()) {
    return { valid: false, error: 'Signature binaire du fichier manquante.' };
  }

  const headerBytes = Buffer.from(input.magicBase64.slice(0, 64), 'base64');
  if (!verifyMagicBytes(input.mimeType, ext, headerBytes)) {
    return {
      valid: false,
      error: 'Le contenu réel du fichier ne correspond pas au format déclaré (PDF/DOC/DOCX/TXT).',
    };
  }

  const uniqueName = `${Date.now()}_${sanitizedName}`;
  const scope = input.scope === 'application' ? 'application' : 'personal';

  if (scope === 'application') {
    if (typeof input.recruiterId !== 'string' || !isValidFirestoreId(input.recruiterId)) {
      return { valid: false, error: 'Identifiant recruteur cible invalide pour ce CV.' };
    }
    return {
      valid: true,
      sanitizedName,
      storagePath: `application-cvs/${input.recruiterId}/${input.uid}/${uniqueName}`,
    };
  }

  return {
    valid: true,
    sanitizedName,
    storagePath: `cvs/${input.uid}/${uniqueName}`,
  };
}

export function getAdminEmailAllowlist(): Set<string> {
  const raw = process.env.ADMIN_EMAILS || 'papaoumar70@gmail.com';
  return new Set(
    raw
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
  );
}

export function computeServerIsAdmin(decoded: {
  admin?: unknown;
  email?: string;
  email_verified?: boolean;
}): boolean {
  if (decoded.admin === true) return true;
  if (decoded.email_verified === true && typeof decoded.email === 'string') {
    return getAdminEmailAllowlist().has(decoded.email.trim().toLowerCase());
  }
  return false;
}
