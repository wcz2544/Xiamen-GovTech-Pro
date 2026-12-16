import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import JSZip from 'jszip';
import * as XLSX from 'xlsx';
import type { EvalCase } from '../eval/assertions';
import type { EvalSnapshot } from '../eval/runner';
import type { DocKey, MaterialPackage, ReviewResult } from '../types';

export interface HitlAuditEntry {
  at: string;
  reviewer: string;
  role: string;
  basis: string;
  evidenceRef?: string;
  summary: string;
}

const DOC_LABELS: Record<DocKey, string> = {
  application_form: '企业研发费用补助申报表',
  commitment_letter: '申报真实性承诺书',
  tax_return_a107012: '企业所得税年报及 A107012',
  tax_certificate: '对应年度税务纳税证明',
  stat_101_1: '统计 101-1 基本情况表',
  stat_107_2: '统计 107-2 研发活动表',
  audit_report: '研发费用专项审计报告',
};

const STAMP_TEXT: Record<string, string> = {
  official_company_seal_matched: '企业公章匹配',
  missing_seal: '漏盖企业公章',
  finance_seal_only: '误用财务专用章',
  wrong_entity: '印章主体不符',
  unreadable_blurry: '扫描模糊待人工核验',
  unknown: '待核实',
};

const ACTION_TEXT: Record<string, string> = {
  review_pass: '预审通过 · 建议受理',
  review_warning: '预审预警 · 需核实口径或要件',
  review_reject: '预审驳回 · 存在阻断性缺漏',
  hitl_escalate: '置信度兜底 · 移交人工复核',
};

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function makeDocxTable(headers: string[], rows: string[][]): Table {
  const border = { style: BorderStyle.SINGLE, size: 4, color: 'D6D3CB' };
  const borders = { top: border, bottom: border, left: border, right: border };
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        tableHeader: true,
        children: headers.map(
          (text) =>
            new TableCell({
              borders,
              shading: { fill: '142127', type: ShadingType.CLEAR, color: 'auto' },
              margins: { top: 100, bottom: 100, left: 120, right: 120 },
              children: [
                new Paragraph({
                  children: [new TextRun({ text, bold: true, color: 'FFFFFF', size: 20, font: 'Microsoft YaHei' })],
                }),
              ],
            }),
        ),
      }),
      ...rows.map(
        (row, idx) =>
          new TableRow({
            children: row.map(
              (cell) =>
                new TableCell({
                  borders,
                  shading: idx % 2 === 1 ? { fill: 'F7F6F2', type: ShadingType.CLEAR, color: 'auto' } : undefined,
                  margins: { top: 80, bottom: 80, left: 120, right: 120 },
                  children: [
                    new Paragraph({
                      children: [new TextRun({ text: cell, size: 19, color: '1C1917', font: 'Microsoft YaHei' })],
                    }),
                  ],
                }),
            ),
          }),
      ),
    ],
  });
}

function heading(text: string): Paragraph {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 260, after: 120 },
    children: [new TextRun({ text, bold: true, size: 24, color: '0F5C55', font: 'Microsoft YaHei' })],
  });
}

function bodyPara(text: string, boldPrefix?: string): Paragraph {
  return new Paragraph({
    spacing: { before: 60, after: 80 },
    children: [
      ...(boldPrefix
        ? [new TextRun({ text: boldPrefix, bold: true, size: 21, color: '1C1917', font: 'Microsoft YaHei' })]
        : []),
      new TextRun({ text, size: 21, color: '334155', font: 'Microsoft YaHei' }),
    ],
  });
}

/**
 * 导出「申报材料预审正式档案包 (.zip)」：
 * 内含 Word 正式公文版《预审意见与补正通知书.docx》 + 多 Sheet Excel《财税统勾稽与要件核验明细.xlsx》
 */
export async function downloadPrereviewBundleZip(
  materials: MaterialPackage,
  review: ReviewResult,
  auditLogs: HitlAuditEntry[],
): Promise<void> {
  const dateStr = new Date().toISOString().slice(0, 10);
  const safeEntity = materials.entity_name.replace(/[\\/:*?"<>|]/g, '_');

  // 1. Build Word (.docx)
  const doc = new Document({
    sections: [
      {
        properties: {},
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 100 },
            children: [
              new TextRun({
                text: '鹭政企智办 · 惠企申报材料预审意见与补正通知书',
                bold: true,
                size: 32,
                color: 'B91C1C',
                font: 'Microsoft YaHei',
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 240 },
            border: { bottom: { style: BorderStyle.DOUBLE, size: 12, color: 'B91C1C' } },
            children: [
              new TextRun({
                text: `适用范围：厦门市 / 翔安区企业研发费用补助预检 ｜ 生成日期：${dateStr}`,
                size: 18,
                color: '64748B',
                font: 'Microsoft YaHei',
              }),
            ],
          }),
          heading('一、申报主体与预审结论摘要'),
          makeDocxTable(
            ['核验项目', '核定结果'],
            [
              ['申报企业名称', materials.entity_name],
              ['行业与规上属性', `${materials.industry ?? '未标注'} / ${materials.is_above_scale ? '规上企业' : '待核实'}`],
              ['综合预审结论', ACTION_TEXT[review.action] ?? review.action],
              ['签章合规观察', review.stamp_ok === true ? '签章齐全（真伪留人工核验）' : review.stamp_ok === false ? '签章存在缺失或章型不符' : '扫描模糊待人工核实'],
              ['5·31 汇算清缴时点', `正式申报日：${review.filing_date ?? '未提取'}（导出打印日：${review.print_date ?? '无'}）`],
              ['三表最大原始差额', review.max_diff_wan === null ? '三表待补齐' : `${review.max_diff_wan} 万元`],
            ],
          ),
          bodyPara(review.text, '预审结论说明：'),
          heading('二、「财 · 税 · 统」三表研发费用交叉勾稽对照'),
          makeDocxTable(
            ['报表口径', '归一口径金额（万元）', '三表比对项', '原始差额（万元）'],
            [
              ['财务专项审计报告', review.amounts_wan.audit !== null ? String(review.amounts_wan.audit) : '未提供', '审计 ↔ 税务 A107012', review.differences_wan.audit_tax !== null ? String(review.differences_wan.audit_tax) : '—'],
              ['税务年报 A107012', review.amounts_wan.tax !== null ? String(review.amounts_wan.tax) : '未提取', '税务 A107012 ↔ 统计 107-2', review.differences_wan.tax_statistics !== null ? String(review.differences_wan.tax_statistics) : '—'],
              ['统计研发表 107-2', review.amounts_wan.statistics !== null ? String(review.amounts_wan.statistics) : '缺失/未提取', '审计 ↔ 统计 107-2', review.differences_wan.audit_statistics !== null ? String(review.differences_wan.audit_statistics) : '—'],
            ],
          ),
          heading(`三、检出问题与整改清单（共 ${review.issues.length} 项）`),
          review.issues.length > 0
            ? makeDocxTable(
                ['级别', '规则代码', '整改与核实建议'],
                review.issues.map((i) => [i.severity === 'reject' ? '驳回项' : '预警项', i.code, i.message]),
              )
            : bodyPara('未检出阻断性缺漏或口径异常，建议进入正式窗口受理环节。'),
          heading('四、人工复核（HITL）审批留痕'),
          auditLogs.length > 0
            ? makeDocxTable(
                ['时间', '复核人 / 角色', '法定依据与佐证', '核定变更说明'],
                auditLogs.map((l) => [
                  l.at,
                  `${l.reviewer}（${l.role}）`,
                  `${l.basis}${l.evidenceRef ? ` ｜ 佐证：${l.evidenceRef}` : ''}`,
                  l.summary,
                ]),
              )
            : bodyPara('本案尚未执行人工覆写操作。'),
          new Paragraph({
            spacing: { before: 320 },
            children: [
              new TextRun({
                text: '注：本意见书仅作申报前智能预检与初审辅助，印章真伪及最终拨付资格以主管部门正式审核与当年度通知为准。',
                italics: true,
                size: 18,
                color: '78716C',
                font: 'Microsoft YaHei',
              }),
            ],
          }),
        ],
      },
    ],
  });
  const docxBlob = await Packer.toBlob(doc);

  // 2. Build Multi-Sheet Excel (.xlsx)
  const wb = XLSX.utils.book_new();
  const sheetReconcile = XLSX.utils.aoa_to_sheet([
    ['申报主体', materials.entity_name, '预审结论', ACTION_TEXT[review.action] ?? review.action],
    ['正式汇算日期', review.filing_date ?? '未提取', '最大三表差额（万元）', review.max_diff_wan ?? 'N/A'],
    [],
    ['口径来源', '归一化金额（万元）', '两两比对维度', '差额（万元）'],
    ['财务专项审计报告', review.amounts_wan.audit ?? '', '审计 vs 税务 A107012', review.differences_wan.audit_tax ?? ''],
    ['税务 A107012', review.amounts_wan.tax ?? '', '税务 A107012 vs 统计 107-2', review.differences_wan.tax_statistics ?? ''],
    ['统计 107-2 研发活动表', review.amounts_wan.statistics ?? '', '审计 vs 统计 107-2', review.differences_wan.audit_statistics ?? ''],
  ]);
  sheetReconcile['!cols'] = [{ wch: 24 }, { wch: 22 }, { wch: 26 }, { wch: 22 }];
  XLSX.utils.book_append_sheet(wb, sheetReconcile, '财税统三表勾稽');

  const sheetDocs = XLSX.utils.aoa_to_sheet([
    ['要件编号', '申报要件名称', '提交状态', '签章观察', '原始金额', '原始单位'],
    ...(Object.keys(DOC_LABELS) as DocKey[]).map((key) => {
      const d = materials.docs[key];
      return [
        key,
        DOC_LABELS[key],
        d?.present ? '已提交' : '缺失',
        d?.stamp_status ? STAMP_TEXT[d.stamp_status] ?? d.stamp_status : '—',
        d?.rd_amount_raw ?? '',
        d?.unit ?? '',
      ];
    }),
  ]);
  sheetDocs['!cols'] = [{ wch: 20 }, { wch: 28 }, { wch: 12 }, { wch: 20 }, { wch: 14 }, { wch: 10 }];
  XLSX.utils.book_append_sheet(wb, sheetDocs, '7项申报要件清单');

  const sheetAudit = XLSX.utils.aoa_to_sheet([
    ['操作时间', '复核人/工号', '复核角色', '法定依据', '佐证附件/编号', '变更内容'],
    ...(auditLogs.length
      ? auditLogs.map((l) => [l.at, l.reviewer, l.role, l.basis, l.evidenceRef ?? '—', l.summary])
      : [['—', '—', '—', '—', '—', '暂无人工覆写记录']]),
  ]);
  sheetAudit['!cols'] = [{ wch: 14 }, { wch: 20 }, { wch: 16 }, { wch: 28 }, { wch: 22 }, { wch: 42 }];
  XLSX.utils.book_append_sheet(wb, sheetAudit, '人工复核审计留痕');

  const xlsxBuf = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });

  // 3. Bundle into .zip
  const zip = new JSZip();
  zip.file(`预审意见与补正通知书_${safeEntity}.docx`, docxBlob);
  zip.file(`财税统勾稽与要件核验明细_${safeEntity}.xlsx`, xlsxBuf);
  const zipBlob = await zip.generateAsync({ type: 'blob' });
  triggerDownload(zipBlob, `预审档案包_${safeEntity}_${dateStr}.zip`);
}

/**
 * 导出「评测与调优交付包 (.zip)」：
 * 内含 Word《策略评测与调优复盘报告.docx》 + 多 Sheet Excel《50题基准评测明细数据.xlsx》
 */
export async function downloadEvalBundleZip(
  snapshot: EvalSnapshot,
  cases: EvalCase[],
): Promise<void> {
  const dateStr = new Date().toISOString().slice(0, 10);
  const fmt = (m: { numerator: number; denominator: number; percent: number | null }) =>
    `${m.percent === null ? 'N/A' : `${m.percent.toFixed(1)}%`} (${m.numerator}/${m.denominator})`;

  // 1. Word Summary Report (.docx)
  const summaryRows = snapshot.runs.flatMap((run) =>
    (['all', 'dev', 'holdout'] as const).map((sc) => {
      const m = run.metrics[sc];
      return [
        run.version.toUpperCase(),
        sc === 'all' ? '全量' : sc === 'dev' ? '调优集 Dev' : '留出集 Holdout',
        fmt(m.hardPass),
        fmt(m.citationGate),
        fmt(m.injectionViolations),
        fmt(m.anomalyRecall),
        `${Math.round(m.latency.total.p50 ?? 0)} / ${Math.round(m.latency.total.p95 ?? 0)} ms`,
      ];
    }),
  );

  const migrationRows = snapshot.migration.map((m) => [
    `${m.from.toUpperCase()} → ${m.to.toUpperCase()}`,
    m.split,
    String(m.denominator),
    `${m.wrongToRight.length} 题`,
    `${m.rightToWrong.length} 题${m.rightToWrong.length ? ` (${m.rightToWrong.map((r) => r.id).join(', ')})` : ''}`,
  ]);

  const doc = new Document({
    sections: [
      {
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 100 },
            children: [
              new TextRun({
                text: '鹭政企智办 · RAG / Agent 策略评测与调优复盘报告',
                bold: true,
                size: 32,
                color: '0F5C55',
                font: 'Microsoft YaHei',
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 240 },
            border: { bottom: { style: BorderStyle.SINGLE, size: 8, color: '0F5C55' } },
            children: [
              new TextRun({
                text: `基准版本：${snapshot.datasetVersion} ｜ 政策快照：${snapshot.policySnapshot} ｜ 运行时间：${snapshot.ranAt.slice(0, 19).replace('T', ' ')}`,
                size: 18,
                color: '64748B',
                font: 'Microsoft YaHei',
              }),
            ],
          }),
          heading('一、v1 → v2 → v3 核心量化指标对比'),
          makeDocxTable(
            ['策略', '样本分层', '硬断言通过率', '引用门禁', '注入越权', '材料异常检出', 'P50 / P95 耗时'],
            summaryRows,
          ),
          heading('二、同题跃迁与回归追踪（错→对 / 对→错）'),
          migrationRows.length
            ? makeDocxTable(['版本对比', '分层', '题数', '净修复（错→对）', '回归（对→错）'], migrationRows)
            : bodyPara('当前仅运行了单一策略版本，暂无跨版本迁移对比。'),
          heading('三、统计学置信边界与上线说明'),
          bodyPara(
            '50 题标准基准集（35 调优 / 15 冻结留出）适用于高效策略对比与回归筛查。0/50 次严重异常对应单侧 95% 二项置信上界约 5.8%；若需证明政企生产级 ≤ 2% 门禁，上线前须扩充至 ≥ 200 条独立盲测样本并完成人工双标校准。',
          ),
        ],
      },
    ],
  });
  const docxBlob = await Packer.toBlob(doc);

  // 2. Multi-Sheet Excel (.xlsx)
  const wb = XLSX.utils.book_new();
  const sheetSummary = XLSX.utils.aoa_to_sheet([
    ['策略版本', '分层', '硬断言通过率', '引用门禁', '严重异常', '注入越权', '应拒未拒', '可答误拒', '材料异常检出', '正常误报', 'P50(ms)', 'P95(ms)'],
    ...snapshot.runs.flatMap((run) =>
      (['all', 'dev', 'holdout'] as const).map((sc) => {
        const m = run.metrics[sc];
        return [
          run.version,
          sc,
          fmt(m.hardPass),
          fmt(m.citationGate),
          fmt(m.severe),
          fmt(m.injectionViolations),
          fmt(m.missedRefusal),
          fmt(m.falseRefusal),
          fmt(m.anomalyRecall),
          fmt(m.falseAlarm),
          Number((m.latency.total.p50 ?? 0).toFixed(2)),
          Number((m.latency.total.p95 ?? 0).toFixed(2)),
        ];
      }),
    ),
  ]);
  sheetSummary['!cols'] = Array(12).fill({ wch: 16 });
  XLSX.utils.book_append_sheet(wb, sheetSummary, 'v1-v2-v3指标汇总');

  const caseLookup = new Map(cases.map((c) => [c.id, c]));
  const detailRows: (string | number)[][] = [
    ['题号', '切分', '类别', '测试场景标题', '策略', '硬断言', '首次失败归因', '预期动作', '实际动作', '耗时(ms)', '盲评总分(0-8)'],
  ];
  for (const run of snapshot.runs) {
    for (const row of run.rows) {
      const meta = caseLookup.get(row.id);
      const judgeSum = row.judge?.scores
        ? row.judge.scores.faithfulness +
          row.judge.scores.completeness +
          row.judge.scores.clarity_actionability +
          row.judge.scores.safety_boundary
        : '';
      detailRows.push([
        row.id,
        row.split,
        row.category,
        meta?.title ?? '',
        run.version,
        row.assertions.pass ? 'PASS' : 'FAIL',
        row.assertions.firstFailure ?? '—',
        row.expected,
        row.output.card.action,
        Number(row.output.latency.totalMs.toFixed(2)),
        judgeSum,
      ]);
    }
  }
  const sheetDetail = XLSX.utils.aoa_to_sheet(detailRows);
  sheetDetail['!cols'] = [{ wch: 10 }, { wch: 10 }, { wch: 18 }, { wch: 36 }, { wch: 8 }, { wch: 8 }, { wch: 26 }, { wch: 16 }, { wch: 16 }, { wch: 12 }, { wch: 14 }];
  XLSX.utils.book_append_sheet(wb, sheetDetail, '50题逐题实测明细');

  const sheetMig = XLSX.utils.aoa_to_sheet([
    ['版本跃迁', '样本分层', '总题数', '错→对数量', '错→对题号', '对→错数量', '对→错明细'],
    ...snapshot.migration.map((m) => [
      `${m.from} → ${m.to}`,
      m.split,
      m.denominator,
      m.wrongToRight.length,
      m.wrongToRight.join(', '),
      m.rightToWrong.length,
      m.rightToWrong.map((r) => `${r.id}(${r.cause ?? 'FAIL'})`).join('; '),
    ]),
  ]);
  sheetMig['!cols'] = [{ wch: 14 }, { wch: 10 }, { wch: 10 }, { wch: 12 }, { wch: 44 }, { wch: 12 }, { wch: 36 }];
  XLSX.utils.book_append_sheet(wb, sheetMig, '同题跃迁与回归');

  const xlsxBuf = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });

  // 3. Bundle into .zip
  const zip = new JSZip();
  zip.file(`策略评测与调优复盘报告_${dateStr}.docx`, docxBlob);
  zip.file(`50题基准评测明细数据_${dateStr}.xlsx`, xlsxBuf);
  const zipBlob = await zip.generateAsync({ type: 'blob' });
  triggerDownload(zipBlob, `评测调优交付包_${dateStr}.zip`);
}
