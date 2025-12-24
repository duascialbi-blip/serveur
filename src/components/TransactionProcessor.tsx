import { supabase } from '../lib/supabase';

export interface TransferData {
  serverId: string;
  toAccount: string;
  amount: string;
  currency: string;
  description: string;
}

export async function processTransfer(data: TransferData): Promise<{ success: boolean; newBalance?: number; error?: string }> {
  try {
    const { data: server, error: fetchError } = await supabase
      .from('servers')
      .select('balance, currency')
      .eq('id', data.serverId)
      .maybeSingle();

    if (fetchError) throw fetchError;
    if (!server) return { success: false, error: 'Server not found' };

    const transferAmount = parseFloat(data.amount);
    const currentBalance = parseFloat(server.balance);

    if (transferAmount > currentBalance) {
      return { success: false, error: 'Insufficient funds' };
    }

    const newBalance = currentBalance - transferAmount;

    const { error: updateError } = await supabase
      .from('servers')
      .update({
        balance: newBalance,
        balance_last_updated: new Date().toISOString()
      })
      .eq('id', data.serverId);

    if (updateError) throw updateError;

    return { success: true, newBalance };
  } catch (error) {
    console.error('Transfer error:', error);
    return { success: false, error: 'Transfer failed' };
  }
}

export async function getServerBalance(serverId: string): Promise<{ balance: number; currency: string } | null> {
  try {
    const { data, error } = await supabase
      .from('servers')
      .select('balance, currency')
      .eq('id', serverId)
      .maybeSingle();

    if (error) throw error;
    if (!data) return null;

    return {
      balance: parseFloat(data.balance),
      currency: data.currency
    };
  } catch (error) {
    console.error('Error fetching balance:', error);
    return null;
  }
}
