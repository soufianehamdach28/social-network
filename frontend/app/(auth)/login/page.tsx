'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { loginSchema, LoginValues } from '@/lib/validations/auth';
import { Input } from '@/components/ui/Input';
import { useAuthStore } from '@/store/useAuthStore';
import { useToast } from '@/components/ui/Toast';
import { useRouter } from 'next/navigation';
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
      toast('Welcome back to Sayplaza!', 'success');
      router.push('/');
    } catch (error: any) {
      toast(
        error.response?.data?.message || 'Failed to sign in. Please check your credentials.',
        'error',
      );
    }
  };

  return (
    <div>
      <h2
        style={{
          fontSize: '1.75rem',
          fontWeight: 800,
          marginBottom: 8,
          color: 'var(--text-primary)',
        }}
      >
        Sign in to Sayplaza
      </h2>
      <p style={{ color: 'var(--text-secondary)', fontSize: 14, marginBottom: 28 }}>
        Enter your credentials to pick up where you left off.
      </p>

      <form
        onSubmit={handleSubmit(onSubmit)}
        style={{ display: 'flex', flexDirection: 'column', gap: 18 }}
      >
        <Input
          label="Email"
          type="email"
          placeholder="demo@social.dev"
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

        <button
          type="submit"
          disabled={isSubmitting}
          className={`btn btn-cta btn-lg btn-full ${isSubmitting ? 'btn-disabled' : ''}`}
          style={{ marginTop: 8 }}
        >
          {isSubmitting ? 'Signing in...' : 'Sign in'}
        </button>
      </form>

      <div
        style={{
          marginTop: 28,
          paddingTop: 22,
          borderTop: '1px solid var(--border)',
        }}
      >
        <p style={{ fontSize: 14, color: 'var(--text-secondary)', marginBottom: 12 }}>
          New to Sayplaza?
        </p>
        <Link href="/register" className="btn btn-secondary btn-lg btn-full">
          Create an account
        </Link>
      </div>
    </div>
  );
}
