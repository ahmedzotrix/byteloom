import type { NodeCategory, NodeDefinition, NodeTypeId } from './types';

export const CATEGORY_ORDER: NodeCategory[] = [
  'input',
  'image',
  'pdf',
  'data',
  'privacy',
  'crypto',
  'output',
];

export const CATEGORY_META: Record<
  NodeCategory,
  { label: { en: string; ar: string }; colorVar: string; badgeClass: string }
> = {
  input: {
    label: { en: 'Input', ar: 'المدخلات' },
    colorVar: 'var(--cat-input)',
    badgeClass: 'cat-input',
  },
  image: {
    label: { en: 'Images', ar: 'الصور' },
    colorVar: 'var(--cat-image)',
    badgeClass: 'cat-image',
  },
  pdf: {
    label: { en: 'PDF', ar: 'ملفات PDF' },
    colorVar: 'var(--cat-pdf)',
    badgeClass: 'cat-pdf',
  },
  data: {
    label: { en: 'CSV & JSON', ar: 'البيانات' },
    colorVar: 'var(--cat-data)',
    badgeClass: 'cat-data',
  },
  privacy: {
    label: { en: 'Privacy', ar: 'الخصوصية' },
    colorVar: 'var(--cat-privacy)',
    badgeClass: 'cat-privacy',
  },
  crypto: {
    label: { en: 'Text & Crypto', ar: 'النصوص والتشفير' },
    colorVar: 'var(--cat-crypto)',
    badgeClass: 'cat-crypto',
  },
  output: {
    label: { en: 'Output', ar: 'التصدير' },
    colorVar: 'var(--cat-output)',
    badgeClass: 'cat-output',
  },
};

export const NODE_DEFINITIONS: NodeDefinition[] = [
  {
    typeId: 'input-files',
    category: 'input',
    icon: 'FolderInput',
    label: { en: 'Batch File Input', ar: 'مصدر الملفات' },
    shortDesc: {
      en: 'Feeds dropped local files or built-in sample packs into the graph.',
      ar: 'يغذي المسار بالملفات المحلية المسحوبة أو عينات التجربة الجاهزة.',
    },
    accepts: 'none',
    hasInput: false,
    hasOutput: true,
    defaultConfig: {
      filterExt: '',
    },
    params: [
      {
        key: 'filterExt',
        type: 'text',
        label: { en: 'Extension Filter (optional)', ar: 'تصفية الامتدادات (اختياري)' },
        helper: {
          en: 'Comma-separated list, e.g. png,jpg,pdf. Leave blank for all files.',
          ar: 'امتدادات مفصولة بفاصلة مثل png,jpg,pdf أو اتركها فارغة للكل.',
        },
        placeholder: 'png, jpg, pdf',
      },
    ],
  },
  {
    typeId: 'image-resize',
    category: 'image',
    icon: 'Maximize2',
    label: { en: 'Resize Image', ar: 'تغيير أبعاد الصور' },
    shortDesc: {
      en: 'Fits images inside maximum width & height while preserving aspect ratio.',
      ar: 'يضبط أبعاد الصور ضمن حد أقصى مع الحفاظ على التناسب.',
    },
    accepts: 'image',
    hasInput: true,
    hasOutput: true,
    defaultConfig: {
      maxWidth: 1080,
      maxHeight: 1080,
      maintainAspect: true,
    },
    params: [
      {
        key: 'maxWidth',
        type: 'number',
        label: { en: 'Max Width (px)', ar: 'أقصى عرض (بكسل)' },
        min: 64,
        max: 8192,
        step: 10,
      },
      {
        key: 'maxHeight',
        type: 'number',
        label: { en: 'Max Height (px)', ar: 'أقصى ارتفاع (بكسل)' },
        min: 64,
        max: 8192,
        step: 10,
      },
      {
        key: 'maintainAspect',
        type: 'toggle',
        label: { en: 'Preserve Aspect Ratio', ar: 'الحفاظ على نسبة الأبعاد' },
      },
    ],
  },
  {
    typeId: 'image-convert',
    category: 'image',
    icon: 'Image',
    label: { en: 'Convert & Strip EXIF', ar: 'تحويل الصيغة ومسح EXIF' },
    shortDesc: {
      en: 'Re-encodes to WebP, JPEG, or PNG and strips GPS/camera EXIF metadata.',
      ar: 'يحول إلى WebP أو JPEG أو PNG ويزيل بيانات الموقع والكاميرا EXIF.',
    },
    accepts: 'image',
    hasInput: true,
    hasOutput: true,
    defaultConfig: {
      format: 'image/webp',
      quality: 82,
    },
    params: [
      {
        key: 'format',
        type: 'select',
        label: { en: 'Target Format', ar: 'الصيغة المستهدفة' },
        options: [
          { value: 'image/webp', label: { en: 'WebP (Smallest)', ar: 'WebP (الأصغر حجماً)' } },
          { value: 'image/jpeg', label: { en: 'JPEG', ar: 'JPEG' } },
          { value: 'image/png', label: { en: 'PNG (Lossless)', ar: 'PNG (بدون فقدان)' } },
        ],
      },
      {
        key: 'quality',
        type: 'range',
        label: { en: 'Compression Quality (%)', ar: 'جودة الضغط (%)' },
        min: 10,
        max: 100,
        step: 2,
      },
    ],
  },
  {
    typeId: 'image-watermark',
    category: 'image',
    icon: 'Stamp',
    label: { en: 'Image Watermark', ar: 'علامة مائية للصور' },
    shortDesc: {
      en: 'Stamps a clean translucent text watermark on corners or across canvas.',
      ar: 'يضيف علامة مائية نصية شفافة على الزاوية أو بشكل مكرر.',
    },
    accepts: 'image',
    hasInput: true,
    hasOutput: true,
    defaultConfig: {
      text: 'ByteLoom Local',
      position: 'bottom-end',
      opacity: 45,
      fontSize: 28,
    },
    params: [
      {
        key: 'text',
        type: 'text',
        label: { en: 'Watermark Text', ar: 'نص العلامة المائية' },
        placeholder: '© Your Brand',
      },
      {
        key: 'position',
        type: 'select',
        label: { en: 'Placement', ar: 'الموضع' },
        options: [
          { value: 'bottom-end', label: { en: 'Bottom Corner', ar: 'الزاوية السفلية' } },
          { value: 'center', label: { en: 'Center Diagonal', ar: 'المنتصف مائل' } },
          { value: 'tiled', label: { en: 'Tiled Grid', ar: 'شبكة متكررة' } },
        ],
      },
      {
        key: 'opacity',
        type: 'range',
        label: { en: 'Opacity (%)', ar: 'الشفافية (%)' },
        min: 10,
        max: 100,
        step: 5,
      },
      {
        key: 'fontSize',
        type: 'number',
        label: { en: 'Font Size (px)', ar: 'حجم الخط (بكسل)' },
        min: 12,
        max: 140,
        step: 2,
      },
    ],
  },
  {
    typeId: 'image-filter',
    category: 'image',
    icon: 'SlidersHorizontal',
    label: { en: 'Tone & Rotate', ar: 'فلاتر وتدوير الصور' },
    shortDesc: {
      en: 'Applies grayscale, sepia, contrast, invert, and exact 90-degree rotation.',
      ar: 'يطبق التدرج الرمادي والتباين وعكس الألوان والتدوير بزوايا دقيقة.',
    },
    accepts: 'image',
    hasInput: true,
    hasOutput: true,
    defaultConfig: {
      filter: 'grayscale',
      rotate: '0',
    },
    params: [
      {
        key: 'filter',
        type: 'select',
        label: { en: 'Visual Filter', ar: 'التأثير اللوني' },
        options: [
          { value: 'none', label: { en: 'None', ar: 'بدون' } },
          { value: 'grayscale', label: { en: 'Grayscale', ar: 'أبيض وأسود' } },
          { value: 'sepia', label: { en: 'Warm Sepia', ar: 'سيبيا دافئ' } },
          { value: 'high-contrast', label: { en: 'High Contrast', ar: 'تباين عالٍ' } },
          { value: 'invert', label: { en: 'Invert Colors', ar: 'عكس الألوان' } },
        ],
      },
      {
        key: 'rotate',
        type: 'select',
        label: { en: 'Rotation', ar: 'التدوير' },
        options: [
          { value: '0', label: { en: '0°', ar: '0°' } },
          { value: '90', label: { en: '90° Clockwise', ar: '90° مع العقارب' } },
          { value: '180', label: { en: '180°', ar: '180°' } },
          { value: '270', label: { en: '270°', ar: '270°' } },
        ],
      },
    ],
  },
  {
    typeId: 'pdf-merge',
    category: 'pdf',
    icon: 'FileStack',
    label: { en: 'Merge PDFs', ar: 'دمج ملفات PDF' },
    shortDesc: {
      en: 'Combines all incoming PDF files sequentially into one clean PDF.',
      ar: 'يدمج كل ملفات PDF الواردة بالترتيب داخل ملف PDF واحد.',
    },
    accepts: 'pdf',
    hasInput: true,
    hasOutput: true,
    defaultConfig: {
      outputName: 'merged-document.pdf',
    },
    params: [
      {
        key: 'outputName',
        type: 'text',
        label: { en: 'Output Filename', ar: 'اسم الملف الناتج' },
        placeholder: 'merged-document.pdf',
      },
    ],
  },
  {
    typeId: 'pdf-extract',
    category: 'pdf',
    icon: 'Scissors',
    label: { en: 'Extract PDF Pages', ar: 'استخراج صفحات PDF' },
    shortDesc: {
      en: 'Extracts selected page numbers or ranges (e.g. 1-2, 4) into a new PDF.',
      ar: 'يستخرج صفحات أو نطاقات محددة مثل (1-2, 4) في ملف جديد.',
    },
    accepts: 'pdf',
    hasInput: true,
    hasOutput: true,
    defaultConfig: {
      pages: '1-2',
    },
    params: [
      {
        key: 'pages',
        type: 'text',
        label: { en: 'Page Range', ar: 'نطاق الصفحات' },
        helper: {
          en: '1-based numbers or ranges separated by commas (e.g. 1-3, 5).',
          ar: 'أرقام أو نطاقات تبدأ من 1 مفصولة بفاصلة مثل 1-3, 5.',
        },
        placeholder: '1-2, 4',
      },
    ],
  },
  {
    typeId: 'pdf-strip-meta',
    category: 'pdf',
    icon: 'ShieldCheck',
    label: { en: 'Strip PDF Metadata', ar: 'مسح بيانات PDF الوصفية' },
    shortDesc: {
      en: 'Wipes Author, Creator, Producer, Title, Subject, and Keywords headers.',
      ar: 'يمسح اسم المؤلف والبرنامج المنشئ والعنوان والكلمات المفتاحية من PDF.',
    },
    accepts: 'pdf',
    hasInput: true,
    hasOutput: true,
    defaultConfig: {
      clearDates: true,
    },
    params: [
      {
        key: 'clearDates',
        type: 'toggle',
        label: { en: 'Reset Timestamps to Epoch', ar: 'تصفير تواريخ الإنشاء والتعديل' },
      },
    ],
  },
  {
    typeId: 'pdf-watermark',
    category: 'pdf',
    icon: 'FileBadge',
    label: { en: 'Stamp PDF Watermark', ar: 'ختم علامة مائية على PDF' },
    shortDesc: {
      en: 'Applies a crisp diagonal stamp text across every page of each PDF.',
      ar: 'يطبع ختماً نصياً مائلاً على جميع صفحات ملفات PDF.',
    },
    accepts: 'pdf',
    hasInput: true,
    hasOutput: true,
    defaultConfig: {
      text: 'CONFIDENTIAL',
      opacity: 22,
    },
    params: [
      {
        key: 'text',
        type: 'text',
        label: { en: 'Stamp Text (ASCII)', ar: 'نص الختم (إنجليزي)' },
        placeholder: 'CONFIDENTIAL',
      },
      {
        key: 'opacity',
        type: 'range',
        label: { en: 'Opacity (%)', ar: 'الشفافية (%)' },
        min: 5,
        max: 80,
        step: 5,
      },
    ],
  },
  {
    typeId: 'images-to-pdf',
    category: 'pdf',
    icon: 'BookImage',
    label: { en: 'Images to PDF', ar: 'تحويل الصور إلى PDF' },
    shortDesc: {
      en: 'Binds all incoming images into a single clean multi-page PDF portfolio.',
      ar: 'يجمع الصور الواردة داخل ملف PDF متعدد الصفحات ومنسّق.',
    },
    accepts: 'image',
    hasInput: true,
    hasOutput: true,
    defaultConfig: {
      outputName: 'portfolio.pdf',
      margin: 28,
    },
    params: [
      {
        key: 'outputName',
        type: 'text',
        label: { en: 'Output PDF Name', ar: 'اسم ملف PDF الناتج' },
      },
      {
        key: 'margin',
        type: 'number',
        label: { en: 'Page Margin (pt)', ar: 'هامش الصفحة (نقطة)' },
        min: 0,
        max: 100,
        step: 4,
      },
    ],
  },
  {
    typeId: 'csv-to-json',
    category: 'data',
    icon: 'Braces',
    label: { en: 'CSV to JSON', ar: 'تحويل CSV إلى JSON' },
    shortDesc: {
      en: 'Parses RFC-4180 CSV tables into clean formatted JSON arrays.',
      ar: 'يحول جداول CSV بدقة إلى مصفوفات JSON منسّقة.',
    },
    accepts: 'data',
    hasInput: true,
    hasOutput: true,
    defaultConfig: {
      prettyPrint: true,
      dynamicTyping: true,
    },
    params: [
      {
        key: 'prettyPrint',
        type: 'toggle',
        label: { en: 'Pretty Print (2 spaces)', ar: 'تنسيق مقروء (مسافتان)' },
      },
      {
        key: 'dynamicTyping',
        type: 'toggle',
        label: { en: 'Auto-Parse Numbers & Booleans', ar: 'تحويل الأرقام والقيم المنطقية تلقائياً' },
      },
    ],
  },
  {
    typeId: 'json-to-csv',
    category: 'data',
    icon: 'Table',
    label: { en: 'JSON to CSV', ar: 'تحويل JSON إلى CSV' },
    shortDesc: {
      en: 'Serializes flat JSON object arrays into spreadsheet-ready CSV files.',
      ar: 'يحول مصفوفات JSON إلى جداول CSV جاهزة لبرامج الجداول.',
    },
    accepts: 'data',
    hasInput: true,
    hasOutput: true,
    defaultConfig: {
      delimiter: ',',
    },
    params: [
      {
        key: 'delimiter',
        type: 'select',
        label: { en: 'Column Delimiter', ar: 'الفاصل بين الأعمدة' },
        options: [
          { value: ',', label: { en: 'Comma (,)', ar: 'فاصلة (,)' } },
          { value: ';', label: { en: 'Semicolon (;)', ar: 'فاصلة منقوطة (;)' } },
          { value: '\t', label: { en: 'Tab (TSV)', ar: 'مسافة جدولة (TSV)' } },
        ],
      },
    ],
  },
  {
    typeId: 'data-dedupe-filter',
    category: 'data',
    icon: 'Filter',
    label: { en: 'Deduplicate & Filter', ar: 'إزالة التكرار والتصفية' },
    shortDesc: {
      en: 'Removes duplicate rows and optionally filters CSV/JSON records by column.',
      ar: 'يزيل الصفوف المكررة ويصفي سجلات CSV أو JSON حسب العمود.',
    },
    accepts: 'data',
    hasInput: true,
    hasOutput: true,
    defaultConfig: {
      dedupeColumn: '',
      filterColumn: '',
      filterContains: '',
    },
    params: [
      {
        key: 'dedupeColumn',
        type: 'text',
        label: { en: 'Dedupe Key Column', ar: 'عمود فحص التكرار' },
        helper: {
          en: 'Leave empty to deduplicate by full row match.',
          ar: 'اتركه فارغاً لإزالة التكرار بناءً على تطابق الصف الكامل.',
        },
        placeholder: 'email',
      },
      {
        key: 'filterColumn',
        type: 'text',
        label: { en: 'Filter Column (optional)', ar: 'عمود التصفية (اختياري)' },
        placeholder: 'status',
      },
      {
        key: 'filterContains',
        type: 'text',
        label: { en: 'Keep Rows Containing', ar: 'الاحتفاظ بالصفوف المحتوية على' },
        placeholder: 'active',
      },
    ],
  },
  {
    typeId: 'pii-redact',
    category: 'privacy',
    icon: 'EyeOff',
    label: { en: 'PII & Secret Redactor', ar: 'طمس البيانات الحساسة والأسرار' },
    shortDesc: {
      en: 'Detects and masks emails, phones, IPs, cards, JWTs, and API keys offline.',
      ar: 'يكشف ويخفي الإيميلات والهواتف وعناوين IP والبطاقات ومفاتيح API محلياً.',
    },
    accepts: 'text',
    hasInput: true,
    hasOutput: true,
    defaultConfig: {
      mode: 'mask',
      redactEmails: true,
      redactPhones: true,
      redactSecrets: true,
      redactIps: true,
    },
    params: [
      {
        key: 'mode',
        type: 'select',
        label: { en: 'Masking Style', ar: 'أسلوب الإخفاء' },
        options: [
          { value: 'mask', label: { en: 'Partial Mask (a***@domain)', ar: 'إخفاء جزئي (a***@domain)' } },
          { value: 'redact', label: { en: 'Full Tag ([REDACTED])', ar: 'طمس كامل ([REDACTED])' } },
          { value: 'token', label: { en: 'Deterministic Pseudonym', ar: 'رمز مستعار ثابت' } },
        ],
      },
      {
        key: 'redactEmails',
        type: 'toggle',
        label: { en: 'Emails', ar: 'عناوين البريد الإلكتروني' },
      },
      {
        key: 'redactPhones',
        type: 'toggle',
        label: { en: 'Phone Numbers & Cards', ar: 'أرقام الهواتف والبطاقات' },
      },
      {
        key: 'redactSecrets',
        type: 'toggle',
        label: { en: 'API Keys & JWT Tokens', ar: 'مفاتيح API ورموز JWT' },
      },
      {
        key: 'redactIps',
        type: 'toggle',
        label: { en: 'IPv4 Addresses', ar: 'عناوين IPv4' },
      },
    ],
  },
  {
    typeId: 'text-encode',
    category: 'crypto',
    icon: 'Binary',
    label: { en: 'Encode / Decode', ar: 'ترميز وفك ترميز' },
    shortDesc: {
      en: 'Classic CyberChef transforms: Base64, Hex, or URL encode/decode.',
      ar: 'تحويلات CyberChef الكلاسيكية: ترميز وفك Base64 أو Hex أو URL.',
    },
    accepts: 'any',
    hasInput: true,
    hasOutput: true,
    defaultConfig: {
      codec: 'base64',
      direction: 'encode',
    },
    params: [
      {
        key: 'codec',
        type: 'select',
        label: { en: 'Codec', ar: 'نظام الترميز' },
        options: [
          { value: 'base64', label: { en: 'Base64', ar: 'Base64' } },
          { value: 'hex', label: { en: 'Hexadecimal', ar: 'سداسي عشري (Hex)' } },
          { value: 'url', label: { en: 'URL Percent-Encoding', ar: 'ترميز الروابط (URL)' } },
        ],
      },
      {
        key: 'direction',
        type: 'select',
        label: { en: 'Operation', ar: 'العملية' },
        options: [
          { value: 'encode', label: { en: 'Encode', ar: 'ترميز (Encode)' } },
          { value: 'decode', label: { en: 'Decode', ar: 'فك الترميز (Decode)' } },
        ],
      },
    ],
  },
  {
    typeId: 'text-regex',
    category: 'crypto',
    icon: 'Regex',
    label: { en: 'Regex Replace', ar: 'استبدال بالتعبيرات النمطية' },
    shortDesc: {
      en: 'Runs regular expression search & replace across text, CSV, JSON, or logs.',
      ar: 'ينفذ بحثاً واستبدالاً باستخدام Regex داخل النصوص والسجلات.',
    },
    accepts: 'text',
    hasInput: true,
    hasOutput: true,
    defaultConfig: {
      pattern: '\\s+$',
      replacement: '',
      flags: 'gm',
    },
    params: [
      {
        key: 'pattern',
        type: 'text',
        label: { en: 'Regex Pattern', ar: 'نمط Regex' },
        placeholder: 'foo_(\\d+)',
      },
      {
        key: 'replacement',
        type: 'text',
        label: { en: 'Replacement', ar: 'النص البديل' },
        placeholder: 'bar_$1',
      },
      {
        key: 'flags',
        type: 'text',
        label: { en: 'Flags', ar: 'الأعلام (Flags)' },
        placeholder: 'gm',
      },
    ],
  },
  {
    typeId: 'crypto-hash',
    category: 'crypto',
    icon: 'Fingerprint',
    label: { en: 'SHA Checksum', ar: 'توليد بصمة SHA' },
    shortDesc: {
      en: 'Computes WebCrypto SHA-256 or SHA-512 hashes and emits a checksum file.',
      ar: 'يحسب بصمة SHA-256 أو SHA-512 ويصدر ملف تحقق رسمي.',
    },
    accepts: 'any',
    hasInput: true,
    hasOutput: true,
    defaultConfig: {
      algorithm: 'SHA-256',
      mode: 'append-manifest',
    },
    params: [
      {
        key: 'algorithm',
        type: 'select',
        label: { en: 'Hash Algorithm', ar: 'خوارزمية التجزئة' },
        options: [
          { value: 'SHA-256', label: { en: 'SHA-256', ar: 'SHA-256' } },
          { value: 'SHA-512', label: { en: 'SHA-512', ar: 'SHA-512' } },
        ],
      },
      {
        key: 'mode',
        type: 'select',
        label: { en: 'Output Behavior', ar: 'طريقة الإخراج' },
        options: [
          {
            value: 'append-manifest',
            label: { en: 'Keep Files + Add CHECKSUMS.txt', ar: 'إبقاء الملفات + إضافة CHECKSUMS.txt' },
          },
          {
            value: 'manifest-only',
            label: { en: 'Emit CHECKSUMS.txt Only', ar: 'إخراج ملف CHECKSUMS.txt فقط' },
          },
        ],
      },
    ],
  },
  {
    typeId: 'crypto-aes',
    category: 'crypto',
    icon: 'Lock',
    label: { en: 'AES-256-GCM Vault', ar: 'تشفير وفك AES-256-GCM' },
    shortDesc: {
      en: 'Authenticated local file encryption via PBKDF2 + WebCrypto AES-256-GCM.',
      ar: 'تشفير محلي موثّق للملفات باستخدام PBKDF2 و AES-256-GCM.',
    },
    accepts: 'any',
    hasInput: true,
    hasOutput: true,
    defaultConfig: {
      mode: 'encrypt',
      passphrase: 'demo-local-passphrase',
    },
    params: [
      {
        key: 'mode',
        type: 'select',
        label: { en: 'Mode', ar: 'الوضع' },
        options: [
          { value: 'encrypt', label: { en: 'Encrypt (.blenc)', ar: 'تشفير (.blenc)' } },
          { value: 'decrypt', label: { en: 'Decrypt (.blenc)', ar: 'فك التشفير (.blenc)' } },
        ],
      },
      {
        key: 'passphrase',
        type: 'password',
        label: { en: 'Passphrase', ar: 'كلمة المرور' },
        helper: {
          en: 'Never included when sharing a recipe link.',
          ar: 'لا تُضمَّن أبداً عند مشاركة رابط الوصفة.',
        },
        sensitive: true,
      },
    ],
  },
  {
    typeId: 'batch-rename',
    category: 'output',
    icon: 'Tag',
    label: { en: 'Batch Rename', ar: 'إعادة تسمية جماعية' },
    shortDesc: {
      en: 'Renames files with pattern tokens: {name}, {index}, {date}, {ext}.',
      ar: 'يعيد تسمية الملفات بقوالب ذكية: {name} و {index} و {date} و {ext}.',
    },
    accepts: 'any',
    hasInput: true,
    hasOutput: true,
    defaultConfig: {
      pattern: '{name}_{index}.{ext}',
      caseTransform: 'slug',
    },
    params: [
      {
        key: 'pattern',
        type: 'text',
        label: { en: 'Filename Template', ar: 'قالب التسمية' },
        helper: {
          en: 'Tokens: {name}, {index}, {date}, {ext}',
          ar: 'المتغيرات المتاحة: {name}, {index}, {date}, {ext}',
        },
      },
      {
        key: 'caseTransform',
        type: 'select',
        label: { en: 'Name Formatting', ar: 'تنسيق الاسم' },
        options: [
          { value: 'slug', label: { en: 'URL-Safe Slug', ar: 'اسم آمن للويب (slug)' } },
          { value: 'lower', label: { en: 'lowercase', ar: 'أحرف صغيرة' } },
          { value: 'keep', label: { en: 'Keep Original', ar: 'الإبقاء كما هو' } },
        ],
      },
    ],
  },
  {
    typeId: 'output-export',
    category: 'output',
    icon: 'PackageCheck',
    label: { en: 'Export / ZIP Bundle', ar: 'حزم وتصدير النتيجة' },
    shortDesc: {
      en: 'Collects final outputs for live inspection, individual save, or ZIP bundle.',
      ar: 'يجمع المخرجات النهائية للمعاينة أو التحميل الفردي أو حزم ZIP.',
    },
    accepts: 'any',
    hasInput: true,
    hasOutput: false,
    defaultConfig: {
      bundleAsZip: true,
      zipName: 'byteloom-output.zip',
    },
    params: [
      {
        key: 'bundleAsZip',
        type: 'toggle',
        label: { en: 'Package All Files into ZIP', ar: 'تجميع كل الملفات في ملف ZIP' },
      },
      {
        key: 'zipName',
        type: 'text',
        label: { en: 'Archive Name', ar: 'اسم الأرشيف' },
        placeholder: 'byteloom-output.zip',
      },
    ],
  },
];

export const NODE_MAP: Record<NodeTypeId, NodeDefinition> = NODE_DEFINITIONS.reduce(
  (acc, def) => {
    acc[def.typeId] = def;
    return acc;
  },
  {} as Record<NodeTypeId, NodeDefinition>
);
