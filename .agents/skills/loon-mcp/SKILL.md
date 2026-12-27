---
name: loon-mcp
description: Interact with the user's iOS Loon 3.5+ MCP server via scripts/loon_mcp.py to inspect runtime status, diagnose routing/DNS/requests, validate rule/plugin/script changes, and apply or verify updates after editing files in QX_rules. Use whenever the user asks to check Loon, troubleshoot proxy/ad-block behavior, validate rules/plugins, or sync repo changes to Loon.
---

# Loon MCP Automation Workflow

Use [`scripts/loon_mcp.py`](../../../scripts/loon_mcp.py) (zero third-party dependencies) to interact with the user's Loon MCP endpoint.

## Required Environment Variables

Do **not** hardcode or commit the endpoint URL or token into this public repository. Read them from environment variables / project secrets:

- `LOON_MCP_URL`: HTTPS MCP endpoint (e.g. `https://<your-mcp-host>/mcp`)
- `LOON_MCP_TOKEN`: Revocable Bearer token (falls back to `LOON_MCP_AUTOMATION_TOKEN` or `LOON_MCP_KEY`)

If either variable is unset, stop and ask the user to configure it in the project's environment secrets (never ask them to paste secrets in chat or commit them to Git).

## Quick Commands

```bash
# 1. Read-only health check (status, capture, MITM)
python3 scripts/loon_mcp.py status

# 2. Discover tools and inspect exact parameter schemas before calling
python3 scripts/loon_mcp.py list --filter rule
python3 scripts/loon_mcp.py schema loon_rule_validate

# 3. Call a tool with JSON arguments (host is required; resolve=true handles needs_dns)
python3 scripts/loon_mcp.py call loon_rule_match '{"host":"example.com","url":"https://example.com","protocol":"https","port":443,"resolve":true}'

# 4. Batch multiple tool calls over one Keep-Alive HTTPS connection
python3 scripts/loon_mcp.py batch '[{"name":"loon_status"},{"name":"loon_mitm_status"}]'
```

## Tool Groups Overview

- **Status / Profile**: `loon_status`, `loon_memory`, `loon_profile_list`, `loon_profile_get`, `loon_profile_validate`, `loon_profile_create`, `loon_profile_import`
- **Rules**: `loon_rule_list`, `loon_rule_info`, `loon_rule_search`, `loon_rule_stats`, `loon_rule_match`, `loon_rule_match_batch`, `loon_rule_explain`, `loon_rule_validate`, `loon_rule_add`, `loon_rule_update`, `loon_rule_move`, `loon_rule_replace`, `loon_rule_set_policy`, `loon_rule_set_enabled`, `loon_rule_set_final`, `loon_rule_subscribe`, `loon_rule_delete`
- **DNS / Benchmark / Logs**: `loon_dns_query`, `loon_benchmark_node`, `loon_benchmark_group`, `loon_benchmark_udp`, `loon_log_list`, `loon_log_get`, `loon_log_level_get`, `loon_log_level_set`
- **Request Diagnostics**: `loon_request_status`, `loon_request_enable`, `loon_request_list`, `loon_request_get`, `loon_request_stats`, `loon_request_top`, `loon_request_diagnose`, `loon_request_diff`, `loon_request_trace`, `loon_request_analyze`, `loon_request_watch`, `loon_request_assert`, `loon_request_routing`, `loon_request_rematch`, `loon_request_impact`, `loon_request_export`, `loon_request_curl`
- **Capture**: `loon_capture_status`, `loon_capture_start`, `loon_capture_stop`, `loon_capture_list`, `loon_capture_get`, `loon_capture_requests`, `loon_capture_preview`, `loon_capture_body`, `loon_capture_export`, `loon_capture_rename`, `loon_capture_delete`, `loon_capture_storage`, `loon_capture_set_favorite`, `loon_capture_favorites`
- **MITM / Script / Rewrite / Plugin**: `loon_mitm_*`, `loon_script_*`, `loon_rewrite_*`, `loon_plugin_*`
- **Nodes / Filters / Policies / Hosts**: `loon_node_*`, `loon_node_filter_*`, `loon_policy_*`, `loon_host_*`

## Safety & Verification Rules

1. **Read & diagnose first**: Always inspect current state (`status`, `loon_rule_match`, `loon_rule_explain`, `loon_dns_query`, `loon_request_diagnose`) before editing rules, plugins, or scripts.
2. **Check schema & validate before writing**: Run `scripts/loon_mcp.py schema <tool>` when unsure of parameters, and call the matching `*_validate` tool before mutating Loon configs.
3. **Confirm high-risk operations**: Ask the user before calling destructive or sensitive tools (`*_delete`, `*_replace`, `loon_profile_import`, `loon_profile_create`, `loon_rule_set_final`, `loon_script_run`, `loon_capture_start`, `loon_capture_body`, `loon_capture_export`, `loon_request_export`, `loon_request_curl`).
4. **Verify after edits**: After pushing updates to `QX_rules` and applying/updating rules or plugins on Loon, re-check with `loon_rule_match` / `loon_rule_explain` / `loon_status`.
5. **Redact sensitive data**: Mask cookies, tokens, `Authorization` headers, passwords, and private subscription URLs before printing output.
6. **Permission or connectivity errors**: If a tool returns permission denied, tell the user which permission toggle to enable in iPhone Loon MCP settings. If the endpoint times out, remind the user to confirm Loon VPN and Tailscale are online on the phone.
