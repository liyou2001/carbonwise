// US EPA USEEIO v2.0 spend-based emission factors (kg CO2e per USD)
// Source: https://www.epa.gov/land-research/us-environmentally-extended-input-output-useeio-technical-content
// Category -> kg CO2e per USD spent
const PLAID_CATEGORY_TO_KG_CO2E_PER_USD: Record<string, number> = {
  FOOD_AND_DRINK: 0.49,           // Food services and drinking places
  TRANSPORTATION: 0.53,           // Transit and ground passenger transportation
  TRAVEL: 0.35,                   // Accommodation
  SHOPS: 0.42,                    // Retail trade
  GENERAL_MERCHANDISE: 0.42,      // Retail trade
  RECREATION: 0.29,               // Amusement and recreation
  ENTERTAINMENT: 0.29,            // Performing arts and spectator sports
  PERSONAL_CARE: 0.25,            // Personal care services
  HEALTHCARE: 0.31,               // Ambulatory health care services
  EDUCATION: 0.22,                // Educational services
  HOME: 0.61,                     // Construction
  UTILITIES: 0.72,                // Electric power generation / utilities
  BANK_FEES: 0.12,                // Financial services
  GENERAL_SERVICES: 0.25,         // Other services
  GOVERNMENT_AND_NON_PROFIT: 0.18,
  RENT_AND_UTILITIES: 0.72,
  AUTO: 0.55,                     // Motor vehicle dealers
  FOOD_AND_BEVERAGES: 0.49,
  GROCERY: 0.47,                  // Food and beverage stores
  GAS_STATIONS: 1.21,             // Gas stations
  CLOTHING: 0.38,                 // Clothing stores
  ELECTRONICS: 0.45,              // Electronics stores
};

const DEFAULT_KG_CO2E_PER_USD = 0.40; // Average US consumer spending factor

export type CarbonResult = {
  co2e: number | null;
  co2eUnit: string | null;
};

export async function batchCalculateCarbonFootprint(
  items: {
    amount: number;
    date: string;
    category: string | null | undefined;
  }[]
): Promise<CarbonResult[]> {
  return items.map((item) => {
    const key = item.category?.toUpperCase() ?? "";
    const factor = PLAID_CATEGORY_TO_KG_CO2E_PER_USD[key] ?? DEFAULT_KG_CO2E_PER_USD;
    const co2e = Math.abs(item.amount) * factor;
    return { co2e: parseFloat(co2e.toFixed(4)), co2eUnit: "kg" };
  });
}
