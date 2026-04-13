## Type
<!-- feature | bug | api-change | refactor | docs -->
feature

## Summary
<!-- 一句话描述需求 -->

## Requirements
<!-- 具体的、可测试的需求列表 -->
- [ ]

## UI Changes (if applicable)
<!-- 涉及 tooltip / popup / sidepanel 的改动 -->
- 影响位置：[ ] tooltip [ ] popup [ ] sidepanel [ ] content script
- 变更描述：

## Backend API Dependency
<!-- 如果需要新的后端 API，先提 issue 到 hr_bot/hr_backend，然后这里引用 -->
- [ ] 不需要后端改动
- [ ] 依赖 hr_backend issue: #___ （状态：______）

## Acceptance Criteria
<!-- 怎样算完成？通过哪些测试？ -->
- [ ] `bun run typecheck` pass
- [ ] `bun test` pass + 新增至少 N 个测试
- [ ] `bunx wxt build` 成功
- [ ] 手动验证：在 Chrome / Edge 加载已解压扩展，验证场景：

## Output Constraint Reminder
<!-- 如果涉及 UI 显示的院校信息，请确认 -->
- [ ] **不会**在 UI 中出现 `S 级 / A 级 / B 级 / C 级 / D 级` 字眼
- [ ] **不会**使用 `顶尖 / 重点 / 优良 / 普通 / 一般` 层级形容词

## Context
<!-- 相关链接、截图、设计稿 -->

## Priority
<!-- low | medium | high | urgent -->
medium
