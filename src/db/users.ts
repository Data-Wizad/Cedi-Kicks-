import crypto from 'node:crypto';
import { desc, eq, sql } from 'drizzle-orm';
import { db } from './index.ts';
import { auditLogs, userActivityLogs, users } from './schema.ts';
import { toPublicUser } from '../lib/security.ts';

export function isConfiguredAdminEmail(email: string): boolean {
  const configured = (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  const defaultAdmins = new Set(['annordanso6919@gmail.com', ...configured]);
  return defaultAdmins.has(email.trim().toLowerCase());
}

export async function getUserById(id: number) {
  const rows = await db.select().from(users).where(eq(users.id, id)).limit(1);
  return rows[0] ?? null;
}

export async function getUserByEmail(email: string) {
  const normalized = email.trim().toLowerCase();
  const rows = await db
    .select()
    .from(users)
    .where(sql`LOWER(${users.email}) = ${normalized}`)
    .limit(1);
  return rows[0] ?? null;
}

export async function getOrCreateUser(uid: string, email: string, displayName?: string | null) {
  try {
    const existingByUid = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    if (existingByUid.length > 0) {
      const current = existingByUid[0];
      const shouldPromote = isConfiguredAdminEmail(email) && current.role !== 'admin';
      if (shouldPromote || (displayName && displayName !== current.displayName) || email !== current.email) {
        const updated = await db
          .update(users)
          .set({
            email,
            displayName: displayName ?? current.displayName,
            role: shouldPromote ? 'admin' : current.role,
            updatedAt: new Date(),
          })
          .where(eq(users.id, current.id))
          .returning();
        return updated[0];
      }
      return current;
    }

    // Check if an account already exists with this email (e.g. registered via email/password first)
    const existingByEmail = await getUserByEmail(email);
    if (existingByEmail) {
      const shouldPromote = isConfiguredAdminEmail(email) && existingByEmail.role !== 'admin';
      const updated = await db
        .update(users)
        .set({
          displayName: displayName ?? existingByEmail.displayName,
          role: shouldPromote ? 'admin' : existingByEmail.role,
          updatedAt: new Date(),
        })
        .where(eq(users.id, existingByEmail.id))
        .returning();
      return updated[0];
    }

    // Only configured admin emails receive admin role automatically; all others start as standard 'user'
    const role = isConfiguredAdminEmail(email) ? 'admin' : 'user';

    const inserted = await db
      .insert(users)
      .values({
        uid,
        email: email.trim().toLowerCase(),
        displayName: displayName ?? null,
        role,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: email.trim().toLowerCase(),
          displayName: displayName ?? null,
          updatedAt: new Date(),
        },
      })
      .returning();

    return inserted[0];
  } catch (error) {
    console.error('Database query failed in getOrCreateUser:', error);
    throw new Error('Failed to synchronize user account.', { cause: error });
  }
}

export async function createPasswordUser(params: {
  email: string;
  displayName: string;
  passwordHash: string;
}) {
  const normalizedEmail = params.email.trim().toLowerCase();
  const uid = `local_${crypto.randomUUID()}`;
  // Standard registration ALWAYS creates a read-only 'user' account
  const role = 'user';

  const inserted = await db
    .insert(users)
    .values({
      uid,
      email: normalizedEmail,
      displayName: params.displayName.trim(),
      role,
      passwordHash: params.passwordHash,
      lastLoginAt: new Date(),
      loginCount: 1,
    })
    .returning();

  return inserted[0];
}

export async function getAdminBootstrapStatus() {
  const envPasscodeSet = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0);
  if (envPasscodeSet) {
    return { needsAdminPasswordSetup: false, adminEmail: null as string | null };
  }

  const adminRows = await db
    .select()
    .from(users)
    .where(eq(users.role, 'admin'))
    .orderBy(users.id);

  const anyHasPassword = adminRows.some((u) => Boolean(u.passwordHash));
  if (anyHasPassword) {
    return { needsAdminPasswordSetup: false, adminEmail: null as string | null };
  }

  const primaryAdmin = adminRows[0];
  return {
    needsAdminPasswordSetup: true,
    adminEmail: primaryAdmin?.email ?? 'annordanso6919@gmail.com',
  };
}

export async function claimInitialAdminPassword(email: string, passwordHash: string) {
  const status = await getAdminBootstrapStatus();
  if (!status.needsAdminPasswordSetup) {
    return { ok: false as const, error: 'Admin password setup has already been completed or configured.' };
  }

  const normalized = email.trim().toLowerCase();
  if (!isConfiguredAdminEmail(normalized)) {
    return { ok: false as const, error: 'Only the designated administrator email can claim initial setup.' };
  }

  const existing = await getUserByEmail(normalized);
  if (existing) {
    const [updated] = await db
      .update(users)
      .set({
        passwordHash,
        role: 'admin',
        updatedAt: new Date(),
      })
      .where(eq(users.id, existing.id))
      .returning();
    return { ok: true as const, user: updated };
  }

  const [created] = await db
    .insert(users)
    .values({
      uid: `local_admin_${crypto.randomUUID()}`,
      email: normalized,
      displayName: 'Cedi Kicks Administrator',
      role: 'admin',
      passwordHash,
    })
    .returning();

  return { ok: true as const, user: created };
}

export async function recordUserLogin(userId: number) {
  const [updated] = await db
    .update(users)
    .set({
      lastLoginAt: new Date(),
      loginCount: sql`${users.loginCount} + 1`,
      updatedAt: new Date(),
    })
    .where(eq(users.id, userId))
    .returning();
  return updated ?? null;
}

export async function recordUserActivity(entry: {
  userId: number;
  eventType: string;
  section: string;
  detail: string;
  ipAddress?: string | null;
}) {
  try {
    await db.insert(userActivityLogs).values({
      userId: entry.userId,
      eventType: entry.eventType,
      section: entry.section,
      detail: entry.detail,
      ipAddress: entry.ipAddress ?? null,
    });
  } catch (error) {
    console.error('Failed to record user activity:', error);
  }
}

export async function getUserUsageSummary(userId: number, isAdmin: boolean) {
  const [activities, adminAudits] = await Promise.all([
    db
      .select()
      .from(userActivityLogs)
      .where(eq(userActivityLogs.userId, userId))
      .orderBy(desc(userActivityLogs.createdAt))
      .limit(100),
    isAdmin
      ? db
          .select()
          .from(auditLogs)
          .where(eq(auditLogs.userId, userId))
          .orderBy(desc(auditLogs.createdAt))
          .limit(50)
      : Promise.resolve([]),
  ]);

  const byEventType: Record<string, number> = {};
  const bySection: Record<string, number> = {};

  for (const act of activities) {
    byEventType[act.eventType] = (byEventType[act.eventType] || 0) + 1;
    bySection[act.section] = (bySection[act.section] || 0) + 1;
  }

  return {
    totalRecordedActions: activities.length,
    pageViews: byEventType.page_view || 0,
    exportsCount: byEventType.export || 0,
    searchesCount: byEventType.search || 0,
    signInsRecorded: byEventType.sign_in || 0,
    mfaVerifications: byEventType.mfa_verified || 0,
    datasetEditsCount: adminAudits.length,
    sectionBreakdown: Object.entries(bySection)
      .map(([section, count]) => ({ section, count }))
      .sort((a, b) => b.count - a.count),
    recentActivities: activities.slice(0, 25),
    recentAdminEdits: adminAudits.slice(0, 15).map((a) => ({
      id: a.id,
      action: a.action,
      entityType: a.entityType,
      summary: a.summary,
      createdAt: a.createdAt,
    })),
  };
}

export async function getAllUsers() {
  try {
    const rows = await db.select().from(users).orderBy(users.id);
    return rows.map((r) => toPublicUser(r));
  } catch (error) {
    console.error('Database query failed in getAllUsers:', error);
    throw new Error('Unable to load users.', { cause: error });
  }
}

export async function updateUserRole(userId: number, role: 'user' | 'admin') {
  try {
    const existing = await getUserById(userId);
    if (!existing) return null;
    if (isConfiguredAdminEmail(existing.email) && role !== 'admin') {
      throw new Error('Primary configured administrator cannot be demoted.');
    }
    const updated = await db
      .update(users)
      .set({ role, updatedAt: new Date() })
      .where(eq(users.id, userId))
      .returning();
    return updated[0] ? toPublicUser(updated[0]) : null;
  } catch (error) {
    console.error('Database query failed in updateUserRole:', error);
    throw error;
  }
}
