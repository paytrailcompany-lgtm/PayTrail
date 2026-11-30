'use client';

import * as React from 'react';
import { Eye, EyeOff, Check, Circle } from 'lucide-react';

interface PasswordFieldProps {
  id?: string;
  name?: string;
  label?: string;
  autoComplete?: string;
  required?: boolean;
  error?: string;
  showChecklist?: boolean;
  value?: string;
  onChange?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  placeholder?: string;
  variant?: 'default' | 'pill';
  icon?: React.ReactNode;
  inputClassName?: string;
}

export function PasswordField({
  id = 'password',
  name = 'password',
  label = 'Password',
  autoComplete = 'new-password',
  required = true,
  error,
  showChecklist = true,
  value: controlledValue,
  onChange,
  placeholder = 'Create a secure password',
  variant = 'default',
  icon,
  inputClassName = '',
}: PasswordFieldProps) {
  const [internalValue, setInternalValue] = React.useState('');
  const [isVisible, setIsVisible] = React.useState(false);

  const value = controlledValue !== undefined ? controlledValue : internalValue;

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (controlledValue === undefined) {
      setInternalValue(e.target.value);
    }
    if (onChange) {
      onChange(e);
    }
  };

  const hasLength = value.length >= 8;
  const hasUpper = /[A-Z]/.test(value);
  const hasNumber = /[0-9]/.test(value);

  let strengthScore = 0;
  if (hasLength) strengthScore++;
  if (hasUpper) strengthScore++;
  if (hasNumber) strengthScore++;

  const getStrengthBarWidth = () => {
    if (!value) return '0%';
    if (strengthScore === 1) return '33%';
    if (strengthScore === 2) return '66%';
    return '100%';
  };

  const getStrengthColor = () => {
    if (strengthScore === 1) return 'bg-red-500';
    if (strengthScore === 2) return 'bg-amber-500';
    return 'bg-emerald-500';
  };

  return (
    <div className="space-y-1.5">
      {label ? (
        <label
          htmlFor={id}
          className={`block font-medium ${
            variant === 'pill'
              ? 'text-sm text-zinc-900 dark:text-zinc-100'
              : 'text-xs text-zinc-600 dark:text-zinc-400'
          }`}
        >
          {label}
        </label>
      ) : null}

      <div className="relative flex items-center">
        {icon && (
          <div className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-600 dark:text-zinc-400 pointer-events-none flex items-center justify-center">
            {icon}
          </div>
        )}
        <input
          id={id}
          name={name}
          type={isVisible ? 'text' : 'password'}
          autoComplete={autoComplete}
          required={required}
          value={value}
          onChange={handleChange}
          placeholder={placeholder}
          aria-label={!label ? (placeholder || 'Password') : undefined}
          aria-describedby={showChecklist ? `${id}-checklist` : undefined}
          aria-invalid={Boolean(error)}
          className={`w-full ${variant === 'pill' ? 'h-14 rounded-full' : 'h-12 rounded-xl'} ${
            icon ? 'pl-11' : 'pl-3.5'
          } pr-11 border ${
            error
              ? 'border-red-600 dark:border-red-500 focus:ring-red-500/30'
              : 'border-[var(--auth-input-border,#E5E2DC)] focus:ring-[#FF5A1F] focus:border-[#FF5A1F]'
          } ${
            inputClassName || 'bg-transparent'
          } text-base text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-500 dark:placeholder:text-zinc-400 focus:outline-none focus:ring-2 transition-all shadow-2xs`}
        />

        <button
          type="button"
          onClick={() => setIsVisible((prev) => !prev)}
          aria-label={isVisible ? 'Hide password' : 'Show password'}
          className="absolute right-4 top-1/2 -translate-y-1/2 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors cursor-pointer p-1.5 rounded-full focus:outline-none focus:ring-2 focus:ring-[#FF5A1F]"
        >
          {isVisible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>
      </div>

      {showChecklist && value.length > 0 && (
        <div id={`${id}-checklist`} className="space-y-2 pt-1 animate-in fade-in duration-200">
          {/* Strength Bar */}
          <div className="w-full bg-zinc-200 dark:bg-zinc-800 h-1 rounded-full overflow-hidden">
            <div
              className={`h-full ${getStrengthColor()} transition-all duration-300`}
              style={{ width: getStrengthBarWidth() }}
            />
          </div>

          {/* Interactive Requirement Checklist (Icon + Text) */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]">
            <span
              className={`flex items-center gap-1 ${
                hasLength
                  ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                  : 'text-zinc-500 dark:text-zinc-400'
              }`}
            >
              {hasLength ? (
                <Check className="w-3.5 h-3.5 text-emerald-500" strokeWidth={3} />
              ) : (
                <Circle className="w-3 h-3 text-zinc-400 stroke-[2]" />
              )}
              <span>8 or more characters</span>
            </span>

            <span
              className={`flex items-center gap-1 ${
                hasUpper
                  ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                  : 'text-zinc-500 dark:text-zinc-400'
              }`}
            >
              {hasUpper ? (
                <Check className="w-3.5 h-3.5 text-emerald-500" strokeWidth={3} />
              ) : (
                <Circle className="w-3 h-3 text-zinc-400 stroke-[2]" />
              )}
              <span>One uppercase letter</span>
            </span>

            <span
              className={`flex items-center gap-1 ${
                hasNumber
                  ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                  : 'text-zinc-500 dark:text-zinc-400'
              }`}
            >
              {hasNumber ? (
                <Check className="w-3.5 h-3.5 text-emerald-500" strokeWidth={3} />
              ) : (
                <Circle className="w-3 h-3 text-zinc-400 stroke-[2]" />
              )}
              <span>One number</span>
            </span>
          </div>
        </div>
      )}

      {error && <p className="text-xs text-red-500 font-medium pt-0.5">{error}</p>}
    </div>
  );
}
