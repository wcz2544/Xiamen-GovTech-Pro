import data from '../../../data/policies_xm_2026.json';
import type { Evidence, Hit, Policy, Profile } from '../types';

export const corpus = data as Omit<typeof data,'policies'> & { policies: Policy[] };
export interface Chunk { id: string; evidence: Evidence; excerpt: string; terms: string; type: Hit['chunk_type'] }

function index(profile: Profile) {
  const entries: Evidence[] = [], fixed: Chunk[] = [], structured: Chunk[] = [];
  const policies: Policy[] = corpus.policies;
  for (const { clauses, ...doc } of policies) {
    if (profile === 'benchmark' && doc.doc_version_id.startsWith('xk2026-')) continue;
    const batch = [...corpus.batch_rules].reverse().find((row) => row.doc_version_id === doc.doc_version_id);
    const parents = clauses.filter((clause) => profile === 'benchmark' ? clause.anchor_id !== 'xk2023-1#actual-tier' : clause.source_kind !== 'benchmark_only').map((clause): Evidence => {
      const { benchmark_text, ...fields } = clause;
      const status = profile === 'benchmark' && doc.doc_version_id === 'xkg2024-5' ? 'active' : doc.status;
      return { ...doc, ...fields, text: profile === 'benchmark' ? benchmark_text ?? clause.text : clause.text, source_url: clause.source_url ?? doc.source_url, status,
        historical_only: status !== 'active', applicable_year: profile === 'benchmark' ? 2026 : batch?.applicable_year ?? null, batch_window_status: batch?.batch_window_status ?? 'notice_required' };
    });
    entries.push(...parents);
    let full = '';
    const ranges = parents.map((evidence) => {
      const start = full.length;
      full += `${evidence.title}\n${evidence.text}\n${(evidence.table_rows ?? []).map((row) => Object.values(row).join(' | ')).join('\n')}\n`;
      return { start, end: full.length, evidence };
    });
    for (let start = 0; start < full.length; start += 220) {
      const excerpt = full.slice(start,start + 220);
      const coverage = ranges.map((range) => ({ ...range, overlap: Math.min(start + 220, range.end) - Math.max(start,range.start) }));
      const primary = coverage.sort((left,right) => right.overlap - left.overlap)[0];
      const citedExcerpt = profile === 'official' ? full.slice(Math.max(start,primary.start),Math.min(start + 220,primary.end)) : excerpt;
      fixed.push({ id:`${doc.doc_version_id}:fixed:${start}`, evidence:primary.evidence, excerpt:citedExcerpt, terms:excerpt, type:'fixed' });
    }
    for (const evidence of parents) {
      const header = `${evidence.doc_title} ${evidence.doc_number} ${evidence.title}`;
      structured.push({ id:evidence.anchor_id, evidence, excerpt:evidence.text, terms:`${header} ${evidence.title} ${evidence.text}`, type:evidence.topic === 'materials' ? 'checklist' : 'clause' });
      for (const [rowIndex, row] of (evidence.table_rows ?? []).entries()) {
        const excerpt = Object.entries(row).map(([label,value]) => `${label}：${value}`).join('；');
        structured.push({ id:`${evidence.anchor_id}:row:${rowIndex + 1}`, evidence, excerpt, terms:`${header} ${excerpt}`, type:'table_row' });
      }
    }
  }
  return { entries, fixed, structured };
}

export const indices = { official: index('official'), benchmark: index('benchmark') };
export const allAnchorIds = new Set(corpus.policies.flatMap((doc) => doc.clauses.map((clause) => clause.anchor_id)));

export function queryDiff(profile: Profile, evidence: Evidence[], explicit: boolean) {
  const visible = new Set(evidence.map((anchor) => anchor.anchor_id));
  return corpus.diffs.filter((diff) => (profile === 'benchmark' ? diff.scope === 'benchmark_legacy' : diff.scope === 'official') && (explicit || (visible.has(diff.old_anchor_id) && visible.has(diff.new_anchor_id))));
}
