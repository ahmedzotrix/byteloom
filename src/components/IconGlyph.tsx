import {
  AudioLines,
  Binary,
  BookImage,
  Braces,
  Crop,
  EyeOff,
  FileBadge,
  FileCode,
  FileCode2,
  FileLock2,
  FileStack,
  Filter,
  Fingerprint,
  FolderInput,
  GitCompare,
  Image as ImageIcon,
  LayoutGrid,
  Lock,
  Maximize2,
  PackageCheck,
  QrCode,
  Regex,
  ScanSearch,
  Scissors,
  ShieldCheck,
  SlidersHorizontal,
  SplitSquareHorizontal,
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
    case 'Crop':
      return <Crop {...props} />;
    case 'LayoutGrid':
      return <LayoutGrid {...props} />;
    case 'Stamp':
      return <Stamp {...props} />;
    case 'SlidersHorizontal':
      return <SlidersHorizontal {...props} />;
    case 'FileStack':
      return <FileStack {...props} />;
    case 'Scissors':
      return <Scissors {...props} />;
    case 'SplitSquareHorizontal':
      return <SplitSquareHorizontal {...props} />;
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
    case 'FileCode2':
      return <FileCode2 {...props} />;
    case 'Filter':
      return <Filter {...props} />;
    case 'GitCompare':
      return <GitCompare {...props} />;
    case 'EyeOff':
      return <EyeOff {...props} />;
    case 'ScanSearch':
      return <ScanSearch {...props} />;
    case 'Binary':
      return <Binary {...props} />;
    case 'Regex':
      return <Regex {...props} />;
    case 'Fingerprint':
      return <Fingerprint {...props} />;
    case 'Lock':
      return <Lock {...props} />;
    case 'FileLock2':
      return <FileLock2 {...props} />;
    case 'AudioLines':
      return <AudioLines {...props} />;
    case 'QrCode':
      return <QrCode {...props} />;
    case 'FileCode':
      return <FileCode {...props} />;
    case 'Tag':
      return <Tag {...props} />;
    case 'PackageCheck':
      return <PackageCheck {...props} />;
    default:
      return <Wrench {...props} />;
  }
}
