import { NextResponse } from "next/server";

export const runtime = "nodejs";

// Helper to create a PayPal order for Cashflow
async function createCashflowOrder() {
  const base = process.env.PAYPAL_API_BASE;
  const clientId = process.env.PAYPAL_CLIENT_ID;
  const clientSecret = process.env.PAYPAL_CLIENT_SECRET;

  if (!base || !clientId || !clientSecret) {
    console.error("Missing PayPal env vars", {
      hasBase: !!base,
      hasClientId: !!clientId,
      hasClientSecret: !!clientSecret,
    });
    return NextResponse.json(
      {
        error: "Missing PayPal configuration",
        details: {
          PAYPAL_API_BASE: !!base,
          PAYPAL_CLIENT_ID: !!clientId,
          PAYPAL_CLIENT_SECRET: !!clientSecret,
        },
      },
      { status: 500 }
    );
  }

  const auth = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");

  try {
    const res = await fetch(`${base}/v2/checkout/orders`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Basic ${auth}`,
      },
      body: JSON.stringify({
        intent: "CAPTURE",
        purchase_units: [
          {
            amount: {
              currency_code: "USD",
              value: "99.99",
            },
            description: "Infinity AI Cashflow 10-Day Challenge",
          },
        ],
      }),
    });

    const text = await res.text();

    if (!res.ok) {
      console.error("PayPal create order failed (cashflow)", {
        status: res.status,
        body: text,
      });
      return NextResponse.json(
        {
          error: "PayPal API error while creating Cashflow order",
          status: res.status,
          body: text,
        },
        { status: 500 }
      );
    }

    const data = JSON.parse(text);
    // PayPal order id is in data.id
    return NextResponse.json({ id: data.id });
  } catch (err: any) {
    console.error("Unexpected error creating PayPal Cashflow order", err);
    return NextResponse.json(
      {
        error: "Unexpected server error creating Cashflow order",
        message: err?.message ?? "Unknown error",
      },
      { status: 500 }
    );
  }
}

export async function POST() {
  return createCashflowOrder();
}

// Allow GET for quick testing in browser
export async function GET() {
  return createCashflowOrder();
}
