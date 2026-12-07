export type District = {
  code: string;
  name: string;
  delivery_fee_minor: number | null;
  cod_fee_minor: number;
  included_weight_grams: number | null;
  cod_enabled: boolean;
  is_active: boolean;
  updated_at: string;
};
export type SavedAddress = {
  id: string;
  user_id: string;
  label: string;
  recipient_name: string;
  phone: string;
  address: string;
  city: string;
  district_code: string | null;
  postal_code: string;
  is_default: boolean;
  updated_at: string;
};
