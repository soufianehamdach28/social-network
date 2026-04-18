import { Sidebar } from '@/components/layout/Sidebar';
import { BottomNav } from '@/components/layout/BottomNav';
import { AuthWrapper } from '@/components/layout/AuthWrapper';

export default function MainLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthWrapper>
      <div className="layout-container">
        <Sidebar />
        <main className="layout-main">
          {children}
        </main>
        <BottomNav />
      </div>
    </AuthWrapper>
  );
}
