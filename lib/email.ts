import { Resend } from "resend";

const resend = new Resend(process.env.RESEND_API_KEY);

type TransactionSummary = {
  name: string;
  amount: number;
  date: string;
  category?: string | null;
  co2e?: number | null;
  co2eUnit?: string | null;
};

export async function sendTransactionEmail(
  to: string,
  transactions: TransactionSummary[]
) {
  const totalCo2e = transactions.reduce((sum, tx) => sum + (tx.co2e ?? 0), 0);

  const rows = transactions
    .map(
      (tx) => `
      <tr>
        <td style="padding:8px 12px;border-bottom:1px solid #e5e7eb;">${tx.name}</td>
        <td style="padding:8px 12px;border-bottom:1px solid #e5e7eb;">${tx.date}</td>
        <td style="padding:8px 12px;border-bottom:1px solid #e5e7eb;">${tx.category ?? "—"}</td>
        <td style="padding:8px 12px;border-bottom:1px solid #e5e7eb;color:${tx.amount < 0 ? "#16a34a" : "#dc2626"}">
          ${tx.amount < 0 ? "+" : "-"}$${Math.abs(tx.amount).toFixed(2)}
        </td>
        <td style="padding:8px 12px;border-bottom:1px solid #e5e7eb;color:#15803d;">
          ${tx.co2e != null ? `🌱 ${tx.co2e.toFixed(3)} ${tx.co2eUnit ?? "kg"}` : "—"}
        </td>
      </tr>`
    )
    .join("");

  const html = `
    <div style="font-family:sans-serif;max-width:640px;margin:0 auto;color:#111827;">
      <h2 style="color:#1d4ed8;">🌍 New Transactions & Carbon Summary</h2>
      <p>You have <strong>${transactions.length}</strong> new transaction${transactions.length !== 1 ? "s" : ""}.</p>
      <table style="width:100%;border-collapse:collapse;font-size:14px;">
        <thead>
          <tr style="background:#f3f4f6;text-align:left;">
            <th style="padding:8px 12px;">Name</th>
            <th style="padding:8px 12px;">Date</th>
            <th style="padding:8px 12px;">Category</th>
            <th style="padding:8px 12px;">Amount</th>
            <th style="padding:8px 12px;">CO₂e</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
      ${
        totalCo2e > 0
          ? `<p style="margin-top:16px;">Total carbon footprint: <strong style="color:#15803d;">🌱 ${totalCo2e.toFixed(3)} kg CO₂e</strong></p>`
          : ""
      }
      <p style="margin-top:24px;font-size:12px;color:#6b7280;">This is an automated notification from your Carbon Calculator app.</p>
    </div>
  `;

  await resend.emails.send({
    from: process.env.EMAIL_FROM ?? "Carbon Calculator <onboarding@resend.dev>",
    to,
    subject: `${transactions.length} new transaction${transactions.length !== 1 ? "s" : ""} — Carbon Calculator`,
    html,
  });
}
