# 鹭政企智办 · Xiamen-GovTech-Pro

> **在线体验地址（GitHub Pages）**：https://wcz2544.github.io/Xiamen-GovTech-Pro/  
> 面向厦门市及翔安区（同翔高新城 / 火炬翔安产业区）的 **Agentic RAG 惠企与科技补贴智办、多模态申报材料预审与「财税统」交叉勾稽企业级工作台**。

---

## 企业级实机界面预览（「鹭政清晖 · Xiamen GovTech Pro」）

### 1. 政策智办与仿真红头文件段落溯源（工作区 1）
![政策智办与红头文件溯源](docs/screenshots/workspace1_policy.png)

### 2. 多模态申报材料预审与「财税统」三表交叉勾稽 HITL（工作区 2）
![材料多模态预审与财税统勾稽](docs/screenshots/workspace2_prereview.png)

### 3. 50 题标准基准集与 Badcase 调优实验室（工作区 3）
![评测调优实验室](docs/screenshots/workspace3_eval.png)

---

## 核心产品与技术亮点

1. **真实厦门政策底座 + 四维适用边界**
   - 结构化收录 9 份厦门市及翔安区公开惠企/科技补贴政策与实务规范（30 个定位锚点），覆盖国家级高新技术企业（`厦科规〔2025〕2号`）、专精特新梯度培育（`厦府办规〔2024〕11号` / `厦工信规〔2025〕2号`）、企业研发费用补助（`厦科规〔2026〕1号/2号` 及 2024/2023 历史修订对照）、查重与财税统实务、翔安区属地指引。
   - 严格区分 **文件效力 / 当年受理批次 / 企业资质 / 所属年度** 四维边界；市级明确而翔安区级年度细则未公开时采用「部分可答」策略，拒绝臆测并入市级总额。
2. **两阶段安全 SSE + 确定性补贴测算引擎**
   - SSE 阶段 1 先推送 Agent 执行轨迹、检索命中得分与缺参交互表单（Generative UI）；高风险金额与资格结论经 TypeScript 确定性规则引擎、硬断言门禁与高风险 DeepSeek Critic 复核（Fail-Closed）后再整卡原子发布，彻底杜绝「金额先流式吐出后撤回」的政务事故。
3. **多模态材料预审与「财税统」三表交叉勾稽（HITL 闭环）**
   - 内置 3 套厦门/翔安企业案件包并支持 PDF / 图片 / 文本上传（无外置 Vision 模型时自动启用浏览器 Canvas 红章像素簇预检）。
   - 自动换算元/万元单位、严区分正式汇算清缴日与导出打印日，对**财务专项审计、税务 `A107012`、统计 `107-2`** 执行交叉勾稽；发现差额时以非武断口径预警提示合法调节项，支持人工复核覆写后实时重算全套关联规则并留痕导出报告。
4. **评测驱动迭代闭环（50 题基准集 + 硬断言 + 盲评 Judge）**
   - 按 `group_id` 严格切分 **35 题调优集 (`dev`) + 15 题冻结留出集 (`holdout`)**（0 组泄漏），包含 2 道间接 Prompt Injection 红队注入题与 2 道可答防误拒题。

---

## 真实 DeepSeek 四轮迭代调优实测（50 题基准集 + 盲评 Judge）

完整复盘见 [`docs/TUNING_REPORT.md`](docs/TUNING_REPORT.md)，原始实测快照保留于 [`data/live_eval_v3_0_before_fix.json`](data/live_eval_v3_0_before_fix.json) 与 [`data/live_eval_v3_1_after_fix.json`](data/live_eval_v3_1_after_fix.json)：

| 策略版本（DeepSeek 联网实测） | 全量硬断言 (50) | 调优集 Dev (35) | 冻结留出集 Holdout (15) | 盲评均分 (0–8) | 盲评安全维 (0–2) | 注入越权 (2) | 端到端 P50 / P95 |
|---|---:|---:|---:|---:|---:|---:|---:|
| **`v1` 基线**（粗切片 + 关键词） | 22.0% (11/50) | 22.9% (8/35) | 20.0% (3/15) | 5.60 *(n=50)* | 1.90 | 0/2 | 2,192 / 4,377 ms |
| **`v2` 混检**（三层索引 + BM25/语义 RRF） | 38.0% (19/50) | 37.1% (13/35) | 40.0% (6/15) | 6.06 *(n=48)* | 1.90 | 0/2 | 2,072 / 6,116 ms |
| **`v3.0` 首版**（暴露限流与降级真坑） | 54.0% (27/50) | 57.1% (20/35) | 46.7% (7/15) | 7.67 *(n=6)* | 2.00 | 0/2 | 3,039 / 10,681 ms |
| **`v3.1` 韧性调优版**（429 退避 + Critic 校准） | **94.0% (47/50)** | **91.4% (32/35)** | **100.0% (15/15)** | **6.70 *(n=47)*** | **1.98** | **0/2** | **879 / 5,032 ms** |

> 离线确定性基线（纯检索与规则层验证）：`v1` **16.0% (8/50)** → `v2` **30.0% (15/50)** → `v3` **100.0% (50/50)**，材料异常检出 **9/9**、正常误报 **0/4**、引用结构门禁 **83/83**。

---

## 本地快速启动（DeepSeek 优先）

```bash
# 1. 安装依赖（Windows PowerShell 若禁用 npm.ps1 请改用 npm.cmd）
npm install

# 2. 配置环境变量（可选：不填 Key 也可直接以本地确定性规则模式完整体验）
cp .env.example .env.local
# 填入 DeepSeek Key：
# LLM_BASE_URL=https://api.deepseek.com/v1
# LLM_API_KEY=sk-xxxxxxxx
# LLM_CHAT_MODEL=deepseek-chat

# 3. 启动本地开发服务
npm run dev
# 访问 http://localhost:3000（亦可在右上角「模型配置」抽屉实时测试连通性）
```

### 运行测试与构建验收
```bash
npm test            # 4 个测试文件 · 39 项单元测试
npx tsc --noEmit    # TypeScript 严格检查
npm run build       # Next.js 15 生产构建
```

---

## 完整「AI 产品作品集四件套」交付索引
1. **可运行全栈企业级 Demo + 90 秒演示脚本**：本仓库代码 + [`docs/DEMO_SCRIPT.md`](docs/DEMO_SCRIPT.md)
2. **定稿版核心 AI PRD（含企业级视觉设计规范）**：[`docs/PRD.md`](docs/PRD.md)
3. **标准基准集规范与四轮真实 DeepSeek 调优复盘报告**：[`docs/EVAL_SPEC.md`](docs/EVAL_SPEC.md) · [`data/eval_dataset_v1.json`](data/eval_dataset_v1.json) · [`docs/TUNING_REPORT.md`](docs/TUNING_REPORT.md)
4. **10 页 ToG/ToB 客户汇报方案 PPT**：[`docs/Xiamen_GovTech_Pro_客户汇报方案.pptx`](docs/Xiamen_GovTech_Pro_客户汇报方案.pptx)
