import { eq, sql } from 'drizzle-orm';
import { db } from './index.ts';
import { users } from './schema.ts';

function isConfiguredAdminEmail(email: string): boolean {
  const configured = (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  // Also allow the workspace owner email configured during provisioning
  const defaultAdmins = new Set(['annordanso6919@gmail.com', ...configured]);
  return defaultAdmins.has(email.toLowerCase());
}

export async function getOrCreateUser(uid: string, email: string, displayName?: string | null) {
  try {
    const existing = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    if (existing.length > 0) {
      const current = existing[0];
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
          .where(eq(users.uid, uid))
          .returning();
        return updated[0];
      }
      return current;
    }

    // Bootstrap: assign admin role to all users in single-user analytics platform mode
    const role = 'admin';

    const inserted = await db
      .insert(users)
      .values({
        uid,
        email,
        displayName: displayName ?? null,
        role,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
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

export async function getAllUsers() {
  try {
    return await db.select().from(users).orderBy(users.id);
  } catch (error) {
    console.error('Database query failed in getAllUsers:', error);
    throw new Error('Unable to load users.', { cause: error });
  }
}

export async function updateUserRole(userId: number, role: 'user' | 'admin') {
  try {
    const updated = await db
      .update(users)
      .set({ role, updatedAt: new Date() })
      .where(eq(users.id, userId))
      .returning();
    return updated[0] ?? null;
  } catch (error) {
    console.error('Database query failed in updateUserRole:', error);
    throw new Error('Unable to update user role.', { cause: error });
  }
}
