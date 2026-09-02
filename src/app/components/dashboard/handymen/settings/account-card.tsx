'use client';

import { useRef, useState } from 'react';
import Image from 'next/image';
import { Loader2, PencilLine } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useCurrentUser, useUpdateCurrentUser } from '@/hooks/use-user';
import { isUploadConfigured, uploadFile } from '@/lib/uploads';
import { SettingsCard, EditPillButton } from './settings-card';

const COVER_FALLBACK = '/images/settings/account-cover.jpg';
const AVATAR_FALLBACK = '/images/settings/avatar-default.png';

/** Mirrors UpdateUserDto: 3–100 chars, letters, digits and underscore only. */
const USERNAME_PATTERN = /^[a-zA-Z0-9_]+$/;

/**
 * Account panel for Settings → General, backed by GET /users/me and
 * PATCH /users/me.
 *
 * UpdateUserDto only accepts username, phone, avatar and status, so email is
 * read-only here — the API exposes no way to change it. The cover photo has no
 * field at all and stays decorative.
 */
export function AccountCard() {
  const { data: user, isLoading, isError } = useCurrentUser();
  const updateUser = useUpdateCurrentUser();

  const [isEditing, setIsEditing] = useState(false);
  const [username, setUsername] = useState('');
  const [phone, setPhone] = useState('');
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);

  // Seeding on open rather than in an effect: the draft only ever needs to
  // match the server record at the moment editing starts.
  const startEditing = () => {
    setUsername(user?.username ?? '');
    setPhone(user?.phone ?? '');
    setIsEditing(true);
  };

  const handleSave = async () => {
    const trimmed = username.trim();

    if (trimmed.length < 3 || trimmed.length > 100) {
      toast.error('Username must be between 3 and 100 characters');
      return;
    }
    if (!USERNAME_PATTERN.test(trimmed)) {
      toast.error('Username can only contain letters, numbers and underscores');
      return;
    }

    try {
      await updateUser.mutateAsync({ username: trimmed, phone: phone.trim() });
      toast.success('Profile updated');
      setIsEditing(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not update your profile');
    }
  };

  const handleAvatarPick = () => {
    if (!isUploadConfigured()) {
      toast.info('Photo uploads aren’t available yet', {
        description: 'The API stores an avatar URL but has no upload endpoint.',
      });
      return;
    }
    avatarInputRef.current?.click();
  };

  const handleAvatarChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image must be less than 5MB');
      return;
    }

    setIsUploadingAvatar(true);
    try {
      const avatar = await uploadFile(file);
      await updateUser.mutateAsync({ avatar });
      toast.success('Photo updated');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not update your photo');
    } finally {
      setIsUploadingAvatar(false);
      // Let the same file be re-picked after a failure.
      if (avatarInputRef.current) avatarInputRef.current.value = '';
    }
  };

  if (isLoading) {
    return (
      <SettingsCard title="Account" radius="xl">
        <div className="flex w-full flex-col gap-4">
          <div className="h-[110px] w-full animate-pulse rounded-2xl bg-surface-muted sm:h-[133px]" />
          <div className="flex items-center gap-2 px-2">
            <div className="h-[60px] w-[60px] shrink-0 animate-pulse rounded-full bg-surface-muted" />
            <div className="flex flex-1 flex-col gap-2">
              <div className="h-4 w-40 animate-pulse rounded bg-surface-muted" />
              <div className="h-3 w-24 animate-pulse rounded bg-surface-muted" />
            </div>
          </div>
        </div>
      </SettingsCard>
    );
  }

  if (isError || !user) {
    return (
      <SettingsCard title="Account" radius="xl">
        <p className="font-label text-sm text-destructive">
          Could not load your account details.
        </p>
      </SettingsCard>
    );
  }

  return (
    <SettingsCard title="Account" radius="xl">
      <div className="flex w-full flex-col gap-4">
        {/* Decorative: the API has no cover-photo field. */}
        <div className="relative h-[110px] w-full overflow-hidden rounded-2xl sm:h-[133px]">
          <Image
            src={COVER_FALLBACK}
            alt=""
            fill
            sizes="(max-width: 1024px) 100vw, 640px"
            className="object-cover"
            priority
          />
        </div>

        <div className="flex w-full items-center gap-2 px-2">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <button
              type="button"
              onClick={handleAvatarPick}
              disabled={isUploadingAvatar}
              aria-label="Change profile photo"
              className="group relative h-[60px] w-[60px] shrink-0 overflow-hidden rounded-full focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
            >
              <Image
                src={user.avatar || AVATAR_FALLBACK}
                alt=""
                width={60}
                height={60}
                unoptimized={Boolean(user.avatar)}
                className="h-[60px] w-[60px] rounded-full object-cover"
              />
              <span className="absolute inset-0 flex items-center justify-center bg-black/45 opacity-0 transition-opacity group-hover:opacity-100">
                {isUploadingAvatar ? (
                  <Loader2 className="h-4 w-4 animate-spin text-white" />
                ) : (
                  <PencilLine className="h-4 w-4 text-white" strokeWidth={1.5} />
                )}
              </span>
            </button>
            <input
              ref={avatarInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleAvatarChange}
            />

            <div className="flex min-w-0 flex-col gap-1">
              <p className="font-ui truncate text-sm leading-[1.2] font-bold text-strong">
                {user.username}
              </p>
              <p className="font-ui truncate text-xs leading-[1.2] font-medium text-subtle">
                @{user.username}
              </p>
            </div>
          </div>

          {!isEditing && (
            <EditPillButton label="profile" onClick={startEditing} />
          )}
        </div>

        {isEditing && (
          <form
            className="flex w-full flex-col gap-4 rounded-xl border border-hairline p-4"
            onSubmit={(event) => {
              event.preventDefault();
              void handleSave();
            }}
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="account-username" className="text-sm font-medium text-body">
                  Username
                </Label>
                <Input
                  id="account-username"
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  minLength={3}
                  maxLength={100}
                  required
                />
                <p className="text-xs text-subtle">
                  Letters, numbers and underscores only.
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="account-phone" className="text-sm font-medium text-body">
                  Phone
                </Label>
                <Input
                  id="account-phone"
                  type="tel"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  placeholder="+2348012345678"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setIsEditing(false)}
                disabled={updateUser.isPending}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={updateUser.isPending}>
                {updateUser.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Save changes
              </Button>
            </div>
          </form>
        )}

        <div className="flex w-full items-center gap-4 px-2 py-1">
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <p className="font-label text-base leading-[1.4] text-strong">Email</p>
            <p className="font-label truncate text-[13px] leading-[1.6] text-subtle">
              {user.email}
              {user.emailVerified ? '' : ' · unverified'}
            </p>
          </div>
          {/* UpdateUserDto has no email field, so there is nothing to call. */}
          <span className="font-label shrink-0 text-xs text-subtle">Can’t be changed</span>
        </div>
      </div>
    </SettingsCard>
  );
}
