import { supabase } from './supabase';

/**
 * Fire-and-forget Telegram alert via the `notify-telegram` Supabase Edge Function
 * when a new site is submitted. Uses zero Resend email quota and deduplicates
 * server-side against any database webhook triggers.
 */
export async function notifyTelegramNewSubmission(submissionId: string): Promise<void> {
  if (!submissionId) return;
  try {
    const { error } = await supabase.functions.invoke('notify-telegram', {
      body: { submissionId },
    });
    if (error) {
      console.warn('Telegram notification skipped:', error.message);
    }
  } catch (err) {
    console.warn('Telegram notification error:', err);
  }
}
