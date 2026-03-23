import { NextResponse } from "next/server";
import { plaidClient } from "@/lib/plaid";
import { batchCalculateCarbonFootprint } from "@/lib/carbon";
import { sendTransactionEmail } from "@/lib/email";
import { db } from "@/db";
import { users, transactions } from "@/db/schema";
import { eq, and, isNull, gt, inArray } from "drizzle-orm";

// Plaid webhook event types we care about
const SYNC_EVENTS = new Set([
  "INITIAL_UPDATE",
  "HISTORICAL_UPDATE",
  "DEFAULT_UPDATE",
]);

export async function POST(request: Request) {
  let body: {
    webhook_type: string;
    webhook_code: string;
    item_id: string;
    new_transactions?: number;
  };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const { webhook_type, webhook_code, item_id } = body;

  // Only handle transaction webhooks we care about
  if (webhook_type !== "TRANSACTIONS" || !SYNC_EVENTS.has(webhook_code)) {
    return NextResponse.json({ received: true });
  }

  // Find the user associated with this Plaid item
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.plaidItemId, item_id))
    .limit(1);

  if (!user?.plaidAccessToken) {
    return NextResponse.json({ error: "User not found for item_id" }, { status: 404 });
  }

  // Fetch latest 30 days of transactions from Plaid
  const now = new Date();
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(now.getDate() - 30);

  const plaidResponse = await plaidClient.transactionsGet({
    access_token: user.plaidAccessToken,
    start_date: thirtyDaysAgo.toISOString().split("T")[0],
    end_date: now.toISOString().split("T")[0],
  });

  const plaidTxs = plaidResponse.data.transactions;

  // Insert new transactions, skip duplicates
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

  // Calculate CO2e for any spending transactions missing it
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

  console.log(
    `[Plaid webhook] ${webhook_code} for item ${item_id}: synced ${plaidTxs.length} transactions, calculated CO2e for ${needsCo2e.length}`
  );

  // For initial/historical backfill: mark all as emailed so they're never sent
  if (webhook_code !== "DEFAULT_UPDATE") {
    await db
      .update(transactions)
      .set({ emailSent: true })
      .where(
        and(
          eq(transactions.userId, user.id),
          eq(transactions.emailSent, false)
        )
      );
    return NextResponse.json({ received: true });
  }

  // DEFAULT_UPDATE only: send email for new transactions
  const unsent = await db
    .select()
    .from(transactions)
    .where(
      and(
        eq(transactions.userId, user.id),
        eq(transactions.emailSent, false)
      )
    );

  if (unsent.length > 0 && user.email) {
    try {
      await sendTransactionEmail(user.email, unsent);
      await db
        .update(transactions)
        .set({ emailSent: true })
        .where(inArray(transactions.id, unsent.map((tx) => tx.id)));
      console.log(`[Plaid webhook] Sent email to ${user.email} for ${unsent.length} transactions`);
    } catch (e) {
      console.error("[Plaid webhook] Failed to send email:", e);
    }
  }

  return NextResponse.json({ received: true });
}
