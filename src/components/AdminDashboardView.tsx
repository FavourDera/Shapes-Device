import { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Edit3,
  ExternalLink,
  FileText,
  Film,
  Inbox,
  Layout,
  LogOut,
  Newspaper,
  Package,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  CONDITIONS,
  PRODUCT_SUBCATEGORIES,
  type CmsArticle,
  type CmsArticleTag,
  type CmsCustomerSubmission,
  type CmsMediaAsset,
  type CmsPageContent,
  type GadgetCondition,
  type GadgetPost,
  type GadgetReel,
} from '../types/marketplace';
import { STUDIO_MEDIA_PRESETS } from '../data/catalogSeeds';
import { SafeImage } from './SafeImage';
import { ShapesLogo } from './ShapesLogo';
import type { AdminIdentity } from './AdminLoginView';

type AdminTab = 'upload' | 'products' | 'reels' | 'articles' | 'pages' | 'submissions';

interface AdminOverviewResponse {
  media: CmsMediaAsset[];
  articles: CmsArticle[];
  products: GadgetPost[];
  reels: GadgetReel[];
  pages: CmsPageContent;
  submissions: CmsCustomerSubmission[];
}

interface AdminDashboardViewProps {
  adminToken: string;
  admin: AdminIdentity | null;
  onUnauthorized: () => void;
  onLogout: () => void;
  onViewPublicSite: () => void;
  onCmsMutated: () => void;
}

export function AdminDashboardView({
  adminToken,
  admin,
  onUnauthorized,
  onLogout,
  onViewPublicSite,
  onCmsMutated,
}: AdminDashboardViewProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('upload');
  const [loading, setLoading] = useState(true);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [media, setMedia] = useState<CmsMediaAsset[]>([]);
  const [articles, setArticles] = useState<CmsArticle[]>([]);
  const [products, setProducts] = useState<GadgetPost[]>([]);
  const [reels, setReels] = useState<GadgetReel[]>([]);
  const [submissions, setSubmissions] = useState<CmsCustomerSubmission[]>([]);
  const [pages, setPages] = useState<CmsPageContent | null>(null);

  // Upload State
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploading, setUploading] = useState(false);

  // Product Form State
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [prodTitle, setProdTitle] = useState('');
  const [prodSubcategory, setProdSubcategory] = useState<string>('iPhones');
  const [prodCondition, setProdCondition] = useState<GadgetCondition>('Brand New');
  const [prodPrice, setProdPrice] = useState('950');
  const [prodImageUrl, setProdImageUrl] = useState<string>(STUDIO_MEDIA_PRESETS[1].url);
  const [prodSpecs, setProdSpecs] = useState('Bench Tested, 12-Mo Shapes Warranty');
  const [prodCaption, setProdCaption] = useState('');
  const [prodVisibility, setProdVisibility] = useState<'public' | 'sold' | 'archived'>('public');

  // Reel Form State
  const [editingReelId, setEditingReelId] = useState<string | null>(null);
  const [reelTitle, setReelTitle] = useState('');
  const [reelSubcategory, setReelSubcategory] = useState<string>('iPhones');
  const [reelPrice, setReelPrice] = useState('950');
  const [reelDuration, setReelDuration] = useState('25');
  const [reelPosterUrl, setReelPosterUrl] = useState<string>(STUDIO_MEDIA_PRESETS[1].url);
  const [reelVideoUrl, setReelVideoUrl] = useState('');
  const [reelAudio, setReelAudio] = useState('Shapes Zurich Lab Audio');
  const [reelLinkedPostId, setReelLinkedPostId] = useState('');
  const [reelCaption, setReelCaption] = useState('');

  // Article Form State
  const [editingArticleId, setEditingArticleId] = useState<string | null>(null);
  const [artTag, setArtTag] = useState<CmsArticleTag>('Announcement');
  const [artTitle, setArtTitle] = useState('');
  const [artImageUrl, setArtImageUrl] = useState<string>(STUDIO_MEDIA_PRESETS[0].url);
  const [artVideoUrl, setArtVideoUrl] = useState('');
  const [artSummary, setArtSummary] = useState('');
  const [artBody, setArtBody] = useState('');
  const [artVisibility, setArtVisibility] = useState<'public' | 'draft'>('public');

  // Submission Note Draft
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});

  const flash = (msg: string) => {
    setErrorMsg(null);
    setStatusMsg(msg);
    window.setTimeout(() => setStatusMsg(null), 4000);
  };

  const authFetch = useCallback(
    async (url: string, init: RequestInit = {}) => {
      const headers = new Headers(init.headers || {});
      headers.set('Authorization', `Bearer ${adminToken}`);
      const res = await fetch(url, { ...init, headers });
      if (res.status === 401) {
        onUnauthorized();
        throw new Error('Administrator session expired.');
      }
      return res;
    },
    [adminToken, onUnauthorized],
  );

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await authFetch('/api/admin/cms/overview');
      const data = (await res.json()) as AdminOverviewResponse;
      setMedia(data.media || []);
      setArticles(data.articles || []);
      setProducts(data.products || []);
      setReels(data.reels || []);
      setPages(data.pages || null);
      setSubmissions(data.submissions || []);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load CMS workspace.');
    } finally {
      setLoading(false);
    }
  }, [authFetch]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  // 1. Direct Backend File Upload Handler
  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      setErrorMsg('Please select an image, video, or document first.');
      return;
    }
    setUploading(true);
    setErrorMsg(null);
    try {
      const form = new FormData();
      form.append('file', selectedFile);
      if (uploadTitle.trim()) {
        form.append('title', uploadTitle.trim());
      }
      const res = await authFetch('/api/admin/upload', {
        method: 'POST',
        body: form,
      });
      const data = (await res.json().catch(() => ({}))) as {
        asset?: CmsMediaAsset;
        error?: string;
      };
      if (!res.ok || !data.asset) {
        setErrorMsg(data.error || 'Upload failed.');
        return;
      }
      setMedia((prev) => [data.asset!, ...prev]);
      setSelectedFile(null);
      setUploadTitle('');
      flash(`Uploaded "${data.asset.title}" to backend (${data.asset.url}).`);
      onCmsMutated();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteMedia = async (asset: CmsMediaAsset) => {
    try {
      const res = await authFetch(`/api/admin/media/${asset.id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Unable to delete asset.');
      setMedia((prev) => prev.filter((m) => m.id !== asset.id));
      flash(`Deleted "${asset.title}".`);
      onCmsMutated();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  // 2. Products CRUD
  const resetProductForm = () => {
    setEditingProductId(null);
    setProdTitle('');
    setProdCaption('');
    setProdPrice('950');
    setProdSubcategory('iPhones');
    setProdCondition('Brand New');
    setProdVisibility('public');
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const payload = {
      title: prodTitle.trim(),
      subcategory: prodSubcategory,
      condition: prodCondition,
      price: Number(prodPrice),
      imageUrl: prodImageUrl.trim(),
      specs: prodSpecs
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      caption: prodCaption.trim(),
      visibility: prodVisibility,
    };

    try {
      const url = editingProductId
        ? `/api/admin/cms/products/${editingProductId}`
        : '/api/admin/cms/products';
      const method = editingProductId ? 'PATCH' : 'POST';
      const res = await authFetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as {
        product?: GadgetPost;
        error?: string;
      };
      if (!res.ok || !data.product) {
        setErrorMsg(data.error || 'Could not save product.');
        return;
      }
      if (editingProductId) {
        setProducts((prev) => prev.map((p) => (p.id === editingProductId ? data.product! : p)));
        flash(`Updated "${data.product.title}".`);
      } else {
        setProducts((prev) => [data.product!, ...prev]);
        flash(`Published "${data.product.title}" to public catalog.`);
      }
      resetProductForm();
      onCmsMutated();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error saving product.');
    }
  };

  const handleDeleteProduct = async (id: string) => {
    try {
      const res = await authFetch(`/api/admin/cms/products/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Delete failed.');
      setProducts((prev) => prev.filter((p) => p.id !== id));
      flash('Product deleted.');
      onCmsMutated();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  // 3. Reels CRUD
  const resetReelForm = () => {
    setEditingReelId(null);
    setReelTitle('');
    setReelCaption('');
    setReelVideoUrl('');
    setReelLinkedPostId('');
  };

  const handleSaveReel = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const payload = {
      title: reelTitle.trim(),
      subcategory: reelSubcategory,
      price: Number(reelPrice),
      durationSec: Number(reelDuration),
      posterUrl: reelPosterUrl.trim(),
      videoUrl: reelVideoUrl.trim(),
      audioTrack: reelAudio.trim(),
      linkedPostId: reelLinkedPostId.trim(),
      caption: reelCaption.trim(),
    };

    try {
      const url = editingReelId
        ? `/api/admin/cms/reels/${editingReelId}`
        : '/api/admin/cms/reels';
      const method = editingReelId ? 'PATCH' : 'POST';
      const res = await authFetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as {
        reel?: GadgetReel;
        error?: string;
      };
      if (!res.ok || !data.reel) {
        setErrorMsg(data.error || 'Could not save reel.');
        return;
      }
      if (editingReelId) {
        setReels((prev) => prev.map((r) => (r.id === editingReelId ? data.reel! : r)));
        flash(`Updated reel "${data.reel.title}".`);
      } else {
        setReels((prev) => [data.reel!, ...prev]);
        flash(`Published reel "${data.reel.title}" to public Reels.`);
      }
      resetReelForm();
      onCmsMutated();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error saving reel.');
    }
  };

  const handleDeleteReel = async (id: string) => {
    try {
      const res = await authFetch(`/api/admin/cms/reels/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Delete failed.');
      setReels((prev) => prev.filter((r) => r.id !== id));
      flash('Reel deleted.');
      onCmsMutated();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  // 4. Articles & Announcements CRUD
  const resetArticleForm = () => {
    setEditingArticleId(null);
    setArtTitle('');
    setArtSummary('');
    setArtBody('');
    setArtVideoUrl('');
    setArtTag('Announcement');
    setArtVisibility('public');
  };

  const handleSaveArticle = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const payload = {
      tag: artTag,
      title: artTitle.trim(),
      imageUrl: artImageUrl.trim(),
      videoUrl: artVideoUrl.trim(),
      summary: artSummary.trim(),
      body: artBody.trim(),
      visibility: artVisibility,
    };

    try {
      const url = editingArticleId
        ? `/api/admin/cms/articles/${editingArticleId}`
        : '/api/admin/cms/articles';
      const method = editingArticleId ? 'PATCH' : 'POST';
      const res = await authFetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as {
        article?: CmsArticle;
        error?: string;
      };
      if (!res.ok || !data.article) {
        setErrorMsg(data.error || 'Could not save article.');
        return;
      }
      if (editingArticleId) {
        setArticles((prev) => prev.map((a) => (a.id === editingArticleId ? data.article! : a)));
        flash(`Updated article "${data.article.title}".`);
      } else {
        setArticles((prev) => [data.article!, ...prev]);
        flash(`Published "${data.article.title}".`);
      }
      resetArticleForm();
      onCmsMutated();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error saving article.');
    }
  };

  const handleDeleteArticle = async (id: string) => {
    try {
      const res = await authFetch(`/api/admin/cms/articles/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Delete failed.');
      setArticles((prev) => prev.filter((a) => a.id !== id));
      flash('Article deleted.');
      onCmsMutated();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  // 5. Pages Update
  const handleSavePages = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pages) return;
    setErrorMsg(null);
    try {
      const res = await authFetch('/api/admin/cms/pages', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(pages),
      });
      const data = (await res.json().catch(() => ({}))) as {
        pages?: CmsPageContent;
        error?: string;
      };
      if (!res.ok || !data.pages) {
        setErrorMsg(data.error || 'Could not save website pages.');
        return;
      }
      setPages(data.pages);
      flash('Public website pages updated.');
      onCmsMutated();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed updating pages.');
    }
  };

  // 6. Customer Submissions
  const handleUpdateSubmission = async (id: string, status: string) => {
    try {
      const res = await authFetch(`/api/admin/cms/submissions/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status,
          adminNote: noteDrafts[id] ?? undefined,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        submission?: CmsCustomerSubmission;
      };
      if (res.ok && data.submission) {
        setSubmissions((prev) => prev.map((s) => (s.id === id ? data.submission! : s)));
        flash('Submission updated.');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Update failed.');
    }
  };

  const handleDeleteSubmission = async (id: string) => {
    try {
      const res = await authFetch(`/api/admin/cms/submissions/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setSubmissions((prev) => prev.filter((s) => s.id !== id));
        flash('Submission removed.');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  const handleLogout = async () => {
    try {
      await authFetch('/api/admin/auth/logout', { method: 'POST' });
    } catch {
      // Ignore network errors on logout
    }
    onLogout();
  };

  const uploadedImages = media.filter((m) => m.kind === 'image');
  const uploadedVideos = media.filter((m) => m.kind === 'video');

  const tabs: { id: AdminTab; label: string; icon: typeof Upload; count?: number }[] = [
    { id: 'upload', label: 'Upload & Media', icon: Upload, count: media.length },
    { id: 'products', label: 'Products', icon: Package, count: products.length },
    { id: 'reels', label: 'Product Reels', icon: Film, count: reels.length },
    { id: 'articles', label: 'Articles & News', icon: Newspaper, count: articles.length },
    { id: 'pages', label: 'Website Pages', icon: Layout },
    { id: 'submissions', label: 'Customer Requests', icon: Inbox, count: submissions.length },
  ];

  return (
    <div className="min-h-screen bg-[#F7F7F5] dark:bg-[#111110] text-[#141413] dark:text-[#F4F4F0]">
      {/* Private Admin Top Bar */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#191918]/95 backdrop-blur-sm border-b border-[#E4E4E0] dark:border-[#2A2A27]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <ShapesLogo className="w-5 h-5 shrink-0" />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-display font-bold text-base sm:text-lg truncate">
                  Shapes Admin CMS
                </span>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-[#D94E28]/12 text-[#D94E28] shrink-0">
                  /admin
                </span>
              </div>
              <p className="text-[11px] text-[#686763] dark:text-[#A1A19B] truncate">
                Signed in as {admin?.email || 'Administrator'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onViewPublicSite}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg hover:border-[#141413] dark:hover:border-[#F4F4F0]"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Public Website</span>
            </button>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413] rounded-lg hover:bg-[#2A2A28]"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-[1280px] mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* Status / Error Alerts */}
        {statusMsg && (
          <div
            role="status"
            className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-300 dark:border-emerald-800 text-xs font-medium text-emerald-900 dark:text-emerald-200 flex items-center gap-2"
          >
            <Check className="w-4 h-4 shrink-0" />
            <span>{statusMsg}</span>
          </div>
        )}
        {errorMsg && (
          <div
            role="alert"
            className="p-3.5 rounded-xl bg-[#FFF5F2] dark:bg-[#2A1B17] border border-[#D94E28]/40 text-xs font-medium text-[#D94E28]"
          >
            {errorMsg}
          </div>
        )}

        {/* Section Tabs */}
        <nav
          aria-label="Admin CMS sections"
          className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1"
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-[#D94E28] text-white'
                    : 'bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] text-[#686763] dark:text-[#A1A19B] hover:text-[#141413] dark:hover:text-[#F4F4F0]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
                {typeof tab.count === 'number' && (
                  <span
                    className={`font-mono text-[10px] px-1.5 py-0.5 rounded ${
                      active ? 'bg-white/20 text-white' : 'bg-[#F7F7F5] dark:bg-[#232320]'
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {loading ? (
          <div className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-10 text-center text-sm text-[#686763] dark:text-[#A1A19B]">
            Loading CMS workspace...
          </div>
        ) : (
          <>
            {/* 1. UPLOAD & MEDIA LIBRARY */}
            {activeTab === 'upload' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <form
                  onSubmit={handleUploadSubmit}
                  className="lg:col-span-5 bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-5 sm:p-6 space-y-4"
                >
                  <div className="space-y-1">
                    <h2 className="font-display text-lg font-semibold">
                      Direct Backend File Upload
                    </h2>
                    <p className="text-xs text-[#686763] dark:text-[#A1A19B]">
                      Select an image (JPG, PNG, WEBP, GIF), video (MP4, WEBM), or document (PDF,
                      TXT) up to 30 MB. Stored on the backend and immediately usable across the
                      public site.
                    </p>
                  </div>

                  <label className="block text-xs font-medium">
                    Asset Title (optional)
                    <input
                      type="text"
                      maxLength={140}
                      value={uploadTitle}
                      onChange={(e) => setUploadTitle(e.target.value)}
                      placeholder="e.g., iPhone 16 Pro Unboxing Clip"
                      className="mt-1.5 w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                    />
                  </label>

                  <label className="block text-xs font-medium">
                    Choose File
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,application/pdf,.txt"
                      onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                      className="mt-1.5 w-full text-xs file:mr-3 file:px-3 file:py-2 file:rounded-lg file:border-0 file:bg-[#141413] file:text-white dark:file:bg-[#F4F4F0] dark:file:text-[#141413] file:text-xs file:font-medium cursor-pointer"
                    />
                  </label>

                  {selectedFile && (
                    <div className="p-3 rounded-lg bg-[#F7F7F5] dark:bg-[#232320] text-xs space-y-0.5">
                      <p className="font-semibold truncate">{selectedFile.name}</p>
                      <p className="text-[#686763] dark:text-[#A1A19B] font-mono">
                        {(selectedFile.size / 1024).toFixed(1)} KB · {selectedFile.type || 'file'}
                      </p>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={uploading || !selectedFile}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium bg-[#D94E28] text-white rounded-lg hover:bg-[#BF411F] disabled:opacity-50"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploading ? 'Uploading to Backend...' : 'Upload'}</span>
                  </button>
                </form>

                <div className="lg:col-span-7 bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-5 sm:p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-lg font-semibold">
                      Uploaded Media &amp; Documents ({media.length})
                    </h2>
                  </div>

                  {media.length === 0 ? (
                    <p className="text-xs text-[#686763] dark:text-[#A1A19B] py-6">
                      No uploaded files yet. Upload an image, reel video, or PDF spec sheet on the
                      left to store it on the backend.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {media.map((asset) => (
                        <div
                          key={asset.id}
                          className="border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl overflow-hidden bg-[#FAF9F6] dark:bg-[#141413] flex flex-col justify-between"
                        >
                          <div className="h-36 bg-[#EBEBE6] dark:bg-[#232320] flex items-center justify-center overflow-hidden">
                            {asset.kind === 'image' ? (
                              <SafeImage
                                src={asset.url}
                                alt={asset.title}
                                className="w-full h-full object-cover"
                              />
                            ) : asset.kind === 'video' ? (
                              <video
                                src={asset.url}
                                controls
                                muted
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="flex flex-col items-center gap-1.5 text-[#686763] dark:text-[#A1A19B]">
                                <FileText className="w-8 h-8 text-[#D94E28]" />
                                <span className="text-[11px] font-mono">{asset.mimeType}</span>
                              </div>
                            )}
                          </div>

                          <div className="p-3 space-y-2">
                            <div>
                              <p className="text-xs font-semibold truncate">{asset.title}</p>
                              <p className="text-[11px] font-mono text-[#686763] dark:text-[#A1A19B] truncate">
                                {asset.url} · {(asset.sizeBytes / 1024).toFixed(0)} KB
                              </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  void navigator.clipboard?.writeText(asset.url);
                                  flash(`Copied URL: ${asset.url}`);
                                }}
                                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-md"
                              >
                                <Copy className="w-3 h-3" />
                                <span>Copy</span>
                              </button>
                              {asset.kind === 'image' && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setProdImageUrl(asset.url);
                                    setActiveTab('products');
                                  }}
                                  className="px-2 py-1 text-[11px] bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-md"
                                >
                                  Use in Product
                                </button>
                              )}
                              {asset.kind === 'video' && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setReelVideoUrl(asset.url);
                                    setActiveTab('reels');
                                  }}
                                  className="px-2 py-1 text-[11px] bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-md"
                                >
                                  Use in Reel
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => void handleDeleteMedia(asset)}
                                aria-label={`Delete ${asset.title}`}
                                className="ml-auto p-1 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* 2. PRODUCTS CRUD */}
            {activeTab === 'products' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <form
                  onSubmit={handleSaveProduct}
                  className="lg:col-span-5 bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-5 sm:p-6 space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-lg font-semibold">
                      {editingProductId ? 'Edit Product' : 'Add Product to Storefront'}
                    </h2>
                    {editingProductId && (
                      <button
                        type="button"
                        onClick={resetProductForm}
                        className="text-xs text-[#D94E28] hover:underline"
                      >
                        Cancel Edit
                      </button>
                    )}
                  </div>

                  <label className="block text-xs font-medium">
                    Product Title
                    <input
                      type="text"
                      required
                      minLength={3}
                      maxLength={100}
                      value={prodTitle}
                      onChange={(e) => setProdTitle(e.target.value)}
                      placeholder="e.g., iPhone 16 Pro Max 512GB"
                      className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                    />
                  </label>

                  <div className="grid grid-cols-2 gap-3">
                    <label className="block text-xs font-medium">
                      Device Category
                      <select
                        value={prodSubcategory}
                        onChange={(e) => setProdSubcategory(e.target.value)}
                        className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                      >
                        {PRODUCT_SUBCATEGORIES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="block text-xs font-medium">
                      Condition
                      <select
                        value={prodCondition}
                        onChange={(e) => setProdCondition(e.target.value as GadgetCondition)}
                        className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                      >
                        {CONDITIONS.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <label className="block text-xs font-medium">
                      Price (USD)
                      <input
                        type="number"
                        required
                        min={1}
                        max={250000}
                        value={prodPrice}
                        onChange={(e) => setProdPrice(e.target.value)}
                        className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                      />
                    </label>

                    <label className="block text-xs font-medium">
                      Visibility
                      <select
                        value={prodVisibility}
                        onChange={(e) =>
                          setProdVisibility(e.target.value as 'public' | 'sold' | 'archived')
                        }
                        className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                      >
                        <option value="public">Public (In Stock)</option>
                        <option value="sold">Sold Out</option>
                        <option value="archived">Hidden / Archived</option>
                      </select>
                    </label>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium">
                      Product Image URL (or pick uploaded/preset)
                      <input
                        type="text"
                        required
                        value={prodImageUrl}
                        onChange={(e) => setProdImageUrl(e.target.value)}
                        className="mt-1 w-full px-3 py-2 text-xs font-mono bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                      />
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {uploadedImages.map((img) => (
                        <button
                          key={img.id}
                          type="button"
                          onClick={() => setProdImageUrl(img.url)}
                          className="px-2 py-1 text-[11px] bg-[#D94E28]/10 text-[#D94E28] rounded-md"
                        >
                          Uploaded: {img.title.slice(0, 18)}
                        </button>
                      ))}
                      {STUDIO_MEDIA_PRESETS.slice(0, 5).map((preset) => (
                        <button
                          key={preset.url}
                          type="button"
                          onClick={() => setProdImageUrl(preset.url)}
                          className="px-2 py-1 text-[11px] bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-md"
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <label className="block text-xs font-medium">
                    Key Specs (comma-separated)
                    <input
                      type="text"
                      value={prodSpecs}
                      onChange={(e) => setProdSpecs(e.target.value)}
                      placeholder="256GB, Unlocked, 99% Battery"
                      className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                    />
                  </label>

                  <label className="block text-xs font-medium">
                    Lab Notes &amp; Description
                    <textarea
                      required
                      rows={3}
                      minLength={5}
                      maxLength={600}
                      value={prodCaption}
                      onChange={(e) => setProdCaption(e.target.value)}
                      placeholder="Calibration results, included accessories, battery cycles..."
                      className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                    />
                  </label>

                  <button
                    type="submit"
                    className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-medium bg-[#D94E28] text-white rounded-lg hover:bg-[#BF411F]"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{editingProductId ? 'Save Product Changes' : 'Publish Product'}</span>
                  </button>
                </form>

                <div className="lg:col-span-7 bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl divide-y divide-[#F0F0EC] dark:divide-[#262623]">
                  <div className="px-5 py-4 flex items-center justify-between">
                    <h2 className="font-display text-lg font-semibold">
                      CMS-Managed Products ({products.length})
                    </h2>
                  </div>

                  {products.length === 0 ? (
                    <p className="p-6 text-xs text-[#686763] dark:text-[#A1A19B]">
                      No custom CMS products added yet. Built-in Shapes seed products remain live on
                      the storefront; add any new iPhone, Laptop, Camera, or Solar Inverter here.
                    </p>
                  ) : (
                    products.map((p) => (
                      <div
                        key={p.id}
                        className="p-4 flex flex-wrap items-center justify-between gap-4"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-14 h-12 rounded-lg overflow-hidden bg-[#EBEBE6] dark:bg-[#232320] shrink-0">
                            <SafeImage
                              src={p.imageUrl}
                              alt={p.title}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold truncate">{p.title}</p>
                            <p className="text-xs text-[#686763] dark:text-[#A1A19B]">
                              {p.subcategory || p.category} · ${p.price.toLocaleString()} ·{' '}
                              <span className="font-mono text-[#D94E28]">{p.visibility}</span>
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingProductId(p.id);
                              setProdTitle(p.title);
                              setProdSubcategory(p.subcategory || p.category);
                              setProdCondition(p.condition);
                              setProdPrice(String(p.price));
                              setProdImageUrl(p.imageUrl);
                              setProdSpecs(p.specs.join(', '));
                              setProdCaption(p.caption);
                              setProdVisibility(p.visibility);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                          >
                            <Edit3 className="w-3 h-3" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteProduct(p.id)}
                            aria-label={`Delete ${p.title}`}
                            className="p-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* 3. PRODUCT REELS CRUD */}
            {activeTab === 'reels' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <form
                  onSubmit={handleSaveReel}
                  className="lg:col-span-5 bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-5 sm:p-6 space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-lg font-semibold">
                      {editingReelId ? 'Edit Product Reel' : 'Publish Product Reel'}
                    </h2>
                    {editingReelId && (
                      <button
                        type="button"
                        onClick={resetReelForm}
                        className="text-xs text-[#D94E28] hover:underline"
                      >
                        Cancel Edit
                      </button>
                    )}
                  </div>

                  <label className="block text-xs font-medium">
                    Reel Title
                    <input
                      type="text"
                      required
                      minLength={3}
                      maxLength={90}
                      value={reelTitle}
                      onChange={(e) => setReelTitle(e.target.value)}
                      placeholder="e.g., MacBook M4 Pro Bench Check"
                      className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                    />
                  </label>

                  <div className="grid grid-cols-3 gap-2.5">
                    <label className="block text-xs font-medium">
                      Subcategory
                      <select
                        value={reelSubcategory}
                        onChange={(e) => setReelSubcategory(e.target.value)}
                        className="mt-1 w-full px-2.5 py-2 text-xs bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                      >
                        {PRODUCT_SUBCATEGORIES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block text-xs font-medium">
                      Price ($)
                      <input
                        type="number"
                        required
                        min={1}
                        value={reelPrice}
                        onChange={(e) => setReelPrice(e.target.value)}
                        className="mt-1 w-full px-2.5 py-2 text-xs bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                      />
                    </label>
                    <label className="block text-xs font-medium">
                      Duration (s)
                      <input
                        type="number"
                        min={5}
                        max={120}
                        value={reelDuration}
                        onChange={(e) => setReelDuration(e.target.value)}
                        className="mt-1 w-full px-2.5 py-2 text-xs bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                      />
                    </label>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium">
                      Uploaded Video URL (.mp4 / .webm — optional for motion poster)
                      <input
                        type="text"
                        value={reelVideoUrl}
                        onChange={(e) => setReelVideoUrl(e.target.value)}
                        placeholder="/media/media_...mp4"
                        className="mt-1 w-full px-3 py-2 text-xs font-mono bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                      />
                    </label>
                    {uploadedVideos.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {uploadedVideos.map((vid) => (
                          <button
                            key={vid.id}
                            type="button"
                            onClick={() => setReelVideoUrl(vid.url)}
                            className="px-2 py-1 text-[11px] bg-[#D94E28]/10 text-[#D94E28] rounded-md"
                          >
                            Video: {vid.title.slice(0, 20)}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium">
                      Cover / Poster Image URL
                      <input
                        type="text"
                        required
                        value={reelPosterUrl}
                        onChange={(e) => setReelPosterUrl(e.target.value)}
                        className="mt-1 w-full px-3 py-2 text-xs font-mono bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                      />
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {uploadedImages.map((img) => (
                        <button
                          key={img.id}
                          type="button"
                          onClick={() => setReelPosterUrl(img.url)}
                          className="px-2 py-1 text-[11px] bg-[#D94E28]/10 text-[#D94E28] rounded-md"
                        >
                          Uploaded: {img.title.slice(0, 18)}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <label className="block text-xs font-medium">
                      Audio Track Label
                      <input
                        type="text"
                        value={reelAudio}
                        onChange={(e) => setReelAudio(e.target.value)}
                        className="mt-1 w-full px-3 py-2 text-xs bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                      />
                    </label>

                    <label className="block text-xs font-medium">
                      Link to Product (optional)
                      <select
                        value={reelLinkedPostId}
                        onChange={(e) => setReelLinkedPostId(e.target.value)}
                        className="mt-1 w-full px-2.5 py-2 text-xs bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                      >
                        <option value="">None</option>
                        {products.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.title}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <label className="block text-xs font-medium">
                    Reel Caption
                    <textarea
                      required
                      rows={3}
                      minLength={5}
                      maxLength={400}
                      value={reelCaption}
                      onChange={(e) => setReelCaption(e.target.value)}
                      className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                    />
                  </label>

                  <button
                    type="submit"
                    className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-medium bg-[#D94E28] text-white rounded-lg hover:bg-[#BF411F]"
                  >
                    <Film className="w-3.5 h-3.5" />
                    <span>{editingReelId ? 'Save Reel Changes' : 'Publish Product Reel'}</span>
                  </button>
                </form>

                <div className="lg:col-span-7 bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl divide-y divide-[#F0F0EC] dark:divide-[#262623]">
                  <div className="px-5 py-4">
                    <h2 className="font-display text-lg font-semibold">
                      CMS Product Reels ({reels.length})
                    </h2>
                  </div>

                  {reels.length === 0 ? (
                    <p className="p-6 text-xs text-[#686763] dark:text-[#A1A19B]">
                      No custom CMS reels uploaded yet. Upload a video on the Upload &amp; Media tab
                      and publish a product reel here.
                    </p>
                  ) : (
                    reels.map((r) => (
                      <div
                        key={r.id}
                        className="p-4 flex flex-wrap items-center justify-between gap-4"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-14 h-16 rounded-lg overflow-hidden bg-[#141413] shrink-0">
                            {r.videoUrl && r.mediaType === 'video' ? (
                              <video src={r.videoUrl} muted className="w-full h-full object-cover" />
                            ) : (
                              <SafeImage
                                src={r.posterUrl}
                                alt={r.title}
                                className="w-full h-full object-cover"
                              />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold truncate">{r.title}</p>
                            <p className="text-xs text-[#686763] dark:text-[#A1A19B]">
                              {r.subcategory || r.category} · ${r.price.toLocaleString()} ·{' '}
                              {r.mediaType === 'video' ? 'MP4/WEBM Video' : 'Motion Poster'}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingReelId(r.id);
                              setReelTitle(r.title);
                              setReelSubcategory(r.subcategory || r.category);
                              setReelPrice(String(r.price));
                              setReelDuration(String(r.durationSec));
                              setReelPosterUrl(r.posterUrl);
                              setReelVideoUrl(r.videoUrl || '');
                              setReelAudio(r.audioTrack);
                              setReelLinkedPostId(r.linkedPostId || '');
                              setReelCaption(r.caption);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                          >
                            <Edit3 className="w-3 h-3" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteReel(r.id)}
                            aria-label={`Delete ${r.title}`}
                            className="p-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* 4. ARTICLES & ANNOUNCEMENTS CRUD */}
            {activeTab === 'articles' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <form
                  onSubmit={handleSaveArticle}
                  className="lg:col-span-5 bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-5 sm:p-6 space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-lg font-semibold">
                      {editingArticleId ? 'Edit Article' : 'Publish Article or Announcement'}
                    </h2>
                    {editingArticleId && (
                      <button
                        type="button"
                        onClick={resetArticleForm}
                        className="text-xs text-[#D94E28] hover:underline"
                      >
                        Cancel Edit
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <label className="block text-xs font-medium">
                      Tag
                      <select
                        value={artTag}
                        onChange={(e) => setArtTag(e.target.value as CmsArticleTag)}
                        className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                      >
                        <option value="Announcement">Announcement</option>
                        <option value="Logistics">Logistics</option>
                        <option value="Lab Note">Lab Note</option>
                        <option value="Market Index">Market Index</option>
                        <option value="Firmware">Firmware</option>
                      </select>
                    </label>
                    <label className="block text-xs font-medium">
                      Visibility
                      <select
                        value={artVisibility}
                        onChange={(e) => setArtVisibility(e.target.value as 'public' | 'draft')}
                        className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                      >
                        <option value="public">Published (Public)</option>
                        <option value="draft">Draft (Hidden)</option>
                      </select>
                    </label>
                  </div>

                  <label className="block text-xs font-medium">
                    Headline
                    <input
                      type="text"
                      required
                      minLength={3}
                      maxLength={140}
                      value={artTitle}
                      onChange={(e) => setArtTitle(e.target.value)}
                      placeholder="e.g., Shapes Electronics Division Opens Solar & Inverter Bench"
                      className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                    />
                  </label>

                  <label className="block text-xs font-medium">
                    Cover Image URL
                    <input
                      type="text"
                      required
                      value={artImageUrl}
                      onChange={(e) => setArtImageUrl(e.target.value)}
                      className="mt-1 w-full px-3 py-2 text-xs font-mono bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                    />
                  </label>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium">
                      Widescreen Video URL (16:9 .mp4 / .webm — optional)
                      <input
                        type="text"
                        value={artVideoUrl}
                        onChange={(e) => setArtVideoUrl(e.target.value)}
                        placeholder="/media/media_...mp4"
                        className="mt-1 w-full px-3 py-2 text-xs font-mono bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                      />
                    </label>
                    {uploadedVideos.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {uploadedVideos.map((vid) => (
                          <button
                            key={vid.id}
                            type="button"
                            onClick={() => setArtVideoUrl(vid.url)}
                            className="px-2 py-1 text-[11px] bg-[#D94E28]/10 text-[#D94E28] rounded-md"
                          >
                            Video: {vid.title.slice(0, 18)}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <label className="block text-xs font-medium">
                    Summary
                    <textarea
                      required
                      rows={2}
                      minLength={5}
                      maxLength={400}
                      value={artSummary}
                      onChange={(e) => setArtSummary(e.target.value)}
                      className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                    />
                  </label>

                  <label className="block text-xs font-medium">
                    Full Dispatch Body
                    <textarea
                      required
                      rows={4}
                      minLength={10}
                      maxLength={4000}
                      value={artBody}
                      onChange={(e) => setArtBody(e.target.value)}
                      className="mt-1 w-full px-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                    />
                  </label>

                  <button
                    type="submit"
                    className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-medium bg-[#D94E28] text-white rounded-lg hover:bg-[#BF411F]"
                  >
                    <Newspaper className="w-3.5 h-3.5" />
                    <span>{editingArticleId ? 'Save Article Changes' : 'Publish Dispatch'}</span>
                  </button>
                </form>

                <div className="lg:col-span-7 bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl divide-y divide-[#F0F0EC] dark:divide-[#262623]">
                  <div className="px-5 py-4">
                    <h2 className="font-display text-lg font-semibold">
                      CMS Articles &amp; Announcements ({articles.length})
                    </h2>
                  </div>

                  {articles.length === 0 ? (
                    <p className="p-6 text-xs text-[#686763] dark:text-[#A1A19B]">
                      No custom articles or announcements published yet.
                    </p>
                  ) : (
                    articles.map((a) => (
                      <div
                        key={a.id}
                        className="p-4 flex flex-wrap items-center justify-between gap-4"
                      >
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <p className="text-xs text-[#D94E28] font-medium">
                            {a.tag} · {a.visibility} · {a.date}
                          </p>
                          <p className="text-sm font-semibold truncate">{a.title}</p>
                          <p className="text-xs text-[#686763] dark:text-[#A1A19B] line-clamp-1">
                            {a.summary}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingArticleId(a.id);
                              setArtTag(a.tag);
                              setArtTitle(a.title);
                              setArtImageUrl(a.imageUrl);
                              setArtVideoUrl(a.videoUrl || '');
                              setArtSummary(a.summary);
                              setArtBody(a.body);
                              setArtVisibility(a.visibility);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                          >
                            <Edit3 className="w-3 h-3" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteArticle(a.id)}
                            aria-label={`Delete ${a.title}`}
                            className="p-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* 5. WEBSITE PAGES MANAGEMENT */}
            {activeTab === 'pages' && pages && (
              <form
                onSubmit={handleSavePages}
                className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-5 sm:p-6 space-y-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#F0F0EC] dark:border-[#262623] pb-4">
                  <div>
                    <h2 className="font-display text-lg font-semibold">
                      Manage Public Website Pages
                    </h2>
                    <p className="text-xs text-[#686763] dark:text-[#A1A19B]">
                      Updates reflect immediately on the public Home Feed hero, Stores About page,
                      and Delivery header.
                    </p>
                  </div>
                  <button
                    type="submit"
                    className="px-4 py-2 text-xs font-medium bg-[#D94E28] text-white rounded-lg hover:bg-[#BF411F]"
                  >
                    Save All Page Changes
                  </button>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  {/* Hero Section */}
                  <div className="space-y-3 p-4 rounded-xl bg-[#FAF9F6] dark:bg-[#141413] border border-[#E4E4E0] dark:border-[#2A2A27]">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-[#D94E28]">
                      Home Feed Hero Banner
                    </h3>
                    <label className="block text-xs font-medium">
                      Badge Line
                      <input
                        type="text"
                        value={pages.hero.badge}
                        onChange={(e) =>
                          setPages({ ...pages, hero: { ...pages.hero, badge: e.target.value } })
                        }
                        className="mt-1 w-full px-3 py-2 text-xs bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                      />
                    </label>
                    <label className="block text-xs font-medium">
                      Hero Headline
                      <input
                        type="text"
                        value={pages.hero.title}
                        onChange={(e) =>
                          setPages({ ...pages, hero: { ...pages.hero, title: e.target.value } })
                        }
                        className="mt-1 w-full px-3 py-2 text-xs bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                      />
                    </label>
                    <label className="block text-xs font-medium">
                      Hero Subtitle
                      <textarea
                        rows={3}
                        value={pages.hero.subtitle}
                        onChange={(e) =>
                          setPages({
                            ...pages,
                            hero: { ...pages.hero, subtitle: e.target.value },
                          })
                        }
                        className="mt-1 w-full px-3 py-2 text-xs bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                      />
                    </label>
                    <label className="block text-xs font-medium">
                      Hero Image URL
                      <input
                        type="text"
                        value={pages.hero.imageUrl}
                        onChange={(e) =>
                          setPages({
                            ...pages,
                            hero: { ...pages.hero, imageUrl: e.target.value },
                          })
                        }
                        className="mt-1 w-full px-3 py-2 text-xs font-mono bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                      />
                    </label>
                  </div>

                  {/* About Shapes Devices & Policies */}
                  <div className="space-y-3 p-4 rounded-xl bg-[#FAF9F6] dark:bg-[#141413] border border-[#E4E4E0] dark:border-[#2A2A27]">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-[#D94E28]">
                      About Shapes Devices &amp; Policies
                    </h3>
                    <label className="block text-xs font-medium">
                      Company Bio
                      <textarea
                        rows={2}
                        value={pages.about.bio}
                        onChange={(e) =>
                          setPages({ ...pages, about: { ...pages.about, bio: e.target.value } })
                        }
                        className="mt-1 w-full px-3 py-2 text-xs bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                      />
                    </label>
                    <label className="block text-xs font-medium">
                      Support Email
                      <input
                        type="email"
                        value={pages.about.supportEmail}
                        onChange={(e) =>
                          setPages({
                            ...pages,
                            about: { ...pages.about, supportEmail: e.target.value },
                          })
                        }
                        className="mt-1 w-full px-3 py-2 text-xs bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                      />
                    </label>
                    <label className="block text-xs font-medium">
                      Warranty Summary
                      <input
                        type="text"
                        value={pages.about.warranty}
                        onChange={(e) =>
                          setPages({
                            ...pages,
                            about: { ...pages.about, warranty: e.target.value },
                          })
                        }
                        className="mt-1 w-full px-3 py-2 text-xs bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                      />
                    </label>
                    <label className="block text-xs font-medium">
                      Return Policy
                      <textarea
                        rows={2}
                        value={pages.about.returnPolicy}
                        onChange={(e) =>
                          setPages({
                            ...pages,
                            about: { ...pages.about, returnPolicy: e.target.value },
                          })
                        }
                        className="mt-1 w-full px-3 py-2 text-xs bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                      />
                    </label>
                  </div>

                  {/* Delivery Page Copy */}
                  <div className="space-y-3 p-4 rounded-xl bg-[#FAF9F6] dark:bg-[#141413] border border-[#E4E4E0] dark:border-[#2A2A27]">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-[#D94E28]">
                      Delivery Page Header
                    </h3>
                    <label className="block text-xs font-medium">
                      Headline
                      <input
                        type="text"
                        value={pages.delivery.headline}
                        onChange={(e) =>
                          setPages({
                            ...pages,
                            delivery: { ...pages.delivery, headline: e.target.value },
                          })
                        }
                        className="mt-1 w-full px-3 py-2 text-xs bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                      />
                    </label>
                    <label className="block text-xs font-medium">
                      Subtitle
                      <textarea
                        rows={4}
                        value={pages.delivery.subtitle}
                        onChange={(e) =>
                          setPages({
                            ...pages,
                            delivery: { ...pages.delivery, subtitle: e.target.value },
                          })
                        }
                        className="mt-1 w-full px-3 py-2 text-xs bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                      />
                    </label>
                  </div>
                </div>
              </form>
            )}

            {/* 6. CUSTOMER SUBMISSIONS & REQUESTS */}
            {activeTab === 'submissions' && (
              <div className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl divide-y divide-[#F0F0EC] dark:divide-[#262623]">
                <div className="px-5 py-4 flex items-center justify-between">
                  <div>
                    <h2 className="font-display text-lg font-semibold">
                      Customer Submissions &amp; Requests ({submissions.length})
                    </h2>
                    <p className="text-xs text-[#686763] dark:text-[#A1A19B]">
                      Sell-to-Shapes inquiries and product reservation orders submitted by
                      customers.
                    </p>
                  </div>
                </div>

                {submissions.length === 0 ? (
                  <p className="p-6 text-xs text-[#686763] dark:text-[#A1A19B]">
                    No customer submissions logged yet. When a customer reserves an item or sends a
                    sell inquiry on the public website, it appears here for review.
                  </p>
                ) : (
                  submissions.map((sub) => (
                    <div key={sub.id} className="p-5 space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-[11px] font-mono uppercase px-2 py-0.5 rounded bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27]">
                              {sub.type === 'order'
                                ? 'Order Reservation'
                                : sub.type === 'lost_device'
                                  ? 'Lost Device Watch'
                                  : 'Sell Inquiry'}
                            </span>
                            <span className="text-xs font-medium text-[#D94E28]">
                              {sub.status}
                            </span>
                            <span className="text-[11px] text-[#686763] dark:text-[#A1A19B]">
                              {new Date(sub.createdAt).toLocaleString()}
                            </span>
                          </div>
                          <h3 className="font-display text-base font-semibold">
                            {sub.type === 'lost_device'
                              ? sub.title
                              : `${sub.title} — $${sub.price.toLocaleString()}`}
                          </h3>
                          <p className="text-xs text-[#686763] dark:text-[#A1A19B]">
                            Customer: <strong className="text-[#141413] dark:text-[#F4F4F0]">{sub.customerName}</strong>
                            {sub.customerEmail ? ` (${sub.customerEmail})` : ''}
                            {sub.city ? ` · City: ${sub.city}` : ''}
                            {sub.category ? ` · ${sub.category}` : ''}
                          </p>
                          <p className="text-xs text-[#141413] dark:text-[#F4F4F0] leading-relaxed">
                            {sub.details}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => void handleDeleteSubmission(sub.id)}
                          aria-label={`Delete submission ${sub.title}`}
                          className="p-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <input
                          type="text"
                          value={noteDrafts[sub.id] ?? sub.adminNote ?? ''}
                          onChange={(e) =>
                            setNoteDrafts((prev) => ({ ...prev, [sub.id]: e.target.value }))
                          }
                          placeholder="Internal admin note or quote response..."
                          className="flex-1 min-w-[200px] px-3 py-1.5 text-xs bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg"
                        />
                        {(sub.type === 'order'
                          ? ['reserved', 'confirmed', 'shipped', 'completed', 'cancelled']
                          : sub.type === 'lost_device'
                            ? ['Active Flag & Watch', 'Carrier Alerted', 'Trade-In Blocked', 'Recovered']
                            : ['submitted', 'reviewing', 'offer_sent', 'accepted', 'relisted', 'declined']
                        ).map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => void handleUpdateSubmission(sub.id, st)}
                            className={`px-2.5 py-1.5 text-[11px] font-medium rounded-lg border transition-colors ${
                              sub.status === st
                                ? 'bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413] border-[#141413]'
                                : 'bg-white dark:bg-[#191918] border-[#E4E4E0] dark:border-[#2A2A27] hover:border-[#D94E28]'
                            }`}
                          >
                            {st}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
