'use client';

import { useState, useEffect } from 'react';
import { toast } from 'sonner';
import { Clock, ShieldCheck, Save, Loader2, Info } from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

const TIMEOUT_OPTIONS = [
  { value: '0', label: 'Disabled (Recommended for active support desks)' },
  { value: '15', label: '15 minutes (High security)' },
  { value: '30', label: '30 minutes' },
  { value: '60', label: '1 hour' },
  { value: '240', label: '4 hours' },
  { value: '480', label: '8 hours (End of shift)' },
];

export function IdleTimeoutCard() {
  const { profile } = useAuth();
  const supabase = createClient();
  const businessId = profile?.business_id;
  const isSuperAdmin = profile?.is_superadmin;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [selectedMinutes, setSelectedMinutes] = useState<string>('0');

  useEffect(() => {
    if (isSuperAdmin) {
      setSelectedMinutes('30');
      setLoading(false);
      return;
    }

    if (!businessId) {
      setLoading(false);
      return;
    }

    let mounted = true;
    async function loadSettings() {
      try {
        const { data, error } = await supabase
          .from('business_settings')
          .select('value')
          .eq('business_id', businessId)
          .maybeSingle();

        if (error) {
          console.error('[IdleTimeoutCard] Failed to fetch settings:', error);
        }

        if (mounted && data?.value) {
          const minutes = Number(data.value.idle_timeout_minutes);
          if (Number.isFinite(minutes) && minutes >= 0) {
            setSelectedMinutes(String(minutes));
            localStorage.setItem('hopechat_tenant_idle_timeout_minutes', String(minutes));
          }
        }
      } catch (err) {
        console.error('[IdleTimeoutCard] Error:', err);
      } finally {
        if (mounted) setLoading(false);
      }
    }

    loadSettings();

    return () => {
      mounted = false;
    };
  }, [businessId, isSuperAdmin, supabase]);

  const handleSave = async () => {
    if (isSuperAdmin || !businessId) return;

    setSaving(true);
    const minutes = parseInt(selectedMinutes, 10);

    try {
      const { data: existing } = await supabase
        .from('business_settings')
        .select('value')
        .eq('business_id', businessId)
        .maybeSingle();

      const { error } = await supabase
        .from('business_settings')
        .upsert({
          business_id: businessId,
          value: {
            ...(existing?.value ?? {}),
            idle_timeout_minutes: minutes,
          },
          updated_at: new Date().toISOString(),
        });

      if (error) throw error;

      localStorage.setItem('hopechat_tenant_idle_timeout_minutes', String(minutes));

      // Notify running IdleTimeoutManager in current tab
      window.dispatchEvent(
        new CustomEvent('hopechat:idle-timeout-change', { detail: { minutes } })
      );

      // Broadcast to other open tabs
      try {
        const channel = new BroadcastChannel('hopechat_idle_sync');
        channel.postMessage({ type: 'TIMEOUT_SETTING', minutes });
        channel.close();
      } catch {
        // channel fallback
      }

      toast.success(
        minutes === 0
          ? 'Inactivity logout disabled'
          : `Inactivity logout set to ${TIMEOUT_OPTIONS.find(o => o.value === selectedMinutes)?.label || `${minutes} minutes`}`
      );
    } catch (err) {
      console.error('[IdleTimeoutCard] Save error:', err);
      toast.error('Failed to save inactivity timeout setting');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="bg-card/40 border-border">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-foreground">
            <Clock className="size-4 text-primary" />
            Automatic Sign-out (Inactivity Timeout)
          </CardTitle>
          {isSuperAdmin && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/30 bg-rose-500/10 px-2.5 py-0.5 text-xs font-semibold text-rose-500">
              <ShieldCheck className="size-3.5" />
              Super Admin Policy: 30m
            </span>
          )}
        </div>
        <CardDescription className="text-muted-foreground text-xs">
          Automatically signs out inactive sessions after a period of no keyboard or mouse activity to protect confidential customer WhatsApp conversations.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {isSuperAdmin ? (
          <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/20 bg-rose-500/5 p-3 text-xs text-rose-600 dark:text-rose-400">
            <ShieldCheck className="size-4 shrink-0 mt-0.5" />
            <p>
              As a platform Super Admin with tenant impersonation and billing management access, a strict <strong>30-minute idle session timeout</strong> is enforced across all operations for compliance and security.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="max-w-md space-y-1.5">
              <Label htmlFor="idle-timeout-select" className="text-xs font-medium text-foreground">
                Inactivity threshold
              </Label>
              {loading ? (
                <div className="h-9 w-full rounded-md border border-border bg-muted/40 animate-pulse" />
              ) : (
                <Select
                  value={selectedMinutes}
                  onValueChange={(val) => val && setSelectedMinutes(val)}
                  disabled={saving}
                >
                  <SelectTrigger id="idle-timeout-select" className="w-full bg-card border-border text-foreground text-xs h-9">
                    <SelectValue placeholder="Select timeout" />
                  </SelectTrigger>
                  <SelectContent className="bg-card border-border text-foreground">
                    {TIMEOUT_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value} className="text-xs">
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>

            <div className="flex items-start gap-2 rounded-lg bg-muted/50 p-2.5 text-[11px] text-muted-foreground">
              <Info className="size-3.5 shrink-0 mt-0.5 text-primary" />
              <p>
                When enabled, users receive a 60-second warning countdown with a gentle chime before being signed out. Any active mouse movement, keystroke, or click across any open HopeChat tab instantly resets the timer.
              </p>
            </div>

            <Button
              type="button"
              size="sm"
              onClick={handleSave}
              disabled={loading || saving}
              className="h-8 px-3 text-xs bg-primary text-primary-foreground hover:bg-primary/90 font-semibold"
            >
              {saving ? (
                <>
                  <Loader2 className="size-3.5 animate-spin mr-1.5" />
                  Saving...
                </>
              ) : (
                <>
                  <Save className="size-3.5 mr-1.5" />
                  Save Timeout Setting
                </>
              )}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
