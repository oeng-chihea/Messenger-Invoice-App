import { db } from '@/server/db';
import { customers, products } from '@/server/db/schema';
import {
  MessengerApiError,
  MessengerConfigError,
  sendMessengerText,
} from '@/server/modules/messenger/messenger.service';
import { eq, inArray } from 'drizzle-orm';

const MAX_ITEMS = 100;
const MAX_QTY_PER_ITEM = 1_000;
const MAX_MESSAGE_LENGTH = 2_000;

export interface SendOrderInput {
  psid: string;
  phone: string;
  location: string;
  isPaid: boolean;
  items: { id: number; quantity: number }[];
}

export class OrderValidationError extends Error {
  constructor(
    message: string,
    public readonly status: number = 400
  ) {
    super(message);
  }
}

export function validateSendOrderBody(body: unknown): SendOrderInput {
  const input = (body ?? {}) as Record<string, unknown>;

  const psid = typeof input.psid === 'string' ? input.psid.trim() : '';
  const phone = typeof input.phone === 'string' ? input.phone.trim() : '';
  const location = typeof input.location === 'string' ? input.location.trim() : '';

  if (!psid || psid.length > 100) {
    throw new OrderValidationError('Valid customer is required');
  }
  if (!phone || phone.length > 60) {
    throw new OrderValidationError('Valid phone number is required');
  }
  if (!location || location.length > 500) {
    throw new OrderValidationError('Valid address / location is required');
  }
  if (typeof input.is_paid !== 'boolean') {
    throw new OrderValidationError('Payment status is required');
  }
  if (!Array.isArray(input.items) || input.items.length === 0 || input.items.length > MAX_ITEMS) {
    throw new OrderValidationError(`Provide between 1 and ${MAX_ITEMS} items`);
  }

  const merged = new Map<number, number>();
  for (const raw of input.items) {
    const item = (raw ?? {}) as Record<string, unknown>;
    const id = Number(item.id);
    const qty = Number(item.quantity);
    if (!Number.isInteger(id) || id <= 0) {
      throw new OrderValidationError('Invalid product ID');
    }
    if (!Number.isInteger(qty) || qty <= 0 || qty > MAX_QTY_PER_ITEM) {
      throw new OrderValidationError('Quantity must be a positive whole number');
    }
    const nextQty = (merged.get(id) ?? 0) + qty;
    if (nextQty > MAX_QTY_PER_ITEM) {
      throw new OrderValidationError('Quantity exceeds limit');
    }
    merged.set(id, nextQty);
  }

  return {
    psid,
    phone,
    location,
    isPaid: input.is_paid,
    items: [...merged.entries()].map(([id, quantity]) => ({ id, quantity })),
  };
}

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

function formatRiel(value: number): string {
  const amount = roundMoney(value);
  return `${amount % 1 === 0 ? amount.toFixed(0) : amount.toFixed(2)}៛`;
}

function isOutsideMessagingWindow(error: unknown): boolean {
  if (!(error instanceof MessengerApiError)) return false;
  if (error.fbCode === 10 && error.fbSubcode === 2018278) return true;
  return /outside (?:of )?(?:the )?allowed window/i.test(error.message);
}

export async function sendOrderToCustomer(input: SendOrderInput) {
  const [customer] = await db
    .select({
      psid: customers.psid,
      name: customers.name,
      pageId: customers.pageId,
    })
    .from(customers)
    .where(eq(customers.psid, input.psid))
    .limit(1);

  if (!customer) {
    throw new OrderValidationError('Customer not found', 404);
  }

  const productIds = input.items.map((item) => item.id);
  const dbProducts = await db
    .select({
      id: products.id,
      name: products.name,
      nameKh: products.nameKh,
      price: products.price,
      isAvailable: products.isAvailable,
      stockQuantity: products.stockQuantity,
      discountPercent: products.discountPercent,
    })
    .from(products)
    .where(inArray(products.id, productIds));

  const productsById = new Map(dbProducts.map((row) => [row.id, row]));

  const lines: string[] = [];
  let totalAmount = 0;

  for (const item of input.items) {
    const product = productsById.get(item.id);
    if (!product) {
      throw new OrderValidationError(`Product #${item.id} not found`, 404);
    }
    if (!product.isAvailable) {
      throw new OrderValidationError(`${product.name} is currently unavailable`);
    }
    if (product.stockQuantity < item.quantity) {
      throw new OrderValidationError(`Insufficient stock for ${product.name}`);
    }

    const unitPrice = Number(product.price) || 0;
    const discountPercent = Math.min(100, Math.max(0, Number(product.discountPercent) || 0));
    const fullLineTotal = roundMoney(unitPrice * item.quantity);
    const lineDiscount = roundMoney(fullLineTotal * (discountPercent / 100));
    const lineTotal = roundMoney(Math.max(0, fullLineTotal - lineDiscount));

    totalAmount = roundMoney(totalAmount + lineTotal);

    const displayName = product.nameKh?.trim() || product.name;
    let line = `• ${displayName} x${item.quantity} - ${formatRiel(fullLineTotal)}`;
    if (lineDiscount > 0) {
      line += ` (បញ្ចុះ ${formatRiel(lineDiscount)})`;
    }
    lines.push(line);
  }

  const paymentLabel = input.isPaid ? 'ទូទាត់រួច' : 'មិនទាន់ទូទាត់';
  const message = `${lines.join('\n')}\n\nសរុប: ${formatRiel(totalAmount)}`;

  if (message.length > MAX_MESSAGE_LENGTH) {
    throw new OrderValidationError('Order message is too long to send');
  }

  let sent: { message_id?: string };
  try {
    sent = await sendMessengerText(customer.psid, message, customer.pageId ?? null);
  } catch (error) {
    if (error instanceof MessengerConfigError) {
      throw new OrderValidationError(error.message, 503);
    }
    const allowHumanAgent =
      String(process.env.MESSENGER_HUMAN_AGENT_TAG ?? '').trim().toLowerCase() === 'true';
    if (!allowHumanAgent || !isOutsideMessagingWindow(error)) {
      throw error;
    }
    
    sent = await sendMessengerText(
      customer.psid,
      message,
      customer.pageId ?? null,
      'HUMAN_AGENT'
    );
  }

  return {
    messageId: sent.message_id ?? null,
    customer: {
      psid: customer.psid,
      name: customer.name,
    },
    
    phone: input.phone,
    location: input.location,
    isPaid: input.isPaid,
    paymentLabel,
    totalAmount,
  };
}
