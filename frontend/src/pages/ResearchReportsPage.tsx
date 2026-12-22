import { Calendar, Check, Copy, FileText, FolderKanban } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Badge } from '../components/ui/Badge';
import { DataTable, type DataTableColumn } from '../components/ui/DataTable';
import { DemoBadge, DemoDataBanner } from '../components/ui/DemoDataBanner';
import { PageHeader } from '../components/ui/PageHeader';
import { DEMO_RESEARCH_REPORTS } from '../data/demoData';
import type { ResearchReport } from '../types/astronomy';

const STATUS_BADGE: Record<
  ResearchReport['status'],
  'blue' | 'amber' | 'violet'
> = {
  'Template Ready': 'blue',
  'Draft Placeholder': 'amber',
  'Awaiting Real Data': 'violet',
};

export function ResearchReportsPage() {
  const [categoryFilter, setCategoryFilter] = useState<
    ResearchReport['category'] | 'All'
  >('All');
  const [selectedReport, setSelectedReport] = useState<ResearchReport>(
    DEMO_RESEARCH_REPORTS[0]
  );
  const [copied, setCopied] = useState(false);

  const filteredReports = useMemo(() => {
    if (categoryFilter === 'All') return DEMO_RESEARCH_REPORTS;
    return DEMO_RESEARCH_REPORTS.filter((r) => r.category === categoryFilter);
  }, [categoryFilter]);

  const columns: Array<DataTableColumn<ResearchReport>> = useMemo(
    () => [
      {
        key: 'title',
        header: 'Report Template',
        sortable: true,
        sortValue: (r) => r.title,
        render: (r) => (
          <div className="max-w-[220px] whitespace-normal">
            <p className="font-medium text-slate-100">{r.title}</p>
            <p className="mt-0.5 text-[11px] text-slate-400">{r.targetScope}</p>
          </div>
        ),
      },
      {
        key: 'category',
        header: 'Category',
        sortable: true,
        sortValue: (r) => r.category,
        render: (r) => <Badge variant="default">{r.category}</Badge>,
      },
      {
        key: 'mission',
        header: 'Mission',
        sortable: true,
        sortValue: (r) => r.mission,
        render: (r) => <Badge variant="violet">{r.mission}</Badge>,
      },
      {
        key: 'status',
        header: 'Status',
        sortable: true,
        sortValue: (r) => r.status,
        render: (r) => (
          <Badge variant={STATUS_BADGE[r.status]}>{r.status}</Badge>
        ),
      },
    ],
    []
  );

  const handleCopyMarkdown = () => {
    const markdown = [
      `# ${selectedReport.title}`,
      `> Status: ${selectedReport.status} (Demonstration Template)`,
      `> Mission: ${selectedReport.mission} | Target Scope: ${selectedReport.targetScope}`,
      '',
      selectedReport.summary,
      '',
      ...selectedReport.sections.flatMap((s) => [
        `## ${s.heading}`,
        s.content,
        '',
      ]),
    ].join('\n');

    void navigator.clipboard?.writeText(markdown);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Scientific Documentation"
        title="Research Reports"
        description="Structured vetting sheets, light curve quality assurance briefs, and model evaluation templates generated from analysis runs."
      />

      <DemoDataBanner context="The reports below are structural demonstration templates with no real astronomical findings. Exported reports will populate from PostgreSQL analysis jobs and /reports artifacts in later phases." />

      {/* Category Filter */}
      <section className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-800/80 bg-[#080e1f]/90 px-5 py-3.5">
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400">
          <FolderKanban className="h-3.5 w-3.5 text-blue-400" />
          Category:
        </span>
        {(
          [
            'All',
            'Light Curve QA',
            'Transit Vetting',
            'ML Benchmark',
            'Mission Summary',
          ] as const
        ).map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategoryFilter(cat)}
            className={`rounded-lg border px-2.5 py-1 text-xs transition ${
              categoryFilter === cat
                ? 'border-blue-500/45 bg-blue-500/15 text-blue-200'
                : 'border-slate-800 bg-slate-900/70 text-slate-400 hover:border-slate-700 hover:text-slate-200'
            }`}
          >
            {cat}
          </button>
        ))}
      </section>

      {/* Split Report Table + Document Preview */}
      <section className="grid gap-6 xl:grid-cols-12">
        <div className="xl:col-span-7">
          <DataTable
            title="Report Templates"
            subtitle="Select a template to inspect its structured scientific sections."
            data={filteredReports}
            columns={columns}
            rowKey={(row) => row.id}
            selectedRowKey={selectedReport.id}
            onRowClick={(row) => setSelectedReport(row)}
            searchPlaceholder="Search report templates..."
          />
        </div>

        <article className="flex flex-col justify-between rounded-2xl border border-slate-800/80 bg-[#080e1f]/90 p-6 xl:col-span-5">
          <div className="space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800/70 pb-4">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <DemoBadge label="Template Preview" />
                  <Badge variant={STATUS_BADGE[selectedReport.status]}>
                    {selectedReport.status}
                  </Badge>
                </div>
                <h2 className="text-base font-semibold text-white">
                  {selectedReport.title}
                </h2>
                <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
                  <span className="inline-flex items-center gap-1 font-mono">
                    <FileText className="h-3.5 w-3.5 text-blue-400" />
                    {selectedReport.id.toUpperCase()}
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono">
                    <Calendar className="h-3.5 w-3.5 text-violet-400" />
                    {selectedReport.createdAt}
                  </span>
                </div>
              </div>
            </div>

            <p className="text-xs leading-relaxed text-slate-300">
              {selectedReport.summary}
            </p>

            <div className="space-y-3">
              {selectedReport.sections.map((section) => (
                <div
                  key={section.heading}
                  className="rounded-xl border border-slate-800/70 bg-[#050914] p-4"
                >
                  <h3 className="text-xs font-semibold text-blue-200">
                    {section.heading}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                    {section.content}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-6 flex items-center justify-between gap-3 border-t border-slate-800/70 pt-4">
            <span className="font-mono text-[11px] text-slate-500">
              Scope: {selectedReport.targetScope}
            </span>
            <button
              type="button"
              onClick={handleCopyMarkdown}
              className="inline-flex items-center gap-1.5 rounded-xl border border-blue-500/40 bg-blue-500/15 px-3.5 py-2 text-xs font-medium text-blue-100 transition hover:bg-blue-500/25"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-300" />
                  Copied Markdown
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy Template
                </>
              )}
            </button>
          </div>
        </article>
      </section>
    </div>
  );
}
