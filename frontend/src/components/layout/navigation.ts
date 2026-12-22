import {
  Activity,
  BrainCircuit,
  FileText,
  Globe2,
  Info,
  LayoutDashboard,
  Orbit,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  path: string;
  label: string;
  shortLabel: string;
  description: string;
  icon: LucideIcon;
  section: 'Observatory' | 'Analysis Pipeline' | 'Documentation';
}

export const NAV_ITEMS: NavItem[] = [
  {
    path: '/',
    label: 'Dashboard',
    shortLabel: 'Dashboard',
    description: 'Mission telemetry overview and pipeline readiness',
    icon: LayoutDashboard,
    section: 'Observatory',
  },
  {
    path: '/explorer',
    label: 'Exoplanet Explorer',
    shortLabel: 'Explorer',
    description: 'Browse, filter, and inspect target catalog schemas',
    icon: Globe2,
    section: 'Observatory',
  },
  {
    path: '/light-curve',
    label: 'Light Curve Analysis',
    shortLabel: 'Light Curves',
    description: 'Photometric time-series inspection and flux detrending',
    icon: Activity,
    section: 'Analysis Pipeline',
  },
  {
    path: '/transit-detection',
    label: 'Transit Detection',
    shortLabel: 'Transits',
    description: 'Box Least Squares periodograms and phase-folded dips',
    icon: Orbit,
    section: 'Analysis Pipeline',
  },
  {
    path: '/ml-analysis',
    label: 'Machine Learning Analysis',
    shortLabel: 'ML Analysis',
    description: 'Candidate vetting classifiers, ROC curves, and features',
    icon: BrainCircuit,
    section: 'Analysis Pipeline',
  },
  {
    path: '/reports',
    label: 'Research Reports',
    shortLabel: 'Reports',
    description: 'Structured astronomical vetting summaries and templates',
    icon: FileText,
    section: 'Documentation',
  },
  {
    path: '/about',
    label: 'About the Project',
    shortLabel: 'About',
    description: 'Scientific methodology, system architecture, and roadmap',
    icon: Info,
    section: 'Documentation',
  },
];

export const NAV_SECTIONS: Array<NavItem['section']> = [
  'Observatory',
  'Analysis Pipeline',
  'Documentation',
];
