import type { Locale } from '../engine/types';

/**
 * Isolates Latin numerals and units inside Arabic RTL prose using Unicode LRI/PDI
 * so strings like "1.4 MB" or "−74%" never invert to "MB 1.4".
 */
export function ltr(value: string | number): string {
  return `\u2066${String(value)}\u2069`;
}

export function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(units.length - 1, Math.floor(Math.log(Math.abs(bytes)) / Math.log(1024)));
  const val = bytes / Math.pow(1024, i);
  return `${val >= 100 || i === 0 ? Math.round(val) : val.toFixed(1)} ${units[i]}`;
}

export function formatDeltaPercent(before: number, after: number): string {
  if (before <= 0) return '0%';
  const pct = Math.round(((after - before) / before) * 100);
  if (pct === 0) return '0%';
  return pct < 0 ? `−${Math.abs(pct)}%` : `+${pct}%`;
}

export const UI_COPY: Record<
  Locale,
  {
    brandTagline: string;
    runPipeline: string;
    running: string;
    recipes: string;
    shareRecipe: string;
    copiedLink: string;
    exportJson: string;
    importJson: string;
    privacyBadge: string;
    paletteTitle: string;
    searchNodes: string;
    inspectorTitle: string;
    nodeConfigTab: string;
    nodeOutputTab: string;
    batchInputTitle: string;
    dropFilesPrompt: string;
    dropFilesSub: string;
    addFiles: string;
    loadSample: string;
    clearFiles: string;
    bypassNode: string;
    enableNode: string;
    deleteNode: string;
    addNodeHint: string;
    noNodeSelected: string;
    noNodeSelectedDesc: string;
    runToSeeOutput: string;
    downloadFile: string;
    downloadZip: string;
    beforeLabel: string;
    afterLabel: string;
    filesLabel: string;
    savedLabel: string;
    timeLabel: string;
    statusIdle: string;
    statusRunning: string;
    statusDone: string;
    statusSkipped: string;
    statusError: string;
    sampleLoadedToast: string;
    recipeImportedToast: string;
    shareNoteNoPassphrase: string;
    switchThemeLight: string;
    switchThemeDark: string;
    switchLang: string;
    mobileNodesBtn: string;
    mobileInspectorBtn: string;
    warningsLabel: string;
    syntheticTag: string;
    openGitHub: string;
    addToCanvas: string;
    undo: string;
    redo: string;
    autoLayout: string;
    commandPalette: string;
    cmdPlaceholder: string;
    saveRecipe: string;
    savedRecipesGroup: string;
    savedToast: string;
    openHtmlTab: string;
    audioPreviewLabel: string;
    noCmdResults: string;
    galleryBtn: string;
    galleryTitle: string;
    gallerySub: string;
    gallerySearchPlaceholder: string;
    galleryAll: string;
    submitRecipe: string;
    loadAndRun: string;
    waterfallTab: string;
    liveMode: string;
    cancelRun: string;
    cachedTag: string;
    duplicateNode: string;
    installApp: string;
    openFullStudio: string;
  }
> = {
  en: {
    brandTagline: 'Local Visual File Pipelines',
    runPipeline: 'Run Pipeline',
    running: 'Running…',
    recipes: 'Recipes',
    shareRecipe: 'Share Link',
    copiedLink: 'Link Copied',
    exportJson: 'Export JSON',
    importJson: 'Import JSON',
    privacyBadge: '100% Local · 0 B Uploaded',
    paletteTitle: 'Node Library',
    searchNodes: 'Filter nodes…',
    inspectorTitle: 'Inspector',
    nodeConfigTab: 'Settings',
    nodeOutputTab: 'Output',
    batchInputTitle: 'Input Batch',
    dropFilesPrompt: 'Drop files here or click to browse',
    dropFilesSub: 'Images, PDFs, CSV, JSON, Text — processed strictly on your device',
    addFiles: 'Add Files',
    loadSample: 'Load Demo Pack',
    clearFiles: 'Clear',
    bypassNode: 'Bypass',
    enableNode: 'Active',
    deleteNode: 'Remove Node',
    addNodeHint: 'Click any node to append to canvas',
    noNodeSelected: 'Select any node on the canvas',
    noNodeSelectedDesc:
      'Adjust parameters, toggle bypass, or inspect exact intermediate files and byte savings per step.',
    runToSeeOutput: 'Run the pipeline to inspect live output files and before/after diffs.',
    downloadFile: 'Download',
    downloadZip: 'Download ZIP',
    beforeLabel: 'Before',
    afterLabel: 'After',
    filesLabel: 'Files',
    savedLabel: 'Delta',
    timeLabel: 'Time',
    statusIdle: 'Ready',
    statusRunning: 'Processing',
    statusDone: 'Done',
    statusSkipped: 'Bypassed',
    statusError: 'Error',
    sampleLoadedToast: 'Synthetic demo files loaded locally.',
    recipeImportedToast: 'Recipe imported successfully.',
    shareNoteNoPassphrase: 'Recipe link copied (passphrases & user files excluded).',
    switchThemeLight: 'Light Workbench',
    switchThemeDark: 'Graphite Dark',
    switchLang: 'العربية',
    mobileNodesBtn: 'Nodes',
    mobileInspectorBtn: 'Inspector',
    warningsLabel: 'Notes',
    syntheticTag: 'Synthetic demo',
    openGitHub: 'GitHub',
    addToCanvas: 'Add node',
    undo: 'Undo',
    redo: 'Redo',
    autoLayout: 'Tidy Layout',
    commandPalette: 'Quick Command',
    cmdPlaceholder: 'Search 40 nodes, 12 recipes, or actions…',
    saveRecipe: 'Save Locally',
    savedRecipesGroup: 'Saved Locally',
    savedToast: 'Pipeline saved locally in your browser.',
    openHtmlTab: 'Open Live in New Tab',
    audioPreviewLabel: 'Local WAV Audio Preview',
    noCmdResults: 'No matching nodes or commands.',
    galleryBtn: 'Gallery',
    galleryTitle: 'Recipe Gallery',
    gallerySub: '12 curated zero-upload pipelines — click any card to load with real synthetic demo files.',
    gallerySearchPlaceholder: 'Filter 12 recipes…',
    galleryAll: 'All',
    submitRecipe: 'Submit Recipe PR',
    loadAndRun: 'Load & Run',
    waterfallTab: 'Profile',
    liveMode: 'Live',
    cancelRun: 'Stop',
    cachedTag: 'Cached',
    duplicateNode: 'Duplicate Node',
    installApp: 'Install App',
    openFullStudio: 'Open Full Studio',
  },
  ar: {
    brandTagline: 'معالجة الملفات البصرية محلياً',
    runPipeline: 'تشغيل المسار',
    running: 'جارٍ المعالجة…',
    recipes: 'الوصفات الجاهزة',
    shareRecipe: 'مشاركة الرابط',
    copiedLink: 'تم النسخ',
    exportJson: 'تصدير JSON',
    importJson: 'استيراد JSON',
    privacyBadge: `محلي ${ltr('100%')} · رفع ${ltr('0 B')}`,
    paletteTitle: 'مكتبة العُقد',
    searchNodes: 'ابحث في العُقد…',
    inspectorTitle: 'الفاحص',
    nodeConfigTab: 'الإعدادات',
    nodeOutputTab: 'المخرجات',
    batchInputTitle: 'ملفات الإدخال',
    dropFilesPrompt: 'اسحب الملفات هنا أو اضغط للاختيار',
    dropFilesSub: 'صور، PDF، CSV، JSON، نصوص — تُعالج بالكامل على جهازك',
    addFiles: 'إضافة ملفات',
    loadSample: 'تحميل عينات',
    clearFiles: 'مسح',
    bypassNode: 'تجاوز',
    enableNode: 'مفعّل',
    deleteNode: 'حذف العقدة',
    addNodeHint: 'اضغط على أي عقدة لإضافتها إلى لوحة العمل',
    noNodeSelected: 'اختر أي عقدة من اللوحة',
    noNodeSelectedDesc:
      'عدّل الإعدادات أو تجاوز الخطوة أو افحص الملفات الناتجة وفارق الحجم لكل مرحلة بدقة.',
    runToSeeOutput: 'شغّل المسار لمعاينة المخرجات الحية ومقارنة قبل وبعد.',
    downloadFile: 'تحميل',
    downloadZip: 'تحميل ZIP',
    beforeLabel: 'قبل',
    afterLabel: 'بعد',
    filesLabel: 'الملفات',
    savedLabel: 'الفرق',
    timeLabel: 'الزمن',
    statusIdle: 'جاهز',
    statusRunning: 'يعالج',
    statusDone: 'مكتمل',
    statusSkipped: 'متجاوز',
    statusError: 'خطأ',
    sampleLoadedToast: 'تم توليد ملفات العينة محلياً بنجاح.',
    recipeImportedToast: 'تم استيراد الوصفة بنجاح.',
    shareNoteNoPassphrase: 'تم نسخ رابط الوصفة (بدون كلمات المرور أو ملفاتك).',
    switchThemeLight: 'الوضع النهاري',
    switchThemeDark: 'الوضع الجرافيتي',
    switchLang: 'English',
    mobileNodesBtn: 'العُقد',
    mobileInspectorBtn: 'الفاحص',
    warningsLabel: 'ملاحظات',
    syntheticTag: 'عينة تجريبية',
    openGitHub: 'GitHub',
    addToCanvas: 'إضافة عقدة',
    undo: 'تراجع',
    redo: 'إعادة',
    autoLayout: 'ترتيب تلقائي',
    commandPalette: 'أوامر سريعة',
    cmdPlaceholder: 'ابحث في 40 عقدة و12 وصفة أو أوامر…',
    saveRecipe: 'حفظ محلياً',
    savedRecipesGroup: 'الوصفات المحفوظة محلياً',
    savedToast: 'تم حفظ المسار محلياً داخل متصفحك.',
    openHtmlTab: 'فتح حي في تبويب جديد',
    audioPreviewLabel: 'معاينة الصوت المحلي WAV',
    noCmdResults: 'لا توجد نتائج مطابقة.',
    galleryBtn: 'المعرض',
    galleryTitle: 'معرض الوصفات الجاهزة',
    gallerySub: '12 مساراً جاهزاً يعمل محلياً 100% — اضغط على أي وصفة لتحميلها وتشغيلها فوراً.',
    gallerySearchPlaceholder: 'ابحث في 12 وصفة…',
    galleryAll: 'الكل',
    submitRecipe: 'اقترح وصفة على GitHub',
    loadAndRun: 'تحميل وتشغيل',
    waterfallTab: 'الأداء',
    liveMode: 'تلقائي',
    cancelRun: 'إيقاف',
    cachedTag: 'مخزّن مؤقتاً',
    duplicateNode: 'نسخ العقدة',
    installApp: 'تثبيت التطبيق',
    openFullStudio: 'فتح الاستوديو الكامل',
  },
};
