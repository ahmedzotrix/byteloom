import {
  Binary,
  BookImage,
  Braces,
  EyeOff,
  FileBadge,
  FileStack,
  Filter,
  Fingerprint,
  FolderInput,
  Image as ImageIcon,
  Lock,
  Maximize2,
  PackageCheck,
  Regex,
  Scissors,
  ShieldCheck,
  SlidersHorizontal,
  Stamp,
  Table,
  Tag,
  Wrench,
} from 'lucide-react';

interface IconGlyphProps {
  name: string;
  size?: number;
  className?: string;
}

export function IconGlyph({ name, size = 15, className }: IconGlyphProps) {
  const props = { size, strokeWidth: 1.85, className, 'aria-hidden': true as const };

  switch (name) {
    case 'FolderInput':
      return <FolderInput {...props} />;
    case 'Maximize2':
      return <Maximize2 {...props} />;
    case 'Image':
      return <ImageIcon {...props} />;
    case 'Stamp':
      return <Stamp {...props} />;
    case 'SlidersHorizontal':
      return <SlidersHorizontal {...props} />;
    case 'FileStack':
      return <FileStack {...props} />;
    case 'Scissors':
      return <Scissors {...props} />;
    case 'ShieldCheck':
      return <ShieldCheck {...props} />;
    case 'FileBadge':
      return <FileBadge {...props} />;
    case 'BookImage':
      return <BookImage {...props} />;
    case 'Braces':
      return <Braces {...props} />;
    case 'Table':
      return <Table {...props} />;
    case 'Filter':
      return <Filter {...props} />;
    case 'EyeOff':
      return <EyeOff {...props} />;
    case 'Binary':
      return <Binary {...props} />;
    case 'Regex':
      return <Regex {...props} />;
    case 'Fingerprint':
      return <Fingerprint {...props} />;
    case 'Lock':
      return <Lock {...props} />;
    case 'Tag':
      return <Tag {...props} />;
    case 'PackageCheck':
      return <PackageCheck {...props} />;
    default:
      return <Wrench {...props} />;
  }
}
