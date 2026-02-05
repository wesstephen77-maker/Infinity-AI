import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";

const stripeSecretKey = process.env.STRIPE_SECRET_KEY;
const cashflowPriceId = process.env.STRIPE_CASHFLOW_PRICE_ID;
const vipPriceId = process.env.STRIPE_VIP_ACCELERATOR_PRICE_ID;

if (!stripeSecretKey) {
  throw new Error("STRIPE_SECRET_KEY is not set");
}

// Let Stripe use the account's default API version
const stripe = new Stripe(stripeSecretKey);

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const product = searchParams.get("product");

    if (!product) {
      return NextResponse.json(
        { error: "Missing product parameter" },
        { status: 400 }
      );
    }

    let priceId: string | undefined;

    if (product === "cashflow") {
      priceId = cashflowPriceId || undefined;
    } else if (product === "vip") {
      priceId = vipPriceId || undefined;
    }

    if (!priceId) {
      return NextResponse.json(
        { error: `Unknown or misconfigured product: ${product}` },
        { status: 400 }
      );
    }

    const origin =
      req.headers.get("origin") || "https://mynewinfinityai.com";

    const successUrl = `${origin}/cashflow/downloads?product=${product}`;
    const cancelUrl = `${origin}/cashflow?canceled=${product}`;

    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      line_items: [
        {
          price: priceId,
          quantity: 1,
        },
      ],
      success_url: successUrl,
      cancel_url: cancelUrl,
      metadata: {
        product, // "cashflow" or "vip"
      },
    });

    return NextResponse.redirect(session.url as string, 303);
  } catch (error: any) {
    console.error("Error creating Stripe checkout session:", error);
    return NextResponse.json(
      {
        error: "Stripe checkout error",
        message: error?.message ?? "Unknown error",
      },
      { status: 500 }
    );
  }
}
