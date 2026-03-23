import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { plaidClient } from "@/lib/plaid";
import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";

export async function POST(request: Request) {
  const cookieStore = await cookies();
  const username = cookieStore.get("session_user")?.value;

  if (!username) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const { public_token } = await request.json();

  const exchangeResponse = await plaidClient.itemPublicTokenExchange({
    public_token,
  });

  const accessToken = exchangeResponse.data.access_token;
  const itemId = exchangeResponse.data.item_id;

  await db
    .update(users)
    .set({ plaidAccessToken: accessToken, plaidItemId: itemId })
    .where(eq(users.username, username));

  return NextResponse.json({ success: true });
}
