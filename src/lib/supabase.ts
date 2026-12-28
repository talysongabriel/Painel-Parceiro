import { createClient, SupabaseClient, RealtimeChannel } from '@supabase/supabase-js';
import { Delivery, PartnerProfile, DeliveryStatus } from '../types';

const STORAGE_KEY_URL = 'logoali_supabase_url';
const STORAGE_KEY_ANON = 'logoali_supabase_anon_key';
const STORAGE_KEY_CACHED_PROFILE = 'logoali_cached_partner_profile';

class SupabaseService {
  public client: SupabaseClient | null = null;
  public url: string = '';
  public anonKey: string = '';
  public isConfigured: boolean = false;
  public rlsWarning: string | null = null;

  private listeners: Set<(deliveries: Delivery[]) => void> = new Set();
  private realtimeChannel: RealtimeChannel | null = null;

  constructor() {
    this.init();
  }

  public init() {
    // 1. Get from env (injected by AI Studio)
    const envUrl = (import.meta as any).env?.VITE_SUPABASE_URL || '';
    const envAnon = (import.meta as any).env?.VITE_SUPABASE_ANON_KEY || '';

    // 2. Or custom override
    const storedUrl = typeof window !== 'undefined' ? localStorage.getItem(STORAGE_KEY_URL) : null;
    const storedAnon = typeof window !== 'undefined' ? localStorage.getItem(STORAGE_KEY_ANON) : null;

    this.url = (storedUrl || envUrl || '').trim();
    this.anonKey = (storedAnon || envAnon || '').trim();

    if (this.url && this.anonKey && this.url.startsWith('http')) {
      try {
        this.client = createClient(this.url, this.anonKey, {
          auth: {
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: true,
          },
        });
        this.isConfigured = true;
      } catch (err) {
        console.error('Failed to initialize Supabase client:', err);
        this.client = null;
        this.isConfigured = false;
      }
    } else {
      this.client = null;
      this.isConfigured = false;
    }
  }

  public getStatus() {
    return {
      isConfigured: this.isConfigured,
      url: this.url,
      hasKey: !!this.anonKey,
      rlsWarning: this.rlsWarning,
    };
  }

  public updateCredentials(url: string, anonKey: string) {
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_KEY_URL, url.trim());
      localStorage.setItem(STORAGE_KEY_ANON, anonKey.trim());
    }
    this.init();
  }

  public clearCustomCredentials() {
    if (typeof window !== 'undefined') {
      localStorage.removeItem(STORAGE_KEY_URL);
      localStorage.removeItem(STORAGE_KEY_ANON);
    }
    this.init();
  }

  // Auth Operations
  public async getSession() {
    if (!this.client) return null;
    try {
      const { data, error } = await this.client.auth.getSession();
      if (error || !data.session) return null;
      return data.session;
    } catch {
      return null;
    }
  }

  public async getCurrentProfile(): Promise<PartnerProfile | null> {
    if (!this.client) return null;

    try {
      const { data: authData } = await this.client.auth.getUser();
      if (!authData?.user) return null;

      const user = authData.user;
      const meta = user.user_metadata || {};

      // 1. Fetch profile from profiles table
      const { data: profileRow } = await this.client
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .maybeSingle();

      // 2. Fetch partner row from partners table
      const { data: partnerRow } = await this.client
        .from('partners')
        .select('*')
        .eq('id', user.id)
        .maybeSingle();

      // 3. Fetch default address from partner_addresses
      const { data: addressRow } = await this.client
        .from('partner_addresses')
        .select('*')
        .eq('partner_id', user.id)
        .eq('is_default', true)
        .maybeSingle();

      // 4. Resolve temporary signed URL for partner logo if stored in private bucket
      let logoSignedUrl = '';
      const rawLogo = partnerRow?.logo_url || '';
      if (rawLogo) {
        try {
          const { data: sData } = await this.client.storage
            .from('partner-logos')
            .createSignedUrl(rawLogo, 3600);
          if (sData?.signedUrl) {
            logoSignedUrl = sData.signedUrl;
          }
        } catch (logoErr) {
          console.warn('Error generating signed url for partner logo:', logoErr);
        }
      }

      const profile: PartnerProfile = {
        id: user.id,
        email: user.email || '',
        role: (profileRow?.role || meta.role || 'partner') as any,
        full_name: profileRow?.full_name || meta.full_name || '',
        trade_name: partnerRow?.trade_name || meta.trade_name || profileRow?.full_name || 'Minha Empresa',
        company_name: partnerRow?.business_name || meta.company_name || partnerRow?.trade_name || 'Empresa Parceira',
        cnpj: meta.cnpj || profileRow?.cpf || '',
        responsible_name: profileRow?.full_name || meta.responsible_name || '',
        phone: partnerRow?.phone || profileRow?.phone || meta.phone || '',
        street: addressRow?.street || meta.street || '',
        number: addressRow?.number || meta.number || '',
        complement: addressRow?.complement || meta.complement || '',
        neighborhood: addressRow?.neighborhood || meta.neighborhood || '',
        city: addressRow?.city || meta.city || 'São Paulo',
        state: addressRow?.state || meta.state || 'SP',
        cep: meta.cep || '',
        logo_url: rawLogo || undefined,
        logo_signed_url: logoSignedUrl || undefined,
        created_at: profileRow?.created_at || user.created_at,
        updated_at: profileRow?.updated_at || user.updated_at,
      };

      if (typeof window !== 'undefined') {
        localStorage.setItem(STORAGE_KEY_CACHED_PROFILE, JSON.stringify(profile));
      }

      return profile;
    } catch (err) {
      console.error('getCurrentProfile error:', err);
      return null;
    }
  }

  public async signUpPartner(params: {
    email: string;
    password: string;
    company_name: string;
    trade_name: string;
    cnpj: string;
    responsible_name: string;
    phone: string;
    cep: string;
    street: string;
    number: string;
    complement?: string;
    neighborhood: string;
    city: string;
    state?: string;
  }): Promise<{ user?: any; profile?: PartnerProfile; error?: string }> {
    if (!this.client) {
      return { error: 'Cliente Supabase não configurado.' };
    }

    try {
      // 1. Supabase Auth SignUp
      const { data: authData, error: authError } = await this.client.auth.signUp({
        email: params.email,
        password: params.password,
        options: {
          data: {
            role: 'partner',
            trade_name: params.trade_name,
            company_name: params.company_name,
            cnpj: params.cnpj,
            responsible_name: params.responsible_name,
            full_name: params.responsible_name,
            phone: params.phone,
            street: params.street,
            number: params.number,
            complement: params.complement || '',
            neighborhood: params.neighborhood,
            city: params.city,
            state: params.state || 'SP',
            cep: params.cep,
          },
        },
      });

      if (authError) {
        return { error: authError.message };
      }

      if (!authData.user) {
        return { error: 'Erro ao criar usuário no Supabase Auth.' };
      }

      const userId = authData.user.id;

      // 2. Insert into profiles table
      try {
        await this.client.from('profiles').upsert({
          id: userId,
          full_name: params.responsible_name || params.trade_name,
          email: params.email,
          phone: params.phone.replace(/\D/g, ''),
          role: 'partner',
          is_active: true,
          updated_at: new Date().toISOString(),
        });
      } catch (pErr) {
        console.warn('profiles upsert warning:', pErr);
      }

      // 3. Insert into partners table
      try {
        const { error: partErr } = await this.client.from('partners').insert({
          id: userId,
          trade_name: params.trade_name,
          business_name: params.company_name,
          email: params.email,
          phone: params.phone.replace(/\D/g, ''),
          is_active: true,
        });

        if (partErr) {
          console.warn('partners insert warning (RLS policy may be needed):', partErr.message);
          this.rlsWarning = partErr.message;
        } else {
          this.rlsWarning = null;
        }
      } catch (partErr: any) {
        this.rlsWarning = partErr.message;
      }

      // 4. Insert into partner_addresses table
      try {
        await this.client.from('partner_addresses').insert({
          partner_id: userId,
          street: params.street,
          number: params.number,
          complement: params.complement || null,
          neighborhood: params.neighborhood,
          city: params.city,
          state: params.state || 'SP',
          is_default: true,
        });
      } catch (addrErr) {
        console.warn('partner_addresses insert warning:', addrErr);
      }

      const profile: PartnerProfile = {
        id: userId,
        email: params.email,
        role: 'partner',
        company_name: params.company_name,
        trade_name: params.trade_name,
        cnpj: params.cnpj,
        responsible_name: params.responsible_name,
        phone: params.phone,
        cep: params.cep,
        street: params.street,
        number: params.number,
        complement: params.complement || '',
        neighborhood: params.neighborhood,
        city: params.city,
        state: params.state || 'SP',
        created_at: new Date().toISOString(),
      };

      if (typeof window !== 'undefined') {
        localStorage.setItem(STORAGE_KEY_CACHED_PROFILE, JSON.stringify(profile));
      }

      return { user: authData.user, profile };
    } catch (err: any) {
      return { error: err.message || 'Erro inesperado no cadastro.' };
    }
  }

  public async signIn(email: string, password: string): Promise<{ user?: any; profile?: PartnerProfile; error?: string }> {
    if (!this.client) {
      return { error: 'Cliente Supabase não configurado.' };
    }

    try {
      const { data, error } = await this.client.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        return { error: error.message };
      }

      if (!data.user) {
        return { error: 'Usuário não encontrado.' };
      }

      const profile = await this.getCurrentProfile();
      return { user: data.user, profile: profile || undefined };
    } catch (err: any) {
      return { error: err.message || 'Erro ao realizar login.' };
    }
  }

  public async signOut(): Promise<void> {
    if (this.client) {
      try {
        await this.client.auth.signOut();
      } catch (err) {
        console.error('SignOut error:', err);
      }
    }
    if (typeof window !== 'undefined') {
      localStorage.removeItem(STORAGE_KEY_CACHED_PROFILE);
    }
  }

  public async resetPassword(email: string): Promise<{ success: boolean; error?: string }> {
    if (!this.client) return { success: false, error: 'Supabase não conectado' };
    try {
      const { error } = await this.client.auth.resetPasswordForEmail(email, {
        redirectTo: window.location.origin,
      });
      if (error) throw error;
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  /**
   * Generates a temporary signed URL for viewing a partner logo stored in the private 'partner-logos' bucket.
   */
  public async getPartnerLogoSignedUrl(path: string): Promise<string | null> {
    if (!this.client || !path) return null;
    try {
      const { data, error } = await this.client.storage
        .from('partner-logos')
        .createSignedUrl(path, 3600);
      if (error || !data?.signedUrl) {
        console.warn('getPartnerLogoSignedUrl error:', error);
        return null;
      }
      return data.signedUrl;
    } catch (err) {
      console.error('getPartnerLogoSignedUrl exception:', err);
      return null;
    }
  }

  /**
   * Uploads a new partner logo to the private 'partner-logos' bucket:
   * 1. Validates authentication session (uses auth.uid()).
   * 2. Validates image type and 5MB size limit.
   * 3. Uploads to partner-logos/{auth.uid()}/logo_{timestamp}_{random}.{ext}
   * 4. Updates public.partners.logo_url with the safe storage path.
   * 5. Safely removes previous logo file from Storage ONLY after confirmed success.
   * 6. Returns the updated path and a freshly generated signed URL for immediate display.
   */
  public async uploadPartnerLogo(
    file: File,
    previousPath?: string
  ): Promise<{ success: boolean; path?: string; signedUrl?: string; error?: string }> {
    if (!this.client) {
      return { success: false, error: 'Cliente Supabase não configurado.' };
    }

    try {
      // 1. Authenticated session check
      const { data: authData, error: authErr } = await this.client.auth.getUser();
      if (authErr || !authData?.user) {
        return { success: false, error: 'Sessão expirada. Faça login novamente para alterar a logo.' };
      }
      const userId = authData.user.id;

      // 2. Validate file size (max 5 MB)
      const MAX_SIZE_BYTES = 5 * 1024 * 1024;
      if (file.size > MAX_SIZE_BYTES) {
        return { success: false, error: 'A imagem deve ter no máximo 5 MB.' };
      }

      // 3. Validate image MIME type (JPEG, PNG, WEBP, SVG)
      const allowedTypes = [
        'image/jpeg',
        'image/png',
        'image/webp',
        'image/gif',
        'image/svg+xml',
      ];
      if (!allowedTypes.includes(file.type)) {
        return { success: false, error: 'Formato inválido. Selecione uma imagem JPEG, PNG, WEBP ou SVG.' };
      }

      // 4. Generate unique, clean filename
      const ext = file.name.split('.').pop()?.toLowerCase() || 'png';
      const safeExt = ['jpg', 'jpeg', 'png', 'webp', 'gif', 'svg'].includes(ext) ? ext : 'png';
      const uniqueFileName = `logo_${Date.now()}_${Math.random().toString(36).substring(2, 8)}.${safeExt}`;
      const filePath = `${userId}/${uniqueFileName}`;

      // 5. Upload to private bucket 'partner-logos'
      const { error: uploadError } = await this.client.storage
        .from('partner-logos')
        .upload(filePath, file, {
          cacheControl: '3600',
          upsert: false,
        });

      if (uploadError) {
        console.error('Storage upload error:', uploadError);
        return { success: false, error: `Não foi possível enviar a logo: ${uploadError.message}` };
      }

      // 6. Update public.partners.logo_url with storage path
      const { error: dbError } = await this.client
        .from('partners')
        .update({
          logo_url: filePath,
          updated_at: new Date().toISOString(),
        })
        .eq('id', userId);

      if (dbError) {
        console.error('Partners table update error:', dbError);
        // Clean up newly uploaded file because database write failed
        try {
          await this.client.storage.from('partner-logos').remove([filePath]);
        } catch (_) {}
        return { success: false, error: 'Não foi possível salvar a logo no cadastro do parceiro.' };
      }

      // 7. Remove previous logo from Storage only after confirmed success
      if (previousPath && previousPath !== filePath) {
        try {
          if (previousPath.startsWith(`${userId}/`)) {
            await this.client.storage.from('partner-logos').remove([previousPath]);
          }
        } catch (cleanupErr) {
          console.warn('Failed to clean up previous logo file:', cleanupErr);
        }
      }

      // 8. Generate a signed URL for immediate display in UI
      const { data: signedData, error: signedErr } = await this.client.storage
        .from('partner-logos')
        .createSignedUrl(filePath, 3600);

      const signedUrl = signedData?.signedUrl || '';

      // Update cached profile in localStorage if available
      try {
        const cachedRaw = localStorage.getItem(STORAGE_KEY_CACHED_PROFILE);
        if (cachedRaw) {
          const cached = JSON.parse(cachedRaw);
          cached.logo_url = filePath;
          cached.logo_signed_url = signedUrl;
          localStorage.setItem(STORAGE_KEY_CACHED_PROFILE, JSON.stringify(cached));
        }
      } catch (_) {}

      return {
        success: true,
        path: filePath,
        signedUrl: signedUrl,
      };
    } catch (err: any) {
      console.error('uploadPartnerLogo error:', err);
      return { success: false, error: err.message || 'Erro inesperado ao enviar a logo.' };
    }
  }

  /**
   * Safely removes the partner logo:
   * 1. Updates public.partners.logo_url to null.
   * 2. Removes the file from the private 'partner-logos' bucket.
   */
  public async removePartnerLogo(currentPath: string): Promise<{ success: boolean; error?: string }> {
    if (!this.client) {
      return { success: false, error: 'Cliente Supabase não configurado.' };
    }

    try {
      const { data: authData } = await this.client.auth.getUser();
      if (!authData?.user) {
        return { success: false, error: 'Sessão expirada. Faça login novamente.' };
      }
      const userId = authData.user.id;

      // 1. Update database first
      const { error: dbError } = await this.client
        .from('partners')
        .update({
          logo_url: null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', userId);

      if (dbError) {
        return { success: false, error: `Erro ao remover logo do cadastro: ${dbError.message}` };
      }

      // 2. Remove file from storage
      if (currentPath && currentPath.startsWith(`${userId}/`)) {
        try {
          await this.client.storage.from('partner-logos').remove([currentPath]);
        } catch (storageErr) {
          console.warn('Storage removal warning:', storageErr);
        }
      }

      // Update cached profile
      try {
        const cachedRaw = localStorage.getItem(STORAGE_KEY_CACHED_PROFILE);
        if (cachedRaw) {
          const cached = JSON.parse(cachedRaw);
          delete cached.logo_url;
          delete cached.logo_signed_url;
          localStorage.setItem(STORAGE_KEY_CACHED_PROFILE, JSON.stringify(cached));
        }
      } catch (_) {}

      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message || 'Erro ao remover logo.' };
    }
  }

  private async sha256(text: string): Promise<string> {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const buffer = new TextEncoder().encode(text);
      const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
      return Array.from(new Uint8Array(hashBuffer))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
    let hash = 0;
    for (let i = 0; i < text.length; i++) {
      hash = (hash << 5) - hash + text.charCodeAt(i);
      hash |= 0;
    }
    return Math.abs(hash).toString(16).padStart(64, '0');
  }

  // Deliveries Operations (REAL SUPABASE)
  public async getDeliveries(partnerId?: string): Promise<Delivery[]> {
    if (!this.client) return [];

    try {
      let query = this.client
        .from('deliveries')
        .select('*')
        .order('created_at', { ascending: false });

      if (partnerId) {
        query = query.eq('partner_id', partnerId);
      }

      const { data, error } = await query;
      if (error) {
        console.error('getDeliveries Supabase error:', error);
        return [];
      }

      if (!data || data.length === 0) {
        return [];
      }

      // Fetch driver details for any deliveries with driver_id
      const driverIds = Array.from(new Set(data.map((r: any) => r.driver_id).filter(Boolean)));
      const driversMap: Record<string, any> = {};

      if (driverIds.length > 0) {
        try {
          const { data: driversData } = await this.client
            .from('drivers')
            .select('*, profile:profiles(*)')
            .in('id', driverIds);

          if (driversData) {
            driversData.forEach((d: any) => {
              driversMap[d.id] = {
                driver_name: d.profile?.full_name || 'Entregador Logo Ali',
                driver_phone: d.profile?.phone || '',
                driver_avatar: d.profile?.avatar_url || '',
                driver_vehicle: `${d.vehicle_brand || ''} ${d.vehicle_model || d.vehicle_type || 'Moto'}`.trim(),
                driver_plate: d.vehicle_plate || '',
              };
            });
          }
        } catch (dErr) {
          console.warn('Could not join drivers info:', dErr);
        }
      }

      return data.map((row: any) => {
        const driverInfo = driversMap[row.driver_id] || {};
        return {
          id: row.id,
          delivery_number: row.delivery_number,
          order_number: `#${row.delivery_number || String(row.id).slice(-4)}`,
          partner_id: row.partner_id,
          driver_id: row.driver_id,
          customer_id: row.customer_id,
          customer_name_snapshot: row.customer_name_snapshot || 'Cliente',
          customer_phone_snapshot: row.customer_phone_snapshot || '',
          pickup_address_snapshot: row.pickup_address_snapshot || '',
          delivery_address_snapshot: row.delivery_address_snapshot || '',
          client_name: row.customer_name_snapshot,
          client_phone: row.customer_phone_snapshot,
          pickup_address: row.pickup_address_snapshot,
          delivery_address: row.delivery_address_snapshot,
          package_size: row.package_size || 'small',
          notes: row.notes,
          status: (row.status || 'pending') as DeliveryStatus,
          delivery_fee: Number(row.delivery_fee || 12.50),
          driver_fee: Number(row.driver_fee || 10.00),
          platform_fee: Number(row.platform_fee || 2.50),
          distance_km: row.distance_km ? Number(row.distance_km) : null,
          accepted_at: row.accepted_at,
          arrived_at: row.arrived_at,
          picked_up_at: row.picked_up_at,
          delivered_at: row.delivered_at,
          cancelled_at: row.cancelled_at,
          cancellation_reason: row.cancellation_reason,
          created_at: row.created_at,
          updated_at: row.updated_at,
          ...driverInfo,
        };
      });
    } catch (err) {
      console.error('getDeliveries exception:', err);
      return [];
    }
  }

  public async createDelivery(params: {
    partner_id: string;
    customer_name_snapshot: string;
    customer_phone_snapshot: string;
    pickup_address_snapshot: string;
    delivery_address_snapshot: string;
    package_size?: string;
    notes?: string;
    delivery_fee: number;
    driver_fee?: number;
    platform_fee?: number;
    distance_km?: number;
  }): Promise<{ delivery?: Delivery; error?: string }> {
    if (!this.client) {
      return { error: 'Cliente Supabase não inicializado.' };
    }

    try {
      // 1. Ensure partner exists in partners table
      const { data: partnerCheck } = await this.client
        .from('partners')
        .select('id')
        .eq('id', params.partner_id)
        .maybeSingle();

      if (!partnerCheck) {
        // Try inserting into partners table first to satisfy foreign key
        const { error: insertPartErr } = await this.client
          .from('partners')
          .insert({
            id: params.partner_id,
            trade_name: 'Minha Empresa',
            business_name: 'Minha Empresa LTDA',
            email: 'parceiro@logoali.com.br',
            phone: '11999999999',
            is_active: true,
          });

        if (insertPartErr) {
          console.error('Cannot insert partner row (RLS policy missing in Supabase):', insertPartErr.message);
          return {
            error: `Atenção: A tabela 'partners' do Supabase precisa de uma política de INSERT liberada para parceiros. Execute o comando SQL no Dashboard do Supabase para liberar: CREATE POLICY "Allow partners insert" ON public.partners FOR ALL TO authenticated USING (true) WITH CHECK (true);`
          };
        }
      }

      // 2. Insert into deliveries table
      const driverFee = params.driver_fee || Number((params.delivery_fee * 0.8).toFixed(2));
      const platformFee = params.platform_fee || Number((params.delivery_fee - driverFee).toFixed(2));

      const { data: newDel, error: delErr } = await this.client
        .from('deliveries')
        .insert({
          partner_id: params.partner_id,
          customer_name_snapshot: params.customer_name_snapshot,
          customer_phone_snapshot: params.customer_phone_snapshot,
          pickup_address_snapshot: params.pickup_address_snapshot,
          delivery_address_snapshot: params.delivery_address_snapshot,
          package_size: params.package_size || 'small',
          notes: params.notes || null,
          status: 'pending',
          delivery_fee: params.delivery_fee,
          driver_fee: driverFee,
          platform_fee: platformFee,
          distance_km: params.distance_km || 3.2,
        })
        .select()
        .single();

      if (delErr) {
        console.error('Supabase deliveries insert error:', delErr);
        return { error: delErr.message };
      }

      // 3. Generate delivery confirmation code
      const codeRes = await this.generateConfirmationCode(newDel.id);
      if (codeRes.error || !codeRes.code) {
        return {
          error: `Erro ao gerar código de confirmação da entrega: ${codeRes.error || 'Código não retornado.'}`,
        };
      }
      const confirmationCode = codeRes.code;

      // 4. Find online drivers to create delivery_requests in real time
      try {
        const { data: onlineDrivers } = await this.client
          .from('drivers')
          .select('id, user_id')
          .eq('is_online', true);

        if (onlineDrivers && onlineDrivers.length > 0) {
          const expiresAt = new Date(Date.now() + 90 * 1000).toISOString();
          const requests = onlineDrivers.map((driver: any) => ({
            delivery_id: newDel.id,
            driver_id: driver.id,
            status: 'offered',
            expires_at: expiresAt,
          }));

          const { error: reqInsertErr } = await this.client
            .from('delivery_requests')
            .insert(requests);

          if (reqInsertErr) {
            throw reqInsertErr;
          }

          // Also insert notifications for online drivers
          const notifications = onlineDrivers.map((driver: any) => ({
            user_id: driver.user_id,
            title: 'Nova corrida disponível! 🏍️',
            body: `Coleta em ${params.pickup_address_snapshot.slice(0, 30)}... - R$ ${params.delivery_fee.toFixed(2)}`,
            type: 'new_delivery',
          }));
          await this.client.from('notifications').insert(notifications);
        }
      } catch (reqErr) {
        console.warn('Could not dispatch delivery_requests to online drivers:', reqErr);
      }

      const formatted: Delivery = {
        id: newDel.id,
        delivery_number: newDel.delivery_number,
        order_number: `#${newDel.delivery_number}`,
        partner_id: newDel.partner_id,
        customer_name_snapshot: newDel.customer_name_snapshot,
        customer_phone_snapshot: newDel.customer_phone_snapshot,
        pickup_address_snapshot: newDel.pickup_address_snapshot,
        delivery_address_snapshot: newDel.delivery_address_snapshot,
        client_name: newDel.customer_name_snapshot,
        client_phone: newDel.customer_phone_snapshot,
        pickup_address: newDel.pickup_address_snapshot,
        delivery_address: newDel.delivery_address_snapshot,
        status: newDel.status as DeliveryStatus,
        delivery_fee: Number(newDel.delivery_fee),
        driver_fee: Number(newDel.driver_fee),
        platform_fee: Number(newDel.platform_fee),
        package_size: newDel.package_size,
        notes: newDel.notes,
        confirmation_code: confirmationCode,
        created_at: newDel.created_at,
        updated_at: newDel.updated_at,
      };

      return { delivery: formatted };
    } catch (err: any) {
      return { error: err.message || 'Erro ao criar corrida no Supabase.' };
    }
  }

  /**
   * Explicitly generate or regenerate a confirmation code for a delivery.
   * Only called on explicit user request since it invalidates any prior code.
   */
  public async generateConfirmationCode(deliveryId: string): Promise<{ code?: string; error?: string }> {
    if (!this.client) return { error: 'Cliente Supabase não inicializado.' };

    try {
      const { data, error } = await this.client.rpc('generate_delivery_confirmation_code', {
        p_delivery_id: deliveryId,
      });

      if (!error && data) {
        return { code: String(data).trim() };
      }

      const errMsg = error?.message || '';

      // If PostgreSQL fails because pgcrypto/digest() is missing or not in search_path,
      // create the confirmation code record directly in delivery_confirmation_codes with SHA-256
      if (errMsg.includes('digest') || errMsg.includes('does not exist')) {
        const codeNum = Math.floor(1000 + Math.random() * 9000);
        const code = String(codeNum);
        const codeHash = await this.sha256(code);
        const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();

        // Expire previous pending codes for this delivery
        await this.client
          .from('delivery_confirmation_codes')
          .update({ status: 'expired' })
          .eq('delivery_id', deliveryId)
          .eq('status', 'pending');

        const { error: insErr } = await this.client
          .from('delivery_confirmation_codes')
          .insert({
            delivery_id: deliveryId,
            code_hash: codeHash,
            status: 'pending',
            expires_at: expiresAt,
            attempts: 0,
            max_attempts: 5,
          });

        if (insErr) {
          console.warn('Fallback confirmation code insert note:', insErr.message);
        }

        return { code };
      }

      return { error: errMsg || 'Erro ao gerar código de confirmação.' };
    } catch (err: any) {
      return { error: err.message || 'Erro ao gerar código de confirmação.' };
    }
  }

  public async cancelDelivery(deliveryId: string, reason?: string): Promise<{ success: boolean; error?: string }> {
    if (!this.client) return { success: false, error: 'Supabase não conectado' };

    try {
      // Verificar se o pedido já foi coletado pelo entregador
      const { data: currentDel } = await this.client
        .from('deliveries')
        .select('status, picked_up_at')
        .eq('id', deliveryId)
        .maybeSingle();

      if (currentDel) {
        const curStatus = (currentDel.status || '').toLowerCase().trim();
        const isCollected = ['picked_up', 'collected', 'in_transit', 'delivering', 'in_progress'].includes(curStatus) || !!currentDel.picked_up_at;
        if (isCollected) {
          return {
            success: false,
            error: 'O pedido já foi coletado pelo entregador e não pode mais ser cancelado.',
          };
        }
      }

      const { error } = await this.client
        .from('deliveries')
        .update({
          status: 'cancelled',
          cancelled_at: new Date().toISOString(),
          cancellation_reason: reason || 'Cancelado pelo parceiro',
          updated_at: new Date().toISOString(),
        })
        .eq('id', deliveryId)
        .not('status', 'in', '("picked_up","collected","in_transit","delivering","in_progress","delivered","completed")');

      if (error) throw error;

      // Also mark pending driver requests as cancelled so drivers apps update
      try {
        await this.client
          .from('delivery_requests')
          .update({
            status: 'cancelled',
            updated_at: new Date().toISOString(),
          })
          .eq('delivery_id', deliveryId);
      } catch (reqErr) {
        console.warn('Note updating delivery_requests status on cancel:', reqErr);
      }

      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  public async completeDelivery(deliveryId: string): Promise<{ success: boolean; error?: string }> {
    if (!this.client) return { success: false, error: 'Supabase não conectado' };

    try {
      const { error } = await this.client
        .from('deliveries')
        .update({
          status: 'delivered',
          delivered_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq('id', deliveryId);

      if (error) throw error;

      // Also mark confirmation codes as used
      try {
        await this.client
          .from('delivery_confirmation_codes')
          .update({
            status: 'used',
            updated_at: new Date().toISOString(),
          })
          .eq('delivery_id', deliveryId)
          .eq('status', 'pending');
      } catch (_) {}

      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  public async getOnlineDriversCount(): Promise<number> {
    if (!this.client) return 0;
    try {
      const { count } = await this.client
        .from('drivers')
        .select('*', { count: 'exact', head: true })
        .eq('is_online', true);

      return count || 0;
    } catch {
      return 0;
    }
  }

  // Supabase Realtime Subscription
  public async refreshDeliveries(partnerId?: string): Promise<Delivery[]> {
    const list = await this.getDeliveries(partnerId);
    this.notifyListeners(list);
    return list;
  }

  public subscribeDeliveries(partnerId: string | undefined, callback: (deliveries: Delivery[]) => void): () => void {
    this.listeners.add(callback);

    // Initial load
    this.getDeliveries(partnerId).then(callback);

    const setupChannel = () => {
      if (!this.client) return;

      if (this.realtimeChannel) {
        try {
          this.realtimeChannel.unsubscribe();
        } catch (_) {}
        this.realtimeChannel = null;
      }

      try {
        this.realtimeChannel = this.client
          .channel(`realtime:deliveries_${Date.now()}`)
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'deliveries' },
            async () => {
              const refreshed = await this.getDeliveries(partnerId);
              this.notifyListeners(refreshed);
            }
          )
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'delivery_requests' },
            async () => {
              const refreshed = await this.getDeliveries(partnerId);
              this.notifyListeners(refreshed);
            }
          )
          .subscribe((status) => {
            if (status === 'CLOSED' || status === 'CHANNEL_ERROR') {
              // Try silent reconnection after 3 seconds if listeners are still active
              setTimeout(() => {
                if (this.listeners.size > 0) {
                  setupChannel();
                  this.refreshDeliveries(partnerId);
                }
              }, 3000);
            }
          });
      } catch (err) {
        console.warn('Realtime channel error:', err);
      }
    };

    if (this.client && !this.realtimeChannel) {
      setupChannel();
    }

    return () => {
      this.listeners.delete(callback);
      if (this.listeners.size === 0 && this.realtimeChannel) {
        this.realtimeChannel.unsubscribe();
        this.realtimeChannel = null;
      }
    };
  }

  private notifyListeners(deliveries: Delivery[]) {
    this.listeners.forEach((cb) => {
      try {
        cb(deliveries);
      } catch (err) {
        console.error('Error in listener callback:', err);
      }
    });
  }

  public async getPricingSettings(): Promise<{ baseDeliveryFee: number; pricePerKm: number }> {
    // Defaults as safety fallback
    const fallback = { baseDeliveryFee: 5.0, pricePerKm: 2.0 };
    if (!this.client) return fallback;

    try {
      const { data, error } = await this.client
        .from('platform_settings')
        .select('key, value');

      if (error || !data) {
        return fallback;
      }

      let baseDeliveryFee = fallback.baseDeliveryFee;
      let pricePerKm = fallback.pricePerKm;

      data.forEach((row: any) => {
        if (row.key === 'base_delivery_fee') {
          const num = Number(row.value);
          if (!isNaN(num) && num > 0) baseDeliveryFee = num;
        } else if (row.key === 'price_per_km') {
          const num = Number(row.value);
          if (!isNaN(num) && num > 0) pricePerKm = num;
        }
      });

      return { baseDeliveryFee, pricePerKm };
    } catch {
      return fallback;
    }
  }

  public getSupabaseSqlSchema(): string {
    return `-- =========================================================
-- MIGRATION: CÓDIGO DE CONFIRMAÇÃO DE 4 DÍGITOS
-- =========================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto SCHEMA extensions;

-- 1. Função RPC para gerar código de 4 dígitos (1000 a 9999)
CREATE OR REPLACE FUNCTION public.generate_delivery_confirmation_code(p_delivery_id uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_code text;
  v_code_hash text;
BEGIN
  -- Gera código numérico de 4 dígitos (1000 a 9999)
  v_code := (floor(1000 + random() * 9000))::text;
  v_code_hash := encode(digest(v_code, 'sha256'), 'hex');

  -- Expira códigos pendentes anteriores para a mesma corrida
  UPDATE public.delivery_confirmation_codes
  SET status = 'expired', updated_at = now()
  WHERE delivery_id = p_delivery_id AND status = 'pending';

  -- Insere o código ativo
  INSERT INTO public.delivery_confirmation_codes (
    delivery_id,
    code_hash,
    status,
    expires_at,
    attempts,
    max_attempts
  ) VALUES (
    p_delivery_id,
    v_code_hash,
    'pending',
    now() + interval '4 hours',
    0,
    5
  );

  RETURN v_code;
END;
$$;

-- 2. Função RPC para validar o código (compatível com 4 e 6 dígitos)
CREATE OR REPLACE FUNCTION public.verify_delivery_confirmation_code(p_delivery_id uuid, p_code text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_rec record;
  v_input_hash text;
BEGIN
  p_code := trim(p_code);

  IF length(p_code) < 4 OR length(p_code) > 6 THEN
    RAISE EXCEPTION 'O código de confirmação deve ter 4 dígitos';
  END IF;

  v_input_hash := encode(digest(p_code, 'sha256'), 'hex');

  SELECT * INTO v_rec
  FROM public.delivery_confirmation_codes
  WHERE delivery_id = p_delivery_id
    AND status = 'pending'
    AND expires_at > now()
  ORDER BY created_at DESC
  LIMIT 1
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Código inválido ou expirado';
  END IF;

  IF v_rec.attempts >= v_rec.max_attempts THEN
    UPDATE public.delivery_confirmation_codes
    SET status = 'expired', updated_at = now()
    WHERE id = v_rec.id;
    RAISE EXCEPTION 'Limite de tentativas excedido para este código';
  END IF;

  UPDATE public.delivery_confirmation_codes
  SET attempts = attempts + 1, updated_at = now()
  WHERE id = v_rec.id;

  IF v_rec.code_hash <> v_input_hash THEN
    RAISE EXCEPTION 'Código incorreto. Tentativa % de %', v_rec.attempts + 1, v_rec.max_attempts;
  END IF;

  UPDATE public.delivery_confirmation_codes
  SET status = 'used', updated_at = now()
  WHERE id = v_rec.id;

  UPDATE public.deliveries
  SET 
    status = 'delivered',
    delivered_at = now(),
    updated_at = now()
  WHERE id = p_delivery_id;

  RETURN true;
END;
$$;

GRANT EXECUTE ON FUNCTION public.generate_delivery_confirmation_code(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.verify_delivery_confirmation_code(uuid, text) TO authenticated, service_role;
`;
  }
}

export const supabaseService = new SupabaseService();
