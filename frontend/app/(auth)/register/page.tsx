'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { registerSchema, RegisterValues } from '@/lib/validations/auth';
import { Input } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuthStore } from '@/store/useAuthStore';

export default function RegisterPage() {
  const { register: registerAction } = useAuthStore();
  const { toast } = useToast();
  const router = useRouter();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
  });

  const onSubmit = async (data: RegisterValues) => {
    try {
      await registerAction(data);
      toast('Account created! Welcome to Sayplaza.', 'success');
      router.push('/');
    } catch (error: any) {
      toast(error.response?.data?.message || 'Failed to register. Please try again.', 'error');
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
        Create your account
      </h2>
      <p style={{ color: 'var(--text-secondary)', fontSize: 14, marginBottom: 24 }}>
        Join Sayplaza and connect with your communities.
      </p>

      <form
        onSubmit={handleSubmit(onSubmit)}
        style={{ display: 'flex', flexDirection: 'column', gap: 16 }}
      >
        <div className="x-name-grid">
          <Input
            label="First name"
            placeholder="Alex"
            error={errors.firstName?.message}
            {...register('firstName')}
          />
          <Input
            label="Last name"
            placeholder="Rivera"
            error={errors.lastName?.message}
            {...register('lastName')}
          />
        </div>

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

        <button
          type="submit"
          disabled={isSubmitting}
          className={`btn btn-cta btn-lg btn-full ${isSubmitting ? 'btn-disabled' : ''}`}
          style={{ marginTop: 8 }}
        >
          {isSubmitting ? 'Creating account...' : 'Create account'}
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
          Already have an account?
        </p>
        <Link href="/login" className="btn btn-secondary btn-lg btn-full">
          Sign in
        </Link>
      </div>
    </div>
  );
}
