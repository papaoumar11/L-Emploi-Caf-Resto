async function parseResponse<T>(res: Response): Promise<T> {
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Erreur serveur (${res.status})`);
  }
  return data;
}

export async function apiPostAuthed<T>(
  path: string,
  token: string | null,
  body: Record<string, unknown>
): Promise<T> {
  if (!token) {
    throw new Error('Veuillez vous connecter pour utiliser cette fonctionnalité.');
  }
  const res = await fetch(path, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  });
  return parseResponse<T>(res);
}

export async function apiGet<T>(path: string): Promise<T> {
  const res = await fetch(path);
  return parseResponse<T>(res);
}

export async function apiGetAuthed<T>(path: string, token: string | null): Promise<T> {
  if (!token) {
    throw new Error('Authentification requise.');
  }
  const res = await fetch(path, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  return parseResponse<T>(res);
}

export async function apiPostPublic<T>(path: string, body: Record<string, unknown>): Promise<T> {
  const res = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return parseResponse<T>(res);
}
