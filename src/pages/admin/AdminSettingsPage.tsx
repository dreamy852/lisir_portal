import React, {useCallback, useEffect, useState} from 'react';
import {useTranslation} from 'react-i18next';
import {toast} from 'sonner';
import {useSite} from '../../context/SiteContext';
import {apiFetch} from '../../lib/api';
import type {SiteSettingsBundle} from '../../shared/types';
import {BrandLogo} from '../../components/common/BrandLogo';
import {Button} from '../../components/ui/button';
import {Input, Textarea} from '../../components/ui/input';
import {Checkbox, Label} from '../../components/ui/controls';

export function AdminSettingsPage() {
  const {t} = useTranslation();
  const {lang, refreshBootstrap} = useSite();
  const [settings, setSettings] = useState<SiteSettingsBundle | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const res = await apiFetch<{settings: SiteSettingsBundle}>('/api/admin/settings');
    setSettings(res.settings);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const uploadPublicAsset = async (
    file: File,
    category: string,
    onDone: (r2Key: string) => void,
  ) => {
    const fd = new FormData();
    fd.append('category', category);
    fd.append('file', file);
    try {
      const res = await apiFetch<{r2Key: string}>('/api/admin/media/upload', {
        method: 'POST',
        body: fd,
      });
      onDone(res.r2Key);
      toast.success(lang === 'zh-HK' ? '圖片已上載至 R2' : 'Uploaded to R2');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Upload failed');
    }
  };

  const saveSection = async (key: keyof SiteSettingsBundle) => {
    if (!settings) return;
    setSaving(true);
    try {
      await apiFetch(`/api/admin/settings/${key}`, {
        method: 'PUT',
        body: JSON.stringify(settings[key]),
      });
      await refreshBootstrap();
      toast.success(lang === 'zh-HK' ? '已儲存設定' : 'Settings saved');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  if (!settings) return <div className="text-sm text-slate-500">{t('common.loading')}</div>;

  return (
    <div className="space-y-8">
      <h1 className="font-display text-2xl font-bold text-slate-900">
        {t('admin.nav.settings')}
      </h1>

      {/* 1. Branding & Logo Upload */}
      <section className="rounded-lg border border-slate-200 bg-white p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display font-semibold text-lg text-slate-900">
            {lang === 'zh-HK' ? '教室標誌（Logo）及名稱設定' : 'Logo & Branding'}
          </h2>
          <Button size="sm" disabled={saving} onClick={() => void saveSection('branding')}>
            {t('common.save')}
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-6">
          <BrandLogo size="lg" />
          <div className="space-y-1.5">
            <Label>
              {lang === 'zh-HK'
                ? '上載李Sir教室正式標誌（JPG / PNG / WebP / SVG）'
                : 'Upload Official Li Sir Classroom Logo'}
            </Label>
            <Input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/svg+xml"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) {
                  void uploadPublicAsset(f, 'branding', (r2Key) =>
                    setSettings({...settings, branding: {...settings.branding, logoR2Key: r2Key}}),
                  );
                }
              }}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
          <div className="space-y-1">
            <Label>中文名稱</Label>
            <Input
              value={settings.branding.brandNameZh}
              onChange={(e) =>
                setSettings({...settings, branding: {...settings.branding, brandNameZh: e.target.value}})
              }
            />
          </div>
          <div className="space-y-1">
            <Label>English Name</Label>
            <Input
              value={settings.branding.brandNameEn}
              onChange={(e) =>
                setSettings({...settings, branding: {...settings.branding, brandNameEn: e.target.value}})
              }
            />
          </div>
        </div>
      </section>

      {/* 2. Contact Placeholders */}
      <section className="rounded-lg border border-slate-200 bg-white p-6 space-y-4 text-sm">
        <div className="flex items-center justify-between">
          <h2 className="font-display font-semibold text-lg text-slate-900">
            {lang === 'zh-HK' ? '聯絡資料及開放時間' : 'Contact & Opening Hours'}
          </h2>
          <Button size="sm" disabled={saving} onClick={() => void saveSection('contact')}>
            {t('common.save')}
          </Button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label>地址（繁體中文）</Label>
            <Input
              value={settings.contact.addressZh}
              onChange={(e) =>
                setSettings({...settings, contact: {...settings.contact, addressZh: e.target.value}})
              }
            />
          </div>
          <div className="space-y-1">
            <Label>Address (English)</Label>
            <Input
              value={settings.contact.addressEn}
              onChange={(e) =>
                setSettings({...settings, contact: {...settings.contact, addressEn: e.target.value}})
              }
            />
          </div>
          <div className="space-y-1">
            <Label>Email</Label>
            <Input
              value={settings.contact.email}
              onChange={(e) =>
                setSettings({...settings, contact: {...settings.contact, email: e.target.value}})
              }
            />
          </div>
          <div className="space-y-1">
            <Label>Telephone</Label>
            <Input
              value={settings.contact.phone}
              onChange={(e) =>
                setSettings({...settings, contact: {...settings.contact, phone: e.target.value}})
              }
            />
          </div>
          <div className="space-y-1">
            <Label>開放時間（繁體中文）</Label>
            <Input
              value={settings.contact.hoursZh}
              onChange={(e) =>
                setSettings({...settings, contact: {...settings.contact, hoursZh: e.target.value}})
              }
            />
          </div>
          <div className="space-y-1">
            <Label>Opening Hours (English)</Label>
            <Input
              value={settings.contact.hoursEn}
              onChange={(e) =>
                setSettings({...settings, contact: {...settings.contact, hoursEn: e.target.value}})
              }
            />
          </div>
        </div>
      </section>

      {/* 3. Payment Methods & QR Codes */}
      <section className="rounded-lg border border-slate-200 bg-white p-6 space-y-6 text-sm">
        <div className="flex items-center justify-between">
          <h2 className="font-display font-semibold text-lg text-slate-900">
            {lang === 'zh-HK'
              ? '收款方式設定（FPS / AlipayHK / WeChat Pay）'
              : 'Manual Payment Methods & QR Codes'}
          </h2>
          <Button size="sm" disabled={saving} onClick={() => void saveSection('payments')}>
            {t('common.save')}
          </Button>
        </div>

        {(['fps', 'alipay', 'wechat_pay'] as const).map((methodKey) => {
          const cfg = settings.payments[methodKey];
          return (
            <div key={methodKey} className="rounded-md border border-slate-200 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-900">{t(`paymentMethod.${methodKey}`)}</span>
                <label className="flex items-center gap-2 cursor-pointer">
                  <Checkbox
                    checked={cfg.enabled}
                    onCheckedChange={(v) =>
                      setSettings({
                        ...settings,
                        payments: {
                          ...settings.payments,
                          [methodKey]: {...cfg, enabled: v === true},
                        },
                      })
                    }
                  />
                  <span>Enabled</span>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input
                  placeholder="Account Name"
                  value={cfg.accountName}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      payments: {
                        ...settings.payments,
                        [methodKey]: {...cfg, accountName: e.target.value},
                      },
                    })
                  }
                />
                <Input
                  placeholder="Account ID / FPS Phone"
                  value={cfg.accountId}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      payments: {
                        ...settings.payments,
                        [methodKey]: {...cfg, accountId: e.target.value},
                      },
                    })
                  }
                />
                <Textarea
                  rows={2}
                  placeholder="付款指示（繁體中文）"
                  value={cfg.instructionsZh}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      payments: {
                        ...settings.payments,
                        [methodKey]: {...cfg, instructionsZh: e.target.value},
                      },
                    })
                  }
                />
                <Textarea
                  rows={2}
                  placeholder="Payment Instructions (English)"
                  value={cfg.instructionsEn}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      payments: {
                        ...settings.payments,
                        [methodKey]: {...cfg, instructionsEn: e.target.value},
                      },
                    })
                  }
                />
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <Input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      void uploadPublicAsset(f, 'qr', (r2Key) =>
                        setSettings({
                          ...settings,
                          payments: {
                            ...settings.payments,
                            [methodKey]: {...cfg, qrR2Key: r2Key},
                          },
                        }),
                      );
                    }
                  }}
                />
                {cfg.qrR2Key && (
                  <img
                    src={`/api/media/${cfg.qrR2Key}`}
                    alt={`${methodKey} QR`}
                    className="h-14 w-14 object-contain border border-slate-200 rounded"
                  />
                )}
              </div>
            </div>
          );
        })}
      </section>

      {/* 4. General, Retention & Notification Toggles */}
      <section className="rounded-lg border border-slate-200 bg-white p-6 space-y-4 text-sm">
        <div className="flex items-center justify-between">
          <h2 className="font-display font-semibold text-lg text-slate-900">
            {lang === 'zh-HK' ? '系統、資料保留與自動通知開關' : 'General, Retention & Email Notification Toggles'}
          </h2>
          <Button size="sm" disabled={saving} onClick={() => void saveSection('general')}>
            {t('common.save')}
          </Button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1">
            <Label>Data Retention Days (Privacy Policy)</Label>
            <Input
              type="number"
              min={30}
              value={settings.general.dataRetentionDays}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  general: {...settings.general, dataRetentionDays: Number(e.target.value)},
                })
              }
            />
          </div>
          <div className="space-y-1">
            <Label>Default Language</Label>
            <select
              value={settings.general.defaultLanguage}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  general: {...settings.general, defaultLanguage: e.target.value as 'zh-HK' | 'en'},
                })
              }
              className="flex min-h-[42px] w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
            >
              <option value="zh-HK">繁體中文 (zh-HK)</option>
              <option value="en">English (en)</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          {(
            [
              ['registrationAck', 'Registration Acknowledgement'],
              ['welcomeEmail', 'Welcome Email'],
              ['receiptAck', 'Receipt Submission Acknowledgement'],
              ['paymentConfirm', 'Payment Confirmation'],
              ['paymentReject', 'Payment Rejection'],
              ['classReminders', 'Upcoming Class Reminders (Cron)'],
              ['paymentDeadlineReminders', 'Payment Deadline Reminders (Cron)'],
              ['scheduleChanges', 'Schedule Change Alerts'],
              ['ownerNewRegAlert', 'Owner New Registration Alert'],
              ['ownerEnquiryAlert', 'Owner New Enquiry Alert'],
            ] as const
          ).map(([toggleKey, label]) => (
            <label key={toggleKey} className="flex items-center gap-2.5 cursor-pointer">
              <Checkbox
                checked={settings.general.emailNotifications[toggleKey]}
                onCheckedChange={(v) =>
                  setSettings({
                    ...settings,
                    general: {
                      ...settings.general,
                      emailNotifications: {
                        ...settings.general.emailNotifications,
                        [toggleKey]: v === true,
                      },
                    },
                  })
                }
              />
              <span>{label}</span>
            </label>
          ))}
        </div>
      </section>
    </div>
  );
}
