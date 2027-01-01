import { useState } from 'react';
import { Eye, EyeOff, KeyRound, Sparkles, Check } from 'lucide-react';
import { toast } from 'sonner';
import { useSettingsStore } from '@/lib/settings-store';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

export function AiSettingsPanel() {
  const geminiApiKey = useSettingsStore((s) => s.geminiApiKey);
  const updateSettings = useSettingsStore((s) => s.updateSettings);

  const [keyInput, setKeyInput] = useState(geminiApiKey);
  const [showKey, setShowKey] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings({ geminiApiKey: keyInput.trim() });
    toast.success('تم حفظ مفتاح Gemini API بنجاح.');
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
          إعدادات الذكاء الاصطناعي (Gemini API)
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          قم بربط مفتاح Gemini API الخاص بك لتشغيل ميزة تحليل الصور وتوليد أوصاف المنتجات تلقائياً.
        </p>
      </div>

      <Card className="border bg-card">
        <CardHeader>
          <CardTitle className="text-base font-bold flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" />
            مفتاح Google Gemini API
          </CardTitle>
          <CardDescription>
            يُستخدم هذا المفتاح حصرياً من متصفحك أو خادمك لتحليل صور المنتجات وتوليد النصوص الإبداعية.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="gemini-api-key" className="text-xs font-medium text-foreground">
                مفتاح API Key
              </label>
              <div className="relative">
                <Input
                  id="gemini-api-key"
                  type={showKey ? 'text' : 'password'}
                  dir="ltr"
                  value={keyInput}
                  onChange={(e) => setKeyInput(e.target.value)}
                  placeholder="AIzaSy..."
                  className="pl-10 text-left font-mono text-xs"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((prev) => !prev)}
                  aria-label={showKey ? 'إخفاء مفتاح API' : 'إظهار مفتاح API'}
                  className="absolute inset-y-0 left-0 flex items-center px-3 text-muted-foreground hover:text-foreground"
                >
                  {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <p className="text-xs text-muted-foreground pt-1">
                يمكنك الحصول على مفتاح المجاني من Google AI Studio.
              </p>
            </div>

            <Button type="submit" className="gap-1.5">
              <Check className="h-4 w-4" />
              حفظ المفتاح
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
