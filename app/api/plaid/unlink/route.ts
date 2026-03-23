import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { db } from "@/db";
import { users, transactions } from "@/db/schema";
import { eq } from "drizzle-orm";

export async function POST() {
  const cookieStore = await cookies();
  const username = cookieStore.get("session_user")?.value;

  if (!username) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const [user] = await db.select({ id: users.id }).from(users).where(eq(users.username, username));
  if (!user) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  await db.delete(transactions).where(eq(transactions.userId, user.id));
  await db
    .update(users)
    .set({ plaidAccessToken: null, plaidItemId: null })
    .where(eq(users.id, user.id));

  return NextResponse.json({ ok: true });
}
