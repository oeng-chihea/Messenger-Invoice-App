import { apiFetch } from '@/shared/api/client';

export interface SendOrderPayload {
  psid: string;
  phone: string;
  location: string;
  is_paid: boolean;
  items: { id: number; quantity: number }[];
}

export interface SendOrderResponse {
  success: boolean;
  message: string;
  data: {
    messageId: string | null;
    customer: {
      psid: string;
      name: string;
    };
    phone: string;
    location: string;
    isPaid: boolean;
    paymentLabel: string;
    totalAmount: number;
  };
}

export function sendOrderToMessenger(payload: SendOrderPayload) {
  return apiFetch<SendOrderResponse>('/api/pos/orders/send', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
