import { corpus } from '../../../lib/rag/corpus';
import { errorResponse } from '../../../lib/http';

export function GET(request: Request) {
  const anchorId = new URL(request.url).searchParams.get('anchor_id');
  const policies = corpus.policies.map(({clauses,...policy}) => ({ ...policy,clauses:clauses.map(({benchmark_text,...clause}) => ({...clause,status:policy.status})) }));
  const diffs = corpus.diffs.filter((diff) => diff.scope === 'official');
  if (anchorId) {
    for (const {clauses,...policy} of policies) {
      const clause = clauses.find((item) => item.anchor_id === anchorId);
      if (clause) return Response.json({ policy,clause,diffs:diffs.filter((diff) => [diff.old_anchor_id,diff.new_anchor_id].includes(anchorId)) });
    }
    return errorResponse('anchor_not_found',404);
  }
  return Response.json({ snapshot_id:corpus.snapshot_id,verified_as_of:corpus.verified_as_of,provenance_note:corpus.provenance_note,policies,batch_rules:corpus.batch_rules,diffs,benchmark_diffs:corpus.diffs.filter((diff) => diff.scope !== 'official') });
}
