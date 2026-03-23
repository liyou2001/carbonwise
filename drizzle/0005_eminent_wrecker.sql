ALTER TABLE "transactions" DROP CONSTRAINT "transactions_plaid_transaction_id_unique";--> statement-breakpoint
ALTER TABLE "transactions" ALTER COLUMN "plaid_transaction_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_name_amount_date_unique" UNIQUE("name","amount","date");