This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

### Database Setup

Generate and apply the database migrations to Supabase:

```bash
npm run db:generate   # creates SQL migration in /drizzle
npm run db:push       # applies it directly to Supabase
```

### Development Server

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Testing Webhooks (Plaid Sandbox)

1. Make sure ngrok is running and `NEXT_PUBLIC_APP_URL` in `.env.local` points to your ngrok URL.
2. Start the dev server: `npm run dev`
3. Connect a bank account via the UI to get an access token stored in the DB.
4. Fire a test webhook via Plaid's sandbox API:

```bash
curl -X POST https://sandbox.plaid.com/sandbox/item/fire_webhook \
  -H "Content-Type: application/json" \
  -d '{
    "client_id": "<PLAID_CLIENT_ID>",
    "secret": "<PLAID_SECRET>",
    "access_token": "<ACCESS_TOKEN>",
    "webhook_code": "DEFAULT_UPDATE",
    "webhook_type": "TRANSACTIONS"
  }'
```

Replace `<PLAID_CLIENT_ID>`, `<PLAID_SECRET>` with values from `.env.local`, and `<ACCESS_TOKEN>` with the `plaid_access_token` stored in the `users` table.

Plaid will POST to `<NEXT_PUBLIC_APP_URL>/api/plaid/webhook`, which ngrok forwards to your local server. New transactions will be synced and CO₂e calculated automatically.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
