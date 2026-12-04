import { AuthWrapper } from '@/components/layout/AuthWrapper';
import { MainShell } from '@/components/layout/MainShell';

export default function MainLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthWrapper>
      <MainShell>{children}</MainShell>
    </AuthWrapper>
  );
}
