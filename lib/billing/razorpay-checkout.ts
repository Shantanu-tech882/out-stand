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
  if (!options.keyId || options.keyId === "rzp_test_mock_mode") {
    throw new Error(
      "Payment gateway key is not configured. Please configure Razorpay credentials."
    );
  }

  const isLoaded = await loadRazorpayScript();
  if (!isLoaded || !(window as any).Razorpay) {
    throw new Error(
      "Failed to load Razorpay payment interface. Please check your internet connection or ad-blocker and try again."
    );
  }

  return new Promise((resolve, reject) => {
    try {
      const rzp = new (window as any).Razorpay({
        key: options.keyId,
        amount: Math.round(options.amount * 100), // paise
        currency: options.currency || "INR",
        name: options.name || "SmartStudy AI",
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
          if (!response?.razorpay_payment_id || !response?.razorpay_signature) {
            reject(
              new Error("Incomplete payment response received from payment gateway.")
            );
            return;
          }
          resolve({
            orderId: response.razorpay_order_id || options.orderId,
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
    } catch (err: any) {
      reject(
        new Error(
          `Failed to initialize Razorpay Checkout: ${err?.message || "Unknown error"}`
        )
      );
    }
  });
}
