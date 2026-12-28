export interface AddressLookupResult {
  cep: string;
  street: string;
  neighborhood: string;
  city: string;
  state: string;
  error?: boolean;
}

export async function fetchAddressByCep(cep: string): Promise<AddressLookupResult | null> {
  const cleanCep = cep.replace(/\D/g, '');
  if (cleanCep.length !== 8) return null;

  try {
    // Try BrasilAPI first
    const brasilApiRes = await fetch(`https://brasilapi.com.br/api/cep/v1/${cleanCep}`, {
      signal: AbortSignal.timeout(3500)
    });
    if (brasilApiRes.ok) {
      const data = await brasilApiRes.json();
      return {
        cep: formatCep(cleanCep),
        street: data.street || '',
        neighborhood: data.neighborhood || '',
        city: data.city || '',
        state: data.state || '',
      };
    }
  } catch {
    // Fallback to ViaCEP
  }

  try {
    const viaCepRes = await fetch(`https://viacep.com.br/ws/${cleanCep}/json/`, {
      signal: AbortSignal.timeout(3500)
    });
    if (viaCepRes.ok) {
      const data = await viaCepRes.json();
      if (!data.erro) {
        return {
          cep: formatCep(cleanCep),
          street: data.logradouro || '',
          neighborhood: data.bairro || '',
          city: data.localidade || '',
          state: data.uf || '',
        };
      }
    }
  } catch (err) {
    console.error('Error fetching CEP:', err);
  }

  return null;
}

// Formatters and Masks
export function formatCnpj(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 14);
  return digits
    .replace(/^(\d{2})(\d)/, '$1.$2')
    .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/\.(\d{3})(\d)/, '.$1/$2')
    .replace(/(\d{4})(\d)/, '$1-$2');
}

export function formatPhone(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 11);
  if (digits.length <= 10) {
    return digits
      .replace(/^(\d{2})(\d)/, '($1) $2')
      .replace(/(\d{4})(\d)/, '$1-$2');
  }
  return digits
    .replace(/^(\d{2})(\d)/, '($1) $2')
    .replace(/(\d{5})(\d)/, '$1-$2');
}

export function formatCep(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 8);
  return digits.replace(/^(\d{5})(\d)/, '$1-$2');
}

export function formatCurrency(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value);
}
