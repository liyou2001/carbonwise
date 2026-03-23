import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { plaidClient } from "@/lib/plaid";
import { CountryCode, Products } from "plaid";

export async function POST() {
  const cookieStore = await cookies();
  const username = cookieStore.get("session_user")?.value;

  if (!username) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

  const response = await plaidClient.linkTokenCreate({
    user: { client_user_id: username },
    client_name: "Carbon Calculator",
    products: [Products.Transactions],
    country_codes: [CountryCode.Us],
    language: "en",
    webhook: `${appUrl}/api/plaid/webhook`,
  });

  return NextResponse.json({ link_token: response.data.link_token });
}
