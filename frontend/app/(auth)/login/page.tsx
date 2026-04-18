'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { loginSchema, LoginValues } from '@/lib/validations/auth';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useAuthStore } from '@/store/useAuthStore';
import { useToast } from '@/components/ui/Toast';
import { useRouter } from 'next/navigation';
import api from '@/lib/axios';
import Link from 'next/link';

export default function LoginPage() {
  const { login } = useAuthStore();
  const { toast } = useToast();
  const router = useRouter();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (data: LoginValues) => {
    try {
      await login(data);
      toast('Successfully logged in!', 'success');
      router.push('/');
    } catch (error: any) {
      toast(error.response?.data?.message || 'Failed to login. Please check your credentials.', 'error');
    }
  };

  return (
    <div style={{ padding: '32px 24px', background: 'var(--bg-surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-lg)', width: '100%', maxWidth: 400, boxShadow: 'var(--shadow-lg)' }}>
      <div style={{ textAlign: 'center', marginBottom: 32 }}>
        <h1 style={{ fontSize: '1.5rem', marginBottom: 8, color: 'var(--text-primary)' }}>Welcome Back</h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: 14 }}>Log in to your account to continue</p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        <Input
          label="Email"
          type="email"
          placeholder="you@example.com"
          error={errors.email?.message}
          {...register('email')}
        />
        
        <Input
          label="Password"
          type="password"
          placeholder="••••••••"
          error={errors.password?.message}
          {...register('password')}
        />

        <Button type="submit" fullWidth variant="primary" loading={isSubmitting} style={{ marginTop: 8 }}>
          Log in
        </Button>
      </form>

      <div style={{ textAlign: 'center', marginTop: 24, fontSize: 14 }}>
        <span style={{ color: 'var(--text-secondary)' }}>Don't have an account? </span>
        <Link href="/register" style={{ color: 'var(--accent)', fontWeight: 600, textDecoration: 'none' }}>
          Sign up
        </Link>
      </div>
    </div>
  );
}
