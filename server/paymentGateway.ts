import axios from "axios";

/** Shared SSLCommerz helpers (same env vars as routers/payment.ts). */
export const BD_MOBILE = /^01[3-9]\d{8}$/;
export const PAY_METHODS = ["bkash", "nagad", "rocket", "upay", "card", "bank"] as const;
export type PayMethod = (typeof PAY_METHODS)[number];

const GATEWAY_NAMES: Record<PayMethod, string> = {
  bkash: "bkash", nagad: "nagad", rocket: "dbblmobilebanking",
  upay: "upay", card: "visa,master,amex", bank: "internetbank",
};

const apiUrl = () => process.env.SSLCOMMERZ_API_URL || "https://sandbox.sslcommerz.com/gwprocess/v4/api.php";
const storeId = () => process.env.SSLCOMMERZ_STORE_ID || "";
const storePassword = () => process.env.SSLCOMMERZ_STORE_PASSWORD || "";

export const gatewayConfigured = () => Boolean(storeId() && storePassword());
export const GATEWAY_NOT_CONNECTED = "Payment gateway not connected yet. Your membership is saved as pending — no money was taken and it is not active yet.";

export async function initiateGatewayPayment(input: {
  orderId: string;
  amountMinor: number;
  productName: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  paymentMethod: PayMethod;
  userId: number;
}): Promise<{ redirectGatewayURL: string }> {
  const response = await axios.post(apiUrl(), {
    store_id: storeId(),
    store_passwd: storePassword(),
    total_amount: (input.amountMinor / 100).toFixed(2),
    currency: "BDT",
    tran_id: input.orderId,
    success_url: `${process.env.FRONTEND_URL}/payment/success`,
    fail_url: `${process.env.FRONTEND_URL}/payment/failed`,
    cancel_url: `${process.env.FRONTEND_URL}/payment/cancelled`,
    ipn_url: `${process.env.BACKEND_URL}/api/payment/ipn`,
    emi_option: 0,
    cus_name: input.customerName,
    cus_email: input.customerEmail,
    cus_phone: input.customerPhone,
    cus_add1: "N/A", cus_city: "N/A", cus_state: "N/A", cus_postcode: "N/A",
    cus_country: "Bangladesh",
    shipping_method: "NO",
    product_name: input.productName,
    product_category: "Subscription",
    product_profile: "subscription",
    multi_card_name: GATEWAY_NAMES[input.paymentMethod],
    value_a: input.userId.toString(),
    value_b: input.orderId,
  });
  if (response.data.status === "FAILED") {
    throw new Error(response.data.failedreason || "Payment initiation failed");
  }
  const redirectGatewayURL = response.data.GatewayPageURL || response.data.redirectGatewayURL;
  if (!redirectGatewayURL) throw new Error("Payment gateway did not return a checkout page");
  return { redirectGatewayURL };
}

/** Verify a completed payment with SSLCommerz (val_id from the gateway callback). */
export async function verifyGatewayPayment(valId: string): Promise<{ tranId: string; amountMinor: number }> {
  if (!gatewayConfigured()) throw new Error("Payment gateway not connected yet. Please try again later.");
  const response = await axios.get(apiUrl(), {
    params: { store_id: storeId(), store_passwd: storePassword(), val_id: valId },
  });
  const payment = response.data;
  if (payment.status !== "VALID" && payment.status !== "VALIDATED") {
    throw new Error("Payment verification failed");
  }
  return { tranId: String(payment.tran_id), amountMinor: Math.round(Number(payment.amount) * 100) };
}
