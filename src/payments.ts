import { api } from './lib';

/** Load Razorpay Checkout only when someone actually starts a payment. */
const loadCheckout = () => new Promise<boolean>((ok) => {
  if ((window as any).Razorpay) return ok(true);
  const s = document.createElement('script'); s.src = 'https://checkout.razorpay.com/v1/checkout.js'; s.onload = () => ok(true); s.onerror = () => ok(false); document.body.appendChild(s);
});

export const rupees = (paise: number) => `₹${(paise / 100).toLocaleString('en-IN')}`;

/**
 * Opens Razorpay Checkout for an order created by `orderPath` (the server sets the amount), then verifies the
 * signature on the server. Resolves with the verify response, or null if the person closed the window.
 */
export async function checkout(orderPath: string, body: object): Promise<{ premium_until: string | null; unlocked: string[] } | null> {
  const order = await api<any>(orderPath, { body });
  if (!(await loadCheckout())) throw new Error('Could not load the payment window. Check your connection.');
  const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#ff93b5';
  return new Promise((resolve, reject) => {
    const rzp = new (window as any).Razorpay({
      key: order.key_id, order_id: order.order_id, amount: order.amount, currency: order.currency,
      name: 'DSA Expedition', description: order.label, prefill: { name: order.name, email: order.email }, theme: { color: accent },
      handler: (resp: any) => api('/premium/verify', { body: resp }).then(resolve, reject),
      modal: { ondismiss: () => resolve(null) },
    });
    rzp.on('payment.failed', (r: any) => reject(new Error(r?.error?.description || 'Payment failed.')));
    rzp.open();
  });
}
