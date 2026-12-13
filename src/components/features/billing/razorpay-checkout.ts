import type { CheckoutDto } from "@/lib/types/billing";

/** Minimal typing for the parts of Razorpay Checkout we use. */
type RazorpayResponse = {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
};
type RazorpayOptions = {
  key: string;
  order_id: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  prefill?: { name?: string; email?: string };
  theme?: { color: string };
  handler: (r: RazorpayResponse) => void;
  modal?: { ondismiss?: () => void };
};
type RazorpayInstance = {
  open: () => void;
  on: (
    event: "payment.failed",
    cb: (e: { error?: { description?: string } }) => void,
  ) => void;
};
declare global {
  interface Window {
    Razorpay?: new (o: RazorpayOptions) => RazorpayInstance;
  }
}

const SRC = "https://checkout.razorpay.com/v1/checkout.js";
let loading: Promise<void> | null = null;

function loadScript(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();
  loading ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = SRC;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => {
      loading = null; // allow a retry
      reject(new Error("Couldn't load the payment window. Check your connection."));
    };
    document.head.appendChild(s);
  });
  return loading;
}

export type CheckoutResult =
  | { status: "paid"; response: RazorpayResponse }
  | { status: "dismissed" }
  | { status: "failed"; message: string };

/** Open Razorpay Checkout for an order the server created; resolves when the user finishes or leaves. */
export async function openCheckout(
  c: CheckoutDto,
  prefill: { name?: string; email?: string },
): Promise<CheckoutResult> {
  await loadScript();
  const Razorpay = window.Razorpay;
  if (!Razorpay) throw new Error("Couldn't load the payment window.");
  return new Promise<CheckoutResult>((resolve) => {
    const rzp = new Razorpay({
      key: c.keyId,
      order_id: c.orderId,
      amount: c.amount,
      currency: c.currency,
      name: "Vercaly.ai",
      description: c.description,
      prefill,
      theme: { color: "#2559d9" },
      handler: (response) => resolve({ status: "paid", response }),
      modal: { ondismiss: () => resolve({ status: "dismissed" }) },
    });
    rzp.on("payment.failed", (e) =>
      resolve({
        status: "failed",
        message: e.error?.description ?? "The payment failed. You haven't been charged.",
      }),
    );
    rzp.open();
  });
}
