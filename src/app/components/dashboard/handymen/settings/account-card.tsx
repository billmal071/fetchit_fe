'use client';

import { useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useCurrentUser, useUpdateCurrentUser } from '@/hooks/use-user';
import { ACCEPTED_UPLOAD_TYPES, uploadFile, validateUpload } from '@/lib/uploads';
import { toApiPhone } from '@/lib/utils/phone';
import { ProfileHeader } from '../profile-header';
import { SettingsCard, EditPillButton } from './settings-card';

/** Mirrors UpdateUserDto: 3–100 chars, letters, digits and underscore only. */
const USERNAME_PATTERN = /^[a-zA-Z0-9_]+$/;

/**
 * Account panel for Settings → General, backed by GET /users/me and
 * PATCH /users/me.
 *
 * UpdateUserDto only accepts username, phone, avatar and status, so email is
 * read-only here — the API exposes no way to change it.
 */
export function AccountCard() {
  const { data: user, isLoading, isError } = useCurrentUser();
  const updateUser = useUpdateCurrentUser();

  const [isEditing, setIsEditing] = useState(false);
  const [username, setUsername] = useState('');
  const [phone, setPhone] = useState('');
  // The phone the draft was seeded from, and whether the user has edited it.
  const [seededPhone, setSeededPhone] = useState('');
  const [phoneTouched, setPhoneTouched] = useState(false);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);

  // Seeding on open rather than in an effect: the draft only ever needs to
  // match the server record at the moment editing starts.
  const startEditing = () => {
    setUsername(user?.username ?? '');
    setPhone(user?.phone ?? '');
    setSeededPhone(user?.phone ?? '');
    setPhoneTouched(false);
    setPhoneError(null);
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

    // Empty phone is never sent as '' (the API rejects it) and an untouched
    // phone field is omitted entirely. Local 080… becomes +234….
    const apiPhone = phoneTouched ? toApiPhone(phone) : undefined;
    if (apiPhone === null) {
      setPhoneError('Enter a valid phone number, e.g. 08012345678 or +2348012345678');
      return;
    }
    // A handyman's phone is how customers on an assigned job arrange the visit,
    // so a saved number can be changed but not removed.
    if (phoneTouched && seededPhone && apiPhone === undefined) {
      setPhoneError('Customers use your phone number to arrange visits, so it can’t be removed');
      return;
    }
    setPhoneError(null);

    try {
      await updateUser.mutateAsync({
        username: trimmed,
        ...(apiPhone ? { phone: apiPhone } : {}),
      });
      toast.success('Profile updated');
      setIsEditing(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not update your profile');
    }
  };

  const handleAvatarPick = () => {
    avatarInputRef.current?.click();
  };

  const handleAvatarChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const problem = validateUpload(file);
    if (problem) {
      toast.error(problem);
      return;
    }

    setIsUploadingAvatar(true);
    try {
      const avatar = await uploadFile(file, 'AVATAR');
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
      <SettingsCard title="Account">
        <div className="flex w-full flex-col gap-4">
          <div className="h-[110px] w-full animate-pulse rounded-2xl bg-surface-muted sm:h-[133px]" />
          <div className="-mt-9 flex items-end gap-3 px-2 sm:-mt-11">
            <div className="h-[72px] w-[72px] shrink-0 animate-pulse rounded-full border-4 border-surface bg-surface-muted sm:h-[88px] sm:w-[88px]" />
            <div className="flex flex-1 flex-col gap-2 pb-2">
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
      <SettingsCard title="Account">
        <p className="font-label text-sm text-destructive">
          Could not load your account details.
        </p>
      </SettingsCard>
    );
  }

  return (
    <SettingsCard title="Account">
      <ProfileHeader
        name={user.username}
        subtitle={`@${user.username}`}
        avatarUrl={user.avatar}
        onAvatarClick={handleAvatarPick}
        isAvatarBusy={isUploadingAvatar}
        action={
          !isEditing ? <EditPillButton label="profile" onClick={startEditing} /> : undefined
        }
      />

      <input
        ref={avatarInputRef}
        type="file"
        accept={ACCEPTED_UPLOAD_TYPES}
        className="hidden"
        onChange={handleAvatarChange}
      />

      {isEditing && (
        <form
          className="flex w-full flex-col gap-4 rounded-xl border border-hairline bg-surface-subtle p-4"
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
              <p className="text-xs text-subtle">Letters, numbers and underscores only.</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="account-phone" className="text-sm font-medium text-body">
                Phone
              </Label>
              <Input
                id="account-phone"
                type="tel"
                value={phone}
                onChange={(event) => {
                  setPhone(event.target.value);
                  setPhoneTouched(true);
                  setPhoneError(null);
                }}
                placeholder="+2348012345678"
                aria-invalid={phoneError ? true : undefined}
                aria-describedby={phoneError ? 'account-phone-error' : undefined}
                aria-errormessage={phoneError ? 'account-phone-error' : undefined}
              />
              {phoneError && (
                <p id="account-phone-error" role="alert" className="text-xs text-destructive">
                  {phoneError}
                </p>
              )}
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

      <div className="flex w-full flex-wrap items-center gap-x-4 gap-y-1 px-2 py-1">
        <div className="flex min-w-[min(9rem,100%)] flex-1 flex-col gap-1">
          <p className="font-label text-base leading-[1.4] text-strong">Email</p>
          <p className="font-label wrap-anywhere text-[13px] leading-[1.6] text-subtle">
            {user.email}
            {user.emailVerified ? '' : ' · unverified'}
          </p>
        </div>
        {/* UpdateUserDto has no email field, so there is nothing to call. */}
        <span className="font-label shrink-0 text-xs text-subtle">Can’t be changed</span>
      </div>
    </SettingsCard>
  );
}
