'use client';

import { useState, useMemo, Suspense } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, AlertCircle, Loader2, ArrowRight } from 'lucide-react';
import { registerSchema, RegisterValues } from '@/lib/validations/auth';
import { Input } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useAuthStore } from '@/store/useAuthStore';

function getSafeNextPath(raw: string | null): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//')) return '/';
  return raw;
}

function evaluatePasswordStrength(password: string): {
  score: number;
  label: string;
  color: string;
} {
  if (!password) return { score: 0, label: '', color: 'var(--border)' };

  let score = 0;
  if (password.length >= 6) score += 1;
  if (password.length >= 10) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/\d/.test(password) || /[^A-Za-z0-9]/.test(password)) score += 1;

  if (score <= 1) return { score: 1, label: 'Weak — use 6+ chars with numbers or caps', color: 'var(--danger)' };
  if (score === 2) return { score: 2, label: 'Fair — add a number or symbol', color: 'var(--warning)' };
  if (score === 3) return { score: 3, label: 'Good password', color: 'var(--success)' };
  return { score: 4, label: 'Strong password', color: 'var(--success)' };
}

function RegisterFormContent() {
  const { register: registerAction } = useAuthStore();
  const { toast } = useToast();
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = getSafeNextPath(searchParams.get('next'));
  const loginHref =
    nextPath !== '/' ? `/login?next=${encodeURIComponent(nextPath)}` : '/login';
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    watch,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
  });

  const passwordValue = watch('password') || '';
  const strength = useMemo(() => evaluatePasswordStrength(passwordValue), [passwordValue]);

  const onSubmit = async (data: RegisterValues) => {
    setFormError(null);
    try {
      await registerAction(data);
      toast('Account created! Welcome to Sayplaza.', 'success');
      router.push(nextPath);
    } catch (error: any) {
      const msg = error.response?.data?.message || 'Failed to register. Please try again.';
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
        <Link
          href={loginHref}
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
          Sign in
        </Link>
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
          Create account
        </span>
      </div>

      <div style={{ marginBottom: 22 }}>
        <h2
          style={{
            fontSize: '1.65rem',
            fontWeight: 800,
            letterSpacing: '-0.03em',
            marginBottom: 6,
            color: 'var(--text-primary)',
          }}
        >
          Join Sayplaza
        </h2>
        <p style={{ color: 'var(--text-secondary)', fontSize: 14, lineHeight: 1.5, margin: 0 }}>
          Set up your profile in seconds and join the conversation.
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
        style={{ display: 'flex', flexDirection: 'column', gap: 15 }}
        noValidate
      >
        <div className="x-name-grid">
          <Input
            label="First name"
            autoComplete="given-name"
            placeholder="Alex"
            error={errors.firstName?.message}
            {...register('firstName')}
          />
          <Input
            label="Last name"
            autoComplete="family-name"
            placeholder="Rivera"
            error={errors.lastName?.message}
            {...register('lastName')}
          />
        </div>

        <Input
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="you@sayplaza.com"
          error={errors.email?.message}
          {...register('email')}
        />

        <div>
          <Input
            label="Password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            placeholder="At least 6 characters"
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

          {/* Live 4-Segment Password Strength Meter */}
          {passwordValue.length > 0 && (
            <div style={{ marginTop: 8 }}>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(4, 1fr)',
                  gap: 6,
                  marginBottom: 5,
                }}
              >
                {[1, 2, 3, 4].map((segment) => (
                  <span
                    key={segment}
                    style={{
                      height: 3.5,
                      borderRadius: 999,
                      background:
                        segment <= strength.score ? strength.color : 'var(--border)',
                      transition: 'background 180ms ease',
                    }}
                  />
                ))}
              </div>
              <span style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                {strength.label}
              </span>
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className={`btn btn-cta btn-lg btn-full ${isSubmitting ? 'btn-disabled' : ''}`}
          style={{ marginTop: 6, gap: 8 }}
        >
          {isSubmitting ? (
            <>
              <Loader2 size={17} className="animate-spin" />
              <span>Creating account...</span>
            </>
          ) : (
            <>
              <span>Create account</span>
              <ArrowRight size={16} />
            </>
          )}
        </button>

        <p
          style={{
            margin: '2px 0 0',
            fontSize: 12,
            lineHeight: 1.5,
            color: 'var(--text-muted)',
            textAlign: 'center',
          }}
        >
          By creating an account, you agree to our{' '}
          <Link
            href="/tos"
            target="_blank"
            rel="noopener noreferrer"
            style={{ color: 'var(--text-secondary)', textDecoration: 'underline' }}
          >
            Terms of Service
          </Link>{' '}
          and{' '}
          <Link
            href="/privacy"
            target="_blank"
            rel="noopener noreferrer"
            style={{ color: 'var(--text-secondary)', textDecoration: 'underline' }}
          >
            Privacy Policy
          </Link>
          .
        </p>
      </form>

      <div
        style={{
          marginTop: 24,
          paddingTop: 18,
          borderTop: '1px solid var(--border)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
        }}
      >
        <span style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>
          Already have an account?
        </span>
        <Link
          href={loginHref}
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
          Sign in
        </Link>
      </div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<div style={{ padding: 24, color: 'var(--text-secondary)' }}>Loading...</div>}>
      <RegisterFormContent />
    </Suspense>
  );
}
