"use client";

import { useState, useRef, useCallback, useEffect, useMemo } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Alert,
  AlertDescription,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Skeleton,
} from '@/components/ui';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useAppTranslation } from '@/lib/i18n/useAppTranslation';
import { AlertTriangle, Building2, Loader2, Upload, X } from 'lucide-react';
import { SettingsField, fieldAria } from './SettingsField';
import {
  merchantProfileSchema,
  type MerchantProfileFormValues,
} from '@/lib/utils/validation';
import type { MerchantProfile } from '@/lib/types';

const BUSINESS_TYPE_OPTIONS = [
  { value: 'individual', label: 'Individual' },
  { value: 'sole_proprietor', label: 'Sole Proprietor' },
  { value: 'llc', label: 'LLC' },
  { value: 'corporation', label: 'Corporation' },
] as const;

const COUNTRY_CODES = ['NG', 'GH', 'KE', 'ZA', 'US', 'GB', 'CA', 'FR', 'PT', 'SE'];

function countryOptions(locale: string) {
  let names: Intl.DisplayNames;
  try {
    names = new Intl.DisplayNames([locale], { type: 'region' });
  } catch {
    names = new Intl.DisplayNames(['en'], { type: 'region' });
  }
  return COUNTRY_CODES.map((code) => ({ value: code, label: names.of(code) ?? code }));
}

interface ProfileEditorProps {
  initialData: MerchantProfile | null;
  isLoading: boolean;
  onSubmit: (data: MerchantProfileFormValues) => Promise<void>;
  isSubmitting?: boolean;
}

export function ProfileEditor({
  initialData,
  isLoading,
  onSubmit,
  isSubmitting = false,
}: ProfileEditorProps) {
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { i18n } = useAppTranslation();
  const countries = useMemo(() => countryOptions(i18n.language ?? 'en'), [i18n.language]);

  const {
    register,
    handleSubmit,
    setValue,
    trigger,
    control,
    reset,
    formState: { errors, isDirty, isValid, isSubmitting: isFormSubmitting },
  } = useForm<MerchantProfileFormValues>({
    mode: 'onBlur',
    reValidateMode: 'onChange',
    resolver: zodResolver(merchantProfileSchema),
    defaultValues: {
      businessName: '',
      businessType: 'individual',
      country: '',
      industry: '',
      websiteUrl: '',
      contactEmail: '',
      phoneNumber: '',
      logoUrl: null,
    },
  });

  const isSaving = isSubmitting || isFormSubmitting;

  useEffect(() => {
    if (initialData) {
      reset({
        businessName: initialData.businessName ?? '',
        businessType: initialData.businessType ?? 'individual',
        country: initialData.country ?? '',
        industry: initialData.industry ?? '',
        websiteUrl: initialData.websiteUrl ?? '',
        contactEmail: initialData.contactEmail ?? '',
        phoneNumber: initialData.phoneNumber ?? '',
        logoUrl: initialData.logoUrl ?? null,
      });
      setLogoPreview(initialData.logoUrl ?? null);
    }
  }, [initialData, reset]);

  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isDirty) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

  const handleLogoChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) {
        const reader = new FileReader();
        reader.onloadend = () => {
          const result = reader.result as string;
          setLogoPreview(result);
          setValue('logoUrl', result, { shouldValidate: true, shouldDirty: true });
        };
        reader.readAsDataURL(file);
      }
    },
    [setValue]
  );

  const handleRemoveLogo = useCallback(() => {
    setLogoPreview(null);
    setValue('logoUrl', null, { shouldValidate: true, shouldDirty: true });
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, [setValue]);

  const onFormSubmit = useCallback(
    async (data: MerchantProfileFormValues) => {
      setSubmitError(null);
      try {
        await onSubmit(data);
        reset(data);
      } catch (error) {
        setSubmitError(error instanceof Error ? error.message : 'Failed to update profile — please try again');
      }
    },
    [onSubmit, reset]
  );

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Building2 className="size-4 text-primary" aria-hidden="true" />
            Business Profile
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6" role="status" aria-label="Loading business profile">
          <div className="flex items-center gap-4">
            <Skeleton className="size-20 rounded-xl" />
            <div className="space-y-2">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-3 w-24" />
            </div>
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            {Array.from({ length: 7 }).map((_, i) => (
              <div key={i} className="space-y-2">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-11 w-full rounded-lg" />
              </div>
            ))}
          </div>
          <Skeleton className="h-11 w-32 rounded-lg" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2">
          <Building2 className="size-4 text-primary" aria-hidden="true" />
          Business Profile
          {isDirty && (
            <Badge variant="warning" role="status" className="font-sans">
              Unsaved changes
            </Badge>
          )}
        </CardTitle>
        <CardDescription>Details customers and reviewers see about your business.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onFormSubmit)} noValidate className="space-y-6">
          <div role="group" aria-labelledby="profile-logo-label" className="space-y-2">
            <p id="profile-logo-label" className="text-sm font-medium text-foreground">
              Business Logo
            </p>
            <div className="flex items-center gap-4 rounded-xl border border-border bg-muted p-4">
              <div className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-dashed border-input bg-card">
                {logoPreview ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={logoPreview} alt="Logo preview" className="size-full object-cover" />
                ) : (
                  <Building2 className="size-6 text-muted-foreground" aria-hidden="true" />
                )}
              </div>
              <div className="min-w-0 space-y-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/gif,image/svg+xml,image/webp"
                  onChange={handleLogoChange}
                  className="hidden"
                  id="logo-upload"
                />
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isSaving}
                  >
                    <Upload aria-hidden="true" />
                    {logoPreview ? 'Replace Logo' : 'Upload Logo'}
                  </Button>
                  {logoPreview && (
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      onClick={handleRemoveLogo}
                      disabled={isSaving}
                    >
                      <X aria-hidden="true" />
                      Remove
                    </Button>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">PNG, JPG, SVG or WebP. Max 2MB.</p>
              </div>
            </div>
            {errors.logoUrl && (
              <p id="profile-logoUrl-error" role="alert" className="text-xs text-destructive">
                {errors.logoUrl.message}
              </p>
            )}
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <SettingsField
              id="profile-businessName"
              label="Business Name"
              required
              error={errors.businessName?.message}
            >
              <Input
                {...register('businessName', { onBlur: () => { void trigger('businessName'); } })}
                {...fieldAria('profile-businessName', errors.businessName?.message)}
                id="profile-businessName"
                aria-required
                placeholder="Enter business name"
                disabled={isSaving}
              />
            </SettingsField>

            <SettingsField
              id="profile-businessType"
              label="Business Type"
              required
              error={errors.businessType?.message}
            >
              <Controller
                name="businessType"
                control={control}
                render={({ field }) => (
                  <Select
                    items={BUSINESS_TYPE_OPTIONS}
                    value={field.value}
                    onValueChange={(value) => { field.onChange(value); void trigger('businessType'); }}
                    disabled={isSaving}
                  >
                    <SelectTrigger
                      {...fieldAria('profile-businessType', errors.businessType?.message)}
                      id="profile-businessType"
                      ref={field.ref}
                      onBlur={() => { field.onBlur(); void trigger('businessType'); }}
                      className="w-full"
                    >
                      <SelectValue placeholder="Select business type" />
                    </SelectTrigger>
                    <SelectContent>
                      {BUSINESS_TYPE_OPTIONS.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </SettingsField>

            <SettingsField
              id="profile-country"
              label="Country"
              required
              error={errors.country?.message}
            >
              <Controller
                name="country"
                control={control}
                render={({ field }) => (
                  <Select
                    items={countries}
                    value={field.value || null}
                    onValueChange={(value) => { field.onChange(value ?? ''); void trigger('country'); }}
                    disabled={isSaving}
                  >
                    <SelectTrigger
                      {...fieldAria('profile-country', errors.country?.message)}
                      id="profile-country"
                      ref={field.ref}
                      onBlur={() => { field.onBlur(); void trigger('country'); }}
                      className="w-full"
                    >
                      <SelectValue placeholder="Select your country" />
                    </SelectTrigger>
                    <SelectContent>
                      {countries.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </SettingsField>

            <SettingsField
              id="profile-industry"
              label="Industry"
              required
              error={errors.industry?.message}
            >
              <Input
                {...register('industry', { onBlur: () => { void trigger('industry'); } })}
                {...fieldAria('profile-industry', errors.industry?.message)}
                id="profile-industry"
                aria-required
                placeholder="e.g. Fintech, E-commerce"
                disabled={isSaving}
              />
            </SettingsField>

            <SettingsField
              id="profile-websiteUrl"
              label="Website URL"
              error={errors.websiteUrl?.message}
            >
              <Input
                {...register('websiteUrl', { onBlur: () => { void trigger('websiteUrl'); } })}
                {...fieldAria('profile-websiteUrl', errors.websiteUrl?.message)}
                id="profile-websiteUrl"
                type="url"
                placeholder="https://example.com"
                disabled={isSaving}
              />
            </SettingsField>

            <SettingsField
              id="profile-contactEmail"
              label="Contact Email"
              required
              error={errors.contactEmail?.message}
            >
              <Input
                {...register('contactEmail', { onBlur: () => { void trigger('contactEmail'); } })}
                {...fieldAria('profile-contactEmail', errors.contactEmail?.message)}
                id="profile-contactEmail"
                type="email"
                aria-required
                placeholder="contact@example.com"
                disabled={isSaving}
              />
            </SettingsField>

            <SettingsField
              id="profile-phoneNumber"
              label="Phone Number"
              error={errors.phoneNumber?.message}
            >
              <Input
                {...register('phoneNumber', { onBlur: () => { void trigger('phoneNumber'); } })}
                {...fieldAria('profile-phoneNumber', errors.phoneNumber?.message)}
                id="profile-phoneNumber"
                type="tel"
                placeholder="+234 800 000 0000"
                disabled={isSaving}
              />
            </SettingsField>
          </div>

          {submitError && (
            <Alert variant="error">
              <AlertTriangle aria-hidden="true" />
              <AlertDescription>{submitError}</AlertDescription>
            </Alert>
          )}

          <Button
            type="submit"
            disabled={!isDirty || !isValid || isSaving}
            className="w-full sm:w-auto"
          >
            {isSaving && (
              <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
            )}
            {isSaving ? 'Saving...' : 'Save Changes'}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
