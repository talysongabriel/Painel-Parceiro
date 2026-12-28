export type DeliveryStatus = 
  | 'pending'           // Aguardando entregador (searching_driver)
  | 'searching_driver'  // Alias para pending
  | 'accepted'          // Entregador aceitou
  | 'to_pickup'         // A caminho da coleta
  | 'arrived_pickup'    // Chegou no estabelecimento
  | 'in_transit'        // A caminho do cliente
  | 'delivered'         // Concluído
  | 'cancelled';        // Cancelado

export interface PartnerProfile {
  id: string;
  email: string;
  role: 'partner' | 'driver' | 'admin';
  full_name?: string;
  company_name: string;      // Razão Social (business_name)
  trade_name: string;        // Nome Fantasia (trade_name)
  cnpj?: string;
  responsible_name?: string;  // Nome do Responsável
  phone: string;
  cep?: string;
  street: string;
  number: string;
  complement?: string;
  neighborhood: string;
  city: string;
  state?: string;
  logo_url?: string;         // Caminho no bucket privado partner-logos
  logo_signed_url?: string;  // URL assinada temporária para renderização
  created_at?: string;
  updated_at?: string;
}

export interface Delivery {
  id: string;
  delivery_number: number | string; // 1001, 1002
  order_number?: string;            // #1001
  partner_id: string;
  driver_id?: string | null;
  customer_id?: string | null;
  
  // Real snapshot fields from Supabase
  customer_name_snapshot: string;
  customer_phone_snapshot: string;
  pickup_address_snapshot: string;
  delivery_address_snapshot: string;

  // Convenient aliases
  client_name?: string;
  client_phone?: string;
  pickup_address?: string;
  delivery_address?: string;

  package_size?: 'small' | 'medium' | 'large' | string;
  notes?: string | null;
  status: DeliveryStatus;

  delivery_fee: number;
  driver_fee?: number;
  platform_fee?: number;
  distance_km?: number | null;

  cancellation_reason?: string | null;
  accepted_at?: string | null;
  arrived_at?: string | null;
  picked_up_at?: string | null;
  delivered_at?: string | null;
  cancelled_at?: string | null;

  // Driver details populated from drivers + profiles join
  driver_name?: string;
  driver_phone?: string;
  driver_avatar?: string;
  driver_vehicle?: string;
  driver_plate?: string;
  driver_eta_minutes?: number;

  // 6-digit confirmation code (kept in React state in memory, returned by RPC)
  confirmation_code?: string;

  created_at: string;
  updated_at: string;
}

export interface OnlineDriver {
  id: string;
  user_id: string;
  status: string;
  vehicle_type: string;
  vehicle_brand?: string;
  vehicle_model?: string;
  vehicle_color?: string;
  vehicle_plate?: string;
  rating: number;
  is_online: boolean;
  full_name?: string;
  phone?: string;
  avatar_url?: string;
}

export interface SupabaseConfig {
  url: string;
  anonKey: string;
  isConnected: boolean;
}
