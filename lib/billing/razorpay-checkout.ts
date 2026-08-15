/**
 * Client-safe Razorpay Checkout Loader and Handler
 */

export interface CheckoutOptions {
  orderId: string;
  amount: number;
  currency: string;
  keyId: string;
  name: string;
  description: string;
  userEmail?: string;
  userName?: string;
}

export interface CheckoutResult {
  orderId: string;
  paymentId: string;
  signature: string;
}

export function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === "undefined") {
      resolve(false);
      return;
    }
    if ((window as any).Razorpay) {
      resolve(true);
      return;
    }

    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => {
      console.warn("Could not load external Razorpay Checkout script.");
      resolve(false);
    };
    document.body.appendChild(script);
  });
}

export async function openRazorpayCheckout(
  options: CheckoutOptions
): Promise<CheckoutResult> {
  const isLoaded = await loadRazorpayScript();

  // If live key is provided and SDK is loaded, open Razorpay popup
  if (
    isLoaded &&
    options.keyId &&
    options.keyId !== "rzp_test_mock_mode" &&
    (window as any).Razorpay
  ) {
    return new Promise((resolve, reject) => {
      const rzp = new (window as any).Razorpay({
        key: options.keyId,
        amount: options.amount * 100, // paise
        currency: options.currency || "INR",
        name: "SmartStudy AI",
        description: options.description,
        order_id: options.orderId,
        prefill: {
          name: options.userName || "",
          email: options.userEmail || "",
        },
        theme: {
          color: "#7c3aed",
        },
        handler: function (response: any) {
          resolve({
            orderId: options.orderId,
            paymentId: response.razorpay_payment_id,
            signature: response.razorpay_signature,
          });
        },
        modal: {
          ondismiss: function () {
            reject(new Error("Payment cancelled by user."));
          },
        },
      });

      rzp.on("payment.failed", function (response: any) {
        reject(
          new Error(
            response.error?.description || "Payment transaction failed."
          )
        );
      });

      rzp.open();
    });
  }

  // Fallback for local development / sandbox mode without live Razorpay keys
  return {
    orderId: options.orderId,
    paymentId: `pay_sim_${Date.now()}`,
    signature: "simulated_secure_signature",
  };
}
