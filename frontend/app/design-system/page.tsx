'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Avatar } from '@/components/ui/Avatar';
import { Badge } from '@/components/ui/Badge';
import { Spinner } from '@/components/ui/Spinner';
import { SearchBar } from '@/components/ui/SearchBar';
import { Tabs } from '@/components/ui/Tabs';
import { Modal } from '@/components/ui/Modal';
import { UserCard } from '@/components/ui/UserCard';
import { useToast } from '@/components/ui/Toast';
import { PostCardSkeleton } from '@/components/skeletons/PostCardSkeleton';
import { UserCardSkeleton } from '@/components/skeletons/UserCardSkeleton';
import { ProfileSkeleton } from '@/components/skeletons/ProfileSkeleton';
import { ChatSkeleton } from '@/components/skeletons/ChatSkeleton';
import { Heart, Bell, MessageCircle, Search, Plus } from 'lucide-react';

export default function DesignSystemPage() {
  const [activeTab, setActiveTab] = useState('buttons');
  const [modalOpen, setModalOpen] = useState(false);
  const [inputValue, setInputValue] = useState('');
  const { toast } = useToast();

  const tabs = [
    { id: 'buttons',    label: 'Buttons',    icon: <Plus size={14} /> },
    { id: 'inputs',     label: 'Inputs',     icon: <Search size={14} /> },
    { id: 'avatars',    label: 'Avatars & Badges' },
    { id: 'cards',      label: 'Cards' },
    { id: 'skeletons',  label: 'Skeletons' },
  ];

  return (
    <main style={{ maxWidth: 820, margin: '0 auto', padding: '40px 20px' }}>
      <h1 style={{ marginBottom: 6 }}>🎨 Design System</h1>
      <p style={{ marginBottom: 40 }}>Component kit for the Social Network frontend.</p>

      <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

      <div style={{ marginTop: 32 }}>

        {/* ── Buttons ── */}
        {activeTab === 'buttons' && (
          <section className="animate-fade-in">
            <h3 style={{ marginBottom: 20 }}>Buttons</h3>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginBottom: 24 }}>
              <Button variant="primary"   onClick={() => toast('Primary action!', 'success')}>Primary</Button>
              <Button variant="secondary" onClick={() => toast('Secondary action', 'info')}>Secondary</Button>
              <Button variant="ghost"     onClick={() => toast('Ghost action', 'warning')}>Ghost</Button>
              <Button variant="danger"    onClick={() => toast('Danger!', 'error')}>Danger</Button>
              <Button variant="success"   onClick={() => toast('Done!', 'success')}>Success</Button>
            </div>

            <h4 style={{ marginBottom: 12 }}>Sizes</h4>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center', marginBottom: 24 }}>
              <Button size="sm">Small</Button>
              <Button size="md">Medium</Button>
              <Button size="lg">Large</Button>
            </div>

            <h4 style={{ marginBottom: 12 }}>States</h4>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center', marginBottom: 24 }}>
              <Button loading>Loading</Button>
              <Button disabled>Disabled</Button>
              <Button leftIcon={<Heart size={14} />}>With Icon</Button>
              <Button rightIcon={<Bell size={14} />} variant="secondary">Right Icon</Button>
            </div>

            <Button fullWidth variant="primary" onClick={() => setModalOpen(true)}>
              Open Modal
            </Button>

            <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Test Modal" size="md">
              <p>This is a modal with backdrop, ESC key, and scroll lock support.</p>
              <div style={{ marginTop: 20 }}>
                <Button variant="danger" onClick={() => setModalOpen(false)}>Close</Button>
              </div>
            </Modal>
          </section>
        )}

        {/* ── Inputs ── */}
        {activeTab === 'inputs' && (
          <section className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <h3>Inputs & Search</h3>

            <Input
              label="Full Name"
              placeholder="John Doe"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
            />
            <Input
              label="Email"
              type="email"
              placeholder="you@example.com"
              helperText="We'll never share your email."
              leftIcon={<MessageCircle size={16} />}
            />
            <Input
              label="Password"
              type="password"
              placeholder="••••••••"
              error="Password must be at least 8 characters"
            />

            <h4>Search Bar</h4>
            <SearchBar
              placeholder="Search people, posts, groups…"
              onSearch={(v) => console.log('Searching:', v)}
            />

            <h4>Spinners</h4>
            <div style={{ display: 'flex', gap: 20, alignItems: 'center' }}>
              <Spinner size="sm" />
              <Spinner size="md" />
              <Spinner size="lg" />
            </div>
          </section>
        )}

        {/* ── Avatars & Badges ── */}
        {activeTab === 'avatars' && (
          <section className="animate-fade-in">
            <h3 style={{ marginBottom: 20 }}>Avatars</h3>
            <div style={{ display: 'flex', gap: 16, alignItems: 'flex-end', marginBottom: 32, flexWrap: 'wrap' }}>
              <Avatar size="xs"  name="Alice Smith" online={true} />
              <Avatar size="sm"  name="Bob Jones"   online={false} />
              <Avatar size="md"  name="Carol White" />
              <Avatar size="lg"  name="Dave Brown"  online={true} />
              <Avatar size="xl"  name="Eve Taylor"  online={false} />
            </div>

            <h3 style={{ marginBottom: 16 }}>Badges</h3>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <Badge variant="default">Default</Badge>
              <Badge variant="primary">Primary</Badge>
              <Badge variant="success">Success</Badge>
              <Badge variant="danger">Danger</Badge>
              <Badge variant="warning">Warning</Badge>
              <Badge variant="info">Info</Badge>
            </div>

            <h4 style={{ marginTop: 20, marginBottom: 12 }}>Toasts</h4>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <Button size="sm" variant="success" onClick={() => toast('Post saved!', 'success')}>Success Toast</Button>
              <Button size="sm" variant="danger"  onClick={() => toast('Something went wrong', 'error')}>Error Toast</Button>
              <Button size="sm" variant="ghost"   onClick={() => toast('New message received', 'info')}>Info Toast</Button>
            </div>
          </section>
        )}

        {/* ── Cards ── */}
        {activeTab === 'cards' && (
          <section className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <h3 style={{ marginBottom: 4 }}>User Cards</h3>
            <UserCard id="1" name="Alice Smith"   bio="Frontend developer & designer" isOnline={true}  isFollowing={false} onFollow={(id) => toast(`Followed user ${id}`, 'success')} />
            <UserCard id="2" name="Bob Johnson"   bio="Building cool things with NestJS" isOnline={false} isFollowing={true}  onFollow={(id) => toast(`Unfollowed user ${id}`, 'info')} />
            <UserCard id="3" name="Carol Williams" bio="Full-stack engineer"            isOnline={true}  onFollow={(id) => toast(`Followed user ${id}`, 'success')} />
          </section>
        )}

        {/* ── Skeletons ── */}
        {activeTab === 'skeletons' && (
          <section className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: 32 }}>
            <div>
              <h4 style={{ marginBottom: 12 }}>Post Card Skeleton</h4>
              <PostCardSkeleton />
            </div>
            <div>
              <h4 style={{ marginBottom: 12 }}>User Card Skeleton</h4>
              <UserCardSkeleton />
            </div>
            <div>
              <h4 style={{ marginBottom: 12 }}>Chat Skeleton</h4>
              <div style={{ background: 'var(--bg-surface)', borderRadius: 'var(--radius-lg)', border: '1px solid var(--border)' }}>
                <ChatSkeleton />
              </div>
            </div>
            <div>
              <h4 style={{ marginBottom: 12 }}>Profile Skeleton</h4>
              <div style={{ background: 'var(--bg-surface)', borderRadius: 'var(--radius-lg)', border: '1px solid var(--border)', overflow: 'hidden' }}>
                <ProfileSkeleton />
              </div>
            </div>
          </section>
        )}

      </div>
    </main>
  );
}
