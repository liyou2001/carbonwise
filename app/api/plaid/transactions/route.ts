import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { plaidClient } from "@/lib/plaid";
import { batchCalculateCarbonFootprint } from "@/lib/carbon";
import { db } from "@/db";
import { users, transactions } from "@/db/schema";
import { eq, and, isNull, gt } from "drizzle-orm";

export async function GET() {
  const cookieStore = await cookies();
  const username = cookieStore.get("session_user")?.value;

  if (!username) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.username, username))
    .limit(1);

  if (!user) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  // Sync new transactions from Plaid if the user has a linked account
  if (user.plaidAccessToken) {
    const now = new Date();
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(now.getDate() - 30);

    const plaidResponse = await plaidClient.transactionsGet({
      access_token: user.plaidAccessToken,
      start_date: thirtyDaysAgo.toISOString().split("T")[0],
      end_date: now.toISOString().split("T")[0],
    });

    const plaidTxs = plaidResponse.data.transactions;

    if (plaidTxs.length > 0) {
      await db
        .insert(transactions)
        .values(
          plaidTxs.map((tx) => ({
            userId: user.id,
            plaidTransactionId: tx.transaction_id,
            name: tx.name,
            amount: tx.amount,
            date: tx.date,
            category:
              tx.personal_finance_category?.primary ?? tx.category?.[0] ?? null,
          }))
        )
        .onConflictDoNothing({ target: [transactions.name, transactions.amount, transactions.date] });
    }
  }

  // Find spending transactions (positive amount) with no carbon data yet
  const needsCo2e = await db
    .select()
    .from(transactions)
    .where(
      and(
        eq(transactions.userId, user.id),
        gt(transactions.amount, 0),
        isNull(transactions.co2e)
      )
    );

  if (needsCo2e.length > 0) {
    // Climatiq batch accepts up to 100 items at a time
    const BATCH_SIZE = 100;
    for (let i = 0; i < needsCo2e.length; i += BATCH_SIZE) {
      const batch = needsCo2e.slice(i, i + BATCH_SIZE);
      const results = await batchCalculateCarbonFootprint(
        batch.map((tx) => ({ amount: tx.amount, date: tx.date, category: tx.category }))
      );
      for (let j = 0; j < batch.length; j++) {
        const { co2e, co2eUnit } = results[j];
        if (co2e !== null) {
          await db
            .update(transactions)
            .set({ co2e, co2eUnit })
            .where(eq(transactions.id, batch[j].id));
        }
      }
    }
  }

  // Return all stored transactions for this user, newest first
  const stored = await db
    .select()
    .from(transactions)
    .where(eq(transactions.userId, user.id))
    .orderBy(transactions.date);

  return NextResponse.json({ transactions: stored });
}
