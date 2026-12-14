import 'dotenv/config';
import express, { Request, Response, NextFunction } from 'express';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import Stripe from 'stripe';
import nodemailer from 'nodemailer';
import {
  validateUploadedDocumentPayload,
  computeServerIsAdmin,
  getAdminEmailAllowlist,
} from './server/security';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface FirebaseClientConfig {
  projectId: string;
  firestoreDatabaseId?: string;
}

function loadFirebaseConfig(): FirebaseClientConfig | null {
  try {
    const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      return JSON.parse(fs.readFileSync(configPath, 'utf-8')) as FirebaseClientConfig;
    }
  } catch (err) {
    console.error('Failed to read firebase-applet-config.json:', err);
  }
  return null;
}

const fbConfig = loadFirebaseConfig();
if (fbConfig?.projectId && getApps().length === 0) {
  initializeApp({ projectId: fbConfig.projectId });
}

interface AuthedRequest extends Request {
  authUser?: {
    uid: string;
    email?: string;
    emailVerified?: boolean;
    isAdmin: boolean;
  };
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({ apiKey });
}

function getStripeClient(): Stripe | null {
  const secret = process.env.STRIPE_SECRET_KEY?.trim();
  if (!secret || !secret.startsWith('sk_')) return null;
  return new Stripe(secret);
}

function isEmailConfigured(): boolean {
  const hasResend = Boolean(process.env.RESEND_API_KEY?.trim());
  const hasSmtp = Boolean(
    process.env.SMTP_HOST?.trim() &&
      process.env.SMTP_USER?.trim() &&
      process.env.SMTP_PASS?.trim()
  );
  return hasResend || hasSmtp;
}

async function sendEmailMessage(params: {
  to: string;
  subject: string;
  html: string;
  text: string;
}): Promise<{ provider: 'resend' | 'smtp'; id?: string }> {
  const fromEmail =
    process.env.EMAIL_FROM?.trim() || "L'Emploi Café & Resto <no-reply@emploicaferesto.ma>";
  const resendKey = process.env.RESEND_API_KEY?.trim();

  if (resendKey) {
    const resp = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [params.to],
        subject: params.subject,
        html: params.html,
        text: params.text,
      }),
    });
    if (!resp.ok) {
      const errText = await resp.text();
      throw new Error(`Erreur fournisseur email (Resend): ${errText}`);
    }
    const data = (await resp.json()) as { id?: string };
    return { provider: 'resend', id: data.id };
  }

  const host = process.env.SMTP_HOST?.trim();
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();
  const port = Number(process.env.SMTP_PORT || 587);

  if (!host || !user || !pass) {
    throw new Error('Aucun service SMTP ou Resend configuré.');
  }

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });

  const info = await transporter.sendMail({
    from: fromEmail,
    to: params.to,
    subject: params.subject,
    text: params.text,
    html: params.html,
  });

  return { provider: 'smtp', id: info.messageId };
}

function createRateLimiter(options: { windowMs: number; max: number }) {
  const buckets = new Map<string, { count: number; resetAt: number }>();
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    const key = req.authUser?.uid || req.ip || 'anonymous';
    const now = Date.now();
    const existing = buckets.get(key);
    if (!existing || existing.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + options.windowMs });
      return next();
    }
    if (existing.count >= options.max) {
      const retrySec = Math.ceil((existing.resetAt - now) / 1000);
      return res.status(429).json({
        error: `Trop de requêtes. Veuillez réessayer dans ${retrySec} secondes.`,
      });
    }
    existing.count += 1;
    return next();
  };
}

async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      error: 'Authentification requise pour accéder à ce service.',
    });
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    return res.status(401).json({ error: 'Jeton d’authentification manquant.' });
  }
  try {
    const decoded = await getAuth().verifyIdToken(token);
    req.authUser = {
      uid: decoded.uid,
      email: decoded.email,
      emailVerified: decoded.email_verified,
      isAdmin: computeServerIsAdmin(decoded),
    };
    return next();
  } catch (err) {
    console.warn('Invalid Firebase ID token:', err instanceof Error ? err.message : err);
    return res.status(401).json({
      error: 'Session invalide ou expirée. Veuillez vous reconnecter.',
    });
  }
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!req.authUser?.isAdmin) {
    return res.status(403).json({
      error: 'Accès réservé aux administrateurs vérifiés.',
    });
  }
  return next();
}

function sanitizeInputText(input: unknown, maxLen: number): string {
  if (typeof input !== 'string') return '';
  return input.trim().slice(0, maxLen);
}

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

const PLAN_CATALOG = [
  {
    id: 'free',
    name: 'Découverte',
    priceMad: 0,
    priceEur: 0,
    period: 'Toujours gratuit',
    offerLimit: 1,
    features: [
      '1 offre d’emploi active simultanée',
      'Réception et suivi des candidatures',
      'Fiche établissement publique',
      'Accès au tableau de bord recruteur',
    ],
  },
  {
    id: 'pro',
    name: 'Recruteur Pro',
    priceMad: 490,
    priceEur: 49,
    period: 'par mois',
    offerLimit: 10,
    features: [
      'Jusqu’à 10 offres d’emploi actives',
      'Rédaction et correction d’annonces par IA',
      'Accès complet à la CVthèque Maroc',
      'Mise en avant standard dans les résultats',
    ],
  },
  {
    id: 'premium',
    name: 'Hôtellerie & Chaînes',
    priceMad: 1190,
    priceEur: 119,
    period: 'par mois',
    offerLimit: 100,
    features: [
      'Jusqu’à 100 offres actives',
      '2 offres sponsorisées incluses / mois',
      'Matching IA candidats & support prioritaire',
      'Multi-établissements Maroc & International',
    ],
  },
  {
    id: 'sponsored_job',
    name: 'Sponsorisation d’offre (7 jours)',
    priceMad: 190,
    priceEur: 19,
    period: 'paiement unique',
    offerLimit: 0,
    features: [
      'Badge Offre Sponsorisée en tête de liste',
      'Visibilité boostée sur la carte interactive',
      'Inclusion prioritaire dans les alertes emploi',
    ],
  },
];

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  const port = Number(process.env.PORT) || 3000;

  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Security headers compatible with AI Studio iframe preview
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'geolocation=(self), camera=(), microphone=()');
    next();
  });

  // Stripe webhook MUST receive raw body before express.json()
  app.post(
    '/api/billing/webhook',
    express.raw({ type: 'application/json' }),
    async (req: Request, res: Response) => {
      const stripe = getStripeClient();
      const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
      if (!stripe || !webhookSecret) {
        return res.status(503).json({
          error: 'Webhook Stripe non configuré (STRIPE_SECRET_KEY ou STRIPE_WEBHOOK_SECRET manquant).',
        });
      }

      const signature = req.headers['stripe-signature'];
      if (typeof signature !== 'string') {
        return res.status(400).json({ error: 'Signature Stripe manquante.' });
      }

      try {
        const event = stripe.webhooks.constructEvent(req.body, signature, webhookSecret);
        console.info(`Stripe webhook verified: ${event.type} (${event.id})`);
        return res.json({ received: true, type: event.type });
      } catch (err) {
        console.error('Stripe webhook signature failure:', err);
        return res.status(400).json({ error: 'Signature webhook invalide.' });
      }
    }
  );

  app.use(express.json({ limit: '100kb' }));

  const aiLimiter = createRateLimiter({ windowMs: 5 * 60 * 1000, max: 20 });
  const mailLimiter = createRateLimiter({ windowMs: 10 * 60 * 1000, max: 10 });
  const sentAlertKeys = new Set<string>();

  // Health & config status (safe booleans only)
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      geminiConfigured: Boolean(getGeminiClient()),
      stripeConfigured: Boolean(getStripeClient()),
      emailConfigured: isEmailConfigured(),
      mapsConfigured: Boolean(
        process.env.GOOGLE_MAPS_PLATFORM_KEY?.trim() &&
          process.env.GOOGLE_MAPS_PLATFORM_KEY !== 'YOUR_API_KEY'
      ),
      firebaseProjectId: fbConfig?.projectId || null,
    });
  });

  // --- SERVER-VERIFIED SESSION & ADMIN ---
  app.get('/api/auth/session', requireAuth, (req: AuthedRequest, res: Response) => {
    return res.json({
      uid: req.authUser!.uid,
      email: req.authUser!.email || null,
      emailVerified: Boolean(req.authUser!.emailVerified),
      isAdmin: Boolean(req.authUser!.isAdmin),
    });
  });

  app.get('/api/admin/overview', requireAuth, requireAdmin, (_req: AuthedRequest, res: Response) => {
    return res.json({
      ok: true,
      firebaseProjectId: fbConfig?.projectId || null,
      firestoreDatabaseId: fbConfig?.firestoreDatabaseId || '(default)',
      storageBucket: (fbConfig as { storageBucket?: string } | null)?.storageBucket || null,
      geminiConfigured: Boolean(getGeminiClient()),
      stripeConfigured: Boolean(getStripeClient()),
      stripeWebhookConfigured: Boolean(process.env.STRIPE_WEBHOOK_SECRET?.trim()),
      emailConfigured: isEmailConfigured(),
      mapsConfigured: Boolean(
        process.env.GOOGLE_MAPS_PLATFORM_KEY?.trim() &&
          process.env.GOOGLE_MAPS_PLATFORM_KEY !== 'YOUR_API_KEY'
      ),
      adminAllowlistCount: getAdminEmailAllowlist().size,
    });
  });

  // --- SERVER-SIDE DOCUMENT / CV VALIDATION ---
  const docLimiter = createRateLimiter({ windowMs: 10 * 60 * 1000, max: 30 });
  app.post('/api/documents/validate', requireAuth, docLimiter, (req: AuthedRequest, res: Response) => {
    const result = validateUploadedDocumentPayload({
      uid: req.authUser!.uid,
      fileName: req.body?.fileName,
      mimeType: req.body?.mimeType,
      sizeBytes: req.body?.sizeBytes,
      magicBase64: req.body?.magicBase64,
      scope: req.body?.scope,
      recruiterId: req.body?.recruiterId,
    });

    if (!result.valid) {
      return res.status(400).json({ error: result.error || 'Fichier non valide.' });
    }

    return res.json({
      valid: true,
      sanitizedName: result.sanitizedName,
      storagePath: result.storagePath,
    });
  });

  // --- GEMINI AI ROUTES ---
  app.post('/api/ai/cover-letter', requireAuth, aiLimiter, async (req: AuthedRequest, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: "L'assistant IA Gemini n'est pas configuré sur le serveur (GEMINI_API_KEY manquante).",
      });
    }

    const jobDescription = sanitizeInputText(req.body?.jobDescription, 4000);
    const candidateProfile = sanitizeInputText(req.body?.candidateProfile, 2500);
    const jobTitle = sanitizeInputText(req.body?.jobTitle, 180);
    const companyName = sanitizeInputText(req.body?.companyName, 160);

    if (jobDescription.length < 15) {
      return res.status(400).json({
        error: "Veuillez fournir une description d'offre d'au moins 15 caractères.",
      });
    }

    try {
      const prompt = `Tu es un expert en recrutement dans l'hôtellerie, les cafés et la restauration (CHR) au Maroc et à l'international.
Rédige une lettre de motivation professionnelle, percutante et personnalisée en français (220 à 320 mots), sans placeholders entre crochets sauf si aucune information n'est disponible.
Poste visé : ${jobTitle || 'Non précisé'}
Établissement : ${companyName || 'Non précisé'}
Profil du candidat : ${candidateProfile || 'Candidat motivé du secteur CHR'}
Description de l'offre :
${jobDescription}

Retourne uniquement le texte de la lettre prêt à envoyer.`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
      });

      const text = response.text?.trim();
      if (!text) {
        return res.status(502).json({ error: "La réponse générée par l'IA est vide." });
      }
      return res.json({ text });
    } catch (err) {
      console.error('Gemini cover-letter error:', err);
      return res.status(502).json({
        error: "Erreur lors de l'appel à Gemini API. Veuillez réessayer.",
      });
    }
  });

  app.post('/api/ai/improve-cv', requireAuth, aiLimiter, async (req: AuthedRequest, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: "L'assistant IA Gemini n'est pas configuré sur le serveur (GEMINI_API_KEY manquante).",
      });
    }

    const cvText = sanitizeInputText(req.body?.cvText, 6000);
    const targetRole = sanitizeInputText(req.body?.targetRole, 150);
    const skills = Array.isArray(req.body?.skills)
      ? req.body.skills.slice(0, 20).map((s: unknown) => sanitizeInputText(s, 50)).filter(Boolean)
      : [];

    if (cvText.length < 20) {
      return res.status(400).json({
        error: 'Veuillez saisir un résumé de parcours ou un contenu de CV d’au moins 20 caractères.',
      });
    }

    try {
      const prompt = `Tu es un coach carrière spécialisé en hôtellerie, cafés et restauration (Maroc et international).
Analyse le profil/CV suivant et propose :
1. Une version améliorée et percutante de la présentation professionnelle.
2. Les mots-clés clés du secteur CHR (ex: HACCP, service en salle, gestion des stocks, latte art, brigade) à ajouter.
3. 4 améliorations concrètes et actionnables adaptées au poste visé (${targetRole || 'Poste en restauration / café'}).

Compétences actuelles : ${skills.join(', ') || 'Non renseignées'}
Contenu du CV :
${cvText}

Réponds en français structuré, clair et sans balises Markdown complexes excessives.`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
      });

      const text = response.text?.trim();
      if (!text) {
        return res.status(502).json({ error: "L'IA n'a retourné aucune suggestion." });
      }
      return res.json({ text });
    } catch (err) {
      console.error('Gemini improve-cv error:', err);
      return res.status(502).json({
        error: "Erreur lors de l'analyse du CV par Gemini.",
      });
    }
  });

  app.post('/api/ai/correct-job', requireAuth, aiLimiter, async (req: AuthedRequest, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: "L'assistant IA Gemini n'est pas configuré sur le serveur (GEMINI_API_KEY manquante).",
      });
    }

    const description = sanitizeInputText(req.body?.description, 6000);
    const title = sanitizeInputText(req.body?.title, 180);

    if (description.length < 20) {
      return res.status(400).json({
        error: "La description à corriger doit contenir au moins 20 caractères.",
      });
    }

    try {
      const prompt = `Tu es un rédacteur RH expert dans l'hôtellerie et la restauration au Maroc.
Corrige l'orthographe, améliore la clarté et structure de manière attractive cette description d'offre d'emploi sans inventer de fausses conditions salariales ou avantages non mentionnés.
Titre du poste : ${title || 'Non précisé'}
Texte initial :
${description}

Retourne uniquement la description corrigée et prête à publier.`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
      });

      const text = response.text?.trim();
      if (!text) {
        return res.status(502).json({ error: 'Réponse IA vide.' });
      }
      return res.json({ text });
    } catch (err) {
      console.error('Gemini correct-job error:', err);
      return res.status(502).json({ error: "Erreur lors de l'amélioration de l'offre." });
    }
  });

  app.post('/api/ai/generate-job-ad', requireAuth, aiLimiter, async (req: AuthedRequest, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: "L'assistant IA Gemini n'est pas configuré sur le serveur (GEMINI_API_KEY manquante).",
      });
    }

    const title = sanitizeInputText(req.body?.title, 180);
    const companyName = sanitizeInputText(req.body?.companyName, 160);
    const city = sanitizeInputText(req.body?.city, 100);
    const contractType = sanitizeInputText(req.body?.contractType, 50);
    const notes = sanitizeInputText(req.body?.notes, 1500);

    if (!title) {
      return res.status(400).json({ error: "Le titre du poste est requis pour générer l'annonce." });
    }

    try {
      const prompt = `Génère une offre d'emploi professionnelle en français pour un établissement Café/Resto/Hôtel au Maroc.
Poste : ${title}
Établissement : ${companyName || 'Établissement'}
Ville : ${city || 'Maroc'}
Contrat : ${contractType || 'CDI'}
Notes du recruteur : ${notes || 'Aucune note supplémentaire'}

Structure attendue :
- Présentation brève du poste
- Missions principales (liste à puces)
- Profil recherché et qualités
- Ce que nous offrons

Réponds uniquement avec le texte de l'annonce prêt à être publié.`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
      });

      const text = response.text?.trim();
      if (!text) {
        return res.status(502).json({ error: 'Réponse IA vide.' });
      }
      return res.json({ text });
    } catch (err) {
      console.error('Gemini generate-job-ad error:', err);
      return res.status(502).json({ error: "Erreur lors de la génération de l'annonce." });
    }
  });

  app.post('/api/ai/recommend-jobs', requireAuth, aiLimiter, async (req: AuthedRequest, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: "L'assistant IA Gemini n'est pas configuré sur le serveur (GEMINI_API_KEY manquante).",
      });
    }

    const profileSummary = sanitizeInputText(req.body?.profileSummary, 2500);
    const jobs = Array.isArray(req.body?.jobs) ? req.body.jobs.slice(0, 20) : [];

    if (jobs.length === 0) {
      return res.status(400).json({
        error: 'Aucune offre publiée disponible pour calculer des recommandations.',
      });
    }

    const compactJobs = jobs.map((j: Record<string, unknown>) => ({
      id: sanitizeInputText(j.id, 128),
      title: sanitizeInputText(j.title, 120),
      city: sanitizeInputText(j.city, 80),
      sector: sanitizeInputText(j.sector, 80),
      contractType: sanitizeInputText(j.contractType, 40),
      experienceLevel: sanitizeInputText(j.experienceLevel, 60),
    }));

    try {
      const prompt = `Tu es un moteur de matching emploi CHR.
Profil candidat : ${profileSummary || 'Candidat en hôtellerie-restauration'}
Liste réelle des offres publiées (JSON) :
${JSON.stringify(compactJobs)}

Sélectionne jusqu'à 3 offres maximum EXCLUSIVEMENT parmi les IDs fournis ci-dessus et explique brièvement pourquoi chacune correspond au profil. Réponds en JSON strict avec la forme :
{"recommendations":[{"jobId":"...","reason":"..."}]}`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: { responseMimeType: 'application/json' },
      });

      const raw = response.text?.trim();
      if (!raw) {
        return res.status(502).json({ error: 'Réponse IA vide.' });
      }
      const parsed = JSON.parse(raw) as {
        recommendations?: Array<{ jobId: string; reason: string }>;
      };
      const validIds = new Set(compactJobs.map((j: { id: string }) => j.id));
      const safeRecs = (parsed.recommendations || []).filter((r) => validIds.has(r.jobId));
      return res.json({ recommendations: safeRecs });
    } catch (err) {
      console.error('Gemini recommend-jobs error:', err);
      return res.status(502).json({
        error: 'Erreur lors de la génération des recommandations.',
      });
    }
  });

  // --- EMAIL ALERTS & CONTACT ROUTES ---
  app.post(
    '/api/notifications/send-alert-email',
    requireAuth,
    mailLimiter,
    async (req: AuthedRequest, res: Response) => {
      const to = sanitizeInputText(req.body?.email, 200);
      const alertId = sanitizeInputText(req.body?.alertId, 128);
      const keyword = sanitizeInputText(req.body?.keyword, 150);
      const city = sanitizeInputText(req.body?.city, 100);
      const unsubscribeToken = sanitizeInputText(req.body?.unsubscribeToken, 128);
      const matchingCount = Number(req.body?.matchingCount || 0);

      if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
        return res.status(400).json({ error: 'Adresse email destinataire invalide.' });
      }
      if (!alertId || !keyword) {
        return res.status(400).json({ error: "Identifiant d'alerte ou mot-clé manquant." });
      }

      if (!isEmailConfigured()) {
        return res.status(503).json({
          configured: false,
          error:
            "Le serveur d'envoi d'e-mails (SMTP ou RESEND_API_KEY) n'est pas encore configuré. Votre alerte reste active dans votre tableau de bord in-app.",
        });
      }

      const dayBucket = new Date().toISOString().slice(0, 10);
      const dedupeKey = `${req.authUser?.uid}:${alertId}:${dayBucket}`;
      if (sentAlertKeys.has(dedupeKey)) {
        return res.status(409).json({
          error: 'Un e-mail de test ou de rappel pour cette alerte a déjà été envoyé aujourd’hui.',
        });
      }

      const appBaseUrl =
        process.env.APP_URL?.trim() || `${req.protocol}://${req.get('host')}`;
      const unsubUrl = `${appBaseUrl}/candidates?unsubscribe=${encodeURIComponent(unsubscribeToken)}`;

      try {
        const result = await sendEmailMessage({
          to,
          subject: `Alerte Emploi Café & Resto : ${keyword} (${city || 'Maroc'})`,
          text: `Bonjour,\n\nVotre alerte emploi "${keyword}" (${city || 'Toutes les villes'}) est active.\nOffres correspondantes actuelles : ${matchingCount}.\n\nConsulter les offres : ${appBaseUrl}/jobs\nSe désabonner : ${unsubUrl}`,
          html: `<div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;border:1px solid #e7e7e7;border-radius:12px;">
            <h2 style="color:#e63946;margin-top:0;">L'Emploi Café & Resto</h2>
            <p>Votre alerte emploi pour <strong>${escapeHtml(keyword)}</strong> (${escapeHtml(city || 'Toutes les villes')}) est bien enregistrée.</p>
            <p>Offres actuellement correspondantes : <strong>${matchingCount}</strong>.</p>
            <p><a href="${escapeHtml(appBaseUrl)}/jobs" style="display:inline-block;background:#e63946;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:600;">Voir les offres</a></p>
            <hr style="border:none;border-top:1px solid #eee;margin:24px 0;" />
            <p style="font-size:12px;color:#6d6d6d;">Pour gérer ou désactiver cette alerte : <a href="${escapeHtml(unsubUrl)}">Se désabonner</a></p>
          </div>`,
        });

        sentAlertKeys.add(dedupeKey);
        return res.json({ sent: true, provider: result.provider, messageId: result.id });
      } catch (err) {
        console.error('Send alert email error:', err);
        return res.status(502).json({
          error: err instanceof Error ? err.message : "Échec de l'envoi de l'e-mail.",
        });
      }
    }
  );

  app.post('/api/contact', mailLimiter, async (req: Request, res: Response) => {
    const name = sanitizeInputText(req.body?.name, 120);
    const email = sanitizeInputText(req.body?.email, 200);
    const subject = sanitizeInputText(req.body?.subject, 180);
    const message = sanitizeInputText(req.body?.message, 3000);

    if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || message.length < 10) {
      return res.status(400).json({
        error: 'Veuillez renseigner un nom, un email valide et un message d’au moins 10 caractères.',
      });
    }

    if (!isEmailConfigured()) {
      return res.status(503).json({
        configured: false,
        error:
          "Le relais d'e-mails serveur (RESEND_API_KEY ou SMTP) n'est pas encore configuré. Contactez-nous directement à contact@emploicaferesto.ma.",
      });
    }

    const supportInbox = process.env.EMAIL_FROM?.trim() || 'contact@emploicaferesto.ma';
    try {
      await sendEmailMessage({
        to: supportInbox,
        subject: `[Contact] ${subject || 'Demande utilisateur'} — ${name}`,
        text: `De: ${name} <${email}>\n\n${message}`,
        html: `<p><strong>De :</strong> ${escapeHtml(name)} (${escapeHtml(email)})</p><p><strong>Sujet :</strong> ${escapeHtml(subject)}</p><p>${escapeHtml(message).replace(/\n/g, '<br/>')}</p>`,
      });
      return res.json({ sent: true });
    } catch (err) {
      console.error('Contact form email error:', err);
      return res.status(502).json({ error: "Impossible d'envoyer le message pour le moment." });
    }
  });

  // --- STRIPE MONETIZATION & PLANS ---
  app.get('/api/billing/plans', (_req, res) => {
    res.json({
      stripeConfigured: Boolean(getStripeClient()),
      paymentMethodsNote:
        'Cartes bancaires internationales et cartes marocaines CMI compatibles e-commerce (via Stripe).',
      plans: PLAN_CATALOG,
    });
  });

  app.post('/api/billing/checkout', requireAuth, async (req: AuthedRequest, res: Response) => {
    const planId = sanitizeInputText(req.body?.planId, 50);
    const plan = PLAN_CATALOG.find((p) => p.id === planId && p.priceEur > 0);
    if (!plan) {
      return res.status(400).json({ error: 'Forfait payant invalide.' });
    }

    const stripe = getStripeClient();
    if (!stripe) {
      return res.status(503).json({
        configured: false,
        error:
          "Le paiement en ligne Stripe n'est pas configuré sur ce serveur (STRIPE_SECRET_KEY manquante). Aucune transaction n'est simulée.",
      });
    }

    const appBaseUrl = process.env.APP_URL?.trim() || `${req.protocol}://${req.get('host')}`;
    const isOneTime = plan.id === 'sponsored_job';

    try {
      const session = await stripe.checkout.sessions.create({
        mode: isOneTime ? 'payment' : 'subscription',
        customer_email: req.authUser?.email || undefined,
        client_reference_id: req.authUser?.uid,
        metadata: {
          uid: req.authUser?.uid || '',
          planId: plan.id,
        },
        line_items: [
          {
            price_data: {
              currency: 'mad',
              unit_amount: plan.priceMad * 100,
              ...(isOneTime ? {} : { recurring: { interval: 'month' as const } }),
              product_data: {
                name: `L'Emploi Café & Resto — ${plan.name}`,
              },
            },
            quantity: 1,
          },
        ],
        success_url: `${appBaseUrl}/companies?checkout=success&session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${appBaseUrl}/pricing?checkout=cancel`,
      });

      return res.json({ url: session.url, sessionId: session.id });
    } catch (err) {
      console.error('Stripe checkout error:', err);
      return res.status(502).json({
        error: err instanceof Error ? err.message : 'Erreur lors de la création de la session Stripe.',
      });
    }
  });

  // Dynamic robots.txt & sitemap.xml
  app.get('/robots.txt', (req, res) => {
    const base = process.env.APP_URL?.trim() || `${req.protocol}://${req.get('host')}`;
    res.type('text/plain').send(`User-agent: *
Allow: /
Allow: /jobs
Allow: /about
Allow: /contact
Allow: /pricing
Allow: /faq
Allow: /terms
Allow: /privacy
Allow: /cookies

Disallow: /candidates
Disallow: /companies
Disallow: /login
Disallow: /forgot-password
Disallow: /create-profile
Disallow: /candidate-profile
Disallow: /api/

Sitemap: ${base}/sitemap.xml
`);
  });

  app.get('/sitemap.xml', (req, res) => {
    const base = process.env.APP_URL?.trim() || `${req.protocol}://${req.get('host')}`;
    const routes = [
      { path: '/', freq: 'daily', prio: '1.0' },
      { path: '/jobs', freq: 'hourly', prio: '0.9' },
      { path: '/pricing', freq: 'weekly', prio: '0.8' },
      { path: '/about', freq: 'monthly', prio: '0.6' },
      { path: '/contact', freq: 'monthly', prio: '0.6' },
      { path: '/faq', freq: 'monthly', prio: '0.6' },
      { path: '/terms', freq: 'yearly', prio: '0.3' },
      { path: '/privacy', freq: 'yearly', prio: '0.3' },
      { path: '/cookies', freq: 'yearly', prio: '0.3' },
    ];
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${routes
  .map(
    (r) => `  <url>
    <loc>${escapeHtml(base + r.path)}</loc>
    <changefreq>${r.freq}</changefreq>
    <priority>${r.prio}</priority>
  </url>`
  )
  .join('\n')}
</urlset>`;
    res.type('application/xml').send(xml);
  });

  // Vite or Production Static
  if (process.env.NODE_ENV !== 'production') {
    const hmrDisabled =
      process.env.DISABLE_HMR === 'true' ||
      Boolean(process.env.APP_URL?.includes('run.app'));

    if (hmrDisabled) {
      app.get('/@vite/client', (_req, res) => {
        res.type('application/javascript').send(`import "/node_modules/vite/dist/client/env.mjs";
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    style.remove();
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url) {
  return url;
}
export class ErrorOverlay extends HTMLElement {}
`);
      });
    }

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: hmrDisabled ? false : { server: httpServer },
        watch: hmrDisabled || process.env.DISABLE_HMR === 'true' ? null : {},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
