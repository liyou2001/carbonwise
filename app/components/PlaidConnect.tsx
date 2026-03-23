"use client";

import { useCallback, useState } from "react";
import { usePlaidLink } from "react-plaid-link";

type Transaction = {
  id: number;
  plaidTransactionId: string | null;
  name: string;
  amount: number;
  date: string;
  category?: string | null;
  co2e?: number | null;
  co2eUnit?: string | null;
};

type Props = {
  initialTransactions: Transaction[];
  hasLinkedAccount: boolean;
};

export default function PlaidConnect({ initialTransactions, hasLinkedAccount }: Props) {
  const [linkToken, setLinkToken] = useState<string | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>(initialTransactions);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fetching, setFetching] = useState(false);
  const [linked, setLinked] = useState(hasLinkedAccount);
  const [unlinking, setUnlinking] = useState(false);

  async function openPlaid() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/plaid/create-link-token", { method: "POST" });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      setLinkToken(data.link_token);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to start Plaid");
      setLoading(false);
    }
  }

  const onSuccess = useCallback(async (publicToken: string) => {
    setLoading(true);
    setError(null);
    try {
      const exchange = await fetch("/api/plaid/exchange-token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ public_token: publicToken }),
      });
      const exchangeData = await exchange.json();
      if (exchangeData.error) throw new Error(exchangeData.error);

      setLinked(true);
      await loadTransactions();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to link account");
    } finally {
      setLoading(false);
      setLinkToken(null);
    }
  }, []);

  const onExit = useCallback(() => {
    setLinkToken(null);
    setLoading(false);
  }, []);

  async function unlinkAccount() {
    if (!confirm("Unlink bank account and delete all transactions?")) return;
    setUnlinking(true);
    setError(null);
    try {
      const res = await fetch("/api/plaid/unlink", { method: "POST" });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      setTransactions([]);
      setLinked(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to unlink account");
    } finally {
      setUnlinking(false);
    }
  }

  async function loadTransactions() {
    setFetching(true);
    setError(null);
    try {
      const res = await fetch("/api/plaid/transactions");
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      setTransactions(data.transactions);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to fetch transactions");
    } finally {
      setFetching(false);
    }
  }

  const { open, ready } = usePlaidLink({
    token: linkToken ?? "",
    onSuccess,
    onExit,
  });

  // Auto-open Plaid Link once we have a token
  if (linkToken && ready) {
    open();
  }

  return (
    <div className="flex flex-col items-center gap-6 w-full max-w-2xl">
      <button
        onClick={openPlaid}
        disabled={loading || fetching}
        className="bg-blue-600 text-white rounded-md px-6 py-2 text-sm font-medium hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
      >
        {loading ? "Connecting..." : "Connect Bank Account"}
      </button>

      {linked && !loading && (
        <div className="flex items-center gap-4">
          <button
            onClick={loadTransactions}
            disabled={fetching || unlinking}
            className="text-sm text-blue-600 hover:underline disabled:opacity-50"
          >
            {fetching ? "Loading..." : "Refresh transactions"}
          </button>
          <button
            onClick={unlinkAccount}
            disabled={fetching || unlinking}
            className="text-sm text-red-600 hover:underline disabled:opacity-50"
          >
            {unlinking ? "Unlinking..." : "Unlink bank account"}
          </button>
        </div>
      )}

      {error && (
        <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-md px-3 py-2">
          {error}
        </p>
      )}

      {fetching && (
        <p className="text-sm text-gray-500">Fetching transactions...</p>
      )}

      {transactions.length === 0 && !fetching && (
        <p className="text-sm text-gray-500">No transactions found in the last 30 days.</p>
      )}

      {transactions.length > 0 && (
        <div className="w-full">
          <h2 className="text-lg font-semibold text-gray-900 mb-3">
            Recent Transactions ({transactions.length})
          </h2>
          <div className="flex flex-col gap-2">
            {transactions.map((tx) => (
              <div
                key={tx.id}
                className="flex items-center justify-between bg-white border border-gray-200 rounded-lg px-4 py-3 shadow-sm"
              >
                <div>
                  <p className="text-sm font-medium text-gray-900">{tx.name}</p>
                  <p className="text-xs text-gray-500">
                    {tx.date} {tx.category ? `· ${tx.category}` : ""}
                  </p>
                  {tx.co2e != null && (
                    <p className="text-xs text-green-700 font-medium mt-0.5">
                      🌱 {tx.co2e.toFixed(3)} {tx.co2eUnit ?? "kg"} CO₂e
                    </p>
                  )}
                </div>
                <p
                  className={`text-sm font-semibold ${
                    tx.amount < 0 ? "text-green-600" : "text-red-600"
                  }`}
                >
                  {tx.amount < 0 ? "+" : "-"}${Math.abs(tx.amount).toFixed(2)}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
