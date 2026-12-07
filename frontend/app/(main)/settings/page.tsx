'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  User,
  Shield,
  Bell,
  Palette,
  FileText,
  Lock,
  Globe,
  Monitor,
  Sun,
  Moon,
  BellRing,
  Send,
  VolumeX,
  Ban,
  KeyRound,
  LogOut,
  Trash2,
  ChevronRight,
  Check,
  Loader2,
  AlertTriangle,
  Search,
  ArrowLeft,
  X,
  PauseCircle,
  Download,
  Smartphone,
  ShieldAlert,
  MessageSquare,
  AtSign,
  Eye,
  Repeat2,
  Bookmark,
  Heart,
  Clock,
  Languages,
  SlidersHorizontal,
  PlayCircle,
  Wifi,
  Type,
  Sparkles,
  Flag,
  Filter,
  Activity,
  History,
} from 'lucide-react';
import api from '@/lib/axios';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/store/useAuthStore';
import { useUserStore } from '@/store/useUserStore';
import { useThemeStore, ThemePreference } from '@/store/useThemeStore';
import { Avatar } from '@/components/ui/Avatar';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import {
  ToggleSwitch,
  ComingSoonBadge,
  SectionHeading,
  SettingsGroupCard,
  SettingRow,
  SegmentedChoice,
} from '@/components/settings/SettingsPrimitives';
import {
  isPushSupported,
  getPushPermission,
  getActiveBrowserSubscription,
  subscribeBrowserToPush,
  unsubscribeBrowserFromPush,
  sendTestPushNotification,
} from '@/lib/push';

type SettingsSection =
  | 'account'
  | 'security'
  | 'privacy'
  | 'interactions'
  | 'moderation'
  | 'notifications'
  | 'appearance'
  | 'content'
  | 'activity'
  | 'about';

interface SettingsMenuItem {
  id: SettingsSection;
  groupTitle: string;
  label: string;
  description: string;
  keywords: string;
  Icon: typeof User;
}

interface SettingsMenuGroup {
  title: string;
  items: SettingsMenuItem[];
}

/**
 * Scalable Settings Registry — add future sections here to automatically
 * wire navigation, search indexing, URL ?tab= deep links, and mobile breadcrumbs.
 */
const SETTINGS_GROUPS: SettingsMenuGroup[] = [
  {
    title: 'Account',
    items: [
      {
        id: 'account',
        groupTitle: 'Account',
        label: 'Your account',
        description: 'Profile summary, data archive, temporary disable, and permanent deletion',
        keywords: 'profile email handle logout sign out disable deactivate pause hibernate delete data export archive',
        Icon: User,
      },
      {
        id: 'security',
        groupTitle: 'Account',
        label: 'Password & security',
        description: 'Password updates, 2FA, active sessions, and login alerts',
        keywords: 'password change security 2fa two factor authenticator devices sessions sign out all login alerts',
        Icon: KeyRound,
      },
    ],
  },
  {
    title: 'Privacy & safety',
    items: [
      {
        id: 'privacy',
        groupTitle: 'Privacy & safety',
        label: 'Account privacy',
        description: 'Private account mode, activity status, mentions, and discoverability',
        keywords: 'private public account followers approval lock activity online status tags mentions search email',
        Icon: Lock,
      },
      {
        id: 'interactions',
        groupTitle: 'Privacy & safety',
        label: 'Interactions & messaging',
        description: 'Direct message permissions, read receipts, replies, and repost rules',
        keywords: 'messages dm requests read receipts seen replies comments reposts quotes default audience',
        Icon: MessageSquare,
      },
      {
        id: 'moderation',
        groupTitle: 'Privacy & safety',
        label: 'Blocked & muted',
        description: 'Blocked accounts, muted accounts, and hidden word filters',
        keywords: 'block unblock mute unmute safety hidden words filter keywords',
        Icon: Shield,
      },
    ],
  },
  {
    title: 'Preferences',
    items: [
      {
        id: 'notifications',
        groupTitle: 'Preferences',
        label: 'Notifications & push',
        description: 'Browser Web Push alerts, categories, email digest, and quiet hours',
        keywords: 'notifications push alerts messages followers requests likes comments reposts email quiet hours dnd vapid',
        Icon: Bell,
      },
      {
        id: 'appearance',
        groupTitle: 'Preferences',
        label: 'Appearance & display',
        description: 'System, Light, and Dark themes, text size, motion, and feed density',
        keywords: 'theme dark light system mode display appearance font size motion animations compact density',
        Icon: Palette,
      },
      {
        id: 'content',
        groupTitle: 'Preferences',
        label: 'Content & language',
        description: 'Language, autoplay media, data saver, and sensitive content controls',
        keywords: 'language english french arabic autoplay gif media video data saver sensitive content',
        Icon: SlidersHorizontal,
      },
    ],
  },
  {
    title: 'Activity & resources',
    items: [
      {
        id: 'activity',
        groupTitle: 'Activity & resources',
        label: 'Your activity',
        description: 'Saved posts, reposts, likes history, search history, and time spent',
        keywords: 'activity saved bookmarks reposts likes search history clear time spent usage',
        Icon: Activity,
      },
      {
        id: 'about',
        groupTitle: 'Activity & resources',
        label: 'Help & legal',
        description: 'Terms, privacy policy, cookies, accessibility, and feedback',
        keywords: 'terms privacy cookies accessibility about legal help report problem feedback',
        Icon: FileText,
      },
    ],
  },
];

interface NotificationPrefs {
  likes: boolean;
  comments: boolean;
  follows: boolean;
  messages: boolean;
  group_activity: boolean;
  email_enabled: boolean;
}

interface ModerationUserRow {
  id: string;
  name: string;
  avatarUrl?: string;
}

export default function SettingsPage() {
  const router = useRouter();
  const { user, setUser, logout } = useAuthStore();
  const updateCachedProfile = useUserStore((state) => state.updateCachedProfile);
  const { preference: themePreference, theme: resolvedTheme, setPreference: setThemePreference } =
    useThemeStore();
  const { toast } = useToast();

  const [section, setSection] = useState<SettingsSection>('account');
  const [mobileDetailOpen, setMobileDetailOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Live privacy & moderation state
  const [isPrivate, setIsPrivate] = useState<boolean>(Boolean(user?.isPrivate));
  const [savingPrivacy, setSavingPrivacy] = useState(false);
  const [blockedUsers, setBlockedUsers] = useState<ModerationUserRow[]>([]);
  const [mutedUsers, setMutedUsers] = useState<ModerationUserRow[]>([]);
  const [loadingModeration, setLoadingModeration] = useState(false);

  // Live notification preferences + Web Push state
  const [prefs, setPrefs] = useState<NotificationPrefs>({
    likes: true,
    comments: true,
    follows: true,
    messages: true,
    group_activity: true,
    email_enabled: false,
  });
  const [loadingPrefs, setLoadingPrefs] = useState(false);
  const [savingPrefKey, setSavingPrefKey] = useState<keyof NotificationPrefs | null>(null);

  const [pushSupported, setPushSupported] = useState(false);
  const [pushPermission, setPushPermission] = useState<NotificationPermission | 'unsupported'>('default');
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [subscribedDevices, setSubscribedDevices] = useState(0);
  const [pushBusy, setPushBusy] = useState(false);
  const [testingPush, setTestingPush] = useState(false);

  // Live password & sessions state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [signingOutAll, setSigningOutAll] = useState(false);

  // Live disable / delete modals
  const [disableModalOpen, setDisableModalOpen] = useState(false);
  const [disablingAccount, setDisablingAccount] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);

  // Live search history count
  const [recentSearchCount, setRecentSearchCount] = useState(0);

  const notifyPlanned = (feature: string) => {
    toast(`${feature} is ready in the layout and will be wired up next.`, 'info');
  };

  useEffect(() => {
    setIsPrivate(Boolean(user?.isPrivate));
  }, [user?.isPrivate]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const tab = new URLSearchParams(window.location.search).get('tab') as SettingsSection | null;
    const valid = SETTINGS_GROUPS.flatMap((g) => g.items).some((i) => i.id === tab);
    if (tab && valid) {
      setSection(tab);
      setMobileDetailOpen(true);
    }

    try {
      const raw = localStorage.getItem('sayplaza_recent_searches');
      const parsed = raw ? JSON.parse(raw) : [];
      setRecentSearchCount(Array.isArray(parsed) ? parsed.length : 0);
    } catch {
      setRecentSearchCount(0);
    }
  }, []);

  useEffect(() => {
    const supported = isPushSupported();
    setPushSupported(supported);
    setPushPermission(getPushPermission());
    if (supported) {
      void getActiveBrowserSubscription().then((sub) => setPushSubscribed(Boolean(sub)));
    }
  }, []);

  const loadNotificationSettings = useCallback(async () => {
    setLoadingPrefs(true);
    try {
      const [prefsRes, statusRes] = await Promise.all([
        api.get('/notifications/preferences'),
        api.get('/notifications/push/status').catch(() => null),
      ]);
      if (prefsRes.data) {
        setPrefs({
          likes: prefsRes.data.likes ?? true,
          comments: prefsRes.data.comments ?? true,
          follows: prefsRes.data.follows ?? true,
          messages: prefsRes.data.messages ?? true,
          group_activity: prefsRes.data.group_activity ?? true,
          email_enabled: prefsRes.data.email_enabled ?? false,
        });
      }
      if (statusRes?.data) {
        setSubscribedDevices(Number(statusRes.data.subscribed_devices || 0));
      }
    } catch (err) {
      console.error('Failed to load notification settings:', err);
    } finally {
      setLoadingPrefs(false);
    }

    const supported = isPushSupported();
    setPushSupported(supported);
    setPushPermission(getPushPermission());
    if (supported) {
      const sub = await getActiveBrowserSubscription();
      setPushSubscribed(Boolean(sub));
    }
  }, []);

  const loadModerationLists = useCallback(async () => {
    setLoadingModeration(true);
    try {
      const [blockedRes, mutedRes] = await Promise.all([
        api.get('/users/me/blocked').catch(() => ({ data: [] })),
        api.get('/users/me/muted').catch(() => ({ data: [] })),
      ]);
      const blocked = Array.isArray(blockedRes.data) ? blockedRes.data : [];
      const muted = Array.isArray(mutedRes.data) ? mutedRes.data : [];

      setBlockedUsers(
        blocked
          .filter((b: any) => b?.user?.id)
          .map((b: any) => ({
            id: b.user.id,
            name: b.user.first_last_name || 'Sayplaza user',
            avatarUrl: b.user.avatar_url || undefined,
          })),
      );
      setMutedUsers(
        muted
          .filter((m: any) => m?.user?.id)
          .map((m: any) => ({
            id: m.user.id,
            name: m.user.first_last_name || 'Sayplaza user',
            avatarUrl: m.user.avatar_url || undefined,
          })),
      );
    } finally {
      setLoadingModeration(false);
    }
  }, []);

  useEffect(() => {
    if (section === 'notifications') {
      void loadNotificationSettings();
    } else if (section === 'moderation') {
      void loadModerationLists();
    }
  }, [section, loadNotificationSettings, loadModerationLists]);

  const filteredGroups = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return SETTINGS_GROUPS;
    return SETTINGS_GROUPS.map((group) => ({
      ...group,
      items: group.items.filter(
        (item) =>
          item.label.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q) ||
          item.keywords.includes(q),
      ),
    })).filter((g) => g.items.length > 0);
  }, [searchQuery]);

  const selectSection = (id: SettingsSection) => {
    setSection(id);
    setMobileDetailOpen(true);
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', `/settings?tab=${id}`);
    }
  };

  const getItemStatusHint = (id: SettingsSection): string | null => {
    if (id === 'privacy') return isPrivate ? 'Private' : 'Public';
    if (id === 'notifications') return pushSubscribed ? 'Push on' : null;
    if (id === 'appearance') {
      return themePreference.charAt(0).toUpperCase() + themePreference.slice(1);
    }
    return null;
  };

  // ─── LIVE ACTION HANDLERS ───────────────────────────────

  const handleTogglePrivacy = async (nextPrivate: boolean) => {
    if (savingPrivacy) return;
    setSavingPrivacy(true);
    const previous = isPrivate;
    setIsPrivate(nextPrivate);
    try {
      await api.patch('/users/me', { is_private: nextPrivate });
      if (user) {
        setUser({ ...user, isPrivate: nextPrivate });
        updateCachedProfile(user.id, { isPrivate: nextPrivate });
      }
      toast(
        nextPrivate
          ? 'Your account is now private. New followers will require approval.'
          : 'Your account is now public.',
        'success',
      );
    } catch {
      setIsPrivate(previous);
      toast('Could not update account privacy.', 'error');
    } finally {
      setSavingPrivacy(false);
    }
  };

  const handleUnblock = async (targetId: string, name: string) => {
    try {
      await api.delete(`/users/${targetId}/block`);
      setBlockedUsers((prev) => prev.filter((u) => u.id !== targetId));
      toast(`Unblocked ${name}`, 'success');
    } catch {
      toast(`Failed to unblock ${name}`, 'error');
    }
  };

  const handleUnmute = async (targetId: string, name: string) => {
    try {
      await api.delete(`/users/${targetId}/mute`);
      setMutedUsers((prev) => prev.filter((u) => u.id !== targetId));
      toast(`Unmuted ${name}`, 'success');
    } catch {
      toast(`Failed to unmute ${name}`, 'error');
    }
  };

  const handlePrefChange = async (key: keyof NotificationPrefs, nextVal: boolean) => {
    if (savingPrefKey) return;
    setSavingPrefKey(key);
    const prev = prefs[key];
    setPrefs((p) => ({ ...p, [key]: nextVal }));
    try {
      await api.patch('/notifications/preferences', { [key]: nextVal });
    } catch {
      setPrefs((p) => ({ ...p, [key]: prev }));
      toast('Failed to save notification preference.', 'error');
    } finally {
      setSavingPrefKey(null);
    }
  };

  const handleToggleWebPush = async (enable: boolean) => {
    if (pushBusy) return;
    setPushBusy(true);
    try {
      if (enable) {
        const res = await subscribeBrowserToPush();
        setPushSubscribed(res.subscribed);
        setSubscribedDevices(res.subscribedDevices);
        setPushPermission(getPushPermission());
        toast('Browser push notifications enabled!', 'success');
      } else {
        const res = await unsubscribeBrowserFromPush();
        setPushSubscribed(false);
        setSubscribedDevices(res.subscribedDevices);
        toast('Browser push notifications disabled on this device.', 'info');
      }
    } catch (err: any) {
      setPushPermission(getPushPermission());
      toast(err?.message || 'Could not update push notifications.', 'error');
    } finally {
      setPushBusy(false);
    }
  };

  const handleSendTestPush = async () => {
    if (testingPush) return;
    setTestingPush(true);
    try {
      const res = await sendTestPushNotification();
      if (res.sent > 0) {
        toast('Test push sent! Check your system notifications.', 'success');
      } else {
        toast('No active push subscription found on this device.', 'error');
      }
    } catch {
      toast('Failed to send test push notification.', 'error');
    } finally {
      setTestingPush(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingPassword) return;
    if (newPassword.length < 6) {
      toast('New password must be at least 6 characters.', 'error');
      return;
    }
    if (newPassword !== confirmPassword) {
      toast('New password and confirmation do not match.', 'error');
      return;
    }

    setSavingPassword(true);
    try {
      await api.post('/auth/change-password', {
        current_password: currentPassword,
        new_password: newPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      toast('Password updated successfully.', 'success');
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Failed to update password.';
      toast(Array.isArray(msg) ? msg[0] : msg, 'error');
    } finally {
      setSavingPassword(false);
    }
  };

  const handleLogoutAllDevices = async () => {
    if (signingOutAll) return;
    setSigningOutAll(true);
    try {
      await api.post('/auth/logout-all');
      toast('Signed out of all devices.', 'info');
      await logout();
      router.replace('/login');
    } catch {
      toast('Could not sign out of all devices.', 'error');
      setSigningOutAll(false);
    }
  };

  const handleDisableAccount = async () => {
    if (disablingAccount) return;
    setDisablingAccount(true);
    try {
      await api.post('/users/me/deactivate');
      toast('Account temporarily disabled. Sign in anytime to reactivate.', 'info');
      await logout();
      router.replace('/login');
    } catch {
      toast('Could not disable account right now.', 'error');
      setDisablingAccount(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (deletingAccount || deleteConfirmText.trim().toUpperCase() !== 'DELETE') return;
    setDeletingAccount(true);
    try {
      await api.delete('/users/me');
      toast('Your account has been permanently deleted.', 'info');
      await logout();
      router.replace('/login');
    } catch {
      toast('Could not delete account right now.', 'error');
      setDeletingAccount(false);
    }
  };

  const handleClearSearchHistory = () => {
    try {
      localStorage.removeItem('sayplaza_recent_searches');
      setRecentSearchCount(0);
      toast('Recent search history cleared.', 'success');
    } catch {
      // ignore
    }
  };

  const fullName = user ? `${user.firstName} ${user.lastName}`.trim() : 'Account';
  const handle = user
    ? `@${user.firstName.toLowerCase()}${user.lastName.toLowerCase()}`.replace(/\s+/g, '')
    : '';

  return (
    <div className={cn('settings-shell', mobileDetailOpen && 'settings-shell-detail-open')}>
      {/* Left Categorized Settings Rail */}
      <aside className="settings-rail" aria-label="Settings menu">
        <div style={{ padding: '20px 18px 14px' }}>
          <h1
            style={{
              margin: '0 0 14px',
              fontSize: 21,
              fontWeight: 800,
              letterSpacing: '-0.025em',
              color: 'var(--text-primary)',
            }}
          >
            Settings
          </h1>

          {/* Instant Settings Search */}
          <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
            <Search
              size={15}
              style={{
                position: 'absolute',
                left: 12,
                color: 'var(--text-muted)',
                pointerEvents: 'none',
              }}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search settings..."
              aria-label="Search settings"
              style={{
                width: '100%',
                height: 36,
                padding: '0 30px 0 34px',
                borderRadius: 10,
                border: '1px solid var(--border)',
                background: 'var(--bg-input)',
                color: 'var(--text-primary)',
                fontSize: 13.5,
                fontFamily: 'inherit',
              }}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                style={{
                  position: 'absolute',
                  right: 8,
                  width: 22,
                  height: 22,
                  borderRadius: '50%',
                  border: 'none',
                  background: 'transparent',
                  color: 'var(--text-muted)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                }}
              >
                <X size={13} />
              </button>
            )}
          </div>
        </div>

        {/* Categorized Vertical Menu */}
        <nav
          style={{
            flex: 1,
            padding: '4px 10px 28px',
            display: 'flex',
            flexDirection: 'column',
            gap: 18,
          }}
        >
          {filteredGroups.length === 0 ? (
            <div
              style={{
                padding: '28px 12px',
                textAlign: 'center',
                fontSize: 13,
                color: 'var(--text-muted)',
              }}
            >
              No settings match &ldquo;{searchQuery}&rdquo;
            </div>
          ) : (
            filteredGroups.map((group) => (
              <div key={group.title}>
                <div
                  style={{
                    padding: '0 10px 6px',
                    fontSize: 11,
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: '0.06em',
                    color: 'var(--text-muted)',
                  }}
                >
                  {group.title}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  {group.items.map((item) => {
                    const active = section === item.id;
                    const Icon = item.Icon;
                    const hint = getItemStatusHint(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => selectSection(item.id)}
                        style={{
                          width: '100%',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 10,
                          padding: '9.5px 11px',
                          borderRadius: 11,
                          border: 'none',
                          background: active ? 'var(--bg-surface)' : 'transparent',
                          color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
                          cursor: 'pointer',
                          textAlign: 'left',
                          fontFamily: 'inherit',
                          position: 'relative',
                          transition: 'background 140ms ease, color 140ms ease',
                        }}
                      >
                        {active && (
                          <span
                            aria-hidden="true"
                            style={{
                              position: 'absolute',
                              left: 0,
                              top: '50%',
                              transform: 'translateY(-50%)',
                              width: 3,
                              height: 18,
                              borderRadius: 999,
                              background: 'var(--accent)',
                            }}
                          />
                        )}
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 10,
                            minWidth: 0,
                          }}
                        >
                          <Icon
                            size={16}
                            style={{
                              color: active ? 'var(--accent)' : 'var(--text-muted)',
                              flexShrink: 0,
                            }}
                          />
                          <span
                            style={{
                              fontSize: 13.5,
                              fontWeight: active ? 700 : 500,
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            }}
                          >
                            {item.label}
                          </span>
                        </span>

                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
                          {hint && (
                            <span
                              style={{
                                fontSize: 11,
                                fontWeight: 600,
                                color: 'var(--text-muted)',
                              }}
                            >
                              {hint}
                            </span>
                          )}
                          <ChevronRight size={14} style={{ color: 'var(--text-muted)', opacity: 0.65 }} />
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </nav>
      </aside>

      {/* Right Settings Content Canvas */}
      <div className="settings-content">
        <div style={{ maxWidth: 660, width: '100%' }}>
          <button
            type="button"
            className="settings-mobile-back btn btn-ghost btn-sm"
            onClick={() => setMobileDetailOpen(false)}
            style={{ padding: '4px 10px 4px 4px', color: 'var(--text-secondary)' }}
          >
            <ArrowLeft size={16} />
            <span>All settings</span>
          </button>

          {/* ── 1. YOUR ACCOUNT ────────────────────────────────── */}
          {section === 'account' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
              <SectionHeading
                category="Account"
                title="Your account"
                subtitle="Manage your Sayplaza profile, download your data, pause your account temporarily, or delete it permanently."
              />

              {user && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 14,
                    padding: '18px 20px',
                    borderRadius: 16,
                    border: '1px solid var(--border)',
                    background: 'var(--bg-surface)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 14, minWidth: 0 }}>
                    <Avatar size="lg" name={fullName} src={user.avatarUrl} />
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)' }}>
                        {fullName}
                      </div>
                      <div style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>{handle}</div>
                      <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 2 }}>
                        {user.email}
                      </div>
                    </div>
                  </div>
                  <Link
                    href={`/profile/${user.id}`}
                    className="btn btn-secondary btn-sm"
                    style={{ flexShrink: 0 }}
                  >
                    Open profile
                  </Link>
                </div>
              )}

              <SettingsGroupCard label="Data & session">
                <SettingRow
                  icon={<Download size={16} />}
                  title="Download your data"
                  badge={<ComingSoonBadge />}
                  description="Request a portable JSON archive of your posts, profile, and messages."
                  right={
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => notifyPlanned('Data archive export')}
                    >
                      Request archive
                    </button>
                  }
                />
                <SettingRow
                  divider
                  icon={<LogOut size={16} />}
                  title="Sign out of this browser"
                  description="Ends your current session on this device."
                  right={
                    <button
                      type="button"
                      onClick={() => logout()}
                      className="btn btn-secondary btn-sm"
                      style={{ gap: 6 }}
                    >
                      <LogOut size={14} />
                      <span>Log out</span>
                    </button>
                  }
                />
              </SettingsGroupCard>

              <SettingsGroupCard label="Disable or delete account">
                <SettingRow
                  icon={<PauseCircle size={16} />}
                  title="Temporarily disable account"
                  description="Take a break. Your profile and posts stay hidden until you sign back in — logging in automatically reactivates everything."
                  right={
                    <button
                      type="button"
                      onClick={() => setDisableModalOpen(true)}
                      className="btn btn-secondary btn-sm"
                      style={{ gap: 6 }}
                    >
                      <PauseCircle size={14} />
                      <span>Disable</span>
                    </button>
                  }
                />
                <SettingRow
                  divider
                  danger
                  icon={<Trash2 size={16} />}
                  title="Delete account permanently"
                  description="Permanently closes your Sayplaza account and revokes all sessions. You will not be able to sign back in."
                  right={
                    <button
                      type="button"
                      onClick={() => setDeleteModalOpen(true)}
                      className="btn btn-secondary btn-sm"
                      style={{
                        color: 'var(--danger)',
                        borderColor: 'color-mix(in srgb, var(--danger) 45%, transparent)',
                        gap: 6,
                      }}
                    >
                      <Trash2 size={14} />
                      <span>Delete</span>
                    </button>
                  }
                />
              </SettingsGroupCard>
            </div>
          )}

          {/* ── 2. PASSWORD & SECURITY ─────────────────────────── */}
          {section === 'security' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
              <SectionHeading
                category="Account"
                title="Password & security"
                subtitle="Update your password, review active sessions, and configure extra account protection."
              />

              <form
                onSubmit={handleChangePassword}
                style={{
                  padding: '20px 22px',
                  borderRadius: 16,
                  border: '1px solid var(--border)',
                  background: 'var(--bg-surface)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 15,
                }}
              >
                <div style={{ fontSize: 14.5, fontWeight: 700, color: 'var(--text-primary)' }}>
                  Change password
                </div>
                <Input
                  label="Current password"
                  type="password"
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Enter your current password"
                  required
                />

                <div className="x-name-grid">
                  <Input
                    label="New password"
                    type="password"
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    required
                  />
                  <Input
                    label="Confirm new password"
                    type="password"
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repeat new password"
                    required
                  />
                </div>

                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'flex-end',
                    paddingTop: 8,
                    borderTop: '1px solid var(--border)',
                  }}
                >
                  <button
                    type="submit"
                    disabled={savingPassword || !currentPassword || !newPassword || !confirmPassword}
                    className={`btn btn-cta btn-md ${
                      savingPassword || !currentPassword || !newPassword || !confirmPassword
                        ? 'btn-disabled'
                        : ''
                    }`}
                    style={{ gap: 7 }}
                  >
                    {savingPassword && <Loader2 size={15} className="animate-spin" />}
                    <span>{savingPassword ? 'Updating...' : 'Update password'}</span>
                  </button>
                </div>
              </form>

              <SettingsGroupCard label="Sessions & protection">
                <SettingRow
                  icon={<Smartphone size={16} />}
                  title="Sign out of all devices"
                  description="Immediately revokes every active session token across browsers and phones."
                  right={
                    <button
                      type="button"
                      disabled={signingOutAll}
                      onClick={handleLogoutAllDevices}
                      className="btn btn-secondary btn-sm"
                      style={{ gap: 6 }}
                    >
                      {signingOutAll && <Loader2 size={13} className="animate-spin" />}
                      <span>Sign out all</span>
                    </button>
                  }
                />
                <SettingRow
                  divider
                  icon={<ShieldAlert size={16} />}
                  title="Two-factor authentication (2FA)"
                  badge={<ComingSoonBadge />}
                  description="Require an authenticator app code when signing in from a new device."
                  right={
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => notifyPlanned('Two-factor authentication')}
                    >
                      Set up
                    </button>
                  }
                />
                <SettingRow
                  divider
                  icon={<Bell size={16} />}
                  title="Unrecognized login alerts"
                  badge={<ComingSoonBadge />}
                  description="Get notified whenever your account is accessed from an unfamiliar browser."
                  right={
                    <ToggleSwitch
                      checked={false}
                      disabled
                      onChange={() => {}}
                      label="Unrecognized login alerts"
                    />
                  }
                />
              </SettingsGroupCard>
            </div>
          )}

          {/* ── 3. ACCOUNT PRIVACY ─────────────────────────────── */}
          {section === 'privacy' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
              <SectionHeading
                category="Privacy & safety"
                title="Account privacy"
                subtitle="Choose who can follow you, see your posts and connections, and discover your profile."
              />

              <SettingsGroupCard label="Visibility">
                <SettingRow
                  icon={isPrivate ? <Lock size={16} /> : <Globe size={16} />}
                  title="Private account"
                  badge={
                    <span
                      style={{
                        fontSize: 11,
                        fontWeight: 700,
                        padding: '2px 8px',
                        borderRadius: 999,
                        background: isPrivate ? 'var(--accent-muted)' : 'var(--bg-elevated)',
                        color: isPrivate ? 'var(--accent)' : 'var(--text-secondary)',
                      }}
                    >
                      {isPrivate ? 'Private' : 'Public'}
                    </span>
                  }
                  description={
                    isPrivate
                      ? 'Only approved followers can view your posts, reposts, followers, and following lists.'
                      : 'Anyone on Sayplaza can view your public posts, followers, and following lists.'
                  }
                  right={
                    <ToggleSwitch
                      checked={isPrivate}
                      disabled={savingPrivacy}
                      onChange={handleTogglePrivacy}
                      label="Private account"
                    />
                  }
                />
                <SettingRow
                  divider
                  icon={<Eye size={16} />}
                  title="Activity status"
                  badge={<ComingSoonBadge />}
                  description="Allow followers and people you message to see when you are active or last seen."
                  right={
                    <ToggleSwitch
                      checked={true}
                      disabled
                      onChange={() => {}}
                      label="Activity status"
                    />
                  }
                />
              </SettingsGroupCard>

              <SettingsGroupCard label="Mentions & discoverability">
                <SettingRow
                  icon={<AtSign size={16} />}
                  title="Who can mention you"
                  badge={<ComingSoonBadge />}
                  description="Control who can @mention you in posts and replies."
                  right={
                    <SegmentedChoice
                      value="everyone"
                      options={[
                        { id: 'everyone', label: 'Everyone' },
                        { id: 'followers', label: 'Followers' },
                        { id: 'none', label: 'No one' },
                      ]}
                      onSelect={() => notifyPlanned('Mention controls')}
                    />
                  }
                />
                <SettingRow
                  divider
                  icon={<Search size={16} />}
                  title="Discoverable by email"
                  badge={<ComingSoonBadge />}
                  description="Let people who know your email address find your Sayplaza profile."
                  right={
                    <ToggleSwitch
                      checked={false}
                      disabled
                      onChange={() => {}}
                      label="Discoverable by email"
                    />
                  }
                />
              </SettingsGroupCard>
            </div>
          )}

          {/* ── 4. INTERACTIONS & MESSAGING ────────────────────── */}
          {section === 'interactions' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
              <SectionHeading
                category="Privacy & safety"
                title="Interactions & messaging"
                subtitle="Fine-tune who can message you, reply to your posts, and share or repost your content."
              />

              <SettingsGroupCard label="Direct messages">
                <SettingRow
                  icon={<MessageSquare size={16} />}
                  title="Who can message you"
                  badge={<ComingSoonBadge />}
                  description="Choose whether anyone or only people you follow can start a conversation."
                  right={
                    <SegmentedChoice
                      value="everyone"
                      options={[
                        { id: 'everyone', label: 'Everyone' },
                        { id: 'following', label: 'Following' },
                        { id: 'none', label: 'No one' },
                      ]}
                      onSelect={() => notifyPlanned('Message permissions')}
                    />
                  }
                />
                <SettingRow
                  divider
                  icon={<Check size={16} />}
                  title="Read receipts"
                  badge={<ComingSoonBadge />}
                  description="Let others know when you have read their messages in chat."
                  right={
                    <ToggleSwitch
                      checked={true}
                      disabled
                      onChange={() => {}}
                      label="Read receipts"
                    />
                  }
                />
              </SettingsGroupCard>

              <SettingsGroupCard label="Posts & reposts">
                <SettingRow
                  icon={<Globe size={16} />}
                  title="Default post audience"
                  badge={<ComingSoonBadge />}
                  description="Pre-select who can see new posts you compose."
                  right={
                    <SegmentedChoice
                      value="public"
                      options={[
                        { id: 'public', label: 'Public' },
                        { id: 'friends', label: 'Followers' },
                        { id: 'private', label: 'Only me' },
                      ]}
                      onSelect={() => notifyPlanned('Default post audience')}
                    />
                  }
                />
                <SettingRow
                  divider
                  icon={<Repeat2 size={16} />}
                  title="Allow reposts & quotes"
                  badge={<ComingSoonBadge />}
                  description="Allow other users to repost or quote your public posts."
                  right={
                    <ToggleSwitch
                      checked={true}
                      disabled
                      onChange={() => {}}
                      label="Allow reposts and quotes"
                    />
                  }
                />
              </SettingsGroupCard>
            </div>
          )}

          {/* ── 5. BLOCKED & MUTED ─────────────────────────────── */}
          {section === 'moderation' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
              <SectionHeading
                category="Privacy & safety"
                title="Blocked & muted"
                subtitle="Manage people you have blocked or muted, plus keyword filters."
              />

              <SettingsGroupCard label={`Blocked accounts (${blockedUsers.length})`}>
                <div style={{ padding: '14px 18px' }}>
                  {loadingModeration ? (
                    <div style={{ fontSize: 13.5, color: 'var(--text-muted)' }}>
                      Loading blocked accounts...
                    </div>
                  ) : blockedUsers.length === 0 ? (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: 'var(--text-muted)', fontSize: 13.5 }}>
                      <Ban size={16} />
                      <span>You haven&apos;t blocked anyone.</span>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                      {blockedUsers.map((person) => (
                        <div
                          key={person.id}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 12,
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                            <Avatar size="sm" name={person.name} src={person.avatarUrl} />
                            <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)' }}>
                              {person.name}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleUnblock(person.id, person.name)}
                            className="btn btn-secondary btn-sm"
                          >
                            Unblock
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </SettingsGroupCard>

              <SettingsGroupCard label={`Muted accounts (${mutedUsers.length})`}>
                <div style={{ padding: '14px 18px' }}>
                  {loadingModeration ? (
                    <div style={{ fontSize: 13.5, color: 'var(--text-muted)' }}>
                      Loading muted accounts...
                    </div>
                  ) : mutedUsers.length === 0 ? (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: 'var(--text-muted)', fontSize: 13.5 }}>
                      <VolumeX size={16} />
                      <span>You haven&apos;t muted anyone.</span>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                      {mutedUsers.map((person) => (
                        <div
                          key={person.id}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 12,
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                            <Avatar size="sm" name={person.name} src={person.avatarUrl} />
                            <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)' }}>
                              {person.name}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleUnmute(person.id, person.name)}
                            className="btn btn-secondary btn-sm"
                          >
                            Unmute
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </SettingsGroupCard>

              <SettingsGroupCard label="Content filters">
                <SettingRow
                  icon={<Filter size={16} />}
                  title="Hidden words & phrases"
                  badge={<ComingSoonBadge />}
                  description="Automatically hide posts and replies containing words you specify."
                  right={
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => notifyPlanned('Hidden words filter')}
                    >
                      Manage words
                    </button>
                  }
                />
              </SettingsGroupCard>
            </div>
          )}

          {/* ── 6. NOTIFICATIONS & PUSH ────────────────────────── */}
          {section === 'notifications' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
              <SectionHeading
                category="Preferences"
                title="Notifications & push"
                subtitle="Control browser Web Push notifications, per-category alerts, and quiet hours."
              />

              {/* Web Push Master Card */}
              <div
                style={{
                  padding: '20px 22px',
                  borderRadius: 16,
                  border: '1px solid var(--border-strong)',
                  background: 'var(--bg-surface)',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    justifyContent: 'space-between',
                    gap: 18,
                    marginBottom: 14,
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 5 }}>
                      <BellRing size={16} style={{ color: 'var(--accent)' }} />
                      <span style={{ fontSize: 15.5, fontWeight: 700, color: 'var(--text-primary)' }}>
                        Browser push notifications
                      </span>
                    </div>
                    <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.5, color: 'var(--text-secondary)' }}>
                      Receive instant OS notifications for new messages, followers, and follow
                      requests even when Sayplaza is closed.
                    </p>
                  </div>
                  <ToggleSwitch
                    checked={pushSubscribed}
                    disabled={!pushSupported || pushBusy || pushPermission === 'denied'}
                    onChange={handleToggleWebPush}
                    label="Browser push notifications"
                  />
                </div>

                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    paddingTop: 12,
                    borderTop: '1px solid var(--border)',
                  }}
                >
                  <span style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                    {!pushSupported ? (
                      'Push notifications are not supported in this browser.'
                    ) : pushPermission === 'denied' ? (
                      <span style={{ color: 'var(--danger)' }}>
                        Blocked in browser settings — allow notifications for this site to turn on.
                      </span>
                    ) : pushSubscribed ? (
                      <span style={{ color: 'var(--success)', fontWeight: 600 }}>
                        Active on this browser
                        {subscribedDevices > 1 ? ` · ${subscribedDevices} devices connected` : ''}
                      </span>
                    ) : (
                      'Off on this browser'
                    )}
                  </span>

                  {pushSubscribed && (
                    <button
                      type="button"
                      disabled={testingPush}
                      onClick={handleSendTestPush}
                      className="btn btn-secondary btn-sm"
                      style={{ gap: 6 }}
                    >
                      {testingPush ? (
                        <Loader2 size={13} className="animate-spin" />
                      ) : (
                        <Send size={13} />
                      )}
                      <span>{testingPush ? 'Sending...' : 'Send test push'}</span>
                    </button>
                  )}
                </div>
              </div>

              <SettingsGroupCard label="Categories">
                {loadingPrefs ? (
                  <div style={{ padding: '18px', fontSize: 13.5, color: 'var(--text-muted)' }}>
                    Loading preferences...
                  </div>
                ) : (
                  (
                    [
                      {
                        key: 'messages',
                        title: 'Direct messages',
                        desc: 'Push alerts when someone sends you a new message.',
                      },
                      {
                        key: 'follows',
                        title: 'Followers & follow requests',
                        desc: 'When someone follows you, requests to follow, or accepts your request.',
                      },
                      {
                        key: 'comments',
                        title: 'Replies & comments',
                        desc: 'When someone replies to your posts.',
                      },
                      {
                        key: 'likes',
                        title: 'Likes & reposts',
                        desc: 'When someone likes or reposts your content.',
                      },
                      {
                        key: 'group_activity',
                        title: 'Communities & events',
                        desc: 'Community invites and upcoming event reminders.',
                      },
                      {
                        key: 'email_enabled',
                        title: 'Email digest',
                        desc: 'Receive occasional email summaries for missed activity.',
                      },
                    ] as { key: keyof NotificationPrefs; title: string; desc: string }[]
                  ).map((row, idx) => (
                    <SettingRow
                      key={row.key}
                      divider={idx > 0}
                      title={row.title}
                      description={row.desc}
                      right={
                        <ToggleSwitch
                          checked={prefs[row.key]}
                          disabled={savingPrefKey === row.key}
                          onChange={(next) => handlePrefChange(row.key, next)}
                          label={row.title}
                        />
                      }
                    />
                  ))
                )}
              </SettingsGroupCard>

              <SettingsGroupCard label="Schedule">
                <SettingRow
                  icon={<Clock size={16} />}
                  title="Quiet hours (Do Not Disturb)"
                  badge={<ComingSoonBadge />}
                  description="Automatically pause push notifications during scheduled hours."
                  right={
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => notifyPlanned('Quiet hours schedule')}
                    >
                      Configure
                    </button>
                  }
                />
              </SettingsGroupCard>
            </div>
          )}

          {/* ── 7. APPEARANCE & DISPLAY ────────────────────────── */}
          {section === 'appearance' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
              <SectionHeading
                category="Preferences"
                title="Appearance & display"
                subtitle={`Customize theme, typography scale, and motion. System matches your device (${resolvedTheme}).`}
              />

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
                  gap: 14,
                }}
              >
                {(
                  [
                    {
                      id: 'system',
                      label: 'System',
                      desc: 'Matches your device',
                      Icon: Monitor,
                      bg: 'linear-gradient(135deg, #ffffff 50%, #0c0c0d 50%)',
                    },
                    {
                      id: 'light',
                      label: 'Light',
                      desc: 'Crisp pure white',
                      Icon: Sun,
                      bg: '#ffffff',
                    },
                    {
                      id: 'dark',
                      label: 'Dark',
                      desc: 'Editorial zinc dark',
                      Icon: Moon,
                      bg: '#0c0c0d',
                    },
                  ] as {
                    id: ThemePreference;
                    label: string;
                    desc: string;
                    Icon: typeof Monitor;
                    bg: string;
                  }[]
                ).map(({ id, label, desc, Icon, bg }) => {
                  const active = themePreference === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setThemePreference(id)}
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'flex-start',
                        gap: 12,
                        padding: 16,
                        borderRadius: 16,
                        border: active
                          ? '2px solid var(--accent)'
                          : '1px solid var(--border-strong)',
                        background: 'var(--bg-surface)',
                        color: 'var(--text-primary)',
                        cursor: 'pointer',
                        textAlign: 'left',
                        fontFamily: 'inherit',
                      }}
                    >
                      <div
                        style={{
                          width: '100%',
                          height: 68,
                          borderRadius: 10,
                          background: bg,
                          border: '1px solid var(--border-strong)',
                          position: 'relative',
                        }}
                      >
                        <span
                          style={{
                            position: 'absolute',
                            right: 10,
                            bottom: 10,
                            width: 11,
                            height: 11,
                            borderRadius: '50%',
                            background: 'var(--accent)',
                          }}
                        />
                      </div>

                      <div
                        style={{
                          width: '100%',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                        }}
                      >
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 7,
                            fontSize: 14.5,
                            fontWeight: 700,
                          }}
                        >
                          <Icon size={15} />
                          {label}
                        </span>
                        {active && <Check size={16} style={{ color: 'var(--accent)' }} />}
                      </div>
                      <span style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>{desc}</span>
                    </button>
                  );
                })}
              </div>

              <SettingsGroupCard label="Display accessibility">
                <SettingRow
                  icon={<Type size={16} />}
                  title="Text size"
                  badge={<ComingSoonBadge />}
                  description="Adjust base reading size across feeds and messages."
                  right={
                    <SegmentedChoice
                      value="default"
                      options={[
                        { id: 'small', label: 'Small' },
                        { id: 'default', label: 'Default' },
                        { id: 'large', label: 'Large' },
                      ]}
                      onSelect={() => notifyPlanned('Text size scaling')}
                    />
                  }
                />
                <SettingRow
                  divider
                  icon={<Sparkles size={16} />}
                  title="Reduce motion"
                  badge={<ComingSoonBadge />}
                  description="Minimize UI transitions and animated effects."
                  right={
                    <ToggleSwitch
                      checked={false}
                      disabled
                      onChange={() => {}}
                      label="Reduce motion"
                    />
                  }
                />
              </SettingsGroupCard>
            </div>
          )}

          {/* ── 8. CONTENT & LANGUAGE ──────────────────────────── */}
          {section === 'content' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
              <SectionHeading
                category="Preferences"
                title="Content & language"
                subtitle="Configure app language, media playback, and bandwidth preferences."
              />

              <SettingsGroupCard label="Language">
                <SettingRow
                  icon={<Languages size={16} />}
                  title="Display language"
                  badge={<ComingSoonBadge />}
                  description="Choose the language used for menus, labels, and notifications."
                  right={
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => notifyPlanned('Multi-language support')}
                    >
                      English (US)
                    </button>
                  }
                />
              </SettingsGroupCard>

              <SettingsGroupCard label="Media & bandwidth">
                <SettingRow
                  icon={<PlayCircle size={16} />}
                  title="Autoplay GIFs & animations"
                  badge={<ComingSoonBadge />}
                  description="Automatically animate GIFs in your timeline and chat threads."
                  right={
                    <ToggleSwitch
                      checked={true}
                      disabled
                      onChange={() => {}}
                      label="Autoplay GIFs"
                    />
                  }
                />
                <SettingRow
                  divider
                  icon={<Wifi size={16} />}
                  title="Data saver mode"
                  badge={<ComingSoonBadge />}
                  description="Load lower-resolution media previews on slower connections."
                  right={
                    <ToggleSwitch
                      checked={false}
                      disabled
                      onChange={() => {}}
                      label="Data saver mode"
                    />
                  }
                />
              </SettingsGroupCard>
            </div>
          )}

          {/* ── 9. YOUR ACTIVITY ───────────────────────────────── */}
          {section === 'activity' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
              <SectionHeading
                category="Activity & resources"
                title="Your activity"
                subtitle="Review your saved posts, reposts, search history, and usage insights."
              />

              <SettingsGroupCard label="Shortcuts">
                <SettingRow
                  icon={<Bookmark size={16} />}
                  title="Saved posts"
                  description="View all posts you have privately bookmarked."
                  right={
                    user ? (
                      <Link href={`/profile/${user.id}`} className="btn btn-secondary btn-sm">
                        Open
                      </Link>
                    ) : null
                  }
                />
                <SettingRow
                  divider
                  icon={<Heart size={16} />}
                  title="Liked posts history"
                  badge={<ComingSoonBadge />}
                  description="Browse posts you have liked over time."
                  right={
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => notifyPlanned('Liked posts archive')}
                    >
                      View
                    </button>
                  }
                />
                <SettingRow
                  divider
                  icon={<Clock size={16} />}
                  title="Time spent on Sayplaza"
                  badge={<ComingSoonBadge />}
                  description="Daily activity summary and optional break reminders."
                  right={
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => notifyPlanned('Time spent insights')}
                    >
                      View
                    </button>
                  }
                />
              </SettingsGroupCard>

              <SettingsGroupCard label="Local history">
                <SettingRow
                  icon={<History size={16} />}
                  title="Recent search history"
                  description={
                    recentSearchCount === 0
                      ? 'No recent searches stored on this browser.'
                      : `${recentSearchCount} recent search ${recentSearchCount === 1 ? 'term' : 'terms'} stored locally.`
                  }
                  right={
                    <button
                      type="button"
                      disabled={recentSearchCount === 0}
                      onClick={handleClearSearchHistory}
                      className={`btn btn-secondary btn-sm ${recentSearchCount === 0 ? 'btn-disabled' : ''}`}
                    >
                      Clear history
                    </button>
                  }
                />
              </SettingsGroupCard>
            </div>
          )}

          {/* ── 10. HELP & LEGAL ───────────────────────────────── */}
          {section === 'about' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
              <SectionHeading
                category="Activity & resources"
                title="Help & legal"
                subtitle="Platform policies, storage transparency, and support links."
              />

              <SettingsGroupCard label="Support">
                <SettingRow
                  icon={<Flag size={16} />}
                  title="Report a problem"
                  badge={<ComingSoonBadge />}
                  description="Send bug reports or feature feedback directly to the Sayplaza team."
                  right={
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => notifyPlanned('In-app bug reporting')}
                    >
                      Send report
                    </button>
                  }
                />
              </SettingsGroupCard>

              <SettingsGroupCard label="Legal & policies">
                {[
                  {
                    href: '/about',
                    title: 'About Sayplaza',
                    desc: 'Mission, platform overview, and community principles',
                  },
                  {
                    href: '/tos',
                    title: 'Terms of Service',
                    desc: 'Rules and terms governing your use of Sayplaza',
                  },
                  {
                    href: '/privacy',
                    title: 'Privacy Policy',
                    desc: 'How your profile, posts, and messages are protected',
                  },
                  {
                    href: '/help/cookies',
                    title: 'Cookie & Storage Preferences',
                    desc: 'Inspect and manage keys stored locally in your browser',
                  },
                  {
                    href: '/help/accessibility',
                    title: 'Accessibility',
                    desc: 'Keyboard navigation, contrast, and screen-reader standards',
                  },
                ].map((item, idx) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 14,
                      padding: '15px 18px',
                      background: 'var(--bg-base)',
                      borderTop: idx > 0 ? '1px solid var(--border)' : 'none',
                      textDecoration: 'none',
                      color: 'inherit',
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 14.5, fontWeight: 600, color: 'var(--text-primary)' }}>
                        {item.title}
                      </div>
                      <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 2 }}>
                        {item.desc}
                      </div>
                    </div>
                    <ChevronRight size={17} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                  </Link>
                ))}
              </SettingsGroupCard>
            </div>
          )}
        </div>
      </div>

      {/* Temporarily Disable Account Modal */}
      <Modal
        open={disableModalOpen}
        onClose={() => setDisableModalOpen(false)}
        title="Temporarily disable account"
        size="sm"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: 10,
              padding: '12px 14px',
              borderRadius: 12,
              background: 'var(--bg-surface)',
              border: '1px solid var(--border-strong)',
              color: 'var(--text-secondary)',
              fontSize: 13.5,
              lineHeight: 1.5,
            }}
          >
            <PauseCircle size={18} style={{ color: 'var(--accent)', flexShrink: 0, marginTop: 1 }} />
            <span>
              Your profile, posts, and comments will be hidden from everyone until you return.
              Simply <strong style={{ color: 'var(--text-primary)' }}>sign in again</strong>{' '}
              anytime to reactivate your account automatically.
            </span>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setDisableModalOpen(false)}
              disabled={disablingAccount}
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={disablingAccount}
              onClick={handleDisableAccount}
              className={`btn btn-cta btn-sm ${disablingAccount ? 'btn-disabled' : ''}`}
              style={{ gap: 6 }}
            >
              {disablingAccount && <Loader2 size={13} className="animate-spin" />}
              <span>{disablingAccount ? 'Disabling...' : 'Disable account'}</span>
            </button>
          </div>
        </div>
      </Modal>

      {/* Permanently Delete Account Modal */}
      <Modal
        open={deleteModalOpen}
        onClose={() => {
          setDeleteModalOpen(false);
          setDeleteConfirmText('');
        }}
        title="Delete account permanently"
        size="sm"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: 10,
              padding: '12px 14px',
              borderRadius: 12,
              background: 'var(--danger-muted)',
              color: 'var(--danger)',
              fontSize: 13.5,
              lineHeight: 1.45,
            }}
          >
            <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 1 }} />
            <span>
              This permanently closes your account and cannot be undone by signing back in. Type{' '}
              <strong>DELETE</strong> below to confirm.
            </span>
          </div>

          <Input
            label="Confirmation"
            value={deleteConfirmText}
            onChange={(e) => setDeleteConfirmText(e.target.value)}
            placeholder="Type DELETE"
          />

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 4 }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                setDeleteModalOpen(false);
                setDeleteConfirmText('');
              }}
              disabled={deletingAccount}
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={deletingAccount || deleteConfirmText.trim().toUpperCase() !== 'DELETE'}
              onClick={handleDeleteAccount}
              className={`btn btn-sm ${
                deletingAccount || deleteConfirmText.trim().toUpperCase() !== 'DELETE'
                  ? 'btn-disabled'
                  : ''
              }`}
              style={{ background: 'var(--danger)', color: '#fff', border: 'none' }}
            >
              {deletingAccount ? 'Deleting...' : 'Delete permanently'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
