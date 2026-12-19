import fs from 'node:fs';
import path from 'node:path';
import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth, type Auth } from 'firebase-admin/auth';

function resolveProjectId(): string | undefined {
  if (process.env['FIREBASE_PROJECT_ID']?.trim()) {
    return process.env['FIREBASE_PROJECT_ID'].trim();
  }
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as { projectId?: string };
      if (typeof parsed.projectId === 'string' && parsed.projectId.trim()) {
        return parsed.projectId.trim();
      }
    }
  } catch {
    // Ignore malformed optional config file on standalone installs
  }
  return undefined;
}

const projectId = resolveProjectId();

const adminApp =
  getApps().length > 0
    ? getApps()[0]
    : projectId
      ? initializeApp({ projectId })
      : null;

export const adminAuth: Auth | null = adminApp ? getAuth(adminApp) : null;

