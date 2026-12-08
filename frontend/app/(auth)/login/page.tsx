'use client';

import { useState, Suspense } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, AlertCircle, Loader2, ArrowRight } from 'lucide-react';
import { loginSchema, LoginValues } from '@/lib/validations/auth';
import { Input } from '@/components/ui/Input';
import { useAuthStore } from '@/store/useAuthStore';
import { useToast } from '@/components/ui/Toast';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';

function getSafeNextPath(raw: string | null): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//')) return '/';
  return raw;
}

function LoginFormContent() {
  const { login } = useAuthStore();
  const { toast } = useToast();
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = getSafeNextPath(searchParams.get('next'));
  const registerHref =
    nextPath !== '/' ? `/register?next=${encodeURIComponent(nextPath)}` : '/register';
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (data: LoginValues) => {
    setFormError(null);
    try {
      const res = await login(data);
      toast(
        res?.reactivated
          ? 'Welcome back! Your account has been reactivated.'
          : 'Welcome back to Sayplaza!',
        'success',
      );
      router.push(nextPath);
    } catch (error: any) {
      const msg =
        error.response?.data?.message || 'Invalid email or password. Please try again.';
      const readable = Array.isArray(msg) ? msg[0] : msg;
      setFormError(readable);
      toast(readable, 'error');
    }
  };

  return (
    <div>
      {/* Segmented Mode Switcher */}
      <div
        role="tablist"
        aria-label="Authentication mode"
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          padding: 4,
          borderRadius: 12,
          background: 'var(--bg-surface)',
          border: '1px solid var(--border)',
          marginBottom: 28,
        }}
      >
        <span
          role="tab"
          aria-selected={true}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            height: 36,
            borderRadius: 9,
            background: 'var(--bg-base)',
            border: '1px solid var(--border-strong)',
            color: 'var(--text-primary)',
            fontSize: 13.5,
            fontWeight: 700,
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          Sign in
        </span>
        <Link
          href={registerHref}
          role="tab"
          aria-selected={false}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            height: 36,
            borderRadius: 9,
            color: 'var(--text-secondary)',
            fontSize: 13.5,
            fontWeight: 600,
            textDecoration: 'none',
          }}
        >
          Create account
        </Link>
      </div>

      <div style={{ marginBottom: 24 }}>
        <h2
          style={{
            fontSize: '1.65rem',
            fontWeight: 800,
            letterSpacing: '-0.03em',
            marginBottom: 6,
            color: 'var(--text-primary)',
          }}
        >
          Welcome back
        </h2>
        <p style={{ color: 'var(--text-secondary)', fontSize: 14, lineHeight: 1.5, margin: 0 }}>
          Sign in to pick up where your conversations left off.
        </p>
      </div>

      {formError && (
        <div
          role="alert"
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: 10,
            padding: '11px 13px',
            borderRadius: 12,
            background: 'var(--danger-muted)',
            border: '1px solid color-mix(in srgb, var(--danger) 35%, transparent)',
            color: 'var(--danger)',
            fontSize: 13.5,
            lineHeight: 1.45,
            marginBottom: 18,
          }}
        >
          <AlertCircle size={17} style={{ flexShrink: 0, marginTop: 1 }} />
          <span>{formError}</span>
        </div>
      )}

      <form
        onSubmit={handleSubmit(onSubmit)}
        onChange={() => formError && setFormError(null)}
        style={{ display: 'flex', flexDirection: 'column', gap: 16 }}
        noValidate
      >
        <Input
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="you@sayplaza.com"
          error={errors.email?.message}
          {...register('email')}
        />

        <Input
          label="Password"
          type={showPassword ? 'text' : 'password'}
          autoComplete="current-password"
          placeholder="Enter your password"
          error={errors.password?.message}
          rightIcon={
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              title={showPassword ? 'Hide password' : 'Show password'}
              style={{
                width: 30,
                height: 30,
                borderRadius: 8,
                border: 'none',
                background: 'transparent',
                color: 'var(--text-muted)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          }
          {...register('password')}
        />

        <button
          type="submit"
          disabled={isSubmitting}
          className={`btn btn-cta btn-lg btn-full ${isSubmitting ? 'btn-disabled' : ''}`}
          style={{ marginTop: 8, gap: 8 }}
        >
          {isSubmitting ? (
            <>
              <Loader2 size={17} className="animate-spin" />
              <span>Signing in...</span>
            </>
          ) : (
            <>
              <span>Sign in</span>
              <ArrowRight size={16} />
            </>
          )}
        </button>
      </form>

      <div
        style={{
          marginTop: 26,
          paddingTop: 20,
          borderTop: '1px solid var(--border)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
        }}
      >
        <span style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>
          New to Sayplaza?
        </span>
        <Link
          href={registerHref}
          style={{
            fontSize: 13.5,
            fontWeight: 700,
            color: 'var(--text-primary)',
            textDecoration: 'none',
            padding: '7px 14px',
            borderRadius: 999,
            border: '1px solid var(--border-strong)',
            background: 'var(--bg-surface)',
          }}
        >
          Create account
        </Link>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div style={{ padding: 24, color: 'var(--text-secondary)' }}>Loading...</div>}>
      <LoginFormContent />
    </Suspense>
  );
}
