export interface PosCustomer {
  psid: string;
  name: string;
  page_id: string | null;
  created_at: string | null;
  last_message_at: string | null;
}

export interface PosCustomersResponse {
  success: boolean;
  data: PosCustomer[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    total_pages: number;
    has_more: boolean;
  };
}
