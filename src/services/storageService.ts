import { ref, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage';
import { storage } from '../lib/firebase';
import { apiPostAuthed } from './apiClient';

export interface UploadedDocumentResult {
  sanitizedName: string;
  mimeType: string;
  sizeBytes: number;
  storagePath: string;
  storedInBucket: boolean;
  warning?: string;
}

function resolveMimeType(file: File): string {
  if (file.type) return file.type;
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.pdf')) return 'application/pdf';
  if (lower.endsWith('.docx')) {
    return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  }
  if (lower.endsWith('.doc')) return 'application/msword';
  if (lower.endsWith('.txt')) return 'text/plain';
  return 'application/octet-stream';
}

async function readMagicHeaderBase64(file: File): Promise<string> {
  const slice = file.slice(0, 32);
  const buffer = await slice.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export async function validateAndUploadCvDocument(params: {
  file: File;
  token: string | null;
  scope?: 'personal' | 'application';
  recruiterId?: string;
}): Promise<UploadedDocumentResult> {
  const mimeType = resolveMimeType(params.file);
  const magicBase64 = await readMagicHeaderBase64(params.file);

  // 1. Validation stricte côté serveur (type MIME, extension, taille <= 5 Mo, magic bytes)
  const validation = await apiPostAuthed<{
    valid: boolean;
    sanitizedName: string;
    storagePath: string;
  }>('/api/documents/validate', params.token, {
    fileName: params.file.name,
    mimeType,
    sizeBytes: params.file.size,
    magicBase64,
    scope: params.scope || 'personal',
    recruiterId: params.recruiterId,
  });

  // 2. Téléversement vers Firebase Storage sous règles privées
  try {
    const fileRef = ref(storage, validation.storagePath);
    await uploadBytes(fileRef, params.file, {
      contentType: mimeType,
      customMetadata: {
        originalName: validation.sanitizedName,
      },
    });
    return {
      sanitizedName: validation.sanitizedName,
      mimeType,
      sizeBytes: params.file.size,
      storagePath: validation.storagePath,
      storedInBucket: true,
    };
  } catch (err) {
    const code = (err as { code?: string })?.code || '';
    if (
      code === 'storage/unauthorized' ||
      code === 'storage/bucket-not-found' ||
      code === 'storage/unknown'
    ) {
      return {
        sanitizedName: validation.sanitizedName,
        mimeType,
        sizeBytes: params.file.size,
        storagePath: '',
        storedInBucket: false,
        warning:
          "Fichier validé côté serveur, mais Firebase Storage n'est pas encore activé/déployé sur ce projet (métadonnées enregistrées dans Firestore).",
      };
    }
    throw err;
  }
}

export async function getProtectedDocumentDownloadUrl(storagePath?: string): Promise<string> {
  if (!storagePath) {
    throw new Error('Aucun fichier binaire associé à ce document.');
  }
  const fileRef = ref(storage, storagePath);
  return getDownloadURL(fileRef);
}

export async function deleteProtectedStorageFile(storagePath?: string): Promise<void> {
  if (!storagePath) return;
  try {
    await deleteObject(ref(storage, storagePath));
  } catch {
    // Ignorer si déjà absent du bucket
  }
}
