import React from 'react';
import {
  Rocket,
  Download,
  FileText,
  Mail,
  Users,
  MessageSquare,
  Bell,
  Sparkles,
  Star,
  CreditCard,
  Layers,
  Trash2
} from 'lucide-react';
import { FeatureStatus, STATUS_LABEL } from '../../lib/plannedFeatures.ts';

type IconType = React.ComponentType<{ className?: string }>;

// One icon for each feature of the "Coming soon" list.
export const FEATURE_ICONS: Record<string, IconType> = {
  publish: Rocket,
  'export-code': Download,
  forms: FileText,
  'confirmation-email': Mail,
  'live-editing': Users,
  chat: MessageSquare,
  notifications: Bell,
  'ai-helper': Sparkles,
  reviews: Star,
  'paid-templates': CreditCard,
  'pdf-tools': Layers,
  'delete-account': Trash2
};

export const FeatureIcon: React.FC<{ id: string; className?: string }> = ({ id, className }) => {
  const Icon = FEATURE_ICONS[id] || Layers;
  return <Icon className={className} />;
};

const CHIP_STYLE: Record<FeatureStatus, string> = {
  partly: 'bg-blue-50 text-blue-700 border-blue-200',
  planned: 'bg-amber-50 text-amber-800 border-amber-200'
};

/** "Coming soon" or "Partly built", so nobody mistakes a preview for a working feature. */
export const StatusChip: React.FC<{ status: FeatureStatus }> = ({ status }) => (
  <span
    data-status={status}
    className={`inline-flex items-center text-[11px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full border ${CHIP_STYLE[status]}`}
  >
    {STATUS_LABEL[status]}
  </span>
);
