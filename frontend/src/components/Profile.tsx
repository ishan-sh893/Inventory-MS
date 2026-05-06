import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { updateProfile } from '../lib/api';
import { toast } from 'sonner';
import { Eye, EyeOff, Loader2, ShieldCheck, Mail } from 'lucide-react';
import { PageHeader } from './PageHeader';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './ui/card';
import { Input } from './ui/input';
import { Button } from './ui/button';
import { Label } from './ui/label';

export function Profile() {
  const { user } = useAuth();
  
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  
  const [submitting, setSubmitting] = useState(false);
  const [validationError, setValidationError] = useState('');

  const validate = () => {
    setValidationError('');
    if (!currentPassword) {
      setValidationError('Current password is required');
      return false;
    }
    if (newPassword.length < 8) {
      setValidationError('New password must be at least 8 characters');
      return false;
    }
    if (newPassword !== confirmPassword) {
      setValidationError('New passwords do not match');
      return false;
    }
    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setSubmitting(true);
    try {
      await updateProfile({ currentPassword, newPassword });
      toast.success('Password updated successfully');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: any) {
      toast.error(err.message || 'Current password is incorrect');
      if (err.message?.toLowerCase().includes('incorrect')) {
        setValidationError('Current password is incorrect');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-8 pb-12">
      <PageHeader
        title="Account Settings"
        subtitle="Manage your profile and security preferences."
      />

      <Card className="border-border/60 shadow-sm">
        <CardHeader className="border-b border-border/40 bg-muted/10 pb-4">
          <CardTitle className="text-lg font-semibold flex items-center gap-2">
            <Mail className="size-4 text-muted-foreground" />
            Account Information
          </CardTitle>
          <CardDescription>Your primary account identity.</CardDescription>
        </CardHeader>
        <CardContent className="pt-6">
          <div className="space-y-2">
            <Label htmlFor="email" className="text-foreground font-medium">Email Address</Label>
            <Input
              id="email"
              type="email"
              value={user?.email || ''}
              disabled
              className="bg-muted/50 cursor-not-allowed text-muted-foreground max-w-md"
            />
            <p className="text-xs text-muted-foreground mt-1.5">
              Contact support to change your email address.
            </p>
          </div>
        </CardContent>
      </Card>

      <Card className="border-border/60 shadow-sm">
        <CardHeader className="border-b border-border/40 bg-muted/10 pb-4 flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-lg font-semibold flex items-center gap-2">
              <ShieldCheck className="size-4 text-muted-foreground" />
              Change Password
            </CardTitle>
            <CardDescription>Ensure your account is using a long, random password to stay secure.</CardDescription>
          </div>
          <span className="text-xs text-muted-foreground bg-background px-2.5 py-1 rounded-md border border-border/50 hidden sm:inline-block shadow-sm">
            Last changed: 2 months ago
          </span>
        </CardHeader>
        <CardContent className="pt-6">
          <form onSubmit={handleSubmit} className="space-y-5 max-w-md">
            <div className="space-y-2">
              <Label htmlFor="currentPassword">Current Password</Label>
              <div className="relative">
                <Input
                  id="currentPassword"
                  type={showCurrent ? 'text' : 'password'}
                  value={currentPassword}
                  onChange={e => {
                     setCurrentPassword(e.target.value);
                     if (validationError) setValidationError('');
                  }}
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrent(!showCurrent)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                >
                  {showCurrent ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </div>

            <div className="space-y-2 pt-2">
              <Label htmlFor="newPassword">New Password</Label>
              <div className="relative">
                <Input
                  id="newPassword"
                  type={showNew ? 'text' : 'password'}
                  value={newPassword}
                  onChange={e => {
                     setNewPassword(e.target.value);
                     if (validationError) setValidationError('');
                  }}
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowNew(!showNew)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                >
                  {showNew ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="confirmPassword">Confirm New Password</Label>
              <div className="relative">
                <Input
                  id="confirmPassword"
                  type={showConfirm ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={e => {
                     setConfirmPassword(e.target.value);
                     if (validationError) setValidationError('');
                  }}
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm(!showConfirm)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                >
                  {showConfirm ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </div>

            {validationError && (
              <p className="text-sm font-medium text-destructive bg-destructive/10 px-3 py-2 rounded-md border border-destructive/20">
                {validationError}
              </p>
            )}

            <div className="pt-3">
              <Button type="submit" disabled={submitting || !currentPassword || !newPassword || !confirmPassword} className="w-full sm:w-auto font-medium shadow-sm transition-all active:scale-95">
                {submitting ? (
                  <>
                    <Loader2 className="mr-2 size-4 animate-spin" />
                    Updating...
                  </>
                ) : (
                  'Update Password'
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
