import { requireLogin } from '@/server/middleware/auth.guard';
import { MessengerApiError } from '@/server/modules/messenger/messenger.service';
import {
  OrderValidationError,
  sendOrderToCustomer,
  validateSendOrderBody,
} from '@/server/modules/orders/send-order.service';

export async function POST(request: Request) {
  try {
    const auth = await requireLogin(request);
    if ('response' in auth) return auth.response; 

    const body = await request.json().catch(() => null);
    const input = validateSendOrderBody(body);
    const data = await sendOrderToCustomer(input);

    return Response.json({
      success: true,
      message: `Sent to ${data.customer.name}`,
      data,
    });
  } catch (error) {
    if (error instanceof OrderValidationError) {
      return Response.json({ success: false, error: error.message }, { status: error.status });
    }
    if (error instanceof MessengerApiError) {
      console.error('Messenger Graph API error:', {
        status: error.status,
        code: error.fbCode,
        subcode: error.fbSubcode,
        message: error.message,
      });
      if (error.fbCode === 10 && error.fbSubcode === 2018278) {
        return Response.json(
          { success: false, error: 'Customer is outside the 24-hour Messenger window' },
          { status: 422 }
        );
      }
      if (error.fbCode === 551) {
        return Response.json(
          { success: false, error: 'Customer is not available on Messenger right now' },
          { status: 422 }
        );
      }
      return Response.json(
        { success: false, error: 'Messenger rejected the message' },
        { status: 502 }
      );
    }

    console.error('Error sending order to Messenger:', error);
    return Response.json(
      { success: false, error: 'Failed to send order to Messenger' },
      { status: 500 }
    );
  }
}
