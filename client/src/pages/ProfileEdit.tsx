import React, { useState, useEffect } from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Camera, Save, AlertCircle, GripVertical } from "lucide-react";
import "./ProfileEdit.css";

const socialProviders = ["facebook", "instagram", "twitter", "youtube", "tiktok"] as const;
function readSocialValue(value: unknown, provider: string) { const root = value && typeof value === "object" ? (value as Record<string, unknown>) : {}; const links = root.socialLinks && typeof root.socialLinks === "object" ? (root.socialLinks as Record<string, unknown>) : {}; return typeof links[provider] === "string" ? links[provider] : ""; }
function readSocialOrder(value: unknown): Array<(typeof socialProviders)[number]> { const root = value && typeof value === "object" ? (value as Record<string, unknown>) : {}; const requested = Array.isArray(root.socialLinkOrder) ? root.socialLinkOrder.filter((item): item is (typeof socialProviders)[number] => typeof item === "string" && socialProviders.includes(item as (typeof socialProviders)[number])) : []; return Array.from(new Set([...requested, ...socialProviders])) as Array<(typeof socialProviders)[number]>; }
function readCustomLinks(value: unknown): Array<{ title: string; url: string }> { const root = value && typeof value === "object" ? (value as Record<string, unknown>) : {}; return Array.isArray(root.customLinks) ? root.customLinks.filter((l): l is { title: string; url: string } => !!l && typeof l === "object" && typeof (l as {title?:unknown}).title === "string" && typeof (l as {url?:unknown}).url === "string") : []; }
function readSocialVisibility(value: unknown): Record<(typeof socialProviders)[number], boolean> { const root = value && typeof value === "object" ? (value as Record<string, unknown>) : {}; const raw = root.socialLinkVisibility && typeof root.socialLinkVisibility === "object" ? (root.socialLinkVisibility as Record<string, unknown>) : {}; return Object.fromEntries(socialProviders.map((provider) => [provider, raw[provider] !== false])) as Record<(typeof socialProviders)[number], boolean>; }

export default function ProfileEdit() {
  const { user, isAuthenticated } = useAuth();
  const [formData, setFormData] = useState({
    name: "",
    bio: "",
    website: "",
    email: "",
    handle: "",
    facebook: "",
    instagram: "",
    twitter: "",
    youtube: "",
    tiktok: "",
    socialLinkOrder: [...socialProviders],
    socialLinkVisibility: { facebook: true, instagram: true, twitter: true, youtube: true, tiktok: true },
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [profileImage, setProfileImage] = useState<string | null>(null);
  const [coverImage, setCoverImage] = useState<string | null>(null);
  const [customLinks, setCustomLinks] = useState<Array<{ title: string; url: string }>>([]);
  const handleAvailability = trpc.profileEdit.checkHandleAvailability.useQuery({ handle: formData.handle }, { enabled: isAuthenticated && formData.handle.replace(/^@+/, "").trim().length > 0, retry: false, staleTime: 5_000 });
  const handleSuggestions = trpc.profileEdit.suggestHandles.useQuery({ handle: formData.handle, limit: 6 }, { enabled: isAuthenticated && handleAvailability.data?.available === false, retry: false, staleTime: 5_000 });
  const claimHandleMutation = trpc.profileEdit.claimHandle.useMutation({ onSuccess: () => { setSuccess("Handle saved successfully!"); setSaving(false); }, onError: (error) => { setError(error.message || "Could not save handle"); setSaving(false); } });

  // Fetch profile data
  const { data: profile } = trpc.profileEdit.getProfile.useQuery(undefined, {
    enabled: isAuthenticated,
  });

  // Get user stats
  const { data: stats } = trpc.profileEdit.getUserStats.useQuery(undefined, {
    enabled: isAuthenticated,
  });

  // Update profile mutation
  const updateProfileMutation = trpc.profileEdit.updateProfile.useMutation({
    onSuccess: () => {
      setSuccess("Profile updated successfully!");
      setSaving(false);
      setTimeout(() => setSuccess(""), 3000);
    },
    onError: (error) => {
      setError(error.message || "Failed to update profile");
      setSaving(false);
    },
  });

  useEffect(() => {
    if (profile) {
      setFormData({
        name: profile.name || "",
        bio: profile.bio || "",
        website: profile.website || "",
        email: profile.email || "",
        handle: profile.handle || "",
        facebook: readSocialValue(profile.linkedAccounts, "facebook"),
        instagram: readSocialValue(profile.linkedAccounts, "instagram"),
        twitter: readSocialValue(profile.linkedAccounts, "twitter"),
        youtube: readSocialValue(profile.linkedAccounts, "youtube"),
        tiktok: readSocialValue(profile.linkedAccounts, "tiktok"),
        socialLinkOrder: readSocialOrder(profile.linkedAccounts),
        socialLinkVisibility: readSocialVisibility(profile.linkedAccounts),
      });
      setCustomLinks(readCustomLinks(profile.linkedAccounts));
      if (profile.profileImage) {
        setProfileImage(profile.profileImage);
      }
      if ((profile as { coverImage?: string | null }).coverImage) {
        setCoverImage((profile as { coverImage?: string | null }).coverImage ?? null);
      }
      setLoading(false);
    }
  }, [profile]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
    setError("");
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setProfileImage(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleCoverUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => setCoverImage(reader.result as string);
      reader.readAsDataURL(file);
    }
  };

  const moveSocialLink = (source: (typeof socialProviders)[number], target: (typeof socialProviders)[number]) => { if (source === target) return; setFormData((previous) => { const next = [...previous.socialLinkOrder]; const from = next.indexOf(source); const to = next.indexOf(target); if (from < 0 || to < 0) return previous; next.splice(from, 1); next.splice(to, 0, source); return { ...previous, socialLinkOrder: next }; }); };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    try {
      await updateProfileMutation.mutateAsync({
        name: formData.name,
        bio: formData.bio,
        website: formData.website,
        profileImage: profileImage || undefined,
        coverImage: coverImage || undefined,
        socialLinks: { facebook: formData.facebook || undefined, instagram: formData.instagram || undefined, twitter: formData.twitter || undefined, youtube: formData.youtube || undefined, tiktok: formData.tiktok || undefined },
        socialLinkOrder: formData.socialLinkOrder,
        socialLinkVisibility: formData.socialLinkVisibility,
        customLinks: customLinks.filter((l) => l.title.trim() && l.url.trim()).map((l) => ({ title: l.title.trim(), url: /^https?:\/\//i.test(l.url.trim()) ? l.url.trim() : `https://${l.url.trim()}` })),
      });
      if (formData.handle.trim()) await claimHandleMutation.mutateAsync({ handle: formData.handle });
    } catch (err) {
      console.error("Error updating profile:", err);
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="profile-edit-container">
        <div className="auth-required">
          <AlertCircle size={48} />
          <p>Please log in to edit your profile</p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="profile-edit-container">
        <div className="loading">Loading profile...</div>
      </div>
    );
  }

  return (
    <div className="profile-edit-container">
      <div className="profile-edit-wrapper">
        {/* Header */}
        <div className="profile-edit-header">
          <h1>Edit Profile</h1>
          <p>Update your profile information</p>
        </div>

        {/* Cover Photo Section */}
        <div className="relative mb-4 overflow-hidden rounded-2xl border border-border">
          {coverImage ? (
            <img src={coverImage} alt="Cover" className="h-40 w-full object-cover" />
          ) : (
            <div className="grid h-40 w-full place-items-center bg-gradient-to-r from-background via-background to-background text-sm text-foreground">Cover photo</div>
          )}
          <label className="absolute bottom-3 right-3 flex cursor-pointer items-center gap-2 rounded-full bg-black/60 px-4 py-2 text-sm font-semibold text-white backdrop-blur hover:bg-black/80">
            <Camera size={16} />
            {coverImage ? "Change cover photo" : "Add cover photo"}
            <input type="file" accept="image/*" onChange={handleCoverUpload} hidden />
          </label>
        </div>

        {/* Profile Picture Section */}
        <div className="profile-picture-section">
          <div className="profile-picture">
            {profileImage ? (
              <img src={profileImage} alt="Profile" />
            ) : (
              <div className="placeholder">
                <Camera size={40} />
              </div>
            )}
          </div>
          <label className="upload-button">
            <Camera size={20} />
            Change Photo
            <input type="file" accept="image/*" onChange={handleImageUpload} hidden />
          </label>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="profile-edit-form">
          {/* Error Message */}
          {error && (
            <div className="alert alert-error">
              <AlertCircle size={16} />
              {error}
            </div>
          )}

          {/* Success Message */}
          {success && (
            <div className="alert alert-success">
              <span>✓</span>
              {success}
            </div>
          )}

          {/* Name Field */}
          <div className="form-group">
            <label htmlFor="name">Full Name</label>
            <input
              type="text"
              id="name"
              name="name"
              value={formData.name}
              onChange={handleInputChange}
              placeholder="Enter your full name"
              maxLength={100}
            />
            <span className="char-count">{formData.name.length}/100</span>
          </div>

          {/* Handle Field */}
          <div className="form-group">
            <label htmlFor="handle">Unique handle</label>
            <div className="relative"><span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">@</span><input type="text" id="handle" name="handle" value={formData.handle.replace(/^@+/, "")} onChange={handleInputChange} placeholder="your-unique-handle" maxLength={30} autoCapitalize="none" autoCorrect="off" spellCheck={false} style={{ paddingLeft: "2.25rem" }} /></div>
            <span className={`hint ${handleAvailability.data?.available ? "text-emerald-600" : handleAvailability.data ? "text-rose-600" : ""}`}>{handleAvailability.isFetching ? "Checking availability…" : handleAvailability.data?.message ?? "3–30 lowercase letters, numbers, dots, underscores, or hyphens."}</span>
            {handleAvailability.data?.available === false && <div className="mt-2 rounded-xl border border-amber-200/30 bg-amber-50/10 p-3"><p className="text-xs font-semibold text-amber-700">Try an available variation</p><div className="mt-2 flex flex-wrap gap-2">{handleSuggestions.isFetching ? <span className="text-xs text-muted-foreground">Finding available handles…</span> : handleSuggestions.data?.map((suggestion) => <button type="button" key={suggestion} onClick={() => setFormData((prev) => ({ ...prev, handle: suggestion }))} className="rounded-full border border-border px-3 py-1 text-xs font-medium text-[#0866ff] transition hover:bg-card">@{suggestion}</button>)}</div></div>}
          </div>

          {/* Email Field */}
          <div className="form-group">
            <label htmlFor="email">Email Address</label>
            <input
              type="email"
              id="email"
              name="email"
              value={formData.email}
              onChange={handleInputChange}
              placeholder="Enter your email"
              disabled
            />
            <span className="hint">Email cannot be changed here</span>
          </div>

          {/* Bio Field */}
          <div className="form-group">
            <label htmlFor="bio">Bio</label>
            <textarea
              id="bio"
              name="bio"
              value={formData.bio}
              onChange={handleInputChange}
              placeholder="Tell us about yourself"
              maxLength={500}
              rows={4}
            />
            <span className="char-count">{formData.bio.length}/500</span>
          </div>

          {/* Website Field */}
          <div className="form-group">
            <label htmlFor="website">Website</label>
            <input
              type="url"
              id="website"
              name="website"
              value={formData.website}
              onChange={handleInputChange}
              placeholder="https://example.com"
            />
          </div>

          {/* Social Links */}
          <div className="form-group">
            <label>Social links</label>
            <p className="hint">Add official profile URLs. They appear as a compact link rail on your public profile.</p>
            <div className="grid gap-3">
              <p className="text-xs text-muted-foreground">Drag a row to choose the order visitors see on your public profile.</p>
              {formData.socialLinkOrder.map((provider) => <div key={provider} draggable onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); const source = event.dataTransfer.getData("text/social-provider"); moveSocialLink(source as (typeof socialProviders)[number], provider); }} onDragStart={(event) => event.dataTransfer.setData("text/social-provider", provider)} className="flex items-center gap-2 rounded-xl border border-border bg-muted p-2"><GripVertical className="h-4 w-4 shrink-0 cursor-grab text-muted-foreground" aria-hidden="true" /><input type="url" name={provider} value={formData[provider]} onChange={handleInputChange} placeholder={`https://${provider === "twitter" ? "x.com" : provider}.com/your-profile`} aria-label={`${provider} profile URL`} className="min-w-0 flex-1" /><button type="button" onClick={() => setFormData((previous) => ({ ...previous, socialLinkVisibility: { ...previous.socialLinkVisibility, [provider]: !previous.socialLinkVisibility[provider] } }))} className={`rounded-lg px-2 py-1 text-[10px] font-semibold uppercase tracking-wider ${formData.socialLinkVisibility[provider] ? "bg-secondary text-[#3ea6ff]" : "bg-secondary text-muted-foreground"}`} aria-pressed={formData.socialLinkVisibility[provider]}>{formData.socialLinkVisibility[provider] ? "Visible" : "Hidden"}</button></div>)}
            </div>
          </div>

          {/* Custom Links (YouTube-style, multiple accounts) */}
          <div className="form-group">
            <label>Links</label>
            <p className="hint">Add up to 14 links like YouTube — other accounts, channels, websites. Each link needs a title and a URL.</p>
            <div className="grid gap-3">
              {customLinks.map((link, index) => (
                <div key={index} className="grid gap-2 rounded-xl border border-border bg-muted p-3">
                  <input type="text" value={link.title} maxLength={60} placeholder="Link title (e.g. My YouTube channel)" aria-label="Link title" onChange={(e) => setCustomLinks((prev) => prev.map((l, i) => i === index ? { ...l, title: e.target.value } : l))} />
                  <div className="flex items-center gap-2">
                    <input type="url" value={link.url} placeholder="https://example.com/your-account" aria-label="Link URL" className="min-w-0 flex-1" onChange={(e) => setCustomLinks((prev) => prev.map((l, i) => i === index ? { ...l, url: e.target.value } : l))} />
                    <button type="button" aria-label="Remove link" onClick={() => setCustomLinks((prev) => prev.filter((_, i) => i !== index))} className="rounded-lg bg-red-500/10 px-3 py-2 text-sm font-semibold text-red-600 dark:text-red-300">Remove</button>
                  </div>
                </div>
              ))}
              {customLinks.length < 14 && (
                <button type="button" onClick={() => setCustomLinks((prev) => [...prev, { title: "", url: "" }])} className="rounded-xl border border-dashed border-border px-4 py-3 text-sm font-semibold text-[#3ea6ff]">+ Add link</button>
              )}
            </div>
          </div>

          {/* Stats Display */}
          {stats && (
            <div className="stats-grid">
              <div className="stat-card">
                <div className="stat-value">{stats.postsCount}</div>
                <div className="stat-label">Posts</div>
              </div>
              <div className="stat-card">
                <div className="stat-value">{stats.followersCount}</div>
                <div className="stat-label">Followers</div>
              </div>
              <div className="stat-card">
                <div className="stat-value">{stats.followingCount}</div>
                <div className="stat-label">Following</div>
              </div>
              <div className="stat-card">
                <div className="stat-value">{stats.videosCount}</div>
                <div className="stat-label">Videos</div>
              </div>
            </div>
          )}

          {/* Buttons */}
          <div className="form-actions">
            <Button type="submit" className="save-btn" disabled={saving}>
              <Save size={20} />
              {saving ? "Saving..." : "Save Changes"}
            </Button>
            <Button type="button" className="cancel-btn" onClick={() => window.history.back()}>
              Cancel
            </Button>
          </div>
        </form>

        {/* Danger Zone */}
      </div>
    </div>
  );
}
