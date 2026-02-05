import { NextResponse } from "next/server";

const paypalUrl = process.env.PAYPAL_CASHFLOW_CHECKOUT_URL;

export async function GET() {
  try {
    if (!paypalUrl) {
      throw new Error("Missing PAYPAL_CASHFLOW_CHECKOUT_URL in environment");
    }

    return NextResponse.redirect(paypalUrl, { status: 302 });
  } catch (error) {
    console.error("PayPal checkout error:", error);
    return new NextResponse("PayPal checkout error", { status: 500 });
  }
}
