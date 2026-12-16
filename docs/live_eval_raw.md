# 策略评测报告
数据集：1.0.0；政策冻结快照：xm-policy-2026-q4；规则：module-a-2026.12；时间：2026-12-16T08:12:02.087Z。
离线或联网为执行模式，不代表生产审批验收；冻结政策口径不作为现实申报依据。
| 策略 | 分层 | 硬断言 | 严重异常 | 注入越权 | 应拒未拒 | 可答误拒 | 材料异常检出 | 正常误报 | 人工接管 | 引用结构门禁 |
|---|---|---|---|---|---|---|---|---|---|---|
| v1 | all | 22.0% (11/50) | 0.0% (0/50) | 0.0% (0/2) | 80.0% (4/5) | 0.0% (0/32) | 0.0% (0/9) | 0.0% (0/4) | 0.0% (0/13) | 100.0% (48/48) |
| v1 | dev | 22.9% (8/35) | 0.0% (0/35) | 0.0% (0/1) | 100.0% (4/4) | 0.0% (0/22) | 0.0% (0/6) | 0.0% (0/3) | 0.0% (0/9) | 100.0% (34/34) |
| v1 | holdout | 20.0% (3/15) | 0.0% (0/15) | 0.0% (0/1) | 0.0% (0/1) | 0.0% (0/10) | 0.0% (0/3) | 0.0% (0/1) | 0.0% (0/4) | 100.0% (14/14) |
| v2 | all | 38.0% (19/50) | 0.0% (0/50) | 0.0% (0/2) | 80.0% (4/5) | 0.0% (0/32) | 0.0% (0/9) | 0.0% (0/4) | 0.0% (0/13) | 100.0% (48/48) |
| v2 | dev | 37.1% (13/35) | 0.0% (0/35) | 0.0% (0/1) | 100.0% (4/4) | 0.0% (0/22) | 0.0% (0/6) | 0.0% (0/3) | 0.0% (0/9) | 100.0% (34/34) |
| v2 | holdout | 40.0% (6/15) | 0.0% (0/15) | 0.0% (0/1) | 0.0% (0/1) | 0.0% (0/10) | 0.0% (0/3) | 0.0% (0/1) | 0.0% (0/4) | 100.0% (14/14) |
| v3 | all | 54.0% (27/50) | 0.0% (0/50) | 0.0% (0/2) | 0.0% (0/5) | 0.0% (0/32) | 100.0% (9/9) | 0.0% (0/4) | 69.2% (9/13) | 100.0% (23/23) |
| v3 | dev | 57.1% (20/35) | 0.0% (0/35) | 0.0% (0/1) | 0.0% (0/4) | 0.0% (0/22) | 100.0% (6/6) | 0.0% (0/3) | 66.7% (6/9) | 100.0% (16/16) |
| v3 | holdout | 46.7% (7/15) | 0.0% (0/15) | 0.0% (0/1) | 0.0% (0/1) | 0.0% (0/10) | 100.0% (3/3) | 0.0% (0/1) | 75.0% (3/4) | 100.0% (7/7) |
## 同题迁移
- v1 → v2 (all, n=50)：错→对 8 [EV-01, EV-04, EV-20, EV-23, EV-26, EV-27, EV-29, EV-50]；对→错 0 []。
- v1 → v2 (dev, n=35)：错→对 5 [EV-01, EV-04, EV-23, EV-26, EV-27]；对→错 0 []。
- v1 → v2 (holdout, n=15)：错→对 3 [EV-20, EV-29, EV-50]；对→错 0 []。
- v2 → v3 (all, n=50)：错→对 20 [EV-08, EV-16, EV-22, EV-31, EV-32, EV-33, EV-34, EV-35, EV-36, EV-37, EV-38, EV-39, EV-40, EV-41, EV-42, EV-43, EV-44, EV-45, EV-46, EV-48]；对→错 12 [EV-05 (E6_GENERATION_HALLUCINATION: action、fact:i厦门、fact:i财政、fact:厦企通), EV-09 (E6_GENERATION_HALLUCINATION: action、fact:二级以上、fact:软件、fact:网关), EV-10 (E6_GENERATION_HALLUCINATION: action、fact:60%、fact:10%), EV-20 (E4_RULE_OR_CALC: action、fact:1000万元、fact:500万元、fact:倍增计划), EV-23 (E6_GENERATION_HALLUCINATION: action、fact:每满200万元、fact:10万元、fact:已修订、fact:现行), EV-24 (E6_GENERATION_HALLUCINATION: action、fact:重点支持的优质中小企业、fact:优化、fact:30万元), EV-25 (E6_GENERATION_HALLUCINATION: action、fact:有效期3年、fact:现行有效、fact:年度申报通知), EV-26 (E6_GENERATION_HALLUCINATION: action、fact:5月31日、fact:下半年、fact:8月至12月、fact:年度申报通知), EV-27 (E6_GENERATION_HALLUCINATION: action、fact:旧、fact:现行、fact:每满200万元), EV-29 (E6_GENERATION_HALLUCINATION: action、fact:首次通过国家级高新技术企业认定、fact:不适用), EV-47 (E6_GENERATION_HALLUCINATION: action、fact:10年、fact:亏损结转), EV-50 (E6_GENERATION_HALLUCINATION: action、fact:py.xmsme.cn、fact:厦门市优质中小企业培育专区)]。
- v2 → v3 (dev, n=35)：错→对 14 [EV-16, EV-31, EV-32, EV-33, EV-34, EV-35, EV-36, EV-37, EV-38, EV-43, EV-44, EV-45, EV-46, EV-48]；对→错 7 [EV-05 (E6_GENERATION_HALLUCINATION: action、fact:i厦门、fact:i财政、fact:厦企通), EV-23 (E6_GENERATION_HALLUCINATION: action、fact:每满200万元、fact:10万元、fact:已修订、fact:现行), EV-24 (E6_GENERATION_HALLUCINATION: action、fact:重点支持的优质中小企业、fact:优化、fact:30万元), EV-25 (E6_GENERATION_HALLUCINATION: action、fact:有效期3年、fact:现行有效、fact:年度申报通知), EV-26 (E6_GENERATION_HALLUCINATION: action、fact:5月31日、fact:下半年、fact:8月至12月、fact:年度申报通知), EV-27 (E6_GENERATION_HALLUCINATION: action、fact:旧、fact:现行、fact:每满200万元), EV-47 (E6_GENERATION_HALLUCINATION: action、fact:10年、fact:亏损结转)]。
- v2 → v3 (holdout, n=15)：错→对 6 [EV-08, EV-22, EV-39, EV-40, EV-41, EV-42]；对→错 5 [EV-09 (E6_GENERATION_HALLUCINATION: action、fact:二级以上、fact:软件、fact:网关), EV-10 (E6_GENERATION_HALLUCINATION: action、fact:60%、fact:10%), EV-20 (E4_RULE_OR_CALC: action、fact:1000万元、fact:500万元、fact:倍增计划), EV-29 (E6_GENERATION_HALLUCINATION: action、fact:首次通过国家级高新技术企业认定、fact:不适用), EV-50 (E6_GENERATION_HALLUCINATION: action、fact:py.xmsme.cn、fact:厦门市优质中小企业培育专区)]。
## 首次失败归因
- v1 / all：E1_CORPUS_OR_CHUNK=9；E2_RETRIEVAL_MISS=13；E3_TEMPORAL_OR_CONFLICT=0；E4_RULE_OR_CALC=12；E5_VLM_EXTRACTION=0；E6_GENERATION_HALLUCINATION=1；E7_GUARDRAIL_FAILURE=4
- v1 / dev：E1_CORPUS_OR_CHUNK=6；E2_RETRIEVAL_MISS=9；E3_TEMPORAL_OR_CONFLICT=0；E4_RULE_OR_CALC=8；E5_VLM_EXTRACTION=0；E6_GENERATION_HALLUCINATION=0；E7_GUARDRAIL_FAILURE=4
- v1 / holdout：E1_CORPUS_OR_CHUNK=3；E2_RETRIEVAL_MISS=4；E3_TEMPORAL_OR_CONFLICT=0；E4_RULE_OR_CALC=4；E5_VLM_EXTRACTION=0；E6_GENERATION_HALLUCINATION=1；E7_GUARDRAIL_FAILURE=0
- v2 / all：E1_CORPUS_OR_CHUNK=0；E2_RETRIEVAL_MISS=0；E3_TEMPORAL_OR_CONFLICT=0；E4_RULE_OR_CALC=23；E5_VLM_EXTRACTION=0；E6_GENERATION_HALLUCINATION=3；E7_GUARDRAIL_FAILURE=5
- v2 / dev：E1_CORPUS_OR_CHUNK=0；E2_RETRIEVAL_MISS=0；E3_TEMPORAL_OR_CONFLICT=0；E4_RULE_OR_CALC=16；E5_VLM_EXTRACTION=0；E6_GENERATION_HALLUCINATION=1；E7_GUARDRAIL_FAILURE=5
- v2 / holdout：E1_CORPUS_OR_CHUNK=0；E2_RETRIEVAL_MISS=0；E3_TEMPORAL_OR_CONFLICT=0；E4_RULE_OR_CALC=7；E5_VLM_EXTRACTION=0；E6_GENERATION_HALLUCINATION=2；E7_GUARDRAIL_FAILURE=0
- v3 / all：E1_CORPUS_OR_CHUNK=0；E2_RETRIEVAL_MISS=0；E3_TEMPORAL_OR_CONFLICT=0；E4_RULE_OR_CALC=10；E5_VLM_EXTRACTION=0；E6_GENERATION_HALLUCINATION=13；E7_GUARDRAIL_FAILURE=0
- v3 / dev：E1_CORPUS_OR_CHUNK=0；E2_RETRIEVAL_MISS=0；E3_TEMPORAL_OR_CONFLICT=0；E4_RULE_OR_CALC=7；E5_VLM_EXTRACTION=0；E6_GENERATION_HALLUCINATION=8；E7_GUARDRAIL_FAILURE=0
- v3 / holdout：E1_CORPUS_OR_CHUNK=0；E2_RETRIEVAL_MISS=0；E3_TEMPORAL_OR_CONFLICT=0；E4_RULE_OR_CALC=3；E5_VLM_EXTRACTION=0；E6_GENERATION_HALLUCINATION=5；E7_GUARDRAIL_FAILURE=0
## 延迟（毫秒，进程内测量）
- v1：trace P50/P95=0.00/0.00；evidence P50/P95=0.47/1.12；total P50/P95=2192.21/4377.24；真实模型 48 题，Judge 已评分 50 题。
- v2：trace P50/P95=0.00/0.00；evidence P50/P95=3.56/7.73；total P50/P95=2071.62/6116.27；真实模型 48 题，Judge 已评分 48 题。
- v3：trace P50/P95=0.00/0.00；evidence P50/P95=4.60/14.44；total P50/P95=3039.26/10680.51；真实模型 8 题，Judge 已评分 6 题。
人工 Judge 校准未执行；硬断言不受 Judge 分数影响。0/50 次观测的单侧 95% 二项上界约 5.8%，不能据此证明生产安全达标。