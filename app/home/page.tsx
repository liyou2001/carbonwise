import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { users, transactions } from "@/db/schema";
import { eq, and, isNull, gt } from "drizzle-orm";
import { batchCalculateCarbonFootprint } from "@/lib/carbon";
import PlaidConnect from "@/app/components/PlaidConnect";

export default async function HomePage() {
  const cookieStore = await cookies();
  const sessionUser = cookieStore.get("session_user");

  if (!sessionUser) {
    redirect("/");
  }

  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.username, sessionUser.value))
    .limit(1);

  if (!user) redirect("/");

  if (user.plaidAccessToken) {
    // Find spending transactions missing CO2e and calculate them on page load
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
  }

  // Load all transactions (now with CO2e populated) from DB
  const existingTransactions = user.plaidAccessToken
    ? await db
        .select()
        .from(transactions)
        .where(eq(transactions.userId, user.id))
        .orderBy(transactions.date)
    : [];

  return (
    <main className="min-h-screen flex flex-col items-center justify-start bg-gray-50 px-4 py-16 gap-10">
      <div className="text-center">
        <h1 className="text-3xl font-bold text-gray-900">Home</h1>
        <p className="text-gray-500 mt-2">Welcome, {user.username}!</p>
      </div>
      <PlaidConnect
        initialTransactions={existingTransactions}
        hasLinkedAccount={!!user.plaidAccessToken}
      />
    </main>
  );
}
